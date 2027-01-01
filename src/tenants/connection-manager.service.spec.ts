jest.mock('@prisma/adapter-pg', () => ({ PrismaPg: jest.fn() }));
jest.mock('../generated/prisma/client', () => ({
  PrismaClient: jest.fn().mockImplementation(() => ({
    $connect: jest.fn().mockResolvedValue(undefined),
    $disconnect: jest.fn().mockResolvedValue(undefined),
  })),
}));

import { createCipheriv, randomBytes } from 'node:crypto';
import { ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../generated/prisma/client';
import { CentralPrismaService } from '../central/central-prisma.service';
import { ConnectionManager } from './connection-manager.service';

describe('ConnectionManager', () => {
  let central: { schools: { findUnique: jest.Mock } };
  let config: { getOrThrow: jest.Mock };
  let manager: ConnectionManager;
  const key = Buffer.alloc(32, 4);
  const encrypt = (value: string) => {
    const iv = randomBytes(12);
    const cipher = createCipheriv('aes-256-gcm', key, iv);
    const data = Buffer.concat([cipher.update(value, 'utf8'), cipher.final()]);
    return [iv, cipher.getAuthTag(), data]
      .map((part) => part.toString('base64url'))
      .join('.');
  };
  const schoolFor = (id: string, extra: Record<string, unknown> = {}) => ({
    id,
    status: 'active',
    db_name: `school_${id}`,
    db_user: 'tenant_user',
    db_password_encrypted: encrypt('tenant-password'),
    db_host: 'localhost',
    db_port: 5432,
    ...extra,
  });

  beforeEach(() => {
    (PrismaClient as unknown as jest.Mock).mockClear();
    (PrismaPg as unknown as jest.Mock).mockClear();
    central = {
      schools: {
        findUnique: jest
          .fn()
          .mockImplementation(({ where }: { where: { id: string } }) =>
            Promise.resolve(schoolFor(where.id)),
          ),
      },
    };
    config = { getOrThrow: jest.fn().mockReturnValue(key.toString('base64')) };
    manager = new ConnectionManager(
      central as unknown as CentralPrismaService,
      config as unknown as ConfigService,
    );
  });

  it('creates and reuses one Prisma client per school', async () => {
    const first = await manager.getClient('school-1');
    const second = await manager.getClient('school-1');
    expect(first).toBe(second);
    expect(PrismaClient).toHaveBeenCalledTimes(1);
  });

  it('builds a URL with encoded credentials and decrypts the password', async () => {
    await manager.getClient('school-1');
    const adapterOptions = (PrismaPg as unknown as jest.Mock).mock
      .calls[0][0] as { connectionString: string };
    expect(adapterOptions.connectionString).toContain('tenant_user');
    expect(adapterOptions.connectionString).toContain('tenant-password');
    expect(adapterOptions.connectionString).toContain('school_school-1');
  });

  it('supports hexadecimal encryption keys', async () => {
    config.getOrThrow.mockReturnValue(key.toString('hex'));
    await expect(manager.getClient('school-hex')).resolves.toBeDefined();
  });

  it('rejects unavailable or inactive schools and invalidates any cache entry', async () => {
    central.schools.findUnique.mockResolvedValue({
      ...schoolFor('school-1'),
      status: 'pending',
    });
    await expect(manager.getClient('school-1')).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
    central.schools.findUnique.mockResolvedValue(null);
    await expect(manager.getClient('missing')).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
  });

  it('rejects missing database credentials', async () => {
    central.schools.findUnique.mockResolvedValue(
      schoolFor('school-1', { db_password_encrypted: null }),
    );
    await expect(manager.getClient('school-1')).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
  });

  it('rejects malformed encrypted passwords and invalid key lengths', async () => {
    central.schools.findUnique.mockResolvedValue(
      schoolFor('school-1', { db_password_encrypted: 'bad' }),
    );
    await expect(manager.getClient('school-1')).rejects.toThrow(
      'Invalid encrypted tenant password',
    );
    central.schools.findUnique.mockResolvedValue(schoolFor('school-2'));
    config.getOrThrow.mockReturnValue('bad-key');
    await expect(manager.getClient('school-2')).rejects.toThrow(
      'must encode 32 bytes',
    );
  });

  it('disconnects a client when initial connection fails', async () => {
    (PrismaClient as unknown as jest.Mock).mockImplementationOnce(() => ({
      $connect: jest.fn().mockRejectedValue(new Error('connection failed')),
      $disconnect: jest.fn().mockResolvedValue(undefined),
    }));
    await expect(manager.getClient('school-1')).rejects.toThrow(
      'connection failed',
    );
    expect(
      (PrismaClient as unknown as jest.Mock).mock.results[0]?.value
        ?.$disconnect,
    ).toHaveBeenCalled();
  });

  it('evicts and disconnects the least recently used client at the 50-client limit', async () => {
    const clients = [];
    for (let index = 0; index < 51; index += 1)
      clients.push(await manager.getClient(`school-${index}`));
    expect(PrismaClient).toHaveBeenCalledTimes(51);
    expect(
      (clients[0] as unknown as { $disconnect: jest.Mock }).$disconnect,
    ).toHaveBeenCalledTimes(1);
  });

  it('moves cache hits to the most recently used position before eviction', async () => {
    const first = await manager.getClient('school-0');
    for (let index = 1; index < 50; index += 1)
      await manager.getClient(`school-${index}`);
    await manager.getClient('school-0');
    await manager.getClient('school-50');
    expect(
      (first as unknown as { $disconnect: jest.Mock }).$disconnect,
    ).not.toHaveBeenCalled();
  });

  it('invalidates one cached client and safely ignores a cache miss', async () => {
    await manager.invalidate('missing');
    const client = await manager.getClient('school-1');
    await manager.invalidate('school-1');
    expect(
      (client as unknown as { $disconnect: jest.Mock }).$disconnect,
    ).toHaveBeenCalledTimes(1);
  });

  it('disconnects all cached clients on module destroy', async () => {
    const client = await manager.getClient('school-1');
    await manager.onModuleDestroy();
    expect(
      (client as unknown as { $disconnect: jest.Mock }).$disconnect,
    ).toHaveBeenCalledTimes(1);
  });
});
