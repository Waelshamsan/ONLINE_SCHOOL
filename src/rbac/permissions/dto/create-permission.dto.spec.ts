import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { CreatePermissionDto } from './create-permission.dto';

describe('CreatePermissionDto', () => {
  it('accepts valid permission data', async () => {
    const dto = plainToInstance(CreatePermissionDto, {
      code: 'users.view',
      module: 'users',
      description: 'View users',
    });
    await expect(validate(dto)).resolves.toHaveLength(0);
  });

  it('rejects invalid code and module', async () => {
    const dto = plainToInstance(CreatePermissionDto, { code: 'x', module: '' });
    expect((await validate(dto)).length).toBeGreaterThan(0);
  });
});
