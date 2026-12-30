import { PermissionsController } from './permissions.controller';
import { PermissionsService } from './permissions.service';

describe('PermissionsController', () => {
  it('delegates all five endpoints', async () => {
    const service = {
      findAll: jest.fn(),
      findOne: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      remove: jest.fn(),
    };
    const controller = new PermissionsController(
      service as unknown as PermissionsService,
    );
    const create = { code: 'users.view', module: 'users' };
    const update = { description: 'Updated' };
    await controller.findAll();
    await controller.getPermission('p1');
    await controller.create(create);
    await controller.update('p1', update);
    await controller.remove('p1');
    expect(service.findAll).toHaveBeenCalled();
    expect(service.findOne).toHaveBeenCalledWith('p1');
    expect(service.create).toHaveBeenCalledWith(create);
    expect(service.update).toHaveBeenCalledWith('p1', update);
    expect(service.remove).toHaveBeenCalledWith('p1');
  });
});
