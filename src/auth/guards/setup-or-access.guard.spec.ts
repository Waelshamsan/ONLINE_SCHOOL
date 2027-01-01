import { ExecutionContext, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { ConnectionManager } from '../../tenants/connection-manager.service';
import { SetupOrAccessGuard } from './setup-or-access.guard';

describe('SetupOrAccessGuard', () => {
  const user = {
    id: 'u1',
    email: 'admin@example.com',
    role: 'admin',
    status: 'active',
    deleted_at: null,
    is_suspended: false,
  };
  let jwt: { verifyAsync: jest.Mock };
  let config: { getOrThrow: jest.Mock };
  let connections: { getClient: jest.Mock };
  let guard: SetupOrAccessGuard;
  let request: { headers: { authorization?: string }; user?: unknown };
  const context = () =>
    ({
      switchToHttp: () => ({ getRequest: () => request }),
    }) as ExecutionContext;

  beforeEach(() => {
    jwt = { verifyAsync: jest.fn() };
    config = { getOrThrow: jest.fn().mockReturnValue('secret') };
    connections = {
      getClient: jest.fn().mockResolvedValue({
        users: { findUnique: jest.fn().mockResolvedValue(user) },
      }),
    };
    guard = new SetupOrAccessGuard(
      jwt as unknown as JwtService,
      config as unknown as ConfigService,
      connections as unknown as ConnectionManager,
    );
    request = { headers: { authorization: 'Bearer setup-token' } };
  });

  it('accepts a valid school setup token and attaches tenant identity', async () => {
    jwt.verifyAsync.mockResolvedValue({
      sub: 'u1',
      scope: '2fa_setup',
      school_id: 'school-1',
    });
    await expect(guard.canActivate(context())).resolves.toBe(true);
    expect(connections.getClient).toHaveBeenCalledWith('school-1');
    expect(request.user).toMatchObject({
      id: 'u1',
      school_id: 'school-1',
      tokenScope: '2fa_setup',
    });
  });

  it('rejects a setup token without school_id', async () => {
    jwt.verifyAsync.mockResolvedValue({ sub: 'u1', scope: '2fa_setup' });
    await expect(guard.canActivate(context())).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });

  it('rejects a setup token after school 2FA has been enabled', async () => {
    connections.getClient.mockResolvedValue({
      users: {
        findUnique: jest.fn().mockResolvedValue({
          ...user,
          two_factor_enabled: true,
        }),
      },
    });
    jwt.verifyAsync.mockResolvedValue({
      sub: 'u1',
      scope: '2fa_setup',
      school_id: 'school-1',
    });
    await expect(guard.canActivate(context())).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });

  it('rejects an unavailable school user', async () => {
    jwt.verifyAsync.mockResolvedValue({
      sub: 'u1',
      scope: '2fa_setup',
      school_id: 'school-1',
    });
    connections.getClient.mockResolvedValue({
      users: { findUnique: jest.fn().mockResolvedValue(null) },
    });
    await expect(guard.canActivate(context())).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });

  it('rejects invalid and unsupported token scopes', async () => {
    jwt.verifyAsync.mockRejectedValueOnce(new Error('expired'));
    await expect(guard.canActivate(context())).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
    jwt.verifyAsync.mockResolvedValueOnce({
      sub: 'u1',
      scope: 'unexpected',
    });
    await expect(guard.canActivate(context())).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });
});
