import {
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { createDecipheriv, createHash, randomUUID } from 'node:crypto';
import * as argon2 from 'argon2';
import { authenticator } from 'otplib';
import { CentralPrismaService } from '../central/central-prisma.service';
import { DeveloperLoginDto } from './dto/developer-login.dto';
import { REFRESH_TOKEN_TTL_DAYS } from './constants/auth.constants';

interface DeveloperRefreshPayload {
  sub: string;
  role: 'developer';
  jti: string;
  iat?: number;
  exp?: number;
}

@Injectable()
export class DeveloperAuthService {
  constructor(
    private readonly central: CentralPrismaService,
    private readonly jwt: JwtService,
    private readonly config: ConfigService,
  ) {}

  private hash(token: string): string {
    return createHash('sha256').update(token).digest('hex');
  }

  private encryptionKey(): Buffer {
    const raw = this.config.getOrThrow<string>('TOTP_ENCRYPTION_KEY');
    const key = /^[a-f0-9]{64}$/i.test(raw)
      ? Buffer.from(raw, 'hex')
      : Buffer.from(raw, 'base64');
    if (key.length !== 32)
      throw new Error('TOTP_ENCRYPTION_KEY must encode exactly 32 bytes');
    return key;
  }

  private decryptSecret(value: string): string {
    const [ivText, tagText, dataText] = value.split('.');
    if (!ivText || !tagText || !dataText)
      throw new UnauthorizedException('Invalid developer 2FA secret');
    try {
      const decipher = createDecipheriv(
        'aes-256-gcm',
        this.encryptionKey(),
        Buffer.from(ivText, 'base64url'),
      );
      decipher.setAuthTag(Buffer.from(tagText, 'base64url'));
      return Buffer.concat([
        decipher.update(Buffer.from(dataText, 'base64url')),
        decipher.final(),
      ]).toString('utf8');
    } catch {
      throw new UnauthorizedException('Invalid developer 2FA secret');
    }
  }

  private async issueTokens(
    developer: { id: string; email: string },
    metadata: { ip?: string; userAgent?: string },
  ) {
    const jti = randomUUID();
    const accessToken = await this.jwt.signAsync(
      {
        sub: developer.id,
        role: 'developer',
        email: developer.email,
        school_id: null,
      },
      {
        secret: this.config.getOrThrow<string>('JWT_SECRET'),
        expiresIn: '15m',
      },
    );
    const refreshToken = await this.jwt.signAsync(
      { sub: developer.id, role: 'developer', jti },
      {
        secret: this.config.getOrThrow<string>('JWT_REFRESH_SECRET'),
        expiresIn: `${REFRESH_TOKEN_TTL_DAYS}d`,
      },
    );
    const decoded = this.jwt.decode(
      refreshToken,
    ) as DeveloperRefreshPayload | null;
    if (!decoded?.exp)
      throw new Error('Unable to determine refresh token expiry');
    await this.central.developer_sessions.create({
      data: {
        developer_id: developer.id,
        refresh_token_hash: this.hash(refreshToken),
        expires_at: new Date(decoded.exp * 1000),
        ip_address: metadata.ip,
        user_agent: metadata.userAgent,
      },
    });
    return { accessToken, refreshToken, expiresIn: 900 };
  }

  async login(
    dto: DeveloperLoginDto,
    metadata: { ip?: string; userAgent?: string } = {},
  ) {
    const developer = await this.central.developers.findUnique({
      where: { email: dto.email.toLowerCase() },
    });
    if (
      !developer ||
      developer.status !== 'active' ||
      !(await argon2.verify(developer.password_hash, dto.password))
    ) {
      throw new UnauthorizedException('Invalid credentials');
    }
    if (!developer.two_factor_enabled || !developer.totp_secret) {
      throw new ForbiddenException('TWO_FACTOR_ENROLLMENT_REQUIRED');
    }
    let valid = false;
    try {
      valid = authenticator.check(
        dto.twoFactorCode ?? '',
        this.decryptSecret(developer.totp_secret),
      );
    } catch {
      valid = false;
    }
    if (!valid && Array.isArray(developer.backup_codes)) {
      const supplied = this.hash(dto.twoFactorCode ?? '');
      const codes = developer.backup_codes as string[];
      const index = codes.indexOf(supplied);
      if (index >= 0) {
        codes.splice(index, 1);
        await this.central.developers.update({
          where: { id: developer.id },
          data: { backup_codes: codes },
        });
        valid = true;
      }
    }
    if (!valid) throw new UnauthorizedException('Invalid 2FA code');
    await this.central.developers.update({
      where: { id: developer.id },
      data: { last_login_at: new Date() },
    });
    return this.issueTokens(
      { id: developer.id, email: developer.email },
      metadata,
    );
  }

  async refresh(
    token: string,
    metadata: { ip?: string; userAgent?: string } = {},
  ) {
    let payload: DeveloperRefreshPayload;
    try {
      payload = await this.jwt.verifyAsync<DeveloperRefreshPayload>(token, {
        secret: this.config.getOrThrow<string>('JWT_REFRESH_SECRET'),
      });
    } catch {
      throw new UnauthorizedException('Invalid refresh token');
    }
    if (!payload.sub || payload.role !== 'developer' || !payload.jti)
      throw new UnauthorizedException('Invalid refresh token');
    const hash = this.hash(token);
    const session = await this.central.developer_sessions.findFirst({
      where: {
        developer_id: payload.sub,
        refresh_token_hash: hash,
        revoked_at: null,
        expires_at: { gt: new Date() },
      },
      include: { developers: true },
    });
    if (!session || session.developers.status !== 'active')
      throw new UnauthorizedException('Invalid refresh token');
    const revoked = await this.central.developer_sessions.updateMany({
      where: {
        id: session.id,
        refresh_token_hash: hash,
        revoked_at: null,
        expires_at: { gt: new Date() },
      },
      data: { revoked_at: new Date(), revoked_reason: 'rotated' },
    });
    if (revoked.count !== 1)
      throw new UnauthorizedException('Refresh token already used');
    return this.issueTokens(
      { id: session.developers.id, email: session.developers.email },
      metadata,
    );
  }

  async logout(token: string): Promise<{ success: true }> {
    await this.central.developer_sessions.updateMany({
      where: { refresh_token_hash: this.hash(token), revoked_at: null },
      data: { revoked_at: new Date(), revoked_reason: 'logout' },
    });
    return { success: true };
  }
}
