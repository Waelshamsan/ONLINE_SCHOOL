import { CurrentUser } from './current-user.decorator';

describe('CurrentUser decorator factory', () => {
  it('exports a Nest parameter decorator factory', () => {
    expect(typeof CurrentUser).toBe('function');
  });
});
