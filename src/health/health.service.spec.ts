import { ServiceUnavailableException } from '@nestjs/common';
import {
  DiskHealthIndicator,
  HealthCheckService,
  HealthIndicatorService,
  MemoryHealthIndicator,
} from '@nestjs/terminus';
import { statfs } from 'node:fs/promises';
import { PrismaHealthIndicator } from './prisma-health.indicator';
import { HealthService } from './health.service';

jest.mock('node:fs/promises', () => ({
  statfs: jest.fn(),
}));

describe('HealthService', () => {
  let healthCheckService: { check: jest.Mock };
  let memoryHealthIndicator: { checkHeap: jest.Mock };
  let diskHealthIndicator: { checkStorage: jest.Mock };
  let healthIndicatorService: { check: jest.Mock };
  let prismaHealthIndicator: { isHealthy: jest.Mock };
  let service: HealthService;

  beforeEach(() => {
    jest.clearAllMocks();
    healthCheckService = { check: jest.fn() };
    memoryHealthIndicator = {
      checkHeap: jest.fn().mockResolvedValue({ memory: { status: 'up' } }),
    };
    diskHealthIndicator = {
      checkStorage: jest.fn().mockResolvedValue({ disk: { status: 'up' } }),
    };
    healthIndicatorService = {
      check: jest.fn((key: string) => ({
        down: jest.fn((data) => ({
          [key]: { ...data, status: 'down' },
        })),
      })),
    };
    prismaHealthIndicator = {
      isHealthy: jest
        .fn()
        .mockResolvedValue({ db: { status: 'up', latency: 5 } }),
    };

    healthCheckService.check.mockImplementation(async (indicators) => {
      const results = await Promise.all(
        indicators.map((indicator: () => Promise<Record<string, unknown>>) =>
          indicator(),
        ),
      );
      const details = Object.assign({}, ...results) as Record<
        string,
        { status?: string }
      >;
      const statuses = Object.values(details);
      const status = statuses.every((detail) => detail.status === 'up')
        ? 'ok'
        : 'error';
      if (status === 'error') {
        throw new ServiceUnavailableException({ status, details });
      }
      return { status, details };
    });

    (statfs as jest.Mock).mockResolvedValue({
      blocks: 100,
      bfree: 25,
      bsize: 10,
    });

    service = new HealthService(
      healthCheckService as unknown as HealthCheckService,
      memoryHealthIndicator as unknown as MemoryHealthIndicator,
      diskHealthIndicator as unknown as DiskHealthIndicator,
      healthIndicatorService as unknown as HealthIndicatorService,
      prismaHealthIndicator as unknown as PrismaHealthIndicator,
    );
  });

  it('returns healthy database, memory, and disk checks with metrics', async () => {
    const result = await service.check();

    expect(result.status).toBe('ok');
    expect(result.checks.db).toEqual({ status: 'ok', latency: 5 });
    expect(result.checks.memory.status).toBe('ok');
    expect(result.checks.memory.used).toBeGreaterThan(0);
    expect(result.checks.memory.total).toBeGreaterThan(0);
    expect(result.checks.disk).toEqual({
      status: 'ok',
      used: 750,
      total: 1000,
    });
    expect(memoryHealthIndicator.checkHeap).toHaveBeenCalledWith(
      'memory',
      expect.any(Number),
    );
    expect(diskHealthIndicator.checkStorage).toHaveBeenCalledWith('disk', {
      path: process.platform === 'win32' ? 'C:' : '/',
      thresholdPercent: 0.9,
    });
  });

  it('returns error status when an indicator is down', async () => {
    memoryHealthIndicator.checkHeap.mockResolvedValue({
      memory: { status: 'down' },
    });

    const result = await service.check();

    expect(result.status).toBe('error');
    expect(result.checks.memory.status).toBe('error');
    expect(result.checks.db.status).toBe('ok');
    expect(result.checks.disk.status).toBe('ok');
  });

  it('marks memory down if the heap indicator throws', async () => {
    memoryHealthIndicator.checkHeap.mockRejectedValue(
      new Error('memory unavailable'),
    );

    const result = await service.check();

    expect(result.status).toBe('error');
    expect(result.checks.memory.status).toBe('error');
    expect(healthIndicatorService.check).toHaveBeenCalledWith('memory');
  });

  it('converts missing or invalid metric values to zero', async () => {
    healthCheckService.check.mockRejectedValue(
      new ServiceUnavailableException({
        status: 'error',
        details: {
          db: { status: 'down', latency: 'unknown' },
          memory: { status: 'up', used: null, total: undefined },
          disk: { status: 'down', used: Number.NaN, total: 10 },
        },
      }),
    );

    const result = await service.check();

    expect(result.status).toBe('error');
    expect(result.checks.db.latency).toBe(0);
    expect(result.checks.memory.used).toBe(0);
    expect(result.checks.memory.total).toBe(0);
    expect(result.checks.disk.used).toBe(0);
  });

  it('marks disk down if disk statistics cannot be read', async () => {
    (statfs as jest.Mock).mockRejectedValue(new Error('disk unavailable'));

    const result = await service.check();

    expect(result.status).toBe('error');
    expect(result.checks.disk).toEqual({
      status: 'error',
      used: 0,
      total: 0,
    });
    expect(healthIndicatorService.check).toHaveBeenCalledWith('disk');
  });

  it('rethrows unexpected health-check service errors', async () => {
    healthCheckService.check.mockRejectedValue(new Error('unexpected'));

    await expect(service.check()).rejects.toThrow('unexpected');
  });
});
