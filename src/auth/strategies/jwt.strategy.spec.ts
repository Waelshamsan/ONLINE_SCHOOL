import { ConfigService } from '@nestjs/config';
import { UnauthorizedException } from '@nestjs/common';
import { JwtStrategy } from './jwt.strategy';
import { CentralPrismaService } from '../../central/central-prisma.service';

describe('JwtStrategy', () => {
  const prisma = { users: { findUnique: jest.fn() } };
  const central = { developers: { findUnique: jest.fn() } };
  const connections = { getClient: jest.fn().mockResolvedValue(prisma) };
  const config = { getOrThrow: jest.fn().mockReturnValue('secret') };
  let strategy: JwtStrategy;

  beforeEach(() => {
    prisma.users.findUnique.mockReset();
    central.developers.findUnique.mockReset();
    connections.getClient.mockClear();
    strategy = new JwtStrategy(
      config as unknown as ConfigService,
      connections as never,
      central as unknown as CentralPrismaService,
    );
  });

  it.each(['2fa_setup', 'developer_2fa_setup'])(
    'rejects setup-token scope %s',
    async (scope) => {
      await expect(
        strategy.validate({
          sub: 'u1',
          role: 'admin',
          email: 'a@b.com',
          school_id: 'school-1',
          scope,
        }),
      ).rejects.toThrow('Invalid token scope');
    },
  );

  it('returns a minimal authenticated principal for an active school user', async () => {
    prisma.users.findUnique.mockResolvedValue({
      id: 'u1',
      role: 'teacher',
      email: 'a@b.com',
      deleted_at: null,
      status: 'active',
      is_suspended: false,
    });
    await expect(
      strategy.validate({
        sub: 'u1',
        role: 'stale',
        email: 'stale',
        school_id: 'school-1',
      }),
    ).resolves.toEqual({
      id: 'u1',
      role: 'teacher',
      email: 'a@b.com',
      school_id: 'school-1',
    });
  });

  it('rejects school tokens without school_id', async () => {
    await expect(
      strategy.validate({ sub: 'u1', role: 'teacher', email: 'a@b.com' }),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('loads a developer identity from the central database', async () => {
    central.developers.findUnique.mockResolvedValue({
      id: 'd1',
      email: 'dev@example.com',
      status: 'active',
    });
    await expect(
      strategy.validate({
        sub: 'd1',
        role: 'developer',
        email: 'dev@example.com',
        school_id: null,
      }),
    ).resolves.toEqual({
      id: 'd1',
      role: 'developer',
      email: 'dev@example.com',
    });
    expect(prisma.users.findUnique).not.toHaveBeenCalled();
  });

  it('rejects a developer token if its central account is unavailable', async () => {
    central.developers.findUnique.mockResolvedValue(null);
    await expect(
      strategy.validate({
        sub: 'd1',
        role: 'developer',
        email: 'dev@example.com',
        school_id: null,
      }),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it.each([
    null,
    { id: 'u1', deleted_at: new Date(), status: 'active', is_suspended: false },
    { id: 'u1', deleted_at: null, status: 'disabled', is_suspended: false },
    { id: 'u1', deleted_at: null, status: 'active', is_suspended: true },
  ])('rejects unavailable school accounts', async (user) => {
    prisma.users.findUnique.mockResolvedValue(user);
    await expect(
      strategy.validate({
        sub: 'u1',
        role: 'teacher',
        email: 'a@b.com',
        school_id: 'school-1',
      }),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });
});
