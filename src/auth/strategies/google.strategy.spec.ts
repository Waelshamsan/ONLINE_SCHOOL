import { ConfigService } from '@nestjs/config';
import { GoogleStrategy } from './google.strategy';

describe('GoogleStrategy', () => {
  it('configures the Google OAuth strategy from application settings', () => {
    const values: Record<string, string> = {
      GOOGLE_CLIENT_ID: 'google-client',
      GOOGLE_CLIENT_SECRET: 'google-secret',
      GOOGLE_CALLBACK_URL: 'http://localhost/google/callback',
    };
    const config = {
      getOrThrow: jest.fn((key: string) => values[key]),
    } as unknown as ConfigService;
    expect(() => new GoogleStrategy(config)).not.toThrow();
    expect(config.getOrThrow).toHaveBeenCalledWith('GOOGLE_CLIENT_ID');
    expect(config.getOrThrow).toHaveBeenCalledWith('GOOGLE_CLIENT_SECRET');
    expect(config.getOrThrow).toHaveBeenCalledWith('GOOGLE_CALLBACK_URL');
  });

  it('maps provider profile to a normalized identity', () => {
    const strategy = Object.create(GoogleStrategy.prototype) as GoogleStrategy;
    expect(
      strategy.validate('access', 'refresh', {
        id: 'google-1',
        displayName: 'Test User',
        emails: [{ value: 'test@example.com' }],
      } as never),
    ).toEqual({
      providerUserId: 'google-1',
      email: 'test@example.com',
      fullName: 'Test User',
    });
  });

  it('handles profiles without email', () => {
    const strategy = Object.create(GoogleStrategy.prototype) as GoogleStrategy;
    expect(
      strategy.validate('access', 'refresh', {
        id: 'google-2',
        displayName: 'User',
      } as never),
    ).toEqual({
      providerUserId: 'google-2',
      email: undefined,
      fullName: 'User',
    });
  });
});
