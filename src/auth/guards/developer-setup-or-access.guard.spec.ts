import { ExecutionContext, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { CentralPrismaService } from '../../central/central-prisma.service';
import { DeveloperSetupOrAccessGuard } from './developer-setup-or-access.guard';

describe('DeveloperSetupOrAccessGuard', () => {
  let jwt: { verifyAsync: jest.Mock };
  let config: { getOrThrow: jest.Mock };
  let central: { developers: { findUnique: jest.Mock } };
  let guard: DeveloperSetupOrAccessGuard;
  let request: { headers: { authorization?: string }; user?: unknown };
  const context = () =>
    ({
      switchToHttp: () => ({ getRequest: () => request }),
    }) as ExecutionContext;

  beforeEach(() => {
    jwt = { verifyAsync: jest.fn() };
    config = { getOrThrow: jest.fn().mockReturnValue('secret') };
    central = {
      developers: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'd1',
          email: 'dev@example.com',
          status: 'active',
        }),
      },
    };
    guard = new DeveloperSetupOrAccessGuard(
      jwt as unknown as JwtService,
      config as unknown as ConfigService,
      central as unknown as CentralPrismaService,
    );
    request = { headers: { authorization: 'Bearer setup-token' } };
  });

  it('accepts a valid developer setup token without school_id', async () => {
    jwt.verifyAsync.mockResolvedValue({
      sub: 'd1',
      scope: 'developer_2fa_setup',
    });
    await expect(guard.canActivate(context())).resolves.toBe(true);
    expect(request.user).toMatchObject({
      id: 'd1',
      role: 'developer',
      tokenScope: 'developer_2fa_setup',
    });
  });

  it('rejects a setup token after developer 2FA has been enabled', async () => {
    jwt.verifyAsync.mockResolvedValue({
      sub: 'd1',
      scope: 'developer_2fa_setup',
    });
    central.developers.findUnique.mockResolvedValue({
      id: 'd1',
      email: 'dev@example.com',
      status: 'active',
      two_factor_enabled: true,
    });
    await expect(guard.canActivate(context())).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });

  it('rejects developer setup tokens carrying school_id', async () => {
    jwt.verifyAsync.mockResolvedValue({
      sub: 'd1',
      scope: 'developer_2fa_setup',
      school_id: 'school-1',
    });
    await expect(guard.canActivate(context())).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });

  it('rejects unavailable developers and invalid scopes', async () => {
    jwt.verifyAsync.mockResolvedValue({
      sub: 'd1',
      scope: 'developer_2fa_setup',
    });
    central.developers.findUnique.mockResolvedValue(null);
    await expect(guard.canActivate(context())).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
    jwt.verifyAsync.mockResolvedValue({ sub: 'd1', scope: 'unknown' });
    await expect(guard.canActivate(context())).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });
});
