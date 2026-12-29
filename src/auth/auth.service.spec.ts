import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { BadRequestException, ConflictException, ForbiddenException, UnauthorizedException } from '@nestjs/common';
import { AuthService } from './auth.service';
import { PrismaService } from '../prisma/prisma.service';

describe('AuthService', () => {
  let service: AuthService;
  let prisma: {
    users: { findUnique: jest.Mock; update: jest.Mock; create: jest.Mock };
    sessions: { create: jest.Mock; findFirst: jest.Mock; updateMany: jest.Mock };
    oauth_links: { findFirst: jest.Mock };
  };
  let jwt: { signAsync: jest.Mock };
  let config: { getOrThrow: jest.Mock };

  beforeEach(() => {
    prisma = {
      users: { findUnique: jest.fn(), update: jest.fn(), create: jest.fn() },
      sessions: { create: jest.fn().mockResolvedValue({}), findFirst: jest.fn(), updateMany: jest.fn() },
      oauth_links: { findFirst: jest.fn() },
    };
    jwt = { signAsync: jest.fn().mockResolvedValue('access.jwt') };
    config = {
      getOrThrow: jest.fn((key: string) => ({
        JWT_SECRET: 'test-jwt-secret',
        TOTP_ENCRYPTION_KEY: Buffer.alloc(32, 7).toString('base64'),
      })[key]),
    };
    service = new AuthService(
      prisma as unknown as PrismaService,
      jwt as unknown as JwtService,
      config as unknown as ConfigService,
    );
  });

  it('rejects an unknown user', async () => {
    prisma.users.findUnique.mockResolvedValue(null);
    await expect(service.login({ email: 'a@b.com', password: 'password123' }, {}))
      .rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('rejects a suspended user', async () => {
    prisma.users.findUnique.mockResolvedValue({
      password_hash: 'hash', auth_provider: 'local', deleted_at: null,
      status: 'active', is_suspended: true,
    });
    await expect(service.login({ email: 'a@b.com', password: 'password123' }, {}))
      .rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('requires a second factor for enabled accounts', async () => {
    const argon2 = await import('argon2');
    const hash = await argon2.hash('password123');
    prisma.users.findUnique.mockResolvedValue({
      id: 'u1', email: 'a@b.com', role: 'teacher', password_hash: hash,
      auth_provider: 'local', deleted_at: null, status: 'active', is_suspended: false,
      two_factor_enabled: true, totp_secret: null,
    });
    await expect(service.login({ email: 'a@b.com', password: 'password123' }, {}))
      .rejects.toBeInstanceOf(ForbiddenException);
  });

  it('issues access and opaque refresh tokens and stores only the hash', async () => {
    const argon2 = await import('argon2');
    const hash = await argon2.hash('password123');
    prisma.users.findUnique.mockResolvedValue({
      id: 'u1', email: 'a@b.com', role: 'student', password_hash: hash,
      auth_provider: 'local', deleted_at: null, status: 'active', is_suspended: false,
      two_factor_enabled: false,
    });
    prisma.users.update.mockResolvedValue({});
    const result = await service.login({ email: 'a@b.com', password: 'password123' }, {});
    expect(result.accessToken).toBe('access.jwt');
    expect(result.refreshToken).toHaveLength(64);
    expect(prisma.sessions.create).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({
        user_id: 'u1',
        refresh_token_hash: expect.not.stringContaining(result.refreshToken),
      }),
    }));
  });

  it('revokes a refresh token on logout', async () => {
    prisma.sessions.updateMany.mockResolvedValue({ count: 1 });
    await expect(service.logout('a'.repeat(48))).resolves.toEqual({ success: true });
    expect(prisma.sessions.updateMany).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({ revoked_reason: 'logout' }),
    }));
  });

  it('rejects refresh when no active session exists', async () => {
    prisma.sessions.findFirst.mockResolvedValue(null);
    await expect(service.refresh('x'.repeat(48))).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('rejects a refresh token if atomic rotation loses a race', async () => {
    prisma.sessions.findFirst.mockResolvedValue({
      id: 's1', device_type: 'web', device_name: null,
      users: { id: 'u1', role: 'student', email: 'a@b.com', status: 'active', is_suspended: false, deleted_at: null },
    });
    prisma.sessions.updateMany.mockResolvedValue({ count: 0 });
    await expect(service.refresh('x'.repeat(48))).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('rejects an OAuth account linked to an unavailable user', async () => {
    prisma.oauth_links.findFirst.mockResolvedValue({
      users: { deleted_at: null, status: 'disabled', is_suspended: false },
    });
    await expect(service.oauthLogin('google', 'google-id', { email: 'a@b.com' }))
      .rejects.toBeInstanceOf(UnauthorizedException);
  });
});
