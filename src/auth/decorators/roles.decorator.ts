import { SetMetadata } from '@nestjs/common';
import { REQUIRED_PERMISSIONS, REQUIRED_ROLES } from '../guards/roles.guard';

export const Roles = (...roles: string[]) => SetMetadata(REQUIRED_ROLES, roles);
export const Permissions = (...permissions: string[]) =>
  SetMetadata(REQUIRED_PERMISSIONS, permissions);
