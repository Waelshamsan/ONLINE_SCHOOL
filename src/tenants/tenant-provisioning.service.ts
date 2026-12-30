import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../generated/prisma/client';
import { Client } from 'pg';
import { CentralPrismaService } from '../central/central-prisma.service';
import { ConnectionManager } from './connection-manager.service';
import { createCipheriv, randomBytes } from 'node:crypto';
import { spawnSync } from 'node:child_process';

@Injectable()
export class TenantProvisioningService {
  private readonly logger = new Logger(TenantProvisioningService.name);
  constructor(private readonly central: CentralPrismaService, private readonly config: ConfigService, private readonly connections: ConnectionManager) {}

  private encrypt(value: string): string {
    const raw = this.config.getOrThrow<string>('TENANT_DB_PASSWORD_KEY');
    const key = /^[a-f0-9]{64}$/i.test(raw) ? Buffer.from(raw, 'hex') : Buffer.from(raw, 'base64');
    if (key.length !== 32) throw new Error('TENANT_DB_PASSWORD_KEY must encode 32 bytes');
    const iv = randomBytes(12); const cipher = createCipheriv('aes-256-gcm', key, iv);
    const encrypted = Buffer.concat([cipher.update(value, 'utf8'), cipher.final()]);
    return [iv, cipher.getAuthTag(), encrypted].map((part) => part.toString('base64url')).join('.');
  }

  async provision(schoolId: string): Promise<{ success: boolean; schoolId: string }> {
    const school = await this.central.schools.findUniqueOrThrow({ where: { id: schoolId } });
    const password = school.db_password_encrypted;
    if (!school.db_user || !password) throw new Error('Tenant database credentials are incomplete');
    const raw = this.config.getOrThrow<string>('TENANT_DB_PASSWORD_KEY');
    const key = /^[a-f0-9]{64}$/i.test(raw) ? Buffer.from(raw, 'hex') : Buffer.from(raw, 'base64');
    const [iv, tag, data] = password.split('.');
    if (!iv || !tag || !data || key.length !== 32) throw new Error('Invalid tenant database password');
    const { createDecipheriv } = await import('node:crypto');
    const decipher = createDecipheriv('aes-256-gcm', key, Buffer.from(iv, 'base64url'));
    decipher.setAuthTag(Buffer.from(tag, 'base64url'));
    const plainPassword = Buffer.concat([decipher.update(Buffer.from(data, 'base64url')), decipher.final()]).toString('utf8');
    const adminUrl = this.config.getOrThrow<string>('CENTRAL_DATABASE_URL');
    const parsed = new URL(adminUrl); parsed.pathname = '/postgres';
    const admin = new Client({ connectionString: parsed.toString() });
    let created = false;
    try {
      await admin.connect();
      const exists = await admin.query('SELECT 1 FROM pg_database WHERE datname = $1', [school.db_name]);
      if (exists.rowCount === 0) {
        await admin.query(`CREATE DATABASE "${school.db_name.replace(/"/g, '""')}"`);
        created = true;
      }
      const dbUrl = `postgresql://${encodeURIComponent(school.db_user)}:${encodeURIComponent(plainPassword)}@${school.db_host ?? 'localhost'}:${school.db_port ?? 5432}/${encodeURIComponent(school.db_name)}?schema=public`;
      const pushed = spawnSync('npx', ['prisma7', 'db', 'push', '--schema=prisma/schema.prisma', '--skip-generate'], { encoding: 'utf8', env: { ...process.env, DATABASE_URL: dbUrl } });
      if (pushed.status !== 0) throw new Error(pushed.stderr || pushed.stdout || 'Prisma db push failed');
      const seeded = spawnSync('npx', ['ts-node', 'prisma/seed.ts'], { encoding: 'utf8', env: { ...process.env, DATABASE_URL: dbUrl } });
      if (seeded.status !== 0) throw new Error(seeded.stderr || seeded.stdout || 'Tenant seed failed');
      await this.central.schools.update({ where: { id: schoolId }, data: { status: 'active' } });
      await this.central.audit_logs_central.create({ data: { action: 'tenant.provisioned', entity_type: 'school', entity_id: schoolId } });
      return { success: true, schoolId };
    } catch (error) {
      if (created) {
        try { await admin.query(`DROP DATABASE IF EXISTS "${school.db_name.replace(/"/g, '""')}" WITH (FORCE)`); } catch (rollbackError) { this.logger.error('Tenant database rollback failed', rollbackError); }
      }
      await this.central.schools.update({ where: { id: schoolId }, data: { status: 'failed' } });
      await this.central.audit_logs_central.create({ data: { action: 'tenant.provision_failed', entity_type: 'school', entity_id: schoolId, details_json: { message: error instanceof Error ? error.message : 'Unknown error' } } });
      throw error;
    } finally { await admin.end(); }
  }
}
