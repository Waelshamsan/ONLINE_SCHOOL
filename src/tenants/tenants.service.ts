import { Injectable, NotFoundException } from '@nestjs/common';
import { CentralPrismaService } from '../central/central-prisma.service';
import { TenantProvisioningService } from './tenant-provisioning.service';

@Injectable()
export class TenantsService {
  constructor(private readonly central: CentralPrismaService, private readonly provisioning: TenantProvisioningService) {}
  findAll() { return this.central.schools.findMany({ orderBy: { created_at: 'desc' } }); }
  async findOne(id: string) {
    const school = await this.central.schools.findUnique({ where: { id } });
    if (!school) throw new NotFoundException('School not found');
    return school;
  }
  async create(input: Record<string, unknown>) {
    const school = await this.central.schools.create({ data: input as never });
    await this.provisioning.provision(school.id);
    return this.findOne(school.id);
  }
  async update(id: string, input: Record<string, unknown>) {
    await this.findOne(id);
    return this.central.schools.update({ where: { id }, data: input as never });
  }
  async remove(id: string) {
    await this.findOne(id);
    return this.central.schools.update({ where: { id }, data: { status: 'deleted' } });
  }
  async provision(id: string) { await this.findOne(id); return this.provisioning.provision(id); }
}
