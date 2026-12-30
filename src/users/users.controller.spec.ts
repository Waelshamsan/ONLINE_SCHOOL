import { UsersController } from './users.controller';
import { UsersService } from './users.service';
describe('UsersController',()=>{
 it('requires users.suspend when the suspension field is supplied',async()=>{
  const users={hasPermission:jest.fn().mockResolvedValue(true),assertCanSuspend:jest.fn(),update:jest.fn().mockResolvedValue({id:'u1'})};
  const controller=new UsersController(users as unknown as UsersService);
  await controller.update('u1',{is_suspended:true},{id:'actor',role:'admin',email:'a@example.com'});
  expect(users.hasPermission).toHaveBeenCalledWith('actor','users.suspend');
  expect(users.assertCanSuspend).toHaveBeenCalledWith(true,true);
 });
});
