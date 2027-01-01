import { HealthIndicatorService } from '@nestjs/terminus';
import { DatabaseHealthCheck } from '../database/database-health-check.service';
import { PrismaHealthIndicator } from './prisma-health.indicator';

describe('PrismaHealthIndicator', () => {
  let databaseHealthCheck: { check: jest.Mock };
  let healthIndicatorService: { check: jest.Mock };
  let indicator: PrismaHealthIndicator;

  beforeEach(() => {
    databaseHealthCheck = { check: jest.fn() };
    healthIndicatorService = {
      check: jest.fn().mockReturnValue({
        up: jest.fn((data) => ({ db: { ...data, status: 'up' } })),
        down: jest.fn((data) => ({ db: { ...data, status: 'down' } })),
      }),
    };
    indicator = new PrismaHealthIndicator(
      healthIndicatorService as unknown as HealthIndicatorService,
      databaseHealthCheck as unknown as DatabaseHealthCheck,
    );
  });

  it('returns an up result and database latency when the database responds', async () => {
    databaseHealthCheck.check.mockResolvedValue({ status: 'ok', latency: 4 });

    await expect(indicator.isHealthy()).resolves.toEqual({
      db: { latency: 4, status: 'up' },
    });
  });

  it('returns a down result when the database check reports an error', async () => {
    databaseHealthCheck.check.mockResolvedValue({
      status: 'error',
      latency: 9,
    });

    await expect(indicator.isHealthy()).resolves.toEqual({
      db: { latency: 9, status: 'down' },
    });
  });

  it('fails closed if the database health check unexpectedly throws', async () => {
    databaseHealthCheck.check.mockRejectedValue(new Error('unexpected'));

    await expect(indicator.isHealthy()).resolves.toEqual({
      db: { latency: 0, status: 'down' },
    });
  });
});
