import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { ListUsersDto } from './list-users.dto';

describe('ListUsersDto', () => {
  it('accepts defaults and transforms numeric and boolean query values', async () => {
    const dto = plainToInstance(ListUsersDto, {
      limit: '25',
      is_suspended: 'false',
      includeDeleted: 'true',
      sort: 'email',
      order: 'desc',
    });
    expect(dto.limit).toBe(25);
    expect(dto.is_suspended).toBe(false);
    expect(dto.includeDeleted).toBe(true);
    expect(dto.sort).toBe('email');
    expect(dto.order).toBe('desc');
    await expect(validate(dto)).resolves.toHaveLength(0);
  });

  it('rejects invalid limits, sort fields, order and non-string filters', async () => {
    const dto = plainToInstance(ListUsersDto, {
      limit: '0',
      sort: 'unknown',
      order: 'sideways',
      cursor: 12,
      role: false,
      status: 7,
    });
    const errors = await validate(dto);
    expect(errors.map((error) => error.property)).toEqual(
      expect.arrayContaining([
        'limit',
        'sort',
        'order',
        'cursor',
        'role',
        'status',
      ]),
    );
  });

  it('accepts booleans and normalizes unrecognized boolean strings to false', async () => {
    const valid = plainToInstance(ListUsersDto, {
      is_suspended: true,
      includeDeleted: false,
    });
    await expect(validate(valid)).resolves.toHaveLength(0);
    const invalid = plainToInstance(ListUsersDto, {
      is_suspended: 'yes',
      includeDeleted: 'yes',
    });
    await expect(validate(invalid)).resolves.toHaveLength(0);
  });
});
