import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import * as argon2 from 'argon2';
import { UsersService } from './users.service';
import { PrismaService } from '../prisma/prisma.service';

describe('UsersService', () => {
  let service: UsersService;
  let prisma: {
    users: {
      findMany: jest.Mock;
      findFirst: jest.Mock;
      create: jest.Mock;
      update: jest.Mock;
    };
    roles: { findUnique: jest.Mock };
    user_roles: { upsert: jest.Mock; findMany: jest.Mock };
    $transaction: jest.Mock;
  };

  beforeEach(() => {
    prisma = {
      users: {
        findMany: jest.fn(),
        findFirst: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
      },
      roles: { findUnique: jest.fn().mockResolvedValue({ id: 'r1' }) },
      user_roles: { upsert: jest.fn(), findMany: jest.fn() },
      $transaction: jest.fn(async (fn) => fn(prisma)),
    };
    service = new UsersService(prisma as unknown as PrismaService);
  });

  it('uses a composite cursor and stable tie-break ordering', async () => {
    prisma.users.findMany.mockResolvedValue([
      { id: 'a', full_name: 'A' },
      { id: 'b', full_name: 'B' },
      { id: 'c', full_name: 'C' },
    ]);
    const result = await service.findAll({
      limit: 2,
      sort: 'full_name',
      order: 'asc',
      includeDeleted: false,
    } as never);
    expect(result.data).toHaveLength(2);
    expect(result.hasMore).toBe(true);
    expect(result.nextCursor).toBe(
      Buffer.from(JSON.stringify({ value: 'B', id: 'b' })).toString(
        'base64url',
      ),
    );
    expect(prisma.users.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        orderBy: [{ full_name: 'asc' }, { id: 'asc' }],
        take: 3,
      }),
    );
  });

  it('applies filters and descending created_at cursor, and returns no next cursor on the last page', async () => {
    const cursor = Buffer.from(
      JSON.stringify({ value: '2026-01-01T00:00:00.000Z', id: 'u1' }),
    ).toString('base64url');
    prisma.users.findMany.mockResolvedValue([
      { id: 'u2', created_at: new Date('2026-01-02T00:00:00.000Z') },
    ]);
    const result = await service.findAll({
      cursor,
      sort: 'created_at',
      order: 'desc',
      limit: 5,
      role: 'teacher',
      status: 'active',
      is_suspended: false,
      includeDeleted: true,
    } as never);
    expect(result.hasMore).toBe(false);
    expect(result.nextCursor).toBeNull();
    expect(prisma.users.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          role: 'teacher',
          status: 'active',
          is_suspended: false,
          OR: [
            { created_at: { lt: new Date('2026-01-01T00:00:00.000Z') } },
            {
              created_at: new Date('2026-01-01T00:00:00.000Z'),
              id: { lt: 'u1' },
            },
          ],
        }),
        orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
      }),
    );
    expect(prisma.users.findMany.mock.calls[0][0].where).not.toHaveProperty(
      'deleted_at',
    );
  });

  it('defaults to excluding deleted users and returns an empty page safely', async () => {
    prisma.users.findMany.mockResolvedValue([]);
    const result = await service.findAll({} as never);
    expect(result).toEqual({ data: [], nextCursor: null, hasMore: false });
    expect(prisma.users.findMany.mock.calls[0][0].where).toEqual({
      deleted_at: null,
    });
  });

  it('rejects malformed and inconsistent id cursors', async () => {
    await expect(
      service.findAll({ cursor: 'not-json', sort: 'id' } as never),
    ).rejects.toBeInstanceOf(BadRequestException);
    const inconsistent = Buffer.from(
      JSON.stringify({ value: 'other', id: 'u1' }),
    ).toString('base64url');
    await expect(
      service.findAll({ cursor: inconsistent, sort: 'id' } as never),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('creates a school user, hashes an optional password, and synchronizes the role', async () => {
    const hashSpy = jest
      .spyOn(argon2, 'hash')
      .mockResolvedValue('hashed-password');
    prisma.users.create.mockResolvedValue({ id: 'u1', role: 'student' });
    await service.create({
      email: 'A@EXAMPLE.COM',
      full_name: 'A',
      role: 'student',
      password: 'Secret123',
    });
    expect(hashSpy).toHaveBeenCalledWith('Secret123', {
      type: argon2.argon2id,
    });
    expect(prisma.users.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          email: 'a@example.com',
          role: 'student',
          password_hash: 'hashed-password',
        }),
      }),
    );
    expect(prisma.user_roles.upsert).toHaveBeenCalled();
    hashSpy.mockRestore();
  });

  it('creates a user without a password', async () => {
    prisma.users.create.mockResolvedValue({ id: 'u1' });
    await service.create({
      email: 'a@example.com',
      full_name: 'A',
      role: 'student',
    });
    expect(prisma.users.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          password_hash: null,
          preferred_language: 'ar',
        }),
      }),
    );
  });

  it('rejects unsupported roles and missing database roles', async () => {
    await expect(
      service.create({
        email: 'a@example.com',
        full_name: 'A',
        role: 'admin' as never,
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
    prisma.roles.findUnique.mockResolvedValue(null);
    prisma.users.create.mockResolvedValue({ id: 'u1' });
    await expect(
      service.create({
        email: 'a@example.com',
        full_name: 'A',
        role: 'student',
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('maps duplicate email errors during create to conflict', async () => {
    prisma.users.create.mockRejectedValue({ code: 'P2002' });
    await expect(
      service.create({
        email: 'a@example.com',
        full_name: 'A',
        role: 'student',
      }),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('returns not found for deleted or missing users', async () => {
    prisma.users.findFirst.mockResolvedValue(null);
    await expect(service.findOne('u1')).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('updates a user and rejects unsupported roles', async () => {
    prisma.users.update.mockResolvedValue({ id: 'u1' });
    await expect(
      service.update('u1', { full_name: 'Updated' }),
    ).resolves.toEqual({ id: 'u1' });
    await expect(
      service.update('u1', { role: 'admin' as never }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('maps missing and duplicate errors during update', async () => {
    prisma.users.update.mockRejectedValueOnce({ code: 'P2025' });
    await expect(
      service.update('u1', { full_name: 'A' }),
    ).rejects.toBeInstanceOf(NotFoundException);
    prisma.users.update.mockRejectedValueOnce({ code: 'P2002' });
    await expect(
      service.update('u1', { email: 'duplicate@example.com' }),
    ).rejects.toBeInstanceOf(ConflictException);
    prisma.users.update.mockRejectedValueOnce(new Error('unexpected'));
    await expect(service.update('u1', { full_name: 'A' })).rejects.toThrow(
      'unexpected',
    );
  });

  it('updates the current profile and maps missing records', async () => {
    prisma.users.update.mockResolvedValue({ id: 'u1' });
    await expect(service.updateMe('u1', { full_name: 'A' })).resolves.toEqual({
      id: 'u1',
    });
    prisma.users.update.mockRejectedValue({ code: 'P2025' });
    await expect(
      service.updateMe('u1', { phone: '123' }),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('soft deletes users and maps missing records', async () => {
    prisma.users.update.mockResolvedValue({ id: 'u1' });
    await expect(service.remove('u1')).resolves.toEqual({ success: true });
    expect(prisma.users.update).toHaveBeenCalledWith(
      expect.objectContaining({ data: { deleted_at: expect.any(Date) } }),
    );
    prisma.users.update.mockRejectedValue({ code: 'P2025' });
    await expect(service.remove('u1')).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('resolves permissions and handles suspension authorization', async () => {
    prisma.user_roles.findMany.mockResolvedValue([
      {
        roles: { role_permissions: [{ permissions: { code: 'users.view' } }] },
      },
    ]);
    await expect(service.hasPermission('u1', 'users.view')).resolves.toBe(true);
    await expect(service.hasPermission('u1', 'users.delete')).resolves.toBe(
      false,
    );
    expect(() => service.assertCanSuspend(undefined, false)).not.toThrow();
    expect(() => service.assertCanSuspend(true, true)).not.toThrow();
    expect(() => service.assertCanSuspend(false, false)).toThrow(
      ForbiddenException,
    );
  });
});
