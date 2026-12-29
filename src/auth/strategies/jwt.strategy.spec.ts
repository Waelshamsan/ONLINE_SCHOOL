import { ConfigService } from '@nestjs/config';
import { UnauthorizedException } from '@nestjs/common';
import { JwtStrategy } from './jwt.strategy';
import { PrismaService } from '../../prisma/prisma.service';

describe('JwtStrategy', () => {
  const prisma = { users: { findUnique: jest.fn() } };
  let strategy: JwtStrategy;

  beforeEach(() => {
    prisma.users.findUnique.mockReset();
    strategy = new JwtStrategy(
      {
        getOrThrow: jest.fn().mockReturnValue('secret'),
      } as unknown as ConfigService,
      prisma as unknown as PrismaService,
    );
  });

  it('returns a minimal authenticated principal for an active user', async () => {
    prisma.users.findUnique.mockResolvedValue({
      id: 'u1',
      role: 'teacher',
      email: 'a@b.com',
      deleted_at: null,
      status: 'active',
      is_suspended: false,
    });
    await expect(
      strategy.validate({ sub: 'u1', role: 'stale', email: 'stale' }),
    ).resolves.toEqual({ id: 'u1', role: 'teacher', email: 'a@b.com' });
  });

  it.each([
    null,
    { id: 'u1', deleted_at: new Date(), status: 'active', is_suspended: false },
    { id: 'u1', deleted_at: null, status: 'disabled', is_suspended: false },
    { id: 'u1', deleted_at: null, status: 'active', is_suspended: true },
  ])('rejects unavailable accounts', async (user) => {
    prisma.users.findUnique.mockResolvedValue(user);
    await expect(
      strategy.validate({ sub: 'u1', role: 'teacher', email: 'a@b.com' }),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });
});
