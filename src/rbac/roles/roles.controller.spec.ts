import { RolesController } from './roles.controller';
import { RolesService } from './roles.service';

describe('RolesController', () => {
  const setup = () => {
    const roles = {
      findAll: jest.fn(),
      findOne: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      remove: jest.fn(),
      getPermissions: jest.fn(),
      setPermissions: jest.fn(),
    };
    return {
      controller: new RolesController(roles as unknown as RolesService),
      roles,
    };
  };

  it('delegates all seven endpoints', async () => {
    const { controller, roles } = setup();
    const dto = { code: 'custom', name_ar: 'مخصص', name_en: 'Custom' };
    const update = { name_en: 'Updated' };
    const set = { permission_ids: ['p1'] };
    await controller.findAll();
    await controller.getRole('r1');
    await controller.create(dto);
    await controller.update('r1', update);
    await controller.remove('r1');
    await controller.getPermissions('r1');
    await controller.setPermissions('r1', set);
    expect(roles.findAll).toHaveBeenCalled();
    expect(roles.findOne).toHaveBeenCalledWith('r1');
    expect(roles.create).toHaveBeenCalledWith(dto);
    expect(roles.update).toHaveBeenCalledWith('r1', update);
    expect(roles.remove).toHaveBeenCalledWith('r1');
    expect(roles.getPermissions).toHaveBeenCalledWith('r1');
    expect(roles.setPermissions).toHaveBeenCalledWith('r1', ['p1']);
  });
});
