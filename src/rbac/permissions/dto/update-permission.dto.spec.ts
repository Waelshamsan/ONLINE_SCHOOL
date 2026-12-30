import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { UpdatePermissionDto } from './update-permission.dto';

describe('UpdatePermissionDto', () => {
  it('accepts optional description and module fields', async () => {
    const dto = plainToInstance(UpdatePermissionDto, {
      description: 'Updated',
      module: 'accounts',
    });
    await expect(validate(dto)).resolves.toHaveLength(0);
  });

  it('rejects a non-string module', async () => {
    const dto = plainToInstance(UpdatePermissionDto, { module: 4 });
    expect((await validate(dto)).length).toBeGreaterThan(0);
  });
});
