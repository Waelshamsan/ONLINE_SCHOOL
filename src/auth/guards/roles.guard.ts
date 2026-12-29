import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { PrismaService } from '../../prisma/prisma.service';

export const REQUIRED_ROLES = 'required_roles';

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const required = this.reflector.getAllAndOverride<string[]>(REQUIRED_ROLES, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (!required?.length) return true;
    const request = context.switchToHttp().getRequest<{ user?: { id: string } }>();
    if (!request.user?.id) return false;
    const memberships = await this.prisma.user_roles.findMany({
      where: { user_id: request.user.id },
      include: { roles: { include: { role_permissions: { include: { permissions: true } } } } },
    });
    const codes = memberships.map((membership) => membership.roles.code);
    return required.some((role) => codes.includes(role));
  }
}
