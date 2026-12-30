import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { SetRolePermissionsDto } from './set-role-permissions.dto';

describe('SetRolePermissionsDto', () => {
  it('accepts unique UUID permission ids', async () => {
    const dto = plainToInstance(SetRolePermissionsDto, {
      permission_ids: ['123e4567-e89b-42d3-a456-426614174000'],
    });
    await expect(validate(dto)).resolves.toHaveLength(0);
  });

  it('rejects non-arrays, duplicate ids and invalid UUIDs', async () => {
    const dto = plainToInstance(SetRolePermissionsDto, {
      permission_ids: ['bad', 'bad'],
    });
    expect((await validate(dto)).length).toBeGreaterThan(0);
    const nonArray = plainToInstance(SetRolePermissionsDto, {
      permission_ids: 'bad',
    });
    expect((await validate(nonArray)).length).toBeGreaterThan(0);
  });
});
