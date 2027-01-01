import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../generated/prisma/client';
import { Client } from 'pg';
import { createDecipheriv } from 'node:crypto';
import * as argon2 from 'argon2';
import { execFile } from 'node:child_process';
import { CentralPrismaService } from '../central/central-prisma.service';
import { ConnectionManager } from './connection-manager.service';

export interface TopAdminInput {
  email?: string;
  fullName?: string;
  password?: string;
}

@Injectable()
export class TenantProvisioningService {
  private readonly logger = new Logger(TenantProvisioningService.name);

  constructor(
    private readonly central: CentralPrismaService,
    private readonly config: ConfigService,
    private readonly connections: ConnectionManager,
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
      throw new Error('TENANT_DB_PASSWORD_KEY must encode exactly 32 bytes');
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

  private runPrismaCommand(args: string[], tenantUrl: string): Promise<void> {
    return new Promise((resolve, reject) => {
      execFile(
        'npx',
        args,
        {
          env: { ...process.env, DATABASE_URL: tenantUrl },
          encoding: 'utf8',
          maxBuffer: 10 * 1024 * 1024,
          shell: process.platform === 'win32',
        },
        (error, stdout, stderr) => {
          if (error) {
            reject(new Error(stderr || stdout || error.message));
            return;
          }
          resolve();
        },
      );
    });
  }

  private async runTopAdmin(
    db: PrismaClient,
    schoolId: string,
    admin: TopAdminInput,
  ): Promise<void> {
    const saved = await this.central.school_admins.findFirst({
      where: { school_id: schoolId },
      orderBy: { created_at: 'asc' },
    });
    const email = admin.email?.toLowerCase() ?? saved?.email;
    const fullName = admin.fullName ?? saved?.full_name;
    if (!email || !fullName)
      throw new Error(
        'Top administrator details are required for first provisioning',
      );

    const existing = await db.users.findUnique({ where: { email } });
    if (!existing && !admin.password) {
      throw new Error(
        'Top administrator password is required when the tenant database has no administrator',
      );
    }
    const passwordHash = admin.password
      ? await argon2.hash(admin.password, { type: argon2.argon2id })
      : undefined;
    const user = await db.users.upsert({
      where: { email },
      create: {
        email,
        full_name: fullName,
        role: 'admin',
        auth_provider: 'local',
        password_hash: passwordHash,
        status: 'active',
      },
      update: {
        full_name: fullName,
        role: 'admin',
        ...(passwordHash ? { password_hash: passwordHash } : {}),
        status: 'active',
        deleted_at: null,
        is_suspended: false,
      },
      select: { id: true, email: true, full_name: true },
    });
    const role = await db.roles.findUnique({
      where: { code: 'admin' },
      select: { id: true },
    });
    if (!role) throw new Error('Admin role is missing after RBAC seed');
    await db.user_roles.upsert({
      where: { user_id_role_id: { user_id: user.id, role_id: role.id } },
      create: { user_id: user.id, role_id: role.id },
      update: {},
    });

    if (saved) {
      await this.central.school_admins.update({
        where: { id: saved.id },
        data: {
          user_id: user.id,
          email: user.email,
          full_name: user.full_name,
          status: 'active',
        },
      });
    } else {
      await this.central.school_admins.create({
        data: {
          school_id: schoolId,
          user_id: user.id,
          email: user.email,
          full_name: user.full_name,
          status: 'active',
        },
      });
    }
  }

  async provision(
    schoolId: string,
    admin: TopAdminInput = {},
  ): Promise<{ success: true; schoolId: string }> {
    const school = await this.central.schools.findUniqueOrThrow({
      where: { id: schoolId },
    });
    await this.connections.invalidate(schoolId);
    if (!school.db_user || !school.db_password_encrypted)
      throw new Error('Tenant database credentials are incomplete');
    const plainPassword = this.decrypt(school.db_password_encrypted);
    const adminUrl = this.config.getOrThrow<string>('CENTRAL_DATABASE_URL');
    const parsed = new URL(adminUrl);
    parsed.pathname = '/postgres';
    const adminClient = new Client({ connectionString: parsed.toString() });
    let connected = false;
    let createdByAttempt = false;
    let rollbackSucceeded: boolean | null = null;
    let stage = 'connect-admin';

    try {
      await adminClient.connect();
      connected = true;
      stage = 'check-database';
      const exists = await adminClient.query(
        'SELECT 1 FROM pg_database WHERE datname = $1',
        [school.db_name],
      );
      if (exists.rowCount === 0) {
        stage = 'create-database';
        await adminClient.query(
          `CREATE DATABASE "${school.db_name.replace(/"/g, '""')}"`,
        );
        createdByAttempt = true;
      }

      const tenantUrl = `postgresql://${encodeURIComponent(school.db_user)}:${encodeURIComponent(plainPassword)}@${school.db_host ?? 'localhost'}:${school.db_port ?? 5432}/${encodeURIComponent(school.db_name)}?schema=public`;
      stage = 'schema-push';
      await this.runPrismaCommand(
        [
          'prisma7',
          'db',
          'push',
          '--schema=prisma/schema.prisma',
          '--skip-generate',
        ],
        tenantUrl,
      );
      stage = 'rbac-seed';
      await this.runPrismaCommand(['ts-node', 'prisma/seed.ts'], tenantUrl);

      stage = 'top-admin';
      const tenant = new PrismaClient({
        adapter: new PrismaPg({ connectionString: tenantUrl }),
      });
      try {
        await tenant.$connect();
        await this.runTopAdmin(tenant, schoolId, admin);
      } finally {
        await tenant.$disconnect();
      }

      stage = 'activate-school';
      await this.central.schools.update({
        where: { id: schoolId },
        data: { status: 'active' },
      });
      await this.central.audit_logs_central.create({
        data: {
          action: 'tenant.provisioned',
          entity_type: 'school',
          entity_id: schoolId,
        },
      });
      return { success: true, schoolId };
    } catch (error) {
      if (createdByAttempt && connected) {
        try {
          await adminClient.query(
            `DROP DATABASE IF EXISTS "${school.db_name.replace(/"/g, '""')}" WITH (FORCE)`,
          );
          rollbackSucceeded = true;
        } catch (rollbackError) {
          rollbackSucceeded = false;
          this.logger.error('Tenant database rollback failed', rollbackError);
        }
      }
      await this.central.schools.update({
        where: { id: schoolId },
        data: { status: 'failed' },
      });
      await this.central.audit_logs_central.create({
        data: {
          action: 'tenant.provision_failed',
          entity_type: 'school',
          entity_id: schoolId,
          details_json: {
            stage,
            errorType: error instanceof Error ? error.name : 'UnknownError',
            databaseCreatedByAttempt: createdByAttempt,
            rollbackSucceeded,
          },
        },
      });
      throw error;
    } finally {
      if (connected) await adminClient.end();
    }
  }
}
