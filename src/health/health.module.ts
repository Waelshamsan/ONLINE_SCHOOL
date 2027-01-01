import { Global, Module } from '@nestjs/common';
import { TerminusModule } from '@nestjs/terminus';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { PermissionsGuard } from '../users/guards/permissions.guard';
import { HealthController } from './health.controller';
import { HealthService } from './health.service';
import { PrismaHealthIndicator } from './prisma-health.indicator';

@Global()
@Module({
  imports: [TerminusModule],
  controllers: [HealthController],
  providers: [
    HealthService,
    PrismaHealthIndicator,
    JwtAuthGuard,
    PermissionsGuard,
  ],
  exports: [HealthService],
})
export class HealthModule {}
