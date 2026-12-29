import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { LoginDto } from './login.dto';
import { RefreshTokenDto } from './refresh-token.dto';
import { LogoutDto } from './logout.dto';
import { TwoFactorVerifyDto } from './two-factor-verify.dto';

describe('authentication DTO validation', () => {
  it('accepts a valid login payload', () => {
    const dto = plainToInstance(LoginDto, {
      email: 'a@b.com',
      password: 'password123',
    });
    expect(validateSync(dto)).toHaveLength(0);
  });

  it('rejects invalid login email and short password', () => {
    const dto = plainToInstance(LoginDto, {
      email: 'invalid',
      password: 'short',
    });
    expect(validateSync(dto).length).toBeGreaterThan(0);
  });

  it('accepts a refresh token of sufficient length', () => {
    expect(
      validateSync(
        plainToInstance(RefreshTokenDto, { refreshToken: 'x'.repeat(40) }),
      ),
    ).toHaveLength(0);
  });

  it('rejects a short refresh token', () => {
    expect(
      validateSync(plainToInstance(RefreshTokenDto, { refreshToken: 'short' }))
        .length,
    ).toBeGreaterThan(0);
  });

  it('validates logout token length', () => {
    expect(
      validateSync(
        plainToInstance(LogoutDto, { refreshToken: 'x'.repeat(40) }),
      ),
    ).toHaveLength(0);
    expect(
      validateSync(plainToInstance(LogoutDto, { refreshToken: 'x' })).length,
    ).toBeGreaterThan(0);
  });

  it('accepts only six-digit TOTP codes', () => {
    expect(
      validateSync(plainToInstance(TwoFactorVerifyDto, { code: '123456' })),
    ).toHaveLength(0);
    expect(
      validateSync(plainToInstance(TwoFactorVerifyDto, { code: '12ab' }))
        .length,
    ).toBeGreaterThan(0);
  });
});
