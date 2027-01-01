jest.mock('qrcode', () => ({
  __esModule: true,
  default: {
    toDataURL: jest
      .fn()
      .mockResolvedValue('data:image/png;base64,mocked-qr-code'),
  },
}));

import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  UnauthorizedException,
} from '@nestjs/common';
import { createCipheriv, createHash, randomBytes } from 'node:crypto';
import { authenticator } from 'otplib';
import * as argon2 from 'argon2';
import { AuthService } from './auth.service';
import { PrismaService } from '../prisma/prisma.service';

describe('AuthService', () => {
  let service: AuthService;
  let prisma: {
    users: { findUnique: jest.Mock; update: jest.Mock; create: jest.Mock };
    sessions: {
      create: jest.Mock;
      findFirst: jest.Mock;
      updateMany: jest.Mock;
    };
    oauth_links: { findFirst: jest.Mock };
  };
  let jwt: { signAsync: jest.Mock; decode: jest.Mock; verifyAsync: jest.Mock };
  let config: { getOrThrow: jest.Mock };
  let connections: { getClient: jest.Mock };
  let passwordHash: string;
  const encryptionKey = Buffer.alloc(32, 7);
  const hash = (value: string) =>
    createHash('sha256').update(value).digest('hex');
  const encryptedSecret = (secret: string) => {
    const iv = randomBytes(12);
    const cipher = createCipheriv('aes-256-gcm', encryptionKey, iv);
    const data = Buffer.concat([cipher.update(secret, 'utf8'), cipher.final()]);
    return [iv, cipher.getAuthTag(), data]
      .map((part) => part.toString('base64url'))
      .join('.');
  };
  const localUser = (overrides: Record<string, unknown> = {}) => ({
    id: 'u1',
    email: 'a@b.com',
    role: 'student',
    password_hash: passwordHash,
    auth_provider: 'local',
    deleted_at: null,
    status: 'active',
    is_suspended: false,
    two_factor_enabled: false,
    totp_secret: null,
    backup_codes: [],
    full_name: 'Test User',
    preferred_language: 'en',
    ...overrides,
  });

  beforeAll(async () => {
    passwordHash = await argon2.hash('password123');
  });

  beforeEach(() => {
    prisma = {
      users: {
        findUnique: jest.fn(),
        update: jest.fn().mockResolvedValue({}),
        create: jest.fn(),
      },
      sessions: {
        create: jest.fn().mockResolvedValue({}),
        findFirst: jest.fn(),
        updateMany: jest.fn(),
      },
      oauth_links: { findFirst: jest.fn() },
    };
    jwt = {
      signAsync: jest.fn((_payload: unknown, options: { expiresIn?: string }) =>
        Promise.resolve(
          options.expiresIn === '15m'
            ? 'access.jwt'
            : options.expiresIn === '10m'
              ? 'setup.jwt'
              : 'refresh.jwt',
        ),
      ),
      decode: jest
        .fn()
        .mockReturnValue({ exp: Math.floor(Date.now() / 1000) + 7 * 86400 }),
      verifyAsync: jest.fn().mockResolvedValue({
        sub: 'u1',
        school_id: 'school-1',
        jti: 'test-jti',
      }),
    };
    config = {
      getOrThrow: jest.fn(
        (key: string) =>
          ({
            JWT_SECRET: 'test-jwt-secret',
            JWT_REFRESH_SECRET: 'test-refresh-secret',
            TOTP_ENCRYPTION_KEY: encryptionKey.toString('base64'),
          })[key],
      ),
    };
    connections = { getClient: jest.fn().mockResolvedValue(prisma) };
    service = new AuthService(
      prisma as unknown as PrismaService,
      jwt as unknown as JwtService,
      config as unknown as ConfigService,
      connections as never,
    );
  });

  it('embeds school_id and jti in the signed refresh JWT', async () => {
    prisma.users.findUnique.mockResolvedValue(localUser());
    const connections = { getClient: jest.fn().mockResolvedValue(prisma) };
    const tenantAuth = new AuthService(
      prisma as unknown as PrismaService,
      jwt as unknown as JwtService,
      config as unknown as ConfigService,
      connections as never,
    );
    await tenantAuth.login(
      { email: 'a@b.com', password: 'password123' },
      { tenant: { school_id: 'school-1', db_name: 'school_one' } },
    );
    expect(jwt.signAsync).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({ sub: 'u1', school_id: 'school-1' }),
      expect.objectContaining({ secret: 'test-jwt-secret', expiresIn: '15m' }),
    );
    expect(jwt.signAsync).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({
        sub: 'u1',
        school_id: 'school-1',
        jti: expect.any(String),
      }),
      expect.objectContaining({
        secret: 'test-refresh-secret',
        expiresIn: '7d',
      }),
    );
    expect(connections.getClient).toHaveBeenCalledWith('school-1');
  });

  it('rejects an unknown user', async () => {
    prisma.users.findUnique.mockResolvedValue(null);
    await expect(
      service.login({ email: 'a@b.com', password: 'password123' }, {}),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it.each([
    ['missing password hash', { password_hash: null }],
    ['non-local provider', { auth_provider: 'google' }],
    ['deleted account', { deleted_at: new Date() }],
    ['inactive account', { status: 'disabled' }],
    ['suspended account', { is_suspended: true }],
  ])('rejects login for %s', async (_label, overrides) => {
    prisma.users.findUnique.mockResolvedValue(localUser(overrides));
    await expect(
      service.login({ email: 'a@b.com', password: 'password123' }, {}),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('normalizes the email before lookup and rejects an incorrect password', async () => {
    prisma.users.findUnique.mockResolvedValue(localUser());
    await expect(
      service.login({ email: 'A@B.COM', password: 'wrong-password' }, {}),
    ).rejects.toBeInstanceOf(UnauthorizedException);
    expect(prisma.users.findUnique).toHaveBeenCalledWith({
      where: { email: 'a@b.com' },
    });
  });

  it('requests a second factor for enabled accounts', async () => {
    prisma.users.findUnique.mockResolvedValue(
      localUser({ two_factor_enabled: true }),
    );
    await expect(
      service.login({ email: 'a@b.com', password: 'password123' }, {}),
    ).resolves.toEqual({ requires2fa: true });
  });

  it('issues a tenant-scoped setup token for an admin without 2FA', async () => {
    prisma.users.findUnique.mockResolvedValue(localUser({ role: 'admin' }));
    await expect(
      service.login(
        { email: 'a@b.com', password: 'password123' },
        { tenant: { school_id: 'school-1', db_name: 'school_one' } },
      ),
    ).resolves.toEqual({
      requires2faSetup: true,
      setupToken: 'setup.jwt',
    });
    expect(jwt.signAsync).toHaveBeenCalledWith(
      { sub: 'u1', scope: '2fa_setup', school_id: 'school-1' },
      expect.objectContaining({
        secret: 'test-jwt-secret',
        expiresIn: '10m',
      }),
    );
    expect(prisma.sessions.create).not.toHaveBeenCalled();
  });

  it('rejects mandatory-role enrollment when tenant identity is missing', async () => {
    prisma.users.findUnique.mockResolvedValue(localUser({ role: 'admin' }));
    await expect(
      service.login({ email: 'a@b.com', password: 'password123' }, {}),
    ).rejects.toThrow('School identity is missing');
  });

  it('rejects enabled 2FA when no encrypted secret is configured', async () => {
    prisma.users.findUnique.mockResolvedValue(
      localUser({ two_factor_enabled: true, totp_secret: null }),
    );
    await expect(
      service.login(
        {
          email: 'a@b.com',
          password: 'password123',
          twoFactorCode: '123456',
        },
        {},
      ),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('accepts a valid TOTP and creates a session with a hashed refresh token', async () => {
    const secret = authenticator.generateSecret();
    prisma.users.findUnique.mockResolvedValue(
      localUser({
        two_factor_enabled: true,
        totp_secret: encryptedSecret(secret),
      }),
    );
    const result = await service.login(
      {
        email: 'a@b.com',
        password: 'password123',
        twoFactorCode: authenticator.generate(secret),
        deviceType: 'x'.repeat(30),
        deviceName: 'n'.repeat(120),
      },
      { ip: '127.0.0.1', userAgent: 'jest' },
    );
    if (!('accessToken' in result) || !('refreshToken' in result)) {
      throw new Error('Expected login to return access and refresh tokens');
    }
    expect(result.accessToken).toBe('access.jwt');
    expect(result.refreshToken).toBe('refresh.jwt');
    expect(prisma.users.update).toHaveBeenCalled();
    const data = prisma.sessions.create.mock.calls[0][0].data;
    expect(data.refresh_token_hash).toBe(hash(result.refreshToken));
    expect(data.refresh_token_hash).not.toBe(result.refreshToken);
    expect(data.device_type).toHaveLength(20);
    expect(data.device_name).toHaveLength(100);
  });

  it('consumes a one-time backup code when the stored TOTP ciphertext is malformed', async () => {
    const backup = 'backup-code-once';
    prisma.users.findUnique.mockResolvedValue(
      localUser({
        two_factor_enabled: true,
        totp_secret: 'malformed',
        backup_codes: [hash(backup)],
      }),
    );
    await expect(
      service.login(
        {
          email: 'a@b.com',
          password: 'password123',
          twoFactorCode: backup,
        },
        {},
      ),
    ).resolves.toMatchObject({ accessToken: 'access.jwt' });
    expect(prisma.users.update).toHaveBeenCalledWith({
      where: { id: 'u1' },
      data: { backup_codes: [] },
    });
  });

  it('rejects an invalid TOTP and backup code', async () => {
    const secret = authenticator.generateSecret();
    prisma.users.findUnique.mockResolvedValue(
      localUser({
        two_factor_enabled: true,
        totp_secret: encryptedSecret(secret),
        backup_codes: [],
      }),
    );
    await expect(
      service.login(
        {
          email: 'a@b.com',
          password: 'password123',
          twoFactorCode: '000000',
        },
        {},
      ),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('revokes a refresh token on logout even when no session matches', async () => {
    prisma.sessions.updateMany.mockResolvedValue({ count: 0 });
    await expect(service.logout('a'.repeat(48))).resolves.toEqual({
      success: true,
    });
    expect(prisma.sessions.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ revoked_reason: 'logout' }),
      }),
    );
  });

  it('rejects refresh when no active session exists', async () => {
    prisma.sessions.findFirst.mockResolvedValue(null);
    await expect(service.refresh('x'.repeat(48))).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });

  it.each([
    ['deleted', { deleted_at: new Date() }],
    ['inactive', { status: 'disabled' }],
    ['suspended', { is_suspended: true }],
  ])('rejects refresh for a %s user', async (_label, overrides) => {
    prisma.sessions.findFirst.mockResolvedValue({
      id: 's1',
      device_type: 'web',
      users: localUser(overrides),
    });
    await expect(service.refresh('x'.repeat(48))).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });

  it('rejects a refresh token if atomic rotation loses a race', async () => {
    prisma.sessions.findFirst.mockResolvedValue({
      id: 's1',
      device_type: 'web',
      device_name: null,
      users: localUser(),
    });
    prisma.sessions.updateMany.mockResolvedValue({ count: 0 });
    await expect(service.refresh('x'.repeat(48))).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });

  it('rotates an active refresh token and creates a replacement session', async () => {
    prisma.sessions.findFirst.mockResolvedValue({
      id: 's1',
      device_type: 'mobile',
      device_name: 'Phone',
      users: localUser(),
    });
    prisma.sessions.updateMany.mockResolvedValue({ count: 1 });
    await expect(service.refresh('x'.repeat(48))).resolves.toMatchObject({
      accessToken: 'access.jwt',
    });
    expect(prisma.sessions.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          user_id: 'u1',
          device_type: 'mobile',
          device_name: 'Phone',
        }),
      }),
    );
  });

  it('rejects setup when the user does not exist', async () => {
    prisma.users.findUnique.mockResolvedValue(null);
    await expect(service.setupTwoFactor('missing')).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });

  it('creates an encrypted TOTP secret and QR code during setup', async () => {
    prisma.users.findUnique.mockResolvedValue(localUser());
    const result = await service.setupTwoFactor('u1');
    expect(result.secret).toBeTruthy();
    expect(result.qrCodeDataUrl).toMatch(/^data:image/);
    expect(result.otpauthUri).toContain('otpauth://totp/');
    const stored = prisma.users.update.mock.calls[0][0].data.totp_secret;
    expect(stored.split('.')).toHaveLength(3);
    expect(prisma.users.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ two_factor_enabled: false }),
      }),
    );
  });

  it('rejects verification before setup', async () => {
    prisma.users.findUnique.mockResolvedValue(localUser());
    await expect(
      service.verifyTwoFactor('u1', '123456'),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('rejects an invalid verification code', async () => {
    prisma.users.findUnique.mockResolvedValue(
      localUser({
        totp_secret: encryptedSecret(authenticator.generateSecret()),
      }),
    );
    await expect(
      service.verifyTwoFactor('u1', '000000'),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('enables 2FA and returns one-time backup codes after valid verification', async () => {
    const secret = authenticator.generateSecret();
    prisma.users.findUnique.mockResolvedValue(
      localUser({ totp_secret: encryptedSecret(secret) }),
    );
    const result = await service.verifyTwoFactor(
      'u1',
      authenticator.generate(secret),
    );
    expect(result.enabled).toBe(true);
    expect(result.backupCodes).toHaveLength(10);
    expect(prisma.users.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          two_factor_enabled: true,
          backup_codes: expect.arrayContaining([expect.any(String)]),
        }),
      }),
    );
  });

  it('issues access and refresh tokens after setup-token verification', async () => {
    const secret = authenticator.generateSecret();
    prisma.users.findUnique.mockResolvedValue(
      localUser({ role: 'admin', totp_secret: encryptedSecret(secret) }),
    );
    const result = await service.verifyTwoFactor(
      'u1',
      authenticator.generate(secret),
      'school-1',
      true,
    );
    expect(result).toMatchObject({
      enabled: true,
      accessToken: 'access.jwt',
      refreshToken: 'refresh.jwt',
    });
    expect(prisma.sessions.create).toHaveBeenCalled();
  });

  it('rejects me for a missing or deleted account', async () => {
    prisma.users.findUnique
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(localUser({ deleted_at: new Date() }));
    await expect(service.me('u1')).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
    await expect(service.me('u1')).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });

  it('returns the safe current-user profile', async () => {
    prisma.users.findUnique.mockResolvedValue(
      localUser({ two_factor_enabled: true }),
    );
    await expect(service.me('u1')).resolves.toEqual({
      id: 'u1',
      fullName: 'Test User',
      email: 'a@b.com',
      role: 'student',
      preferredLanguage: 'en',
      twoFactorEnabled: true,
    });
  });

  it('rejects an OAuth account linked to an unavailable user', async () => {
    prisma.oauth_links.findFirst.mockResolvedValue({
      users: { deleted_at: null, status: 'disabled', is_suspended: false },
    });
    await expect(
      service.oauthLogin('google', 'google-id', { email: 'a@b.com' }),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('requires mandatory-role 2FA enrollment for an existing OAuth link', async () => {
    prisma.oauth_links.findFirst.mockResolvedValue({
      users: { ...localUser({ role: 'admin' }), two_factor_enabled: false },
    });
    await expect(
      service.oauthLogin('google', 'google-id', { email: 'a@b.com' }),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('issues tokens for an existing active OAuth link', async () => {
    prisma.oauth_links.findFirst.mockResolvedValue({
      users: localUser({ auth_provider: 'google' }),
    });
    await expect(
      service.oauthLogin('google', 'google-id', {}),
    ).resolves.toMatchObject({
      accessToken: 'access.jwt',
    });
  });

  it('rejects OAuth when the provider supplies no email', async () => {
    prisma.oauth_links.findFirst.mockResolvedValue(null);
    await expect(
      service.oauthLogin('apple', 'apple-id', {}),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('prevents implicit OAuth linking to an existing email account', async () => {
    prisma.oauth_links.findFirst.mockResolvedValue(null);
    prisma.users.findUnique.mockResolvedValue(localUser());
    await expect(
      service.oauthLogin('google', 'google-id', { email: 'A@B.COM' }),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('creates a new OAuth student and issues tokens', async () => {
    prisma.oauth_links.findFirst.mockResolvedValue(null);
    prisma.users.findUnique.mockResolvedValue(null);
    prisma.users.create.mockResolvedValue({
      id: 'oauth-user',
      role: 'student',
      email: 'new@example.com',
    });
    await expect(
      service.oauthLogin('apple', 'apple-id', {
        email: 'NEW@example.com',
        fullName: 'New User',
      }),
    ).resolves.toMatchObject({ accessToken: 'access.jwt' });
    expect(prisma.users.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          email: 'new@example.com',
          full_name: 'New User',
          auth_provider: 'apple',
          password_hash: null,
          role: 'student',
        }),
      }),
    );
  });

  it('uses the email as the fallback OAuth display name', async () => {
    prisma.oauth_links.findFirst.mockResolvedValue(null);
    prisma.users.findUnique.mockResolvedValue(null);
    prisma.users.create.mockResolvedValue({
      id: 'oauth-user',
      role: 'student',
      email: 'new@example.com',
    });
    await service.oauthLogin('google', 'google-id', {
      email: 'new@example.com',
    });
    expect(prisma.users.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ full_name: 'new@example.com' }),
      }),
    );
  });

  it('rejects a malformed encryption key length', async () => {
    prisma.users.findUnique.mockResolvedValue(
      localUser({ totp_secret: 'x.y.z' }),
    );
    config.getOrThrow.mockImplementation((key: string) =>
      key === 'TOTP_ENCRYPTION_KEY' ? 'short' : 'jwt',
    );
    await expect(service.verifyTwoFactor('u1', '123456')).rejects.toThrow(
      'TOTP_ENCRYPTION_KEY must encode exactly 32 bytes',
    );
  });
});
