import { Reflector } from '@nestjs/core';
import {
  RolesGuard,
  REQUIRED_PERMISSIONS,
  REQUIRED_ROLES,
} from './roles.guard';
import { PrismaService } from '../../prisma/prisma.service';
import { CentralPrismaService } from '../../central/central-prisma.service';

describe('RolesGuard', () => {
  let reflector: jest.Mocked<Pick<Reflector, 'getAllAndOverride'>>;
  let prisma: { user_roles: { findMany: jest.Mock } };
  let central: { developers: { findUnique: jest.Mock } };
  let connections: { getClient: jest.Mock };
  let guard: RolesGuard;
  const handler = () => undefined;
  const controller = class {};

  function context(user?: { id: string; role?: string; school_id?: string }) {
    const requestUser = user && user.role !== 'developer'
      ? { ...user, school_id: user.school_id ?? 'school-1' }
      : user;
    return {
      getHandler: () => handler,
      getClass: () => controller,
      switchToHttp: () => ({ getRequest: () => ({ user: requestUser }) }),
    } as never;
  }

  beforeEach(() => {
    reflector = { getAllAndOverride: jest.fn().mockReturnValue(undefined) };
    prisma = { user_roles: { findMany: jest.fn() } };
    central = { developers: { findUnique: jest.fn() } };
    connections = { getClient: jest.fn().mockResolvedValue(prisma) };
    guard = new RolesGuard(
      reflector as unknown as Reflector,
      prisma as unknown as PrismaService,
      connections as never,
      central as unknown as CentralPrismaService,
    );
  });

  it('allows routes without role or permission metadata', async () => {
    await expect(guard.canActivate(context())).resolves.toBe(true);
    expect(prisma.user_roles.findMany).not.toHaveBeenCalled();
  });

  it('denies a protected route without an authenticated user', async () => {
    reflector.getAllAndOverride.mockImplementation((key) =>
      key === REQUIRED_ROLES ? ['admin'] : [],
    );
    await expect(guard.canActivate(context())).resolves.toBe(false);
  });

  it('allows a user with a required role', async () => {
    reflector.getAllAndOverride.mockImplementation((key) =>
      key === REQUIRED_ROLES ? ['admin'] : [],
    );
    prisma.user_roles.findMany.mockResolvedValue([
      { roles: { code: 'admin', role_permissions: [] } },
    ]);
    await expect(guard.canActivate(context({ id: 'u1' }))).resolves.toBe(true);
  });

  it('denies a user without a required role', async () => {
    reflector.getAllAndOverride.mockImplementation((key) =>
      key === REQUIRED_ROLES ? ['admin'] : [],
    );
    prisma.user_roles.findMany.mockResolvedValue([
      { roles: { code: 'teacher', role_permissions: [] } },
    ]);
    await expect(guard.canActivate(context({ id: 'u1' }))).resolves.toBe(false);
  });

  it('checks required permissions across assigned roles', async () => {
    reflector.getAllAndOverride.mockImplementation((key) =>
      key === REQUIRED_PERMISSIONS ? ['users.read'] : [],
    );
    prisma.user_roles.findMany.mockResolvedValue([
      {
        roles: {
          code: 'admin',
          role_permissions: [{ permissions: { code: 'users.read' } }],
        },
      },
    ]);
    await expect(guard.canActivate(context({ id: 'u1' }))).resolves.toBe(true);
  });

  it('denies missing permissions', async () => {
    reflector.getAllAndOverride.mockImplementation((key) =>
      key === REQUIRED_PERMISSIONS ? ['users.write'] : [],
    );
    prisma.user_roles.findMany.mockResolvedValue([
      {
        roles: {
          code: 'teacher',
          role_permissions: [{ permissions: { code: 'users.read' } }],
        },
      },
    ]);
    await expect(guard.canActivate(context({ id: 'u1' }))).resolves.toBe(false);
  });
  it('authorizes developer role from the central developers table', async () => {
    reflector.getAllAndOverride.mockImplementation((key) =>
      key === REQUIRED_ROLES ? ['developer'] : [],
    );
    central.developers.findUnique.mockResolvedValue({ id: 'd1', status: 'active' });
    await expect(guard.canActivate(context({ id: 'd1', role: 'developer' }))).resolves.toBe(true);
    expect(prisma.user_roles.findMany).not.toHaveBeenCalled();
  });

  it('rejects an inactive central developer', async () => {
    reflector.getAllAndOverride.mockImplementation((key) =>
      key === REQUIRED_ROLES ? ['developer'] : [],
    );
    central.developers.findUnique.mockResolvedValue({ id: 'd1', status: 'disabled' });
    await expect(guard.canActivate(context({ id: 'd1', role: 'developer' }))).resolves.toBe(false);
  });
});

