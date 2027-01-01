import { Injectable } from '@nestjs/common';
import { HealthIndicatorService } from '@nestjs/terminus';
import { DatabaseHealthCheck } from '../database/database-health-check.service';

@Injectable()
export class PrismaHealthIndicator {
  constructor(
    private readonly healthIndicatorService: HealthIndicatorService,
    private readonly databaseHealthCheck: DatabaseHealthCheck,
  ) {}

  async isHealthy() {
    const check = this.healthIndicatorService.check('db');

    try {
      const result = await this.databaseHealthCheck.check();
      return result.status === 'ok'
        ? check.up({ latency: result.latency })
        : check.down({ latency: result.latency });
    } catch {
      return check.down({ latency: 0 });
    }
  }
}
