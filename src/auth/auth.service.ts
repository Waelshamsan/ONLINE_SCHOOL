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
  randomUUID,
} from 'node:crypto';
import * as argon2 from 'argon2';
import { authenticator } from 'otplib';
import QRCode from 'qrcode';
import { PrismaService } from '../prisma/prisma.service';
import { PrismaClient } from '../generated/prisma/client';
import { LoginDto } from './dto/login.dto';
import { ConnectionManager } from '../tenants/connection-manager.service';
import type { TenantContext } from '../tenants/tenant.types';
import {
  MANDATORY_2FA_ROLES,
  REFRESH_TOKEN_TTL_DAYS,
} from './constants/auth.constants';

interface SchoolRefreshPayload {
  sub: string;
  school_id: string;
  jti: string;
  iat?: number;
  exp?: number;
}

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

  private async tenantDb(schoolId?: string): Promise<PrismaClient> {
    if (!schoolId) return this.prisma;
    if (!this.connections)
      throw new UnauthorizedException('Tenant connection is unavailable');
    return this.connections.getClient(schoolId);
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
    db: PrismaClient = this.prisma,
  ) {
    const jti = randomUUID();
    const accessToken = await this.jwt.signAsync(
      {
        sub: user.id,
        role: user.role,
        email: user.email,
        ...(metadata.schoolId ? { school_id: metadata.schoolId } : {}),
      },
      {
        secret: this.config.getOrThrow<string>('JWT_SECRET'),
        expiresIn: '15m',
      },
    );
    const refreshToken = await this.jwt.signAsync(
      {
        sub: user.id,
        ...(metadata.schoolId ? { school_id: metadata.schoolId } : {}),
        jti,
      },
      {
        secret: this.config.getOrThrow<string>('JWT_REFRESH_SECRET'),
        expiresIn: `${REFRESH_TOKEN_TTL_DAYS}d`,
      },
    );
    const decoded = this.jwt.decode(
      refreshToken,
    ) as SchoolRefreshPayload | null;
    if (!decoded?.exp)
      throw new Error('Unable to determine refresh token expiry');
    await db.sessions.create({
      data: {
        user_id: user.id,
        device_type: metadata.deviceType?.slice(0, 20) || 'web',
        device_name: metadata.deviceName?.slice(0, 100),
        refresh_token_hash: this.hashToken(refreshToken),
        expires_at: new Date(decoded.exp * 1000),
        ip_address: metadata.ip,
        user_agent: metadata.userAgent,
      },
    });
    return { accessToken, refreshToken, expiresIn: 900 };
  }

  async login(
    dto: LoginDto,
    metadata: { ip?: string; userAgent?: string; tenant?: TenantContext },
  ) {
    const db = await this.tenantDb(metadata.tenant?.school_id);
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
    if (mandatory && !user.two_factor_enabled) {
      const schoolId = metadata.tenant?.school_id;
      if (!schoolId)
        throw new UnauthorizedException('School identity is missing');
      const setupToken = await this.jwt.signAsync(
        { sub: user.id, scope: '2fa_setup', school_id: schoolId },
        {
          secret: this.config.getOrThrow<string>('JWT_SECRET'),
          expiresIn: '10m',
        },
      );
      return { requires2faSetup: true, setupToken };
    }
    if (user.two_factor_enabled && !dto.twoFactorCode)
      return { requires2fa: true };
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
        const index = codes.indexOf(supplied);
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
      {
        ...metadata,
        schoolId: metadata.tenant?.school_id,
        deviceType: dto.deviceType,
        deviceName: dto.deviceName,
      },
      db,
    );
  }

  async refresh(token: string) {
    let payload: SchoolRefreshPayload;
    try {
      payload = await this.jwt.verifyAsync<SchoolRefreshPayload>(token, {
        secret: this.config.getOrThrow<string>('JWT_REFRESH_SECRET'),
      });
    } catch {
      throw new UnauthorizedException('Invalid refresh token');
    }
    if (!payload.sub || !payload.school_id || !payload.jti)
      throw new UnauthorizedException('Invalid refresh token');
    const db = await this.tenantDb(payload.school_id);
    const hash = this.hashToken(token);
    const session = await db.sessions.findFirst({
      where: {
        user_id: payload.sub,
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
    const revoked = await db.sessions.updateMany({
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
      {
        id: session.users.id,
        role: session.users.role,
        email: session.users.email,
      },
      {
        schoolId: payload.school_id,
        deviceType: session.device_type,
        deviceName: session.device_name ?? undefined,
      },
      db,
    );
  }

  async logout(token: string): Promise<{ success: true }> {
    let payload: SchoolRefreshPayload;
    try {
      payload = await this.jwt.verifyAsync<SchoolRefreshPayload>(token, {
        secret: this.config.getOrThrow<string>('JWT_REFRESH_SECRET'),
      });
    } catch {
      throw new UnauthorizedException('Invalid refresh token');
    }
    if (!payload.sub || !payload.school_id || !payload.jti)
      throw new UnauthorizedException('Invalid refresh token');
    const db = await this.tenantDb(payload.school_id);
    await db.sessions.updateMany({
      where: {
        user_id: payload.sub,
        refresh_token_hash: this.hashToken(token),
        revoked_at: null,
      },
      data: { revoked_at: new Date(), revoked_reason: 'logout' },
    });
    return { success: true };
  }

  async setupTwoFactor(userId: string, schoolId?: string) {
    const db = await this.tenantDb(schoolId);
    const user = await db.users.findUnique({ where: { id: userId } });
    if (!user) throw new UnauthorizedException();
    const secret = authenticator.generateSecret();
    const otpauthUri = authenticator.keyuri(
      user.email,
      'ONLINE SCHOOL',
      secret,
    );
    await db.users.update({
      where: { id: userId },
      data: {
        totp_secret: this.encryptSecret(secret),
        two_factor_enabled: false,
      },
    });
    return {
      secret,
      otpauthUri,
      qrCodeDataUrl: await QRCode.toDataURL(otpauthUri),
    };
  }

  async verifyTwoFactor(
    userId: string,
    code: string,
    schoolId?: string,
    completeLogin = false,
  ) {
    const db = await this.tenantDb(schoolId);
    const user = await db.users.findUnique({ where: { id: userId } });
    if (!user?.totp_secret)
      throw new BadRequestException('Run 2FA setup first');
    if (!authenticator.check(code, this.decryptSecret(user.totp_secret)))
      throw new UnauthorizedException('Invalid 2FA code');
    const backupCodes = Array.from({ length: 10 }, () =>
      randomBytes(6).toString('hex'),
    );
    await db.users.update({
      where: { id: userId },
      data: {
        two_factor_enabled: true,
        backup_codes: backupCodes.map((item) => this.hashToken(item)),
        ...(completeLogin ? { last_login_at: new Date() } : {}),
      },
    });
    const result = { enabled: true, backupCodes };
    if (!completeLogin) return result;
    const tokens = await this.issueTokens(
      { id: user.id, role: user.role, email: user.email },
      { schoolId },
      db,
    );
    return { ...result, ...tokens };
  }

  async me(userId: string, schoolId?: string) {
    const db = await this.tenantDb(schoolId);
    const user = await db.users.findUnique({ where: { id: userId } });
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
    profile: { email?: string; fullName?: string },
    tenant?: TenantContext,
  ) {
    const db = await this.tenantDb(tenant?.school_id);
    const link = await db.oauth_links.findFirst({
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
        { schoolId: tenant?.school_id },
        db,
      );
    }
    if (!profile.email)
      throw new BadRequestException('Provider did not supply an email');
    const email = profile.email.toLowerCase();
    const existing = await db.users.findUnique({ where: { email } });
    if (existing) {
      throw new ConflictException(
        'Email already belongs to another account; account linking requires authenticated flow',
      );
    }
    const user = await db.users.create({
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
      { schoolId: tenant?.school_id },
      db,
    );
  }
}
