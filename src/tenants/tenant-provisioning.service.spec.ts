jest.mock('node:child_process', () => ({ execFile: jest.fn() }));
jest.mock('pg', () => ({
  Client: jest.fn().mockImplementation(() => ({
    connect: jest.fn().mockResolvedValue(undefined),
    query: jest.fn(),
    end: jest.fn().mockResolvedValue(undefined),
  })),
}));
jest.mock('@prisma/adapter-pg', () => ({ PrismaPg: jest.fn() }));
jest.mock('../generated/prisma/client', () => ({ PrismaClient: jest.fn() }));

import { PrismaClient } from '../generated/prisma/client';

import { execFile } from 'node:child_process';
import { createCipheriv, randomBytes } from 'node:crypto';
import { Client } from 'pg';
import { ConfigService } from '@nestjs/config';
import { CentralPrismaService } from '../central/central-prisma.service';
import { ConnectionManager } from './connection-manager.service';
import { TenantProvisioningService } from './tenant-provisioning.service';

describe('TenantProvisioningService', () => {
  let central: {
    schools: { findUniqueOrThrow: jest.Mock; update: jest.Mock };
    school_admins: {
      findFirst: jest.Mock;
      create: jest.Mock;
      update: jest.Mock;
    };
    audit_logs_central: { create: jest.Mock };
  };
  let connections: { invalidate: jest.Mock };
  let config: { getOrThrow: jest.Mock };
  let service: TenantProvisioningService;
  let query: jest.Mock;

  const encryptedPassword = () => {
    const key = Buffer.alloc(32, 1);
    const iv = randomBytes(12);
    const cipher = createCipheriv('aes-256-gcm', key, iv);
    const data = Buffer.concat([
      cipher.update('tenant-password', 'utf8'),
      cipher.final(),
    ]);
    return [iv, cipher.getAuthTag(), data]
      .map((part) => part.toString('base64url'))
      .join('.');
  };

  beforeEach(() => {
    (Client as unknown as jest.Mock).mockClear();
    (PrismaClient as unknown as jest.Mock).mockClear();
    query = jest.fn().mockResolvedValue({ rowCount: 0, rows: [] });
    (Client as unknown as jest.Mock).mockImplementation(() => ({
      connect: jest.fn().mockResolvedValue(undefined),
      query,
      end: jest.fn().mockResolvedValue(undefined),
    }));
    (execFile as unknown as jest.Mock).mockReset();
    central = {
      schools: {
        findUniqueOrThrow: jest.fn().mockResolvedValue({
          id: 'school-1',
          db_name: 'school_one',
          db_user: 'tenant_user',
          db_password_encrypted: encryptedPassword(),
          db_host: 'localhost',
          db_port: 5432,
        }),
        update: jest.fn().mockResolvedValue({}),
      },
      school_admins: {
        findFirst: jest.fn().mockResolvedValue(null),
        create: jest.fn().mockResolvedValue({}),
        update: jest.fn().mockResolvedValue({}),
      },
      audit_logs_central: { create: jest.fn().mockResolvedValue({}) },
    };
    connections = { invalidate: jest.fn().mockResolvedValue(undefined) };
    config = {
      getOrThrow: jest.fn((key: string) =>
        key === 'CENTRAL_DATABASE_URL'
          ? 'postgresql://central:secret@localhost:5432/school_central_db'
          : Buffer.alloc(32, 1).toString('base64'),
      ),
    };
    service = new TenantProvisioningService(
      central as unknown as CentralPrismaService,
      config as unknown as ConfigService,
      connections as unknown as ConnectionManager,
    );
  });

  it('rolls back only the database created by the failed attempt', async () => {
    (execFile as unknown as jest.Mock).mockImplementation(
      (
        _command: unknown,
        _args: unknown,
        _options: unknown,
        callback: (error: Error, stdout: string, stderr: string) => void,
      ) =>
        callback(
          new Error('forced db push failure'),
          '',
          'forced db push failure',
        ),
    );
    await expect(
      service.provision('school-1', {
        email: 'admin@example.com',
        fullName: 'Admin',
        password: 'admin-password',
      }),
    ).rejects.toThrow('forced db push failure');
    expect(query).toHaveBeenCalledWith(
      'SELECT 1 FROM pg_database WHERE datname = $1',
      ['school_one'],
    );
    expect(query).toHaveBeenCalledWith(
      'DROP DATABASE IF EXISTS "school_one" WITH (FORCE)',
    );
    expect(central.schools.update).toHaveBeenCalledWith({
      where: { id: 'school-1' },
      data: { status: 'failed' },
    });
    expect(central.audit_logs_central.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          action: 'tenant.provision_failed',
          entity_id: 'school-1',
        }),
      }),
    );
  });

  it('preserves a database that existed before the failed attempt', async () => {
    query.mockResolvedValueOnce({ rowCount: 1, rows: [{ '?column?': 1 }] });
    (execFile as unknown as jest.Mock).mockImplementation(
      (
        _command: unknown,
        _args: unknown,
        _options: unknown,
        callback: (error: Error, stdout: string, stderr: string) => void,
      ) => callback(new Error('seed failure'), '', 'seed failure'),
    );
    await expect(service.provision('school-1')).rejects.toThrow('seed failure');
    expect(query).not.toHaveBeenCalledWith(
      'DROP DATABASE IF EXISTS "school_one" WITH (FORCE)',
    );
  });

  it('rejects incomplete tenant database credentials before connecting', async () => {
    central.schools.findUniqueOrThrow.mockResolvedValue({
      id: 'school-1',
      db_name: 'school_one',
      db_user: null,
      db_password_encrypted: null,
    });
    await expect(service.provision('school-1')).rejects.toThrow(
      'Tenant database credentials are incomplete',
    );
    expect(Client).not.toHaveBeenCalled();
  });

  it('rejects malformed encrypted credentials', async () => {
    central.schools.findUniqueOrThrow.mockResolvedValue({
      id: 'school-1',
      db_name: 'school_one',
      db_user: 'tenant_user',
      db_password_encrypted: 'bad',
    });
    await expect(service.provision('school-1')).rejects.toThrow(
      'Invalid encrypted tenant password',
    );
    expect(Client).not.toHaveBeenCalled();
  });

  it('records rollback failure and preserves the original provisioning error', async () => {
    query.mockImplementation(async (sql: string) => {
      if (sql.startsWith('DROP DATABASE')) throw new Error('drop failed');
      return { rowCount: 0, rows: [] };
    });
    (execFile as unknown as jest.Mock).mockImplementation(
      (
        _command: unknown,
        _args: unknown,
        _options: unknown,
        callback: (error: Error, stdout: string, stderr: string) => void,
      ) => callback(new Error('push failed'), '', 'push failed'),
    );
    await expect(
      service.provision('school-1', {
        email: 'admin@example.com',
        fullName: 'Admin',
        password: 'pw',
      }),
    ).rejects.toThrow('push failed');
    expect(central.audit_logs_central.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          details_json: expect.objectContaining({
            databaseCreatedByAttempt: true,
            rollbackSucceeded: false,
          }),
        }),
      }),
    );
  });

  it('creates a tenant database and upserts its top administrator', async () => {
    const tenantDb = {
      $connect: jest.fn().mockResolvedValue(undefined),
      $disconnect: jest.fn().mockResolvedValue(undefined),
      users: {
        findUnique: jest.fn().mockResolvedValue(null),
        upsert: jest.fn().mockResolvedValue({
          id: 'admin-1',
          email: 'admin@example.com',
          full_name: 'Admin',
        }),
      },
      roles: { findUnique: jest.fn().mockResolvedValue({ id: 'role-admin' }) },
      user_roles: { upsert: jest.fn().mockResolvedValue({}) },
    };
    (PrismaClient as unknown as jest.Mock).mockImplementation(() => tenantDb);
    (execFile as unknown as jest.Mock).mockImplementation(
      (
        _command: unknown,
        _args: unknown,
        _options: unknown,
        callback: (error: Error | null, stdout: string, stderr: string) => void,
      ) => callback(null, '', ''),
    );
    await expect(
      service.provision('school-1', {
        email: 'ADMIN@example.com',
        fullName: 'Admin',
        password: 'admin-password',
      }),
    ).resolves.toEqual({ success: true, schoolId: 'school-1' });
    expect(query).toHaveBeenCalledWith('CREATE DATABASE "school_one"');
    expect(tenantDb.users.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { email: 'admin@example.com' },
        create: expect.objectContaining({ role: 'admin', status: 'active' }),
      }),
    );
    expect(tenantDb.user_roles.upsert).toHaveBeenCalled();
    expect(central.school_admins.create).toHaveBeenCalled();
    expect(central.schools.update).toHaveBeenCalledWith({
      where: { id: 'school-1' },
      data: { status: 'active' },
    });
    expect(tenantDb.$disconnect).toHaveBeenCalled();
  });

  it('reuses a pre-existing database and existing top administrator without resetting password', async () => {
    query.mockResolvedValue({ rowCount: 1, rows: [{ '?column?': 1 }] });
    const tenantDb = {
      $connect: jest.fn().mockResolvedValue(undefined),
      $disconnect: jest.fn().mockResolvedValue(undefined),
      users: {
        findUnique: jest.fn().mockResolvedValue({ id: 'admin-1' }),
        upsert: jest.fn().mockResolvedValue({
          id: 'admin-1',
          email: 'admin@example.com',
          full_name: 'Admin',
        }),
      },
      roles: { findUnique: jest.fn().mockResolvedValue({ id: 'role-admin' }) },
      user_roles: { upsert: jest.fn().mockResolvedValue({}) },
    };
    (PrismaClient as unknown as jest.Mock).mockImplementation(() => tenantDb);
    (execFile as unknown as jest.Mock).mockImplementation(
      (
        _command: unknown,
        _args: unknown,
        _options: unknown,
        callback: (error: Error | null, stdout: string, stderr: string) => void,
      ) => callback(null, '', ''),
    );
    central.school_admins.findFirst.mockResolvedValue({
      id: 'central-admin-1',
      email: 'admin@example.com',
      full_name: 'Admin',
    });
    await expect(service.provision('school-1')).resolves.toEqual({
      success: true,
      schoolId: 'school-1',
    });
    expect(query).not.toHaveBeenCalledWith('CREATE DATABASE "school_one"');
    expect(query).not.toHaveBeenCalledWith(
      'DROP DATABASE IF EXISTS "school_one" WITH (FORCE)',
    );
    expect(tenantDb.users.upsert.mock.calls[0][0].update).not.toHaveProperty(
      'password_hash',
    );
    expect(central.school_admins.update).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: 'central-admin-1' } }),
    );
  });

  it('fails safely when the tenant administrator role is missing', async () => {
    const tenantDb = {
      $connect: jest.fn().mockResolvedValue(undefined),
      $disconnect: jest.fn().mockResolvedValue(undefined),
      users: {
        findUnique: jest.fn().mockResolvedValue({ id: 'admin-1' }),
        upsert: jest.fn().mockResolvedValue({
          id: 'admin-1',
          email: 'admin@example.com',
          full_name: 'Admin',
        }),
      },
      roles: { findUnique: jest.fn().mockResolvedValue(null) },
      user_roles: { upsert: jest.fn() },
    };
    (PrismaClient as unknown as jest.Mock).mockImplementation(() => tenantDb);
    (execFile as unknown as jest.Mock).mockImplementation(
      (
        _command: unknown,
        _args: unknown,
        _options: unknown,
        callback: (error: Error | null, stdout: string, stderr: string) => void,
      ) => callback(null, '', ''),
    );
    central.school_admins.findFirst.mockResolvedValue({
      id: 'central-admin-1',
      email: 'admin@example.com',
      full_name: 'Admin',
    });
    await expect(service.provision('school-1')).rejects.toThrow(
      'Admin role is missing after RBAC seed',
    );
    expect(tenantDb.$disconnect).toHaveBeenCalled();
  });
});
