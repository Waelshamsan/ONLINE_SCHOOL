import {
  Global,
  MiddlewareConsumer,
  Module,
  NestModule,
  RequestMethod,
} from '@nestjs/common';
import { CentralPrismaModule } from '../central/central-prisma.module';
import { ConnectionManager } from './connection-manager.service';
import { TenantMiddleware } from './tenant.middleware';
import { TenantProvisioningService } from './tenant-provisioning.service';
import { TenantsController } from './tenants.controller';
import { TenantsService } from './tenants.service';

@Global()
@Module({
  imports: [CentralPrismaModule],
  controllers: [TenantsController],
  providers: [
    ConnectionManager,
    TenantMiddleware,
    TenantProvisioningService,
    TenantsService,
  ],
  exports: [ConnectionManager],
})
export class TenantsModule implements NestModule {
  configure(consumer: MiddlewareConsumer): void {
    consumer
      .apply(TenantMiddleware)
      .forRoutes(
        { path: 'auth/login', method: RequestMethod.POST },
        { path: 'auth/oauth/google/callback', method: RequestMethod.GET },
        { path: 'auth/oauth/apple/callback', method: RequestMethod.POST },
      );
  }
}
