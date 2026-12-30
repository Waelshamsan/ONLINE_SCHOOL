import { BadRequestException, NotFoundException } from '@nestjs/common';
import { UsersService } from './users.service';
import { PrismaService } from '../prisma/prisma.service';
describe('UsersService',()=>{
 let service:UsersService; let prisma: {
  users:{findMany:jest.Mock;findFirst:jest.Mock;create:jest.Mock;update:jest.Mock};
  roles:{findUnique:jest.Mock}; user_roles:{upsert:jest.Mock;findMany:jest.Mock};
  $transaction:jest.Mock;
 };
 beforeEach(()=>{
  prisma={users:{findMany:jest.fn(),findFirst:jest.fn(),create:jest.fn(),update:jest.fn()},roles:{findUnique:jest.fn().mockResolvedValue({id:'r1'})},user_roles:{upsert:jest.fn(),findMany:jest.fn()},$transaction:jest.fn(async (fn)=>fn(prisma))};
  service=new UsersService(prisma as unknown as PrismaService);
 });
 it('uses a composite cursor and stable tie-break ordering',async()=>{
  prisma.users.findMany.mockResolvedValue([{id:'a',full_name:'A'},{id:'b',full_name:'B'},{id:'c',full_name:'C'}]);
  const result=await service.findAll({limit:2,sort:'full_name',order:'asc',includeDeleted:false} as never);
  expect(result.data).toHaveLength(2); expect(result.hasMore).toBe(true);
  expect(result.nextCursor).toBe(Buffer.from(JSON.stringify({value:'B',id:'b'})).toString('base64url'));
  expect(prisma.users.findMany).toHaveBeenCalledWith(expect.objectContaining({orderBy:[{full_name:'asc'},{id:'asc'}],take:3}));
 });
 it('rejects an invalid cursor',async()=>{
  await expect(service.findAll({cursor:'bad',sort:'id',order:'asc',limit:20} as never)).rejects.toBeInstanceOf(BadRequestException);
 });
 it('creates a school user and idempotently synchronizes its role',async()=>{
  prisma.users.create.mockResolvedValue({id:'u1',role:'student'});
  await service.create({email:'A@EXAMPLE.COM',full_name:'A',role:'student'});
  expect(prisma.users.create).toHaveBeenCalledWith(expect.objectContaining({data:expect.objectContaining({email:'a@example.com',role:'student'})}));
  expect(prisma.user_roles.upsert).toHaveBeenCalled();
 });
 it('rejects privileged central roles',async()=>{
  await expect(service.create({email:'a@example.com',full_name:'A',role:'admin' as never})).rejects.toBeInstanceOf(BadRequestException);
 });
 it('returns not found for deleted or missing users',async()=>{
  prisma.users.findFirst.mockResolvedValue(null);
  await expect(service.findOne('u1')).rejects.toBeInstanceOf(NotFoundException);
 });
 it('soft deletes by setting deleted_at',async()=>{
  prisma.users.update.mockResolvedValue({id:'u1'});
  await expect(service.remove('u1')).resolves.toEqual({success:true});
  expect(prisma.users.update).toHaveBeenCalledWith(expect.objectContaining({data:{deleted_at:expect.any(Date)}}));
 });
});
