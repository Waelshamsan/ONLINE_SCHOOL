import {
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { AuthGuard } from '@nestjs/passport';
import type { Request } from 'express';
import { CentralPrismaService } from '../../central/central-prisma.service';
import type { AuthenticatedUser } from '../decorators/current-user.decorator';

interface SetupPayload {
  sub?: string;
  scope?: string;
  school_id?: string | null;
}

type AuthRequest = Request & { user?: AuthenticatedUser };

@Injectable()
export class DeveloperSetupOrAccessGuard extends AuthGuard('jwt') {
  constructor(
    private readonly jwt: JwtService,
    private readonly config: ConfigService,
    private readonly central: CentralPrismaService,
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

    if (payload.scope === 'developer_2fa_setup') {
      if (
        !payload.sub ||
        (payload.school_id !== undefined && payload.school_id !== null)
      ) {
        throw new UnauthorizedException('Invalid developer setup token');
      }
      const developer = await this.central.developers.findUnique({
        where: { id: payload.sub },
      });
      if (
        !developer ||
        developer.status !== 'active' ||
        developer.two_factor_enabled
      ) {
        throw new UnauthorizedException('Developer account is unavailable');
      }
      request.user = {
        id: developer.id,
        role: 'developer',
        email: developer.email,
        tokenScope: 'developer_2fa_setup',
      };
      return true;
    }

    if (payload.scope !== undefined && payload.scope !== 'access')
      throw new UnauthorizedException('Invalid token scope');
    const allowed = await super.canActivate(context);
    if (request.user?.role !== 'developer')
      throw new UnauthorizedException('Invalid developer access token');
    return Boolean(allowed);
  }
}
