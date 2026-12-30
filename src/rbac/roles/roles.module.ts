import { Module } from '@nestjs/common';
import { AuthModule } from '../../auth/auth.module';
import { PermissionsGuard } from '../../users/guards/permissions.guard';
import { RolesController } from './roles.controller';
import { RolesService } from './roles.service';

@Module({
  imports: [AuthModule],
  controllers: [RolesController],
  providers: [RolesService, PermissionsGuard],
  exports: [RolesService],
})
export class RolesModule {}
