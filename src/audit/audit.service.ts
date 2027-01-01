import { BadRequestException, Injectable } from '@nestjs/common';
import type { Prisma } from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';

export interface CreateAuditLogInput {
  actor_id: string | null;
  action: string;
  entity_type: string;
  entity_id?: string | null;
  before_json?: Prisma.InputJsonValue | null;
  after_json?: Prisma.InputJsonValue | null;
  ip_address?: string | null;
  user_agent?: string | null;
}

@Injectable()
export class AuditService {
  constructor(private readonly prisma: PrismaService) {}

  async log(input: CreateAuditLogInput) {
    return this.prisma.audit_logs.create({
      data: {
        actor_id: input.actor_id,
        action: input.action,
        entity_type: input.entity_type,
        entity_id: input.entity_id ?? null,
        before_json: input.before_json ?? undefined,
        after_json: input.after_json ?? undefined,
        ip_address: input.ip_address ?? undefined,
        user_agent: input.user_agent ?? undefined,
      },
    });
  }

  async findAll(query: {
    cursor?: string;
    limit?: number;
    action?: string;
    entity_type?: string;
    actor_id?: string;
    from_date?: string;
    to_date?: string;
    order?: 'asc' | 'desc';
  }) {
    const order = query.order ?? 'desc';
    const where: Record<string, unknown> = {};
    if (query.action) where.action = query.action;
    if (query.entity_type) where.entity_type = query.entity_type;
    if (query.actor_id) where.actor_id = query.actor_id;
    if (query.from_date || query.to_date) {
      where.created_at = {
        ...(query.from_date ? { gte: new Date(query.from_date) } : {}),
        ...(query.to_date ? { lte: new Date(query.to_date) } : {}),
      };
    }

    if (query.cursor) {
      let cursor: { id: string; created_at: string };
      try {
        cursor = JSON.parse(
          Buffer.from(query.cursor, 'base64url').toString('utf8'),
        ) as { id: string; created_at: string };
        if (
          typeof cursor.id !== 'string' ||
          typeof cursor.created_at !== 'string' ||
          Number.isNaN(Date.parse(cursor.created_at))
        ) {
          throw new Error();
        }
      } catch {
        throw new BadRequestException('Invalid audit pagination cursor');
      }

      const date = new Date(cursor.created_at);
      const operator = order === 'asc' ? 'gt' : 'lt';
      where.OR = [
        { created_at: { [operator]: date } },
        { created_at: date, id: { [operator]: cursor.id } },
      ];
    }

    const limit = query.limit ?? 20;
    const rows = await this.prisma.audit_logs.findMany({
      where: where as never,
      select: {
        id: true,
        actor_id: true,
        action: true,
        entity_type: true,
        entity_id: true,
        ip_address: true,
        user_agent: true,
        created_at: true,
      },
      orderBy: [{ created_at: order }, { id: order }],
      take: limit + 1,
    });
    const hasMore = rows.length > limit;
    const data = hasMore ? rows.slice(0, limit) : rows;
    const last = data[data.length - 1];

    return {
      data,
      hasMore,
      nextCursor:
        hasMore && last?.created_at
          ? Buffer.from(
              JSON.stringify({
                id: last.id,
                created_at: last.created_at.toISOString(),
              }),
            ).toString('base64url')
          : null,
    };
  }
}
