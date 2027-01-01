import {
  Controller,
  Get,
  ServiceUnavailableException,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { Public } from '../auth/decorators/public.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { Permissions } from '../users/decorators/permissions.decorator';
import { PermissionsGuard } from '../users/guards/permissions.guard';
import { HealthService } from './health.service';

@ApiTags('health')
@Controller('health')
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class HealthController {
  constructor(private readonly health: HealthService) {}

  @Get()
  @Public()
  @ApiOperation({ summary: 'Public health status without diagnostic details' })
  @ApiResponse({ status: 200, description: 'All health checks are healthy' })
  @ApiResponse({ status: 503, description: 'One or more health checks failed' })
  async getHealth() {
    const result = await this.health.check();
    const checks = {
      db: result.checks.db.status,
      memory: result.checks.memory.status,
      disk: result.checks.disk.status,
    };

    if (result.status !== 'ok') {
      throw new ServiceUnavailableException({ status: 'error', checks });
    }

    return { status: 'ok', checks: { db: 'ok', memory: 'ok', disk: 'ok' } };
  }

  @Get('detailed')
  @Permissions('health.view')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Detailed health metrics for authorized operators' })
  @ApiResponse({ status: 200, description: 'Detailed health metrics' })
  @ApiResponse({ status: 401, description: 'Authentication required' })
  @ApiResponse({ status: 403, description: 'Missing health.view permission' })
  @ApiResponse({ status: 503, description: 'One or more health checks failed' })
  async getDetailedHealth() {
    const result = await this.health.check();
    const response = {
      status: result.status,
      checks: {
        db: result.checks.db,
        memory: {
          used: result.checks.memory.used,
          total: result.checks.memory.total,
        },
        disk: {
          used: result.checks.disk.used,
          total: result.checks.disk.total,
        },
      },
    };

    if (result.status !== 'ok') {
      throw new ServiceUnavailableException(response);
    }

    return response;
  }
}
