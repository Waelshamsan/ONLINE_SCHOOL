import { Injectable, UnauthorizedException, Optional } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { PrismaService } from '../../prisma/prisma.service';
import { ConnectionManager } from '../../tenants/connection-manager.service';

interface JwtPayload {
  sub: string;
  role: string;
  email: string;
  school_id?: string;
}

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(
    config: ConfigService,
    private readonly prisma: PrismaService,
    @Optional() private readonly connections?: ConnectionManager,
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
    const db = payload.school_id && this.connections
      ? await this.connections.getClient(payload.school_id)
      : this.prisma;
    const user = await db.users.findUnique({
      where: { id: payload.sub },
    });
    if (
      !user ||
      user.deleted_at ||
      user.status !== 'active' ||
      user.is_suspended
    ) {
      throw new UnauthorizedException('Account is unavailable');
    }
    return { id: user.id, role: user.role, email: user.email, ...(payload.school_id ? { school_id: payload.school_id } : {}) };
  }
}
