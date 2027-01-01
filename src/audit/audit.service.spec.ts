import { BadRequestException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from './audit.service';

describe('AuditService', () => {
  let service: AuditService;
  const prisma = {
    audit_logs: {
      create: jest.fn(),
      findMany: jest.fn(),
    },
  };

  beforeEach(() => {
    jest.clearAllMocks();
    service = new AuditService(prisma as unknown as PrismaService);
  });

  it('creates an audit log with optional fields', async () => {
    prisma.audit_logs.create.mockResolvedValue({ id: 'log-1' });
    const input = {
      actor_id: 'actor-1',
      action: 'users.create',
      entity_type: 'users',
      entity_id: 'user-1',
      ip_address: '127.0.0.1',
      user_agent: 'test-agent',
      after_json: { role: 'student' },
    };

    await expect(service.log(input)).resolves.toEqual({ id: 'log-1' });
    expect(prisma.audit_logs.create).toHaveBeenCalledWith({
      data: {
        ...input,
        before_json: undefined,
      },
    });
  });

  it('creates anonymous records and omits absent optional values', async () => {
    prisma.audit_logs.create.mockResolvedValue({ id: 'log-2' });
    await service.log({
      actor_id: null,
      action: 'auth.login',
      entity_type: 'users',
    });

    expect(prisma.audit_logs.create).toHaveBeenCalledWith({
      data: {
        actor_id: null,
        action: 'auth.login',
        entity_type: 'users',
        entity_id: null,
        before_json: undefined,
        after_json: undefined,
        ip_address: undefined,
        user_agent: undefined,
      },
    });
  });

  it('filters logs, uses descending cursor pagination, and returns sanitized fields', async () => {
    const first = {
      id: 'a',
      actor_id: 'actor',
      action: 'users.update',
      entity_type: 'users',
      entity_id: 'user',
      ip_address: '127.0.0.1',
      user_agent: 'agent',
      created_at: new Date('2027-01-01T00:00:00.000Z'),
    };
    const second = { ...first, id: 'b' };
    const cursor = Buffer.from(
      JSON.stringify({
        id: 'z',
        created_at: '2027-01-02T00:00:00.000Z',
      }),
    ).toString('base64url');
    prisma.audit_logs.findMany.mockResolvedValue([first, second]);

    const result = await service.findAll({
      cursor,
      limit: 1,
      action: 'users.update',
      entity_type: 'users',
      actor_id: 'actor',
      from_date: '2027-01-01T00:00:00.000Z',
      to_date: '2027-01-03T00:00:00.000Z',
      order: 'desc',
    });

    expect(result.data).toEqual([first]);
    expect(result.hasMore).toBe(true);
    expect(result.nextCursor).toBe(
      Buffer.from(
        JSON.stringify({
          id: 'a',
          created_at: '2027-01-01T00:00:00.000Z',
        }),
      ).toString('base64url'),
    );
    const args = prisma.audit_logs.findMany.mock.calls[0][0];
    expect(args.where).toEqual(
      expect.objectContaining({
        action: 'users.update',
        entity_type: 'users',
        actor_id: 'actor',
        created_at: {
          gte: new Date('2027-01-01T00:00:00.000Z'),
          lte: new Date('2027-01-03T00:00:00.000Z'),
        },
        OR: [
          { created_at: { lt: new Date('2027-01-02T00:00:00.000Z') } },
          {
            created_at: new Date('2027-01-02T00:00:00.000Z'),
            id: { lt: 'z' },
          },
        ],
      }),
    );
    expect(args.select).not.toHaveProperty('before_json');
    expect(args.select).not.toHaveProperty('after_json');
  });

  it('uses ascending order and returns no cursor for the last page', async () => {
    prisma.audit_logs.findMany.mockResolvedValue([]);
    await expect(service.findAll({ order: 'asc' })).resolves.toEqual({
      data: [],
      hasMore: false,
      nextCursor: null,
    });
    expect(prisma.audit_logs.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        orderBy: [{ created_at: 'asc' }, { id: 'asc' }],
        take: 21,
      }),
    );
  });

  it('rejects malformed cursors', async () => {
    await expect(
      service.findAll({ cursor: 'bad-cursor' }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('does not emit a next cursor when the last row has no timestamp', async () => {
    prisma.audit_logs.findMany.mockResolvedValue([
      { id: 'a', created_at: null },
      { id: 'b', created_at: null },
    ]);
    const result = await service.findAll({ limit: 1 });

    expect(result.hasMore).toBe(true);
    expect(result.nextCursor).toBeNull();
  });
});
