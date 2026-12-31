jest.mock('../generated/prisma/client', () => ({
  PrismaClient: jest.fn().mockImplementation(() => ({
    $connect: jest.fn().mockResolvedValue(undefined),
    $disconnect: jest.fn().mockResolvedValue(undefined),
  })),
}));

import { createCipheriv, randomBytes } from 'node:crypto';
import { ConfigService } from '@nestjs/config';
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
    return [iv, cipher.getAuthTag(), data].map((part) => part.toString('base64url')).join('.');
  };

  beforeEach(() => {
    (PrismaClient as unknown as jest.Mock).mockClear();
    central = {
      schools: {
        findUnique: jest.fn().mockImplementation(({ where }: { where: { id: string } }) => Promise.resolve({
          id: where.id, status: 'active', db_name: `school_${where.id}`,
          db_user: 'tenant_user', db_password_encrypted: encrypt('tenant-password'),
          db_host: 'localhost', db_port: 5432,
        })),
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

  it('evicts and disconnects the least recently used client at the 50-client limit', async () => {
    const clients = [];
    for (let index = 0; index < 51; index += 1) {
      clients.push(await manager.getClient(`school-${index}`));
    }
    expect(PrismaClient).toHaveBeenCalledTimes(51);
    expect((clients[0] as unknown as { $disconnect: jest.Mock }).$disconnect).toHaveBeenCalledTimes(1);
  });

  it('disconnects all cached clients on module destroy', async () => {
    const client = await manager.getClient('school-1');
    await manager.onModuleDestroy();
    expect((client as unknown as { $disconnect: jest.Mock }).$disconnect).toHaveBeenCalledTimes(1);
  });
});
