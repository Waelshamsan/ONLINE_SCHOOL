import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import * as argon2 from 'argon2';
import { PrismaService } from '../prisma/prisma.service';
import { CreateUserDto } from './dto/create-user.dto';
import { ListUsersDto } from './dto/list-users.dto';
import { UpdateMeDto } from './dto/update-me.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import { SCHOOL_ROLES, USER_SELECT } from './constants/user.constants';
@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}
  private encode(value: unknown, id: string) {
    return Buffer.from(JSON.stringify({ value, id })).toString('base64url');
  }
  private decode(
    cursor: string,
    sort: ListUsersDto['sort'],
  ): { value: string; id: string } {
    try {
      const v = JSON.parse(Buffer.from(cursor, 'base64url').toString()) as {
        value: string;
        id: string;
      };
      if (
        !v ||
        typeof v.id !== 'string' ||
        typeof v.value !== 'string' ||
        (sort === 'id' && v.value !== v.id)
      )
        throw new Error();
      return v;
    } catch {
      throw new BadRequestException('Invalid pagination cursor');
    }
  }
  async findAll(q: ListUsersDto) {
    const sort = q.sort ?? 'id',
      order = q.order ?? 'asc',
      where: Record<string, unknown> = {};
    if (!q.includeDeleted) where.deleted_at = null;
    if (q.role) where.role = q.role;
    if (q.status) where.status = q.status;
    if (q.is_suspended !== undefined) where.is_suspended = q.is_suspended;
    if (q.cursor) {
      const c = this.decode(q.cursor, sort),
        op = order === 'asc' ? 'gt' : 'lt',
        value = sort === 'created_at' ? new Date(c.value) : c.value;
      where.OR = [
        { [sort]: { [op]: value } },
        { [sort]: value, id: { [op]: c.id } },
      ];
    }
    const limit = q.limit ?? 20;
    const rows = await this.prisma.users.findMany({
      where: where as never,
      select: USER_SELECT,
      orderBy: [{ [sort]: order }, { id: order }] as never,
      take: limit + 1,
    });
    const hasMore = rows.length > limit,
      data = hasMore ? rows.slice(0, limit) : rows,
      last = data[data.length - 1] as Record<string, unknown> | undefined;
    const value = last?.[sort];
    return {
      data,
      nextCursor:
        hasMore && last
          ? this.encode(
              value instanceof Date ? value.toISOString() : value,
              last.id as string,
            )
          : null,
      hasMore,
    };
  }
  async findOne(id: string) {
    const user = await this.prisma.users.findFirst({
      where: { id, deleted_at: null },
      select: USER_SELECT,
    });
    if (!user) throw new NotFoundException('User not found');
    return user;
  }
  async create(dto: CreateUserDto) {
    if (!SCHOOL_ROLES.includes(dto.role))
      throw new BadRequestException('Unsupported school role');
    const password_hash = dto.password
      ? await argon2.hash(dto.password, { type: argon2.argon2id })
      : null;
    try {
      return await this.prisma.$transaction(async (tx) => {
        const user = await tx.users.create({
          data: {
            email: dto.email.toLowerCase(),
            full_name: dto.full_name,
            role: dto.role,
            phone: dto.phone,
            national_id: dto.national_id,
            preferred_language: dto.preferred_language ?? 'ar',
            password_hash,
            auth_provider: 'local',
          },
          select: USER_SELECT,
        });
        const role = await tx.roles.findUnique({
          where: { code: dto.role },
          select: { id: true },
        });
        if (!role) throw new BadRequestException('Role does not exist');
        // AFTER INSERT trigger inserts the same mapping; upsert keeps explicit sync idempotent.
        await tx.user_roles.upsert({
          where: { user_id_role_id: { user_id: user.id, role_id: role.id } },
          create: { user_id: user.id, role_id: role.id },
          update: {},
        });
        return user;
      });
    } catch (e) {
      if (
        typeof e === 'object' &&
        e !== null &&
        'code' in e &&
        e.code === 'P2002'
      )
        throw new ConflictException('Email already exists');
      throw e;
    }
  }
  async update(id: string, dto: UpdateUserDto) {
    if (dto.role && !SCHOOL_ROLES.includes(dto.role))
      throw new BadRequestException('Unsupported school role');
    try {
      return await this.prisma.users.update({
        where: { id, deleted_at: null },
        data: dto,
        select: USER_SELECT,
      });
    } catch (e) {
      if (
        typeof e === 'object' &&
        e !== null &&
        'code' in e &&
        e.code === 'P2025'
      )
        throw new NotFoundException('User not found');
      if (
        typeof e === 'object' &&
        e !== null &&
        'code' in e &&
        e.code === 'P2002'
      )
        throw new ConflictException('Email already exists');
      throw e;
    }
  }
  async updateMe(id: string, dto: UpdateMeDto) {
    try {
      return await this.prisma.users.update({
        where: { id, deleted_at: null },
        data: dto,
        select: USER_SELECT,
      });
    } catch (e) {
      if (
        typeof e === 'object' &&
        e !== null &&
        'code' in e &&
        e.code === 'P2025'
      )
        throw new NotFoundException('User not found');
      throw e;
    }
  }
  async remove(id: string) {
    try {
      await this.prisma.users.update({
        where: { id, deleted_at: null },
        data: { deleted_at: new Date() },
        select: { id: true },
      });
      return { success: true };
    } catch (e) {
      if (
        typeof e === 'object' &&
        e !== null &&
        'code' in e &&
        e.code === 'P2025'
      )
        throw new NotFoundException('User not found');
      throw e;
    }
  }
  async hasPermission(userId: string, code: string) {
    const rows = await this.prisma.user_roles.findMany({
      where: { user_id: userId },
      include: {
        roles: {
          include: { role_permissions: { include: { permissions: true } } },
        },
      },
    });
    return rows.some((r) =>
      r.roles.role_permissions.some((p) => p.permissions.code === code),
    );
  }
  assertCanSuspend(value: boolean | undefined, allowed: boolean) {
    if (value !== undefined && !allowed)
      throw new ForbiddenException('Missing users.suspend permission');
  }
}
