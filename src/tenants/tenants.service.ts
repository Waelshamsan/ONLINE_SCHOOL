import { Injectable, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createCipheriv, randomBytes } from 'node:crypto';
import { CentralPrismaService } from '../central/central-prisma.service';
import { TenantProvisioningService } from './tenant-provisioning.service';
import { ConnectionManager } from './connection-manager.service';
import { CreateTenantDto } from './dto/create-tenant.dto';
import { UpdateTenantDto } from './dto/update-tenant.dto';
import { ProvisionTenantDto } from './dto/provision-tenant.dto';

@Injectable()
export class TenantsService {
  constructor(
    private readonly central: CentralPrismaService,
    private readonly provisioning: TenantProvisioningService,
    private readonly config: ConfigService,
    private readonly connections: ConnectionManager,
  ) {}

  private encryptPassword(value: string): string {
    const raw = this.config.getOrThrow<string>('TENANT_DB_PASSWORD_KEY');
    const key = /^[a-f0-9]{64}$/i.test(raw)
      ? Buffer.from(raw, 'hex')
      : Buffer.from(raw, 'base64');
    if (key.length !== 32)
      throw new Error('TENANT_DB_PASSWORD_KEY must encode exactly 32 bytes');
    const iv = randomBytes(12);
    const cipher = createCipheriv('aes-256-gcm', key, iv);
    const encrypted = Buffer.concat([
      cipher.update(value, 'utf8'),
      cipher.final(),
    ]);
    return [iv, cipher.getAuthTag(), encrypted]
      .map((part) => part.toString('base64url'))
      .join('.');
  }

  private sanitize<T extends { db_password_encrypted: string | null }>(
    school: T,
  ) {
    const { db_password_encrypted: _encrypted, ...safe } = school;
    return safe;
  }

  async findAll() {
    const schools = await this.central.schools.findMany({
      orderBy: { created_at: 'desc' },
    });
    return schools.map((school) => this.sanitize(school));
  }

  async findOne(id: string) {
    const school = await this.central.schools.findUnique({ where: { id } });
    if (!school) throw new NotFoundException('School not found');
    return this.sanitize(school);
  }

  async create(input: CreateTenantDto) {
    const {
      db_password,
      top_admin_email,
      top_admin_full_name,
      top_admin_password,
      ...schoolInput
    } = input;
    const school = await this.central.schools.create({
      data: {
        ...schoolInput,
        db_password_encrypted: this.encryptPassword(db_password),
        status: 'pending',
      },
    });
    await this.provisioning.provision(school.id, {
      email: top_admin_email,
      fullName: top_admin_full_name,
      password: top_admin_password,
    });
    return this.findOne(school.id);
  }

  async update(id: string, input: UpdateTenantDto) {
    await this.findOne(id);
    const school = await this.central.schools.update({
      where: { id },
      data: input,
    });
    await this.connections.invalidate(id);
    return this.sanitize(school);
  }

  async remove(id: string) {
    await this.findOne(id);
    const school = await this.central.schools.update({
      where: { id },
      data: { status: 'deleted' },
    });
    await this.connections.invalidate(id);
    return this.sanitize(school);
  }

  async provision(id: string, input: ProvisionTenantDto = {}) {
    await this.findOne(id);
    await this.provisioning.provision(id, {
      email: input.top_admin_email,
      fullName: input.top_admin_full_name,
      password: input.top_admin_password,
    });
    return { success: true, school: await this.findOne(id) };
  }
}
