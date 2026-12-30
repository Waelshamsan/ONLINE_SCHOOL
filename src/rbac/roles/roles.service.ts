import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateRoleDto } from './dto/create-role.dto';
import { UpdateRoleDto } from './dto/update-role.dto';

@Injectable()
export class RolesService {
  constructor(private readonly prisma: PrismaService) {}

  findAll() {
    return this.prisma.roles.findMany({ orderBy: { code: 'asc' } });
  }

  async findOne(id: string) {
    const role = await this.prisma.roles.findUnique({ where: { id } });
    if (!role) throw new NotFoundException('Role not found');
    return role;
  }

  async create(dto: CreateRoleDto) {
    try {
      return await this.prisma.roles.create({
        data: { ...dto, is_system: false },
      });
    } catch (error) {
      if (this.isCode(error, 'P2002'))
        throw new ConflictException('Role code already exists');
      throw error;
    }
  }

  async update(id: string, dto: UpdateRoleDto) {
    await this.findOne(id);
    try {
      return await this.prisma.roles.update({ where: { id }, data: dto });
    } catch (error) {
      if (this.isCode(error, 'P2025'))
        throw new NotFoundException('Role not found');
      throw error;
    }
  }

  async remove(id: string) {
    const role = await this.findOne(id);
    if (role.is_system)
      throw new ForbiddenException('System roles cannot be deleted');
    try {
      await this.prisma.roles.delete({ where: { id } });
      return { success: true };
    } catch (error) {
      if (this.isCode(error, 'P2003'))
        throw new ConflictException(
          'Role is still assigned or has permissions',
        );
      if (this.isCode(error, 'P2025'))
        throw new NotFoundException('Role not found');
      throw error;
    }
  }

  async getPermissions(id: string) {
    await this.findOne(id);
    const rows = await this.prisma.role_permissions.findMany({
      where: { role_id: id },
      include: { permissions: true },
      orderBy: { permissions: { code: 'asc' } },
    });
    return rows.map((row) => row.permissions);
  }

  async setPermissions(id: string, permissionIds: string[]) {
    await this.findOne(id);
    const uniqueIds = [...new Set(permissionIds)];
    const found = await this.prisma.permissions.count({
      where: { id: { in: uniqueIds } },
    });
    if (found !== uniqueIds.length)
      throw new BadRequestException('One or more permissions do not exist');
    return this.prisma.$transaction(async (tx) => {
      await tx.role_permissions.deleteMany({ where: { role_id: id } });
      if (uniqueIds.length) {
        await tx.role_permissions.createMany({
          data: uniqueIds.map((permission_id) => ({
            role_id: id,
            permission_id,
          })),
          skipDuplicates: true,
        });
      }
      return tx.role_permissions
        .findMany({
          where: { role_id: id },
          include: { permissions: true },
          orderBy: { permissions: { code: 'asc' } },
        })
        .then((rows) => rows.map((row) => row.permissions));
    });
  }

  private isCode(error: unknown, code: string): boolean {
    return (
      typeof error === 'object' &&
      error !== null &&
      'code' in error &&
      error.code === code
    );
  }
}
