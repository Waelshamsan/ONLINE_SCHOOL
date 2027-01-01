import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';

describe('AuthController', () => {
  let controller: AuthController;
  let auth: jest.Mocked<
    Pick<
      AuthService,
      | 'login'
      | 'refresh'
      | 'logout'
      | 'setupTwoFactor'
      | 'verifyTwoFactor'
      | 'me'
      | 'oauthLogin'
    >
  >;

  beforeEach(() => {
    auth = {
      login: jest.fn(),
      refresh: jest.fn(),
      logout: jest.fn(),
      setupTwoFactor: jest.fn(),
      verifyTwoFactor: jest.fn(),
      me: jest.fn(),
      oauthLogin: jest.fn(),
    };
    controller = new AuthController(auth as unknown as AuthService);
  });

  it('handles login and forwards request metadata', async () => {
    const dto = { email: 'a@b.com', password: 'password123' };
    const request = {
      ip: '127.0.0.1',
      headers: { 'user-agent': 'jest' },
      tenant: { school_id: 'school-1', db_name: 'school_one' },
    } as never;
    auth.login.mockResolvedValue({ accessToken: 'a' } as never);
    await expect(controller.login(dto, request)).resolves.toEqual({
      accessToken: 'a',
    });
    expect(auth.login).toHaveBeenCalledWith(dto, {
      ip: '127.0.0.1',
      userAgent: 'jest',
      tenant: { school_id: 'school-1', db_name: 'school_one' },
    });
  });

  it('handles refresh', async () => {
    auth.refresh.mockResolvedValue({ accessToken: 'next' } as never);
    await expect(
      controller.refresh({ refreshToken: 'token' }),
    ).resolves.toEqual({ accessToken: 'next' });
    expect(auth.refresh).toHaveBeenCalledWith('token');
  });

  it('handles logout', async () => {
    auth.logout.mockResolvedValue({ success: true });
    await expect(controller.logout({ refreshToken: 'token' })).resolves.toEqual(
      { success: true },
    );
    expect(auth.logout).toHaveBeenCalledWith('token');
  });

  it('starts 2FA setup for the authenticated user', async () => {
    auth.setupTwoFactor.mockResolvedValue({ secret: 's' } as never);
    await expect(
      controller.setup({
        id: 'u1',
        role: 'student',
        email: 'a@b.com',
        school_id: 'school-1',
      }),
    ).resolves.toEqual({ secret: 's' });
    expect(auth.setupTwoFactor).toHaveBeenCalledWith('u1', 'school-1');
  });

  it('verifies 2FA for the authenticated user', async () => {
    auth.verifyTwoFactor.mockResolvedValue({ enabled: true } as never);
    await expect(
      controller.verify(
        { id: 'u1', role: 'student', email: 'a@b.com', school_id: 'school-1' },
        { code: '123456' },
      ),
    ).resolves.toEqual({ enabled: true });
    expect(auth.verifyTwoFactor).toHaveBeenCalledWith(
      'u1',
      '123456',
      'school-1',
      false,
    );
  });

  it('returns current user details', async () => {
    auth.me.mockResolvedValue({ id: 'u1' } as never);
    await expect(
      controller.me({
        id: 'u1',
        role: 'student',
        email: 'a@b.com',
        school_id: 'school-1',
      }),
    ).resolves.toEqual({ id: 'u1' });
    expect(auth.me).toHaveBeenCalledWith('u1', 'school-1');
  });

  it('starts Google OAuth without a local response', () => {
    expect(controller.googleStart()).toBeUndefined();
  });

  it('handles Google OAuth callback', async () => {
    const tokens = { accessToken: 'google-access' };
    auth.oauthLogin.mockResolvedValue(tokens as never);
    const response = { json: jest.fn() };
    const tenant = { school_id: 'school-1', db_name: 'school_one' };
    await controller.googleCallback(
      {
        user: { providerUserId: 'g1', email: 'a@b.com', fullName: 'A' },
        tenant,
      } as never,
      response as never,
    );
    expect(auth.oauthLogin).toHaveBeenCalledWith(
      'google',
      'g1',
      {
        providerUserId: 'g1',
        email: 'a@b.com',
        fullName: 'A',
      },
      tenant,
    );
    expect(response.json).toHaveBeenCalledWith(tokens);
  });

  it('starts Apple OAuth without a local response', () => {
    expect(controller.appleStart()).toBeUndefined();
  });

  it('handles Apple OAuth callback', async () => {
    const tokens = { accessToken: 'apple-access' };
    auth.oauthLogin.mockResolvedValue(tokens as never);
    const response = { json: jest.fn() };
    const tenant = { school_id: 'school-1', db_name: 'school_one' };
    await controller.appleCallback(
      {
        user: { providerUserId: 'a1', email: 'a@b.com', fullName: 'A' },
        tenant,
      } as never,
      response as never,
    );
    expect(auth.oauthLogin).toHaveBeenCalledWith(
      'apple',
      'a1',
      {
        providerUserId: 'a1',
        email: 'a@b.com',
        fullName: 'A',
      },
      tenant,
    );
    expect(response.json).toHaveBeenCalledWith(tokens);
  });
});
