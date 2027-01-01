import {
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { AuthGuard } from '@nestjs/passport';
import type { Request } from 'express';
import { ConnectionManager } from '../../tenants/connection-manager.service';
import type { AuthenticatedUser } from '../decorators/current-user.decorator';

interface SetupPayload {
  sub?: string;
  scope?: string;
  school_id?: string;
}

type AuthRequest = Request & { user?: AuthenticatedUser };

@Injectable()
export class SetupOrAccessGuard extends AuthGuard('jwt') {
  constructor(
    private readonly jwt: JwtService,
    private readonly config: ConfigService,
    private readonly connections: ConnectionManager,
  ) {
    super();
  }

  override async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AuthRequest>();
    const header = request.headers.authorization;
    if (typeof header !== 'string')
      throw new UnauthorizedException('Missing bearer token');
    const [scheme, token] = header.split(' ');
    if (scheme !== 'Bearer' || !token)
      throw new UnauthorizedException('Missing bearer token');

    let payload: SetupPayload;
    try {
      payload = await this.jwt.verifyAsync<SetupPayload>(token, {
        secret: this.config.getOrThrow<string>('JWT_SECRET'),
      });
    } catch {
      throw new UnauthorizedException('Invalid token');
    }

    if (payload.scope === '2fa_setup') {
      if (!payload.sub || !payload.school_id)
        throw new UnauthorizedException('Invalid setup token');
      const db = await this.connections.getClient(payload.school_id);
      const user = await db.users.findUnique({ where: { id: payload.sub } });
      if (
        !user ||
        user.deleted_at ||
        user.status !== 'active' ||
        user.is_suspended ||
        user.two_factor_enabled
      ) {
        throw new UnauthorizedException('Account is unavailable');
      }
      request.user = {
        id: user.id,
        role: user.role,
        email: user.email,
        school_id: payload.school_id,
        tokenScope: '2fa_setup',
      };
      return true;
    }

    if (payload.scope !== undefined && payload.scope !== 'access')
      throw new UnauthorizedException('Invalid token scope');
    const allowed = await super.canActivate(context);
    if (!request.user?.school_id)
      throw new UnauthorizedException('Invalid school access token');
    return Boolean(allowed);
  }
}
