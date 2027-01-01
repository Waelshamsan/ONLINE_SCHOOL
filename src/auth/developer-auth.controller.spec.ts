import { DeveloperAuthController } from './developer-auth.controller';
import { DeveloperAuthService } from './developer-auth.service';

describe('DeveloperAuthController', () => {
  let controller: DeveloperAuthController;
  let auth: jest.Mocked<
    Pick<
      DeveloperAuthService,
      | 'login'
      | 'refresh'
      | 'logout'
      | 'setupTwoFactor'
      | 'verifyTwoFactor'
    >
  >;

  beforeEach(() => {
    auth = {
      login: jest.fn(),
      refresh: jest.fn(),
      logout: jest.fn(),
      setupTwoFactor: jest.fn(),
      verifyTwoFactor: jest.fn(),
    };
    controller = new DeveloperAuthController(
      auth as unknown as DeveloperAuthService,
    );
  });

  it('starts developer 2FA setup', async () => {
    auth.setupTwoFactor.mockResolvedValue({ secret: 's' } as never);
    await expect(
      controller.setup({
        id: 'd1',
        role: 'developer',
        email: 'dev@example.com',
        tokenScope: 'developer_2fa_setup',
      }),
    ).resolves.toEqual({ secret: 's' });
    expect(auth.setupTwoFactor).toHaveBeenCalledWith('d1');
  });

  it('verifies developer setup and issues tokens', async () => {
    auth.verifyTwoFactor.mockResolvedValue({
      enabled: true,
      accessToken: 'access',
    } as never);
    const request = {
      ip: '127.0.0.1',
      headers: { 'user-agent': 'jest' },
    };
    await expect(
      controller.verify(
        {
          id: 'd1',
          role: 'developer',
          email: 'dev@example.com',
          tokenScope: 'developer_2fa_setup',
        },
        { code: '123456' },
        request as never,
      ),
    ).resolves.toEqual({ enabled: true, accessToken: 'access' });
    expect(auth.verifyTwoFactor).toHaveBeenCalledWith(
      'd1',
      '123456',
      true,
      { ip: '127.0.0.1', userAgent: 'jest' },
    );
  });
});
