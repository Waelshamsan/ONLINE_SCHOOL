jest.mock('node:child_process', () => ({ spawnSync: jest.fn() }));
jest.mock('pg', () => ({
  Client: jest.fn().mockImplementation(() => ({
    connect: jest.fn().mockResolvedValue(undefined),
    query: jest.fn(),
    end: jest.fn().mockResolvedValue(undefined),
  })),
}));
jest.mock('../generated/prisma/client', () => ({ PrismaClient: jest.fn() }));

import { spawnSync } from 'node:child_process';
import { createCipheriv, randomBytes } from 'node:crypto';
import { Client } from 'pg';
import { ConfigService } from '@nestjs/config';
import { CentralPrismaService } from '../central/central-prisma.service';
import { ConnectionManager } from './connection-manager.service';
import { TenantProvisioningService } from './tenant-provisioning.service';

describe('TenantProvisioningService', () => {
  let central: any;
  let connections: any;
  let config: any;
  let service: TenantProvisioningService;
  let query: jest.Mock;

  const encryptedPassword = () => {
    const key = Buffer.alloc(32, 1);
    const iv = randomBytes(12);
    const cipher = createCipheriv('aes-256-gcm', key, iv);
    const data = Buffer.concat([cipher.update('tenant-password', 'utf8'), cipher.final()]);
    return [iv, cipher.getAuthTag(), data].map((part) => part.toString('base64url')).join('.');
  };

  beforeEach(() => {
    query = jest.fn().mockResolvedValue({ rowCount: 0, rows: [] });
    (Client as unknown as jest.Mock).mockImplementation(() => ({
      connect: jest.fn().mockResolvedValue(undefined),
      query,
      end: jest.fn().mockResolvedValue(undefined),
    }));
    (spawnSync as unknown as jest.Mock).mockReset();
    central = {
      schools: {
        findUniqueOrThrow: jest.fn().mockResolvedValue({
          id: 'school-1', db_name: 'school_one', db_user: 'tenant_user',
          db_password_encrypted: encryptedPassword(),
          db_host: 'localhost', db_port: 5432,
        }),
        update: jest.fn().mockResolvedValue({}),
      },
      school_admins: { findFirst: jest.fn().mockResolvedValue(null) },
      audit_logs_central: { create: jest.fn().mockResolvedValue({}) },
    };
    connections = { invalidate: jest.fn().mockResolvedValue(undefined) };
    config = {
      getOrThrow: jest.fn((key: string) => key === 'CENTRAL_DATABASE_URL'
        ? 'postgresql://central:secret@localhost:5432/school_central_db'
        : Buffer.alloc(32, 1).toString('base64')),
    };
    service = new TenantProvisioningService(
      central as unknown as CentralPrismaService,
      config as unknown as ConfigService,
      connections as unknown as ConnectionManager,
    );
  });

  it('rolls back only the database created by the failed attempt', async () => {
    (spawnSync as unknown as jest.Mock).mockReturnValue({ status: 1, stderr: 'forced db push failure', stdout: '' });
    await expect(service.provision('school-1', {
      email: 'admin@example.com', fullName: 'Admin', password: 'admin-password',
    })).rejects.toThrow('forced db push failure');
    expect(query).toHaveBeenCalledWith('SELECT 1 FROM pg_database WHERE datname = $1', ['school_one']);
    expect(query).toHaveBeenCalledWith('DROP DATABASE IF EXISTS "school_one" WITH (FORCE)');
    expect(central.schools.update).toHaveBeenCalledWith({
      where: { id: 'school-1' }, data: { status: 'failed' },
    });
    expect(central.audit_logs_central.create).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({ action: 'tenant.provision_failed', entity_id: 'school-1' }),
    }));
  });

  it('preserves a database that existed before the failed attempt', async () => {
    query.mockResolvedValueOnce({ rowCount: 1, rows: [{ '?column?': 1 }] });
    (spawnSync as unknown as jest.Mock).mockReturnValue({ status: 1, stderr: 'seed failure', stdout: '' });
    await expect(service.provision('school-1')).rejects.toThrow('seed failure');
    expect(query).not.toHaveBeenCalledWith('DROP DATABASE IF EXISTS "school_one" WITH (FORCE)');
  });
});
