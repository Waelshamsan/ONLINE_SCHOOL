import {
  Injectable,
  OnModuleDestroy,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaPg } from '@prisma/adapter-pg';
import { createDecipheriv } from 'node:crypto';
import { PrismaClient } from '../generated/prisma/client';
import { CentralPrismaService } from '../central/central-prisma.service';

@Injectable()
export class ConnectionManager implements OnModuleDestroy {
  private readonly clients = new Map<string, PrismaClient>();
  private readonly maxClients = 50;

  constructor(
    private readonly central: CentralPrismaService,
    private readonly config: ConfigService,
  ) {}

  private decrypt(value: string): string {
    const [ivText, tagText, dataText] = value.split('.');
    if (!ivText || !tagText || !dataText)
      throw new Error('Invalid encrypted tenant password');
    const raw = this.config.getOrThrow<string>('TENANT_DB_PASSWORD_KEY');
    const key = /^[a-f0-9]{64}$/i.test(raw)
      ? Buffer.from(raw, 'hex')
      : Buffer.from(raw, 'base64');
    if (key.length !== 32)
      throw new Error('TENANT_DB_PASSWORD_KEY must encode 32 bytes');
    const decipher = createDecipheriv(
      'aes-256-gcm',
      key,
      Buffer.from(ivText, 'base64url'),
    );
    decipher.setAuthTag(Buffer.from(tagText, 'base64url'));
    return Buffer.concat([
      decipher.update(Buffer.from(dataText, 'base64url')),
      decipher.final(),
    ]).toString('utf8');
  }

  async getClient(schoolId: string): Promise<PrismaClient> {
    const school = await this.central.schools.findUnique({
      where: { id: schoolId },
    });
    if (
      !school ||
      school.status !== 'active' ||
      !school.db_user ||
      !school.db_password_encrypted
    ) {
      await this.invalidate(schoolId);
      throw new ServiceUnavailableException('Tenant database is unavailable');
    }

    const cached = this.clients.get(schoolId);
    if (cached) {
      this.clients.delete(schoolId);
      this.clients.set(schoolId, cached);
      return cached;
    }
    const password = this.decrypt(school.db_password_encrypted);
    const connectionString = `postgresql://${encodeURIComponent(school.db_user)}:${encodeURIComponent(password)}@${school.db_host ?? 'localhost'}:${school.db_port ?? 5432}/${encodeURIComponent(school.db_name)}?schema=public`;
    const client = new PrismaClient({
      adapter: new PrismaPg({ connectionString }),
    });
    try {
      await client.$connect();
    } catch (error) {
      await client.$disconnect();
      throw error;
    }

    this.clients.set(schoolId, client);
    if (this.clients.size > this.maxClients) {
      const oldest = this.clients.entries().next().value as
        [string, PrismaClient] | undefined;
      if (oldest) {
        this.clients.delete(oldest[0]);
        await oldest[1].$disconnect();
      }
    }
    return client;
  }

  async invalidate(schoolId: string): Promise<void> {
    const client = this.clients.get(schoolId);
    if (!client) return;
    this.clients.delete(schoolId);
    await client.$disconnect();
  }

  async onModuleDestroy(): Promise<void> {
    await Promise.all(
      [...this.clients.values()].map((client) => client.$disconnect()),
    );
    this.clients.clear();
  }
}
