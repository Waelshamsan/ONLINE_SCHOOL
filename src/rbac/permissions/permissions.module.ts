import { Module } from '@nestjs/common';
import { AuthModule } from '../../auth/auth.module';
import { PermissionsGuard } from '../../users/guards/permissions.guard';
import { PermissionsController } from './permissions.controller';
import { PermissionsService } from './permissions.service';

@Module({
  imports: [AuthModule],
  controllers: [PermissionsController],
  providers: [PermissionsService, PermissionsGuard],
  exports: [PermissionsService],
})
export class PermissionsModule {}
