import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import {
  DiskHealthIndicator,
  HealthCheckService,
  HealthIndicatorService,
  MemoryHealthIndicator,
} from '@nestjs/terminus';
import { statfs } from 'node:fs/promises';
import { getHeapStatistics } from 'node:v8';
import { PrismaHealthIndicator } from './prisma-health.indicator';

type IndicatorDetail = {
  status?: 'up' | 'down';
  latency?: number;
  used?: number;
  total?: number;
};

type HealthCheckResponse = {
  status?: 'ok' | 'error' | 'shutting_down';
  details?: Record<string, IndicatorDetail>;
};

export type HealthSnapshot = {
  status: 'ok' | 'error';
  checks: {
    db: { status: 'ok' | 'error'; latency: number };
    memory: { status: 'ok' | 'error'; used: number; total: number };
    disk: { status: 'ok' | 'error'; used: number; total: number };
  };
};

@Injectable()
export class HealthService {
  private readonly diskPath = process.platform === 'win32' ? 'C:' : '/';
  private readonly diskThresholdPercent = 0.9;

  constructor(
    private readonly healthCheckService: HealthCheckService,
    private readonly memoryHealthIndicator: MemoryHealthIndicator,
    private readonly diskHealthIndicator: DiskHealthIndicator,
    private readonly healthIndicatorService: HealthIndicatorService,
    private readonly prismaHealthIndicator: PrismaHealthIndicator,
  ) {}

  async check(): Promise<HealthSnapshot> {
    let result: HealthCheckResponse;

    try {
      result = (await this.healthCheckService.check([
        () => this.prismaHealthIndicator.isHealthy(),
        () => this.checkMemory(),
        () => this.checkDisk(),
      ])) as unknown as HealthCheckResponse;
    } catch (error) {
      if (!(error instanceof ServiceUnavailableException)) throw error;

      const response = error.getResponse();
      if (typeof response !== 'object' || response === null) throw error;
      result = response as HealthCheckResponse;
    }

    const details = result.details ?? {};
    const db = details.db ?? {};
    const memory = details.memory ?? {};
    const disk = details.disk ?? {};

    const checks: HealthSnapshot['checks'] = {
      db: {
        status: db.status === 'up' ? 'ok' : 'error',
        latency: this.toNumber(db.latency),
      },
      memory: {
        status: memory.status === 'up' ? 'ok' : 'error',
        used: this.toNumber(memory.used),
        total: this.toNumber(memory.total),
      },
      disk: {
        status: disk.status === 'up' ? 'ok' : 'error',
        used: this.toNumber(disk.used),
        total: this.toNumber(disk.total),
      },
    };

    const status =
      result.status === 'ok' &&
      Object.values(checks).every((check) => check.status === 'ok')
        ? 'ok'
        : 'error';

    return { status, checks };
  }

  private async checkMemory() {
    const { heapUsed } = process.memoryUsage();
    const heapLimit = getHeapStatistics().heap_size_limit;
    const threshold = Math.floor(heapLimit * 0.9);

    try {
      const result = await this.memoryHealthIndicator.checkHeap(
        'memory',
        threshold,
      );
      return {
        memory: {
          ...result.memory,
          used: heapUsed,
          total: heapLimit,
        },
      };
    } catch {
      return this.healthIndicatorService.check('memory').down({
        used: heapUsed,
        total: heapLimit,
      });
    }
  }

  private async checkDisk() {
    try {
      const result = await this.diskHealthIndicator.checkStorage('disk', {
        path: this.diskPath,
        thresholdPercent: this.diskThresholdPercent,
      });
      const stats = await statfs(this.diskPath);
      const total = stats.blocks * stats.bsize;
      const used = (stats.blocks - stats.bfree) * stats.bsize;

      return {
        disk: {
          ...result.disk,
          used,
          total,
        },
      };
    } catch {
      return this.healthIndicatorService.check('disk').down({
        used: 0,
        total: 0,
      });
    }
  }

  private toNumber(value: unknown): number {
    return typeof value === 'number' && Number.isFinite(value) ? value : 0;
  }
}
