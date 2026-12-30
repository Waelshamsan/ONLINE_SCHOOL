import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { CreateRoleDto } from './create-role.dto';

describe('CreateRoleDto', () => {
  it('accepts valid role fields', async () => {
    const dto = plainToInstance(CreateRoleDto, {
      code: 'custom_role',
      name_ar: 'دور',
      name_en: 'Role',
    });
    await expect(validate(dto)).resolves.toHaveLength(0);
  });

  it('rejects invalid role field lengths and types', async () => {
    const dto = plainToInstance(CreateRoleDto, {
      code: 'x',
      name_ar: '',
      name_en: 7,
    });
    const errors = await validate(dto);
    expect(errors.map((error) => error.property)).toEqual(
      expect.arrayContaining(['code', 'name_ar', 'name_en']),
    );
  });
});
