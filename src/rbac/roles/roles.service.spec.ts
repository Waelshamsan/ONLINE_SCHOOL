import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { RolesService } from './roles.service';
import { PrismaService } from '../../prisma/prisma.service';

type RolesPrismaMock = {
  roles: {
    findMany: jest.Mock;
    findUnique: jest.Mock;
    create: jest.Mock;
    update: jest.Mock;
    delete: jest.Mock;
  };
  permissions: { count: jest.Mock };
  role_permissions: {
    findMany: jest.Mock;
    deleteMany: jest.Mock;
    createMany: jest.Mock;
  };
  $transaction: jest.Mock;
};

describe('RolesService', () => {
  let service: RolesService;
  let prisma: RolesPrismaMock;

  beforeEach(() => {
    prisma = {
      roles: {
        findMany: jest.fn(),
        findUnique: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
        delete: jest.fn(),
      },
      permissions: { count: jest.fn() },
      role_permissions: {
        findMany: jest.fn(),
        deleteMany: jest.fn(),
        createMany: jest.fn(),
      },
      $transaction: jest.fn(),
    };
    prisma.$transaction.mockImplementation(async (operation) => {
      if (typeof operation === 'function') {
        return operation(prisma as unknown as PrismaService);
      }
      return Promise.all(operation);
    });
    service = new RolesService(prisma as unknown as PrismaService);
  });

  it('lists roles and returns a role by id', async () => {
    prisma.roles.findMany.mockResolvedValue([]);
    prisma.roles.findUnique.mockResolvedValue({ id: 'r1' } as never);
    await expect(service.findAll()).resolves.toEqual([]);
    await expect(service.findOne('r1')).resolves.toEqual({ id: 'r1' });
  });

  it('throws not found for a missing role', async () => {
    prisma.roles.findUnique.mockResolvedValue(null);
    await expect(service.findOne('missing')).rejects.toBeInstanceOf(
      NotFoundException,
    );
    await expect(
      service.update('missing', { name_ar: 'x' }),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('creates a custom role and maps duplicate codes', async () => {
    prisma.roles.create.mockResolvedValue({
      id: 'r1',
      is_system: false,
    } as never);
    await expect(
      service.create({ code: 'custom', name_ar: 'مخصص', name_en: 'Custom' }),
    ).resolves.toEqual({ id: 'r1', is_system: false });
    expect(prisma.roles.create).toHaveBeenCalledWith({
      data: {
        code: 'custom',
        name_ar: 'مخصص',
        name_en: 'Custom',
        is_system: false,
      },
    });
    prisma.roles.create.mockRejectedValue({ code: 'P2002' });
    await expect(
      service.create({ code: 'custom', name_ar: 'مخصص', name_en: 'Custom' }),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('updates only supplied role names', async () => {
    prisma.roles.findUnique.mockResolvedValue({ id: 'r1' } as never);
    prisma.roles.update.mockResolvedValue({
      id: 'r1',
      name_ar: 'محدث',
    } as never);
    await expect(service.update('r1', { name_ar: 'محدث' })).resolves.toEqual({
      id: 'r1',
      name_ar: 'محدث',
    });
  });

  it('blocks deletion of system roles and deletes custom roles', async () => {
    prisma.roles.findUnique.mockResolvedValueOnce({
      id: 'r1',
      is_system: true,
    } as never);
    await expect(service.remove('r1')).rejects.toBeInstanceOf(
      ForbiddenException,
    );
    prisma.roles.findUnique.mockResolvedValueOnce({
      id: 'r2',
      is_system: false,
    } as never);
    prisma.roles.delete.mockResolvedValue({ id: 'r2' } as never);
    await expect(service.remove('r2')).resolves.toEqual({ success: true });
    prisma.roles.findUnique.mockResolvedValueOnce({
      id: 'r3',
      is_system: false,
    } as never);
    prisma.roles.delete.mockRejectedValue({ code: 'P2003' });
    await expect(service.remove('r3')).rejects.toBeInstanceOf(
      ConflictException,
    );
  });

  it('returns assigned permissions', async () => {
    prisma.roles.findUnique.mockResolvedValue({ id: 'r1' } as never);
    prisma.role_permissions.findMany.mockResolvedValue([
      { permissions: { id: 'p1' } },
    ] as never);
    await expect(service.getPermissions('r1')).resolves.toEqual([{ id: 'p1' }]);
  });

  it('replaces role permissions atomically and rejects unknown ids', async () => {
    prisma.roles.findUnique.mockResolvedValue({ id: 'r1' } as never);
    prisma.permissions.count.mockResolvedValue(2);
    prisma.role_permissions.findMany.mockResolvedValue([
      { permissions: { id: 'p1' } },
    ] as never);
    await expect(service.setPermissions('r1', ['p1', 'p2'])).resolves.toEqual([
      { id: 'p1' },
    ]);
    expect(prisma.role_permissions.deleteMany).toHaveBeenCalledWith({
      where: { role_id: 'r1' },
    });
    expect(prisma.role_permissions.createMany).toHaveBeenCalledWith({
      data: [
        { role_id: 'r1', permission_id: 'p1' },
        { role_id: 'r1', permission_id: 'p2' },
      ],
      skipDuplicates: true,
    });
    prisma.permissions.count.mockResolvedValue(0);
    await expect(
      service.setPermissions('r1', ['missing']),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('supports clearing all permissions from a role', async () => {
    prisma.roles.findUnique.mockResolvedValue({ id: 'r1' } as never);
    prisma.permissions.count.mockResolvedValue(0);
    prisma.role_permissions.findMany.mockResolvedValue([]);
    await expect(service.setPermissions('r1', [])).resolves.toEqual([]);
    expect(prisma.role_permissions.createMany).not.toHaveBeenCalled();
  });
});
