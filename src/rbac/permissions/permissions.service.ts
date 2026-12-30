import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { CreatePermissionDto } from './dto/create-permission.dto';
import { UpdatePermissionDto } from './dto/update-permission.dto';

@Injectable()
export class PermissionsService {
  constructor(private readonly prisma: PrismaService) {}

  findAll() {
    return this.prisma.permissions.findMany({ orderBy: { code: 'asc' } });
  }

  async findOne(id: string) {
    const permission = await this.prisma.permissions.findUnique({
      where: { id },
    });
    if (!permission) throw new NotFoundException('Permission not found');
    return permission;
  }

  async create(dto: CreatePermissionDto) {
    try {
      return await this.prisma.permissions.create({ data: dto });
    } catch (error) {
      if (this.isCode(error, 'P2002'))
        throw new ConflictException('Permission code already exists');
      throw error;
    }
  }

  async update(id: string, dto: UpdatePermissionDto) {
    await this.findOne(id);
    return this.prisma.permissions.update({ where: { id }, data: dto });
  }

  async remove(id: string) {
    await this.findOne(id);
    const linked = await this.prisma.role_permissions.count({
      where: { permission_id: id },
    });
    if (linked > 0)
      throw new ForbiddenException(
        'Permission is assigned to one or more roles',
      );
    try {
      await this.prisma.permissions.delete({ where: { id } });
      return { success: true };
    } catch (error) {
      if (this.isCode(error, 'P2003'))
        throw new ConflictException('Permission is still referenced');
      if (this.isCode(error, 'P2025'))
        throw new NotFoundException('Permission not found');
      throw error;
    }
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
