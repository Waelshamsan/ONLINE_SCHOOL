import { Injectable } from '@nestjs/common';
import { performance } from 'node:perf_hooks';
import { PrismaService } from '../prisma/prisma.service';

export type DatabaseHealthStatus = {
  status: 'ok' | 'error';
  latency: number;
};

@Injectable()
export class DatabaseHealthCheck {
  constructor(private readonly prisma: PrismaService) {}

  async check(): Promise<DatabaseHealthStatus> {
    const startedAt = performance.now();
    try {
      await this.prisma.$queryRaw`SELECT 1`;
      return { status: 'ok', latency: performance.now() - startedAt };
    } catch {
      return { status: 'error', latency: performance.now() - startedAt };
    }
  }
}
