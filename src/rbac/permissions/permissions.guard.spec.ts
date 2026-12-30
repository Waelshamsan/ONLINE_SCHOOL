import { ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { PermissionsGuard } from '../../users/guards/permissions.guard';
import { PrismaService } from '../../prisma/prisma.service';

describe('RBAC permission enforcement', () => {
  it('denies a user who does not hold the required permission', async () => {
    const reflector = {
      getAllAndOverride: jest.fn().mockReturnValue(['roles.create']),
    };
    const prisma = {
      user_roles: {
        findMany: jest
          .fn()
          .mockResolvedValue([{ roles: { role_permissions: [] } }]),
      },
    };
    const guard = new PermissionsGuard(
      reflector as unknown as Reflector,
      prisma as unknown as PrismaService,
    );
    const handler = function createRole() {
      return undefined;
    };
    const context = {
      getHandler: () => handler,
      getClass: () => class RolesController {},
      switchToHttp: () => ({
        getRequest: () => ({ user: { id: 'u1' }, params: { id: 'r1' } }),
      }),
    } as unknown as ExecutionContext;
    await expect(guard.canActivate(context)).resolves.toBe(false);
  });
});
