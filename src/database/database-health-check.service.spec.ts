import { PrismaService } from '../prisma/prisma.service';
import { DatabaseHealthCheck } from './database-health-check.service';

describe('DatabaseHealthCheck', () => {
  let prisma: { $queryRaw: jest.Mock };
  let service: DatabaseHealthCheck;

  beforeEach(() => {
    prisma = { $queryRaw: jest.fn().mockResolvedValue([{ '?column?': 1 }]) };
    service = new DatabaseHealthCheck(prisma as unknown as PrismaService);
  });

  it('returns ok and latency when the database responds', async () => {
    const result = await service.check();
    expect(result.status).toBe('ok');
    expect(result.latency).toBeGreaterThanOrEqual(0);
    expect(prisma.$queryRaw).toHaveBeenCalledTimes(1);
  });

  it('returns error and latency when the database query fails', async () => {
    prisma.$queryRaw.mockRejectedValue(new Error('database unavailable'));
    const result = await service.check();
    expect(result.status).toBe('error');
    expect(result.latency).toBeGreaterThanOrEqual(0);
  });
});
