import {
  Injectable,
  Optional,
  UnauthorizedException,
  ForbiddenException,
  BadRequestException,
  ConflictException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import {
  createCipheriv,
  createDecipheriv,
  createHash,
  randomBytes,
} from 'node:crypto';
import * as argon2 from 'argon2';
import { authenticator } from 'otplib';
import QRCode from 'qrcode';
import { PrismaService } from '../prisma/prisma.service';
import { LoginDto } from './dto/login.dto';
import { ConnectionManager } from '../tenants/connection-manager.service';
import type { TenantContext } from '../tenants/tenant.types';
import {
  MANDATORY_2FA_ROLES,
  REFRESH_TOKEN_TTL_DAYS,
} from './constants/auth.constants';

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
    private readonly config: ConfigService,
    @Optional() private readonly connections?: ConnectionManager,
  ) {}

  private encryptSecret(secret: string): string {
    const key = this.encryptionKey();
    const iv = randomBytes(12);
    const cipher = createCipheriv('aes-256-gcm', key, iv);
    const encrypted = Buffer.concat([
      cipher.update(secret, 'utf8'),
      cipher.final(),
    ]);
    return [iv, cipher.getAuthTag(), encrypted]
      .map((part) => part.toString('base64url'))
      .join('.');
  }

  private decryptSecret(value: string): string {
    const [ivText, tagText, dataText] = value.split('.');
    if (!ivText || !tagText || !dataText)
      throw new UnauthorizedException('Invalid 2FA secret');

    // Validate application configuration outside the ciphertext error handler.
    // A malformed server key is an operational/configuration failure, not bad user data.
    const key = this.encryptionKey();
    try {
      const decipher = createDecipheriv(
        'aes-256-gcm',
        key,
        Buffer.from(ivText, 'base64url'),
      );
      decipher.setAuthTag(Buffer.from(tagText, 'base64url'));
      return Buffer.concat([
        decipher.update(Buffer.from(dataText, 'base64url')),
        decipher.final(),
      ]).toString('utf8');
    } catch {
      throw new UnauthorizedException('Invalid 2FA secret');
    }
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

  private hashToken(token: string): string {
    return createHash('sha256').update(token).digest('hex');
  }

  private async issueTokens(
    user: { id: string; role: string; email: string },
    metadata: {
      schoolId?: string;
      deviceType?: string;
      deviceName?: string;
      ip?: string;
      userAgent?: string;
    },
    db: PrismaService | import('../generated/prisma/client').PrismaClient = this.prisma,
  ) {
    const accessToken = await this.jwt.signAsync(
      { sub: user.id, role: user.role, email: user.email, ...(metadata.schoolId ? { school_id: metadata.schoolId } : {}) },
      { secret: this.config.getOrThrow('JWT_SECRET'), expiresIn: '15m' },
    );
    const refreshToken = randomBytes(48).toString('base64url');
    const expiresAt = new Date(Date.now() + REFRESH_TOKEN_TTL_DAYS * 86400000);
    await db.sessions.create({
      data: {
        user_id: user.id,
        device_type: metadata.deviceType?.slice(0, 20) || 'web',
        device_name: metadata.deviceName?.slice(0, 100),
        refresh_token_hash: this.hashToken(refreshToken),
        expires_at: expiresAt,
        ip_address: metadata.ip,
        user_agent: metadata.userAgent,
      },
    });
    return { accessToken, refreshToken, expiresIn: 900 };
  }

  async login(dto: LoginDto, metadata: { ip?: string; userAgent?: string; tenant?: TenantContext }) {
    const db = metadata.tenant && this.connections
      ? await this.connections.getClient(metadata.tenant.school_id)
      : this.prisma;
    const user = await db.users.findUnique({
      where: { email: dto.email.toLowerCase() },
    });
    if (
      !user ||
      !user.password_hash ||
      user.auth_provider !== 'local' ||
      user.deleted_at ||
      user.status !== 'active' ||
      user.is_suspended ||
      !(await argon2.verify(user.password_hash, dto.password))
    ) {
      throw new UnauthorizedException('Invalid credentials');
    }

    const mandatory = (MANDATORY_2FA_ROLES as readonly string[]).includes(
      user.role,
    );
    if ((mandatory || user.two_factor_enabled) && !dto.twoFactorCode) {
      throw new ForbiddenException('TWO_FACTOR_REQUIRED');
    }
    if (mandatory && !user.two_factor_enabled) {
      throw new ForbiddenException('TWO_FACTOR_ENROLLMENT_REQUIRED');
    }
    if (user.two_factor_enabled) {
      if (!user.totp_secret)
        throw new UnauthorizedException('2FA is not configured');
      let validTotp = false;
      try {
        validTotp = authenticator.check(
          dto.twoFactorCode ?? '',
          this.decryptSecret(user.totp_secret),
        );
      } catch {
        validTotp = false;
      }
      let validBackup = false;
      if (!validTotp && Array.isArray(user.backup_codes)) {
        const supplied = this.hashToken(dto.twoFactorCode ?? '');
        const codes = user.backup_codes as string[];
        const index = codes.findIndex((code) => code === supplied);
        if (index >= 0) {
          codes.splice(index, 1);
          await db.users.update({
            where: { id: user.id },
            data: { backup_codes: codes },
          });
          validBackup = true;
        }
      }
      if (!validTotp && !validBackup)
        throw new UnauthorizedException('Invalid 2FA code');
    }

    await db.users.update({
      where: { id: user.id },
      data: { last_login_at: new Date() },
    });
    return this.issueTokens(
      { id: user.id, role: user.role, email: user.email },
      { ...metadata, schoolId: metadata.tenant?.school_id, deviceType: dto.deviceType, deviceName: dto.deviceName },
      db as PrismaService,
    );
  }

  async refresh(token: string) {
    const hash = this.hashToken(token);
    const session = await this.prisma.sessions.findFirst({
      where: {
        refresh_token_hash: hash,
        revoked_at: null,
        expires_at: { gt: new Date() },
      },
      include: { users: true },
    });
    if (
      !session ||
      session.users.deleted_at ||
      session.users.status !== 'active' ||
      session.users.is_suspended
    ) {
      throw new UnauthorizedException('Invalid refresh token');
    }
    const revoked = await this.prisma.sessions.updateMany({
      where: { id: session.id, revoked_at: null, refresh_token_hash: hash },
      data: { revoked_at: new Date(), revoked_reason: 'rotated' },
    });
    if (revoked.count !== 1)
      throw new UnauthorizedException('Refresh token already used');
    return this.issueTokens(
      {
        id: session.users.id,
        role: session.users.role,
        email: session.users.email,
      },
      {
        deviceType: session.device_type,
        deviceName: session.device_name ?? undefined,
      },
    );
  }

  async logout(token: string): Promise<{ success: true }> {
    await this.prisma.sessions.updateMany({
      where: { refresh_token_hash: this.hashToken(token), revoked_at: null },
      data: { revoked_at: new Date(), revoked_reason: 'logout' },
    });
    return { success: true };
  }

  async setupTwoFactor(userId: string) {
    const user = await this.prisma.users.findUnique({ where: { id: userId } });
    if (!user) throw new UnauthorizedException();
    const secret = authenticator.generateSecret();
    const otpauth = authenticator.keyuri(user.email, 'ONLINE SCHOOL', secret);
    await this.prisma.users.update({
      where: { id: userId },
      data: {
        totp_secret: this.encryptSecret(secret),
        two_factor_enabled: false,
      },
    });
    return { secret, qrCodeDataUrl: await QRCode.toDataURL(otpauth) };
  }

  async verifyTwoFactor(userId: string, code: string) {
    const user = await this.prisma.users.findUnique({ where: { id: userId } });
    if (!user?.totp_secret)
      throw new BadRequestException('Run 2FA setup first');
    if (!authenticator.check(code, this.decryptSecret(user.totp_secret))) {
      throw new UnauthorizedException('Invalid 2FA code');
    }
    const backupCodes = Array.from({ length: 10 }, () =>
      randomBytes(6).toString('hex'),
    );
    await this.prisma.users.update({
      where: { id: userId },
      data: {
        two_factor_enabled: true,
        backup_codes: backupCodes.map((item) => this.hashToken(item)),
      },
    });
    return { enabled: true, backupCodes };
  }

  async me(userId: string) {
    const user = await this.prisma.users.findUnique({ where: { id: userId } });
    if (!user || user.deleted_at) throw new UnauthorizedException();
    return {
      id: user.id,
      fullName: user.full_name,
      email: user.email,
      role: user.role,
      preferredLanguage: user.preferred_language,
      twoFactorEnabled: user.two_factor_enabled,
    };
  }

  async oauthLogin(
    provider: 'google' | 'apple',
    providerUserId: string,
    profile: {
      email?: string;
      fullName?: string;
    },
  ) {
    const link = await this.prisma.oauth_links.findFirst({
      where: { provider, provider_user_id: providerUserId },
      include: { users: true },
    });
    if (link) {
      const user = link.users;
      if (user.deleted_at || user.status !== 'active' || user.is_suspended) {
        throw new UnauthorizedException('Account is unavailable');
      }
      if (
        (MANDATORY_2FA_ROLES as readonly string[]).includes(user.role) &&
        !user.two_factor_enabled
      ) {
        throw new ForbiddenException('TWO_FACTOR_ENROLLMENT_REQUIRED');
      }
      return this.issueTokens(
        { id: user.id, role: user.role, email: user.email },
        {},
      );
    }
    if (!profile.email)
      throw new BadRequestException('Provider did not supply an email');
    const email = profile.email.toLowerCase();
    const existing = await this.prisma.users.findUnique({ where: { email } });
    if (existing)
      throw new ConflictException(
        'Email already belongs to another account; account linking requires authenticated flow',
      );
    const user = await this.prisma.users.create({
      data: {
        email,
        full_name: profile.fullName || email,
        role: 'student',
        auth_provider: provider,
        password_hash: null,
        oauth_links: { create: { provider, provider_user_id: providerUserId } },
      },
    });
    return this.issueTokens(
      { id: user.id, role: user.role, email: user.email },
      {},
    );
  }
}
