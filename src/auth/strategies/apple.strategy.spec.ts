import { AppleOAuthStrategy } from './apple.strategy';

describe('AppleOAuthStrategy.validate', () => {
  it('maps Apple profile and joins the supplied name', () => {
    const strategy = Object.create(AppleOAuthStrategy.prototype) as AppleOAuthStrategy;
    expect(strategy.validate('access', 'refresh', 'id-token', {
      id: 'apple-1', email: 'apple@example.com',
      name: { firstName: 'Apple', lastName: 'User' },
    })).toEqual({
      providerUserId: 'apple-1', email: 'apple@example.com', fullName: 'Apple User',
    });
  });

  it('handles missing optional Apple profile fields', () => {
    const strategy = Object.create(AppleOAuthStrategy.prototype) as AppleOAuthStrategy;
    expect(strategy.validate('access', 'refresh', 'id-token', { id: 'apple-2' }))
      .toEqual({ providerUserId: 'apple-2', email: undefined, fullName: '' });
  });
});
