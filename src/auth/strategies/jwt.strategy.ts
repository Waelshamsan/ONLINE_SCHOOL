import { Injectable, UnauthorizedException, Optional } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { CentralPrismaService } from '../../central/central-prisma.service';
import { ConnectionManager } from '../../tenants/connection-manager.service';

interface JwtPayload {
  sub: string;
  role: string;
  email: string;
  school_id?: string | null;
  scope?: string;
}

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(
    config: ConfigService,
    @Optional() private readonly connections?: ConnectionManager,
    @Optional() private readonly central?: CentralPrismaService,
  ) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: config.getOrThrow<string>('JWT_SECRET'),
    });
  }

  async validate(
    payload: JwtPayload,
  ): Promise<{ id: string; role: string; email: string; school_id?: string }> {
    if (
      payload.scope === '2fa_setup' ||
      payload.scope === 'developer_2fa_setup'
    ) {
      throw new UnauthorizedException('Invalid token scope');
    }
    if (payload.role === 'developer') {
      if (!this.central || !payload.sub || payload.school_id !== null)
        throw new UnauthorizedException('Invalid developer token');
      const developer = await this.central.developers.findUnique({
        where: { id: payload.sub },
      });
      if (!developer || developer.status !== 'active')
        throw new UnauthorizedException('Developer account is unavailable');
      return { id: developer.id, role: 'developer', email: developer.email };
    }

    if (!payload.school_id || !this.connections) {
      throw new UnauthorizedException(
        'School identity is missing from the access token',
      );
    }
    const db = await this.connections.getClient(payload.school_id);
    const user = await db.users.findUnique({ where: { id: payload.sub } });
    if (
      !user ||
      user.deleted_at ||
      user.status !== 'active' ||
      user.is_suspended
    ) {
      throw new UnauthorizedException('Account is unavailable');
    }
    return {
      id: user.id,
      role: user.role,
      email: user.email,
      ...(payload.school_id ? { school_id: payload.school_id } : {}),
    };
  }
}
