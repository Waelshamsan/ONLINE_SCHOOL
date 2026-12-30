import { UsersController } from './users.controller';
import { UsersService } from './users.service';
import { CreateUserDto } from './dto/create-user.dto';

describe('UsersController', () => {
  const makeController = () => {
    const users = {
      findAll: jest.fn().mockResolvedValue({ data: [] }),
      findOne: jest.fn().mockResolvedValue({ id: 'u1' }),
      create: jest.fn().mockResolvedValue({ id: 'u1' }),
      update: jest.fn().mockResolvedValue({ id: 'u1' }),
      updateMe: jest.fn().mockResolvedValue({ id: 'u1' }),
      remove: jest.fn().mockResolvedValue({ success: true }),
      hasPermission: jest.fn().mockResolvedValue(true),
      assertCanSuspend: jest.fn(),
    };
    return {
      controller: new UsersController(users as unknown as UsersService),
      users,
    };
  };

  it('delegates listing to the service', async () => {
    const { controller, users } = makeController();
    const query = { limit: 10 };
    await expect(controller.findAll(query as never)).resolves.toEqual({
      data: [],
    });
    expect(users.findAll).toHaveBeenCalledWith(query);
  });

  it('gets the current user profile', async () => {
    const { controller, users } = makeController();
    await controller.me({ id: 'u1', role: 'teacher', email: 't@example.com' });
    expect(users.findOne).toHaveBeenCalledWith('u1');
  });

  it('updates the current user profile', async () => {
    const { controller, users } = makeController();
    const dto = { full_name: 'Updated' };
    await controller.updateMe(
      { id: 'u1', role: 'teacher', email: 't@example.com' },
      dto,
    );
    expect(users.updateMe).toHaveBeenCalledWith('u1', dto);
  });

  it('gets a user by id', async () => {
    const { controller, users } = makeController();
    await controller.findOne('u2');
    expect(users.findOne).toHaveBeenCalledWith('u2');
  });

  it('creates a user', async () => {
    const { controller, users } = makeController();
    const dto: CreateUserDto = {
      email: 'a@example.com',
      full_name: 'A',
      role: 'student',
    };
    await controller.create(dto);
    expect(users.create).toHaveBeenCalledWith(dto);
  });

  it('updates a user and checks the suspension permission', async () => {
    const { controller, users } = makeController();
    const dto = { is_suspended: true };
    await controller.update('u1', dto, {
      id: 'actor',
      role: 'admin',
      email: 'a@example.com',
    });
    expect(users.hasPermission).toHaveBeenCalledWith('actor', 'users.suspend');
    expect(users.assertCanSuspend).toHaveBeenCalledWith(true, true);
    expect(users.update).toHaveBeenCalledWith('u1', dto);
  });

  it('updates without a suspension field', async () => {
    const { controller, users } = makeController();
    const dto = { full_name: 'Updated' };
    await controller.update('u1', dto, {
      id: 'actor',
      role: 'admin',
      email: 'a@example.com',
    });
    expect(users.hasPermission).toHaveBeenCalledWith('actor', 'users.suspend');
    expect(users.assertCanSuspend).toHaveBeenCalledWith(undefined, true);
  });

  it('soft-deletes a user', async () => {
    const { controller, users } = makeController();
    await controller.remove('u1');
    expect(users.remove).toHaveBeenCalledWith('u1');
  });
});
