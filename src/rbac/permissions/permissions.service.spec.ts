import {
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { PermissionsService } from './permissions.service';
import { PrismaService } from '../../prisma/prisma.service';

type PermissionsPrismaMock = {
  permissions: {
    findMany: jest.Mock;
    findUnique: jest.Mock;
    create: jest.Mock;
    update: jest.Mock;
    delete: jest.Mock;
  };
  role_permissions: { count: jest.Mock };
};

describe('PermissionsService', () => {
  let service: PermissionsService;
  let prisma: PermissionsPrismaMock;

  beforeEach(() => {
    prisma = {
      permissions: {
        findMany: jest.fn(),
        findUnique: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
        delete: jest.fn(),
      },
      role_permissions: { count: jest.fn() },
    };
    service = new PermissionsService(prisma as unknown as PrismaService);
  });

  it('lists permissions and returns one permission', async () => {
    prisma.permissions.findMany.mockResolvedValue([]);
    prisma.permissions.findUnique.mockResolvedValue({ id: 'p1' } as never);
    await expect(service.findAll()).resolves.toEqual([]);
    await expect(service.findOne('p1')).resolves.toEqual({ id: 'p1' });
  });

  it('throws not found for missing permissions', async () => {
    prisma.permissions.findUnique.mockResolvedValue(null);
    await expect(service.findOne('p0')).rejects.toBeInstanceOf(
      NotFoundException,
    );
    await expect(
      service.update('p0', { module: 'users' }),
    ).rejects.toBeInstanceOf(NotFoundException);
    await expect(service.remove('p0')).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('creates permissions and maps duplicate codes', async () => {
    prisma.permissions.create.mockResolvedValue({ id: 'p1' } as never);
    await expect(
      service.create({ code: 'users.view', module: 'users' }),
    ).resolves.toEqual({ id: 'p1' });
    prisma.permissions.create.mockRejectedValue({ code: 'P2002' });
    await expect(
      service.create({ code: 'users.view', module: 'users' }),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('updates description and module without changing code', async () => {
    prisma.permissions.findUnique.mockResolvedValue({ id: 'p1' } as never);
    prisma.permissions.update.mockResolvedValue({
      id: 'p1',
      module: 'accounts',
    } as never);
    await expect(service.update('p1', { module: 'accounts' })).resolves.toEqual(
      { id: 'p1', module: 'accounts' },
    );
    expect(prisma.permissions.update).toHaveBeenCalledWith({
      where: { id: 'p1' },
      data: { module: 'accounts' },
    });
  });

  it('blocks deletion while linked and deletes an unlinked permission', async () => {
    prisma.permissions.findUnique.mockResolvedValue({ id: 'p1' } as never);
    prisma.role_permissions.count.mockResolvedValue(1);
    await expect(service.remove('p1')).rejects.toBeInstanceOf(
      ForbiddenException,
    );
    prisma.role_permissions.count.mockResolvedValue(0);
    prisma.permissions.delete.mockResolvedValue({ id: 'p1' } as never);
    await expect(service.remove('p1')).resolves.toEqual({ success: true });
    expect(prisma.role_permissions.count).toHaveBeenCalledWith({
      where: { permission_id: 'p1' },
    });
  });

  it('maps foreign-key deletion failures to conflict', async () => {
    prisma.permissions.findUnique.mockResolvedValue({ id: 'p1' } as never);
    prisma.role_permissions.count.mockResolvedValue(0);
    prisma.permissions.delete.mockRejectedValue({ code: 'P2003' });
    await expect(service.remove('p1')).rejects.toBeInstanceOf(
      ConflictException,
    );
  });
});
