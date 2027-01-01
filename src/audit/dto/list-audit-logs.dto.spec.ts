import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { ListAuditLogsDto } from './list-audit-logs.dto';

describe('ListAuditLogsDto', () => {
  it('transforms and validates supported query fields', async () => {
    const dto = plainToInstance(ListAuditLogsDto, {
      limit: '10',
      actor_id: '550e8400-e29b-41d4-a716-446655440000',
      order: 'asc',
      from_date: '2027-01-01T00:00:00.000Z',
    });
    expect(dto.limit).toBe(10);
    expect(await validate(dto)).toHaveLength(0);
  });

  it('rejects invalid pagination, UUID, date, and order values', async () => {
    const dto = plainToInstance(ListAuditLogsDto, {
      limit: '101',
      actor_id: 'not-a-uuid',
      from_date: 'not-a-date',
      order: 'sideways',
    });
    expect((await validate(dto)).length).toBeGreaterThan(0);
  });
});
