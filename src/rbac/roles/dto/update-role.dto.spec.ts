import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { UpdateRoleDto } from './update-role.dto';

describe('UpdateRoleDto', () => {
  it('accepts optional translated names', async () => {
    const dto = plainToInstance(UpdateRoleDto, {
      name_ar: 'محدث',
      name_en: 'Updated',
    });
    await expect(validate(dto)).resolves.toHaveLength(0);
  });

  it('rejects invalid names', async () => {
    const dto = plainToInstance(UpdateRoleDto, { name_ar: '', name_en: 100 });
    expect((await validate(dto)).length).toBeGreaterThan(0);
  });
});
