import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { PermissionsGuard } from './guards/permissions.guard';
import { UsersController } from './users.controller';
import { UsersService } from './users.service';
@Module({
  imports: [AuthModule],
  controllers: [UsersController],
  providers: [UsersService, PermissionsGuard],
  exports: [UsersService],
})
export class UsersModule {}
