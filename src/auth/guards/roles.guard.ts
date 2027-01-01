import {
  CanActivate,
  ExecutionContext,
  Injectable,
  Optional,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { CentralPrismaService } from '../../central/central-prisma.service';
import { ConnectionManager } from '../../tenants/connection-manager.service';

export const REQUIRED_ROLES = 'required_roles';
export const REQUIRED_PERMISSIONS = 'required_permissions';

interface GuardUser {
  id: string;
  role?: string;
  school_id?: string;
}

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    @Optional() private readonly connections?: ConnectionManager,
    @Optional() private readonly central?: CentralPrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const requiredRoles =
      this.reflector.getAllAndOverride<string[]>(REQUIRED_ROLES, [
        context.getHandler(),
        context.getClass(),
      ]) ?? [];
    const requiredPermissions =
      this.reflector.getAllAndOverride<string[]>(REQUIRED_PERMISSIONS, [
        context.getHandler(),
        context.getClass(),
      ]) ?? [];
    if (!requiredRoles.length && !requiredPermissions.length) return true;

    const request = context.switchToHttp().getRequest<{ user?: GuardUser }>();
    const user = request.user;
    if (!user?.id) return false;

    if (user.role === 'developer') {
      if (!this.central) return false;
      const developer = await this.central.developers.findUnique({
        where: { id: user.id },
      });
      return Boolean(
        developer &&
        developer.status === 'active' &&
        (!requiredRoles.length || requiredRoles.includes('developer')) &&
        requiredPermissions.length === 0,
      );
    }

    if (!user.school_id || !this.connections) return false;
    const db = await this.connections.getClient(user.school_id);
    const memberships = await db.user_roles.findMany({
      where: { user_id: user.id },
      include: {
        roles: {
          include: { role_permissions: { include: { permissions: true } } },
        },
      },
    });
    const roleCodes = memberships.map((membership) => membership.roles.code);
    const permissionCodes = memberships.flatMap((membership) =>
      membership.roles.role_permissions.map((item) => item.permissions.code),
    );
    const rolesAllowed =
      !requiredRoles.length ||
      requiredRoles.some((code) => roleCodes.includes(code));
    const permissionsAllowed = requiredPermissions.every((code) =>
      permissionCodes.includes(code),
    );
    return rolesAllowed && permissionsAllowed;
  }
}
