import { ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { PermissionsGuard } from './permissions.guard';
import { PrismaService } from '../../prisma/prisma.service';
describe('PermissionsGuard',()=>{
 it('allows self access to findOne without users.view',async()=>{
  const reflector={getAllAndOverride:jest.fn().mockReturnValue(['users.view'])};
  const prisma={user_roles:{findMany:jest.fn()}};
  const guard=new PermissionsGuard(reflector as unknown as Reflector,prisma as unknown as PrismaService);
  const handler=Object.assign(()=>undefined,{name:'findOne'});
  const context={getHandler:()=>handler,getClass:()=>class Test{},switchToHttp:()=>({getRequest:()=>({user:{id:'u1'},params:{id:'u1'}})})} as unknown as ExecutionContext;
  await expect(guard.canActivate(context)).resolves.toBe(true);
  expect(prisma.user_roles.findMany).not.toHaveBeenCalled();
 });
 it('checks permissions through user_roles and role_permissions',async()=>{
  const reflector={getAllAndOverride:jest.fn().mockReturnValue(['users.view'])};
  const prisma={user_roles:{findMany:jest.fn().mockResolvedValue([{roles:{role_permissions:[{permissions:{code:'users.view'}}]}}])}};
  const guard=new PermissionsGuard(reflector as unknown as Reflector,prisma as unknown as PrismaService);
  const handler=Object.assign(()=>undefined,{name:'findAll'});
  const context={getHandler:()=>handler,getClass:()=>class Test{},switchToHttp:()=>({getRequest:()=>({user:{id:'u1'},params:{}})})} as unknown as ExecutionContext;
  await expect(guard.canActivate(context)).resolves.toBe(true);
 });
});
