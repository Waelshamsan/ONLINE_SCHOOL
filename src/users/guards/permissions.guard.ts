import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { PrismaService } from '../../prisma/prisma.service';
import { USER_PERMISSIONS_KEY } from '../decorators/permissions.decorator';

interface AuthenticatedRequest {
  user?: { id?: string; role?: string };
  params?: { id?: string };
  tenant?: { school_id?: string };
}

@Injectable()
export class PermissionsGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const required =
      this.reflector.getAllAndOverride<string[]>(USER_PERMISSIONS_KEY, [
        context.getHandler(),
        context.getClass(),
      ]) ?? [];
    if (!required.length) return true;

    const request = context
      .switchToHttp()
      .getRequest<AuthenticatedRequest>();
    const user = request.user;

    // Developers are platform administrators. TenantMiddleware resolves the
    // requested school before guards run; the route then uses that school DB.
    if (user?.role === 'developer') return true;

    const userId = user?.id;
    if (!userId) return false;

    if (
      context.getHandler().name === 'findOne' &&
      request.params?.id === userId
    ) {
      return true;
    }

    const memberships = await this.prisma.user_roles.findMany({
      where: { user_id: userId },
      include: {
        roles: {
          include: { role_permissions: { include: { permissions: true } } },
        },
      },
    });
    const granted = new Set(
      memberships.flatMap((membership) =>
        membership.roles.role_permissions.map(
          (rolePermission) => rolePermission.permissions.code,
        ),
      ),
    );
    return required.every((code) => granted.has(code));
  }
}
