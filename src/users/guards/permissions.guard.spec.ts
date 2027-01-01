import { ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { PermissionsGuard } from './permissions.guard';
import { PrismaService } from '../../prisma/prisma.service';

describe('PermissionsGuard', () => {
  const makeContext = (
    handler: (...args: never[]) => unknown,
    request: unknown,
  ): ExecutionContext =>
    ({
      getHandler: () => handler,
      getClass: () => class Test {},
      switchToHttp: () => ({ getRequest: () => request }),
    }) as unknown as ExecutionContext;

  it('allows a developer to access the selected school audit route', async () => {
    const reflector = {
      getAllAndOverride: jest.fn().mockReturnValue(['audit.view']),
    };
    const prisma = { user_roles: { findMany: jest.fn() } };
    const guard = new PermissionsGuard(
      reflector as unknown as Reflector,
      prisma as unknown as PrismaService,
    );

    await expect(
      guard.canActivate(
        makeContext(
          function findAll() {
            return undefined;
          },
          {
            user: { id: 'developer-1', role: 'developer' },
            tenant: { school_id: 'school-123' },
          },
        ),
      ),
    ).resolves.toBe(true);
    expect(prisma.user_roles.findMany).not.toHaveBeenCalled();
  });

  it('allows self access to findOne without users.view', async () => {
    const reflector = {
      getAllAndOverride: jest.fn().mockReturnValue(['users.view']),
    };
    const prisma = { user_roles: { findMany: jest.fn() } };
    const guard = new PermissionsGuard(
      reflector as unknown as Reflector,
      prisma as unknown as PrismaService,
    );
    const handler = function findOne() {
      return undefined;
    };

    await expect(
      guard.canActivate(
        makeContext(handler, { user: { id: 'u1' }, params: { id: 'u1' } }),
      ),
    ).resolves.toBe(true);
    expect(prisma.user_roles.findMany).not.toHaveBeenCalled();
  });

  it('allows routes without required permissions', async () => {
    const reflector = {
      getAllAndOverride: jest.fn().mockReturnValue(undefined),
    };
    const prisma = { user_roles: { findMany: jest.fn() } };
    const guard = new PermissionsGuard(
      reflector as unknown as Reflector,
      prisma as unknown as PrismaService,
    );

    await expect(
      guard.canActivate(
        makeContext(
          function route() {
            return undefined;
          },
          { user: { id: 'u1' } },
        ),
      ),
    ).resolves.toBe(true);
    expect(prisma.user_roles.findMany).not.toHaveBeenCalled();
  });

  it('denies when the request has no authenticated user id', async () => {
    const reflector = {
      getAllAndOverride: jest.fn().mockReturnValue(['users.view']),
    };
    const prisma = { user_roles: { findMany: jest.fn() } };
    const guard = new PermissionsGuard(
      reflector as unknown as Reflector,
      prisma as unknown as PrismaService,
    );

    await expect(
      guard.canActivate(
        makeContext(
          function route() {
            return undefined;
          },
          { user: {} },
        ),
      ),
    ).resolves.toBe(false);
    expect(prisma.user_roles.findMany).not.toHaveBeenCalled();
  });

  it('checks permissions through user_roles and role_permissions', async () => {
    const reflector = {
      getAllAndOverride: jest
        .fn()
        .mockReturnValue(['users.view', 'users.edit']),
    };
    const prisma = {
      user_roles: {
        findMany: jest.fn().mockResolvedValue([
          {
            roles: {
              role_permissions: [
                { permissions: { code: 'users.view' } },
                { permissions: { code: 'users.edit' } },
              ],
            },
          },
        ]),
      },
    };
    const guard = new PermissionsGuard(
      reflector as unknown as Reflector,
      prisma as unknown as PrismaService,
    );

    await expect(
      guard.canActivate(
        makeContext(
          function findAll() {
            return undefined;
          },
          { user: { id: 'u1' }, params: {} },
        ),
      ),
    ).resolves.toBe(true);
    expect(prisma.user_roles.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { user_id: 'u1' } }),
    );
  });

  it('denies when at least one required permission is missing', async () => {
    const reflector = {
      getAllAndOverride: jest
        .fn()
        .mockReturnValue(['users.view', 'users.delete']),
    };
    const prisma = {
      user_roles: {
        findMany: jest.fn().mockResolvedValue([
          {
            roles: {
              role_permissions: [{ permissions: { code: 'users.view' } }],
            },
          },
        ]),
      },
    };
    const guard = new PermissionsGuard(
      reflector as unknown as Reflector,
      prisma as unknown as PrismaService,
    );

    await expect(
      guard.canActivate(
        makeContext(
          function findAll() {
            return undefined;
          },
          { user: { id: 'u1' } },
        ),
      ),
    ).resolves.toBe(false);
  });
});
