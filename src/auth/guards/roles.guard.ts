import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { PrismaService } from '../../prisma/prisma.service';

export const REQUIRED_ROLES = 'required_roles';
export const REQUIRED_PERMISSIONS = 'required_permissions';

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly prisma: PrismaService,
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

    const request = context
      .switchToHttp()
      .getRequest<{ user?: { id: string } }>();
    if (!request.user?.id) return false;
    const memberships = await this.prisma.user_roles.findMany({
      where: { user_id: request.user.id },
      include: {
        roles: {
          include: {
            role_permissions: { include: { permissions: true } },
          },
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
