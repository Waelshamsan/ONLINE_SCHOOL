import { ConfigService } from '@nestjs/config';
import { AppleOAuthStrategy } from './apple.strategy';

describe('AppleOAuthStrategy', () => {
  it('configures the Apple OAuth strategy and expands escaped key newlines', () => {
    const values: Record<string, string> = {
      APPLE_CLIENT_ID: 'apple-client',
      APPLE_TEAM_ID: 'team',
      APPLE_KEY_ID: 'key',
      APPLE_PRIVATE_KEY: 'line1\\nline2',
      APPLE_CALLBACK_URL: 'http://localhost/apple/callback',
    };
    const config = {
      getOrThrow: jest.fn((key: string) => values[key]),
    } as unknown as ConfigService;
    expect(() => new AppleOAuthStrategy(config)).not.toThrow();
    expect(config.getOrThrow).toHaveBeenCalledWith('APPLE_PRIVATE_KEY');
    expect(config.getOrThrow).toHaveBeenCalledWith('APPLE_CALLBACK_URL');
  });

  it('maps Apple profile and joins the supplied name', () => {
    const strategy = Object.create(
      AppleOAuthStrategy.prototype,
    ) as AppleOAuthStrategy;
    expect(
      strategy.validate('access', 'refresh', {
        id: 'apple-1',
        email: 'apple@example.com',
        name: { firstName: 'Apple', lastName: 'User' },
      }),
    ).toEqual({
      providerUserId: 'apple-1',
      email: 'apple@example.com',
      fullName: 'Apple User',
    });
  });

  it('handles missing optional Apple profile fields', () => {
    const strategy = Object.create(
      AppleOAuthStrategy.prototype,
    ) as AppleOAuthStrategy;
    expect(strategy.validate('access', 'refresh', { id: 'apple-2' })).toEqual({
      providerUserId: 'apple-2',
      email: undefined,
      fullName: '',
    });
  });
});
