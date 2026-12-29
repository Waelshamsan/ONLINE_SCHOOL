import { GoogleStrategy } from './google.strategy';

describe('GoogleStrategy.validate', () => {
  it('maps provider profile to a normalized identity', () => {
    const strategy = Object.create(GoogleStrategy.prototype) as GoogleStrategy;
    expect(strategy.validate('access', 'refresh', {
      id: 'google-1', displayName: 'Test User', emails: [{ value: 'test@example.com' }],
    } as never)).toEqual({
      providerUserId: 'google-1', email: 'test@example.com', fullName: 'Test User',
    });
  });

  it('handles profiles without email', () => {
    const strategy = Object.create(GoogleStrategy.prototype) as GoogleStrategy;
    expect(strategy.validate('access', 'refresh', {
      id: 'google-2', displayName: 'User',
    } as never)).toEqual({ providerUserId: 'google-2', email: undefined, fullName: 'User' });
  });
});
