import { SetMetadata } from '@nestjs/common';
export const USER_PERMISSIONS_KEY = 'user_permissions';
export const Permissions = (...permissions: string[]) =>
  SetMetadata(USER_PERMISSIONS_KEY, permissions);
