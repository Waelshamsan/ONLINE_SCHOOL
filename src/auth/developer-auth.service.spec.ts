import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { ForbiddenException, UnauthorizedException } from '@nestjs/common';
import { createCipheriv, createHash, randomBytes } from 'node:crypto';
import * as argon2 from 'argon2';
import { authenticator } from 'otplib';
import { DeveloperAuthService } from './developer-auth.service';
import { CentralPrismaService } from '../central/central-prisma.service';

describe('DeveloperAuthService', () => {
  const key = Buffer.alloc(32, 9);
  const hash = (value: string) =>
    createHash('sha256').update(value).digest('hex');
  let service: DeveloperAuthService;
  let central: {
    developers: { findUnique: jest.Mock; update: jest.Mock };
    developer_sessions: {
      create: jest.Mock;
      findFirst: jest.Mock;
      updateMany: jest.Mock;
    };
  };
  let jwt: { signAsync: jest.Mock; decode: jest.Mock; verifyAsync: jest.Mock };
  let config: { getOrThrow: jest.Mock };
  let passwordHash: string;
  const encrypted = (secret: string) => {
    const iv = randomBytes(12);
    const cipher = createCipheriv('aes-256-gcm', key, iv);
    const data = Buffer.concat([cipher.update(secret, 'utf8'), cipher.final()]);
    return [iv, cipher.getAuthTag(), data]
      .map((part) => part.toString('base64url'))
      .join('.');
  };

  beforeAll(async () => {
    passwordHash = await argon2.hash('developer-password');
  });
  beforeEach(() => {
    central = {
      developers: {
        findUnique: jest.fn(),
        update: jest.fn().mockResolvedValue({}),
      },
      developer_sessions: {
        create: jest.fn().mockResolvedValue({}),
        findFirst: jest.fn(),
        updateMany: jest.fn(),
      },
    };
    jwt = {
      signAsync: jest.fn((_payload: unknown, options: { expiresIn?: string }) =>
        Promise.resolve(
          options.expiresIn === '15m'
            ? 'developer-access'
            : 'developer-refresh',
        ),
      ),
      decode: jest
        .fn()
        .mockReturnValue({ exp: Math.floor(Date.now() / 1000) + 7 * 86400 }),
      verifyAsync: jest
        .fn()
        .mockResolvedValue({ sub: 'd1', role: 'developer', jti: 'jti-1' }),
    };
    config = {
      getOrThrow: jest.fn(
        (name: string) =>
          ({
            JWT_SECRET: 'access-secret',
            JWT_REFRESH_SECRET: 'refresh-secret',
            TOTP_ENCRYPTION_KEY: key.toString('base64'),
          })[name],
      ),
    };
    service = new DeveloperAuthService(
      central as unknown as CentralPrismaService,
      jwt as unknown as JwtService,
      config as unknown as ConfigService,
    );
  });

  it('requires an active developer and valid credentials', async () => {
    central.developers.findUnique.mockResolvedValue(null);
    await expect(
      service.login({
        email: 'dev@example.com',
        password: 'developer-password',
      }),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('requires mandatory developer 2FA enrollment', async () => {
    central.developers.findUnique.mockResolvedValue({
      id: 'd1',
      email: 'dev@example.com',
      password_hash: passwordHash,
      status: 'active',
      two_factor_enabled: false,
      totp_secret: null,
    });
    await expect(
      service.login({
        email: 'dev@example.com',
        password: 'developer-password',
      }),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('issues access and refresh JWTs and stores only the refresh hash', async () => {
    const secret = authenticator.generateSecret();
    central.developers.findUnique.mockResolvedValue({
      id: 'd1',
      email: 'dev@example.com',
      password_hash: passwordHash,
      status: 'active',
      two_factor_enabled: true,
      totp_secret: encrypted(secret),
      backup_codes: [],
    });
    const result = await service.login(
      {
        email: 'dev@example.com',
        password: 'developer-password',
        twoFactorCode: authenticator.generate(secret),
      },
      { ip: '127.0.0.1', userAgent: 'jest' },
    );
    expect(result).toEqual({
      accessToken: 'developer-access',
      refreshToken: 'developer-refresh',
      expiresIn: 900,
    });
    expect(central.developer_sessions.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          developer_id: 'd1',
          refresh_token_hash: hash('developer-refresh'),
          user_agent: 'jest',
        }),
      }),
    );
  });

  it('rotates a valid developer refresh token and rejects reuse', async () => {
    central.developer_sessions.findFirst.mockResolvedValue({
      id: 'session-1',
      developers: { id: 'd1', email: 'dev@example.com', status: 'active' },
    });
    central.developer_sessions.updateMany.mockResolvedValue({ count: 1 });
    await expect(service.refresh('old-refresh')).resolves.toMatchObject({
      accessToken: 'developer-access',
    });
    expect(central.developer_sessions.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ revoked_reason: 'rotated' }),
      }),
    );
    central.developer_sessions.updateMany.mockResolvedValue({ count: 0 });
    await expect(service.refresh('old-refresh')).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });

  it('rejects a refresh JWT with an invalid role or missing claims', async () => {
    jwt.verifyAsync.mockResolvedValueOnce({
      sub: 'd1',
      role: 'student',
      jti: 'j1',
    });
    await expect(service.refresh('bad-role')).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
    jwt.verifyAsync.mockResolvedValueOnce({ sub: 'd1', role: 'developer' });
    await expect(service.refresh('missing-jti')).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });

  it('rejects refresh when the stored session is missing or developer is inactive', async () => {
    central.developer_sessions.findFirst.mockResolvedValueOnce(null);
    await expect(service.refresh('no-session')).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
    central.developer_sessions.findFirst.mockResolvedValueOnce({
      id: 'session-2',
      developers: { id: 'd1', email: 'dev@example.com', status: 'suspended' },
    });
    await expect(service.refresh('inactive-developer')).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });

  it('rejects a concurrent refresh when the session was already rotated', async () => {
    central.developer_sessions.findFirst.mockResolvedValue({
      id: 'session-3',
      developers: { id: 'd1', email: 'dev@example.com', status: 'active' },
    });
    central.developer_sessions.updateMany.mockResolvedValue({ count: 0 });
    await expect(service.refresh('raced-refresh')).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });

  it('revokes the matching developer session on logout', async () => {
    central.developer_sessions.updateMany.mockResolvedValue({ count: 1 });
    await expect(service.logout('refresh-token')).resolves.toEqual({
      success: true,
    });
    expect(central.developer_sessions.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { refresh_token_hash: hash('refresh-token'), revoked_at: null },
      }),
    );
  });
});
