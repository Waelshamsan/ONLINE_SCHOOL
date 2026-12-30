import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { PrismaService } from '../../prisma/prisma.service';
import { USER_PERMISSIONS_KEY } from '../decorators/permissions.decorator';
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
      .getRequest<{ user?: { id: string }; params?: { id?: string } }>();
    const userId = request.user?.id;
    if (!userId) return false;
    if (
      context.getHandler().name === 'findOne' &&
      request.params?.id === userId
    )
      return true;
    const memberships = await this.prisma.user_roles.findMany({
      where: { user_id: userId },
      include: {
        roles: {
          include: { role_permissions: { include: { permissions: true } } },
        },
      },
    });
    const granted = new Set(
      memberships.flatMap((m) =>
        m.roles.role_permissions.map((p) => p.permissions.code),
      ),
    );
    return required.every((code) => granted.has(code));
  }
}
