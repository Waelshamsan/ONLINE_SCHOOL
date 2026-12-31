import { ConfigService } from '@nestjs/config';
import { CentralPrismaService } from '../central/central-prisma.service';
import { TenantProvisioningService } from './tenant-provisioning.service';
import { TenantsService } from './tenants.service';

describe('TenantsService', () => {
  let central: { schools: { create: jest.Mock; findUnique: jest.Mock; findMany: jest.Mock; update: jest.Mock } };
  let provisioning: { provision: jest.Mock };
  let config: { getOrThrow: jest.Mock };
  let connections: { invalidate: jest.Mock };
  let service: TenantsService;

  beforeEach(() => {
    central = { schools: { create: jest.fn(), findUnique: jest.fn(), findMany: jest.fn(), update: jest.fn() } };
    provisioning = { provision: jest.fn().mockResolvedValue({ success: true }) };
    config = { getOrThrow: jest.fn().mockReturnValue(Buffer.alloc(32, 3).toString('base64')) };
    connections = { invalidate: jest.fn().mockResolvedValue(undefined) };
    service = new TenantsService(
      central as unknown as CentralPrismaService,
      provisioning as unknown as TenantProvisioningService,
      config as unknown as ConfigService,
      connections as never,
    );
  });

  it('encrypts the database password and never returns ciphertext', async () => {
    const created = {
      id: 'school-1', code: 'school1', name_ar: 'مدرسة', name_en: null,
      db_name: 'school1_db', db_host: 'localhost', db_port: 5432, db_user: 'school_user',
      db_password_encrypted: 'iv.tag.ciphertext', max_branches: 5, max_students_per_section: 30,
      max_students: 1000, max_teachers: 100, max_storage_gb: 50, status: 'pending',
      created_by: null, created_at: new Date(), updated_at: null, logo_url: null,
      school_admins: [], school_quota_requests: [],
    };
    central.schools.create.mockResolvedValue(created);
    central.schools.findUnique.mockResolvedValue({ ...created, status: 'active' });
    const result = await service.create({
      name_ar: 'مدرسة', code: 'school1', db_name: 'school1_db',
      db_user: 'school_user', db_password: 'plain-secret',
      top_admin_email: 'admin@example.com', top_admin_full_name: 'School Admin',
      top_admin_password: 'admin-password',
    });
    const input = central.schools.create.mock.calls[0][0].data;
    expect(input.db_password_encrypted).not.toBe('plain-secret');
    expect(input.db_password_encrypted.split('.')).toHaveLength(3);
    expect(input).not.toHaveProperty('db_password');
    expect(result).not.toHaveProperty('db_password_encrypted');
    expect(provisioning.provision).toHaveBeenCalledWith('school-1', expect.objectContaining({
      email: 'admin@example.com', fullName: 'School Admin', password: 'admin-password',
    }));
  });

  it('returns sanitized tenant lists', async () => {
    central.schools.findMany.mockResolvedValue([{ id: 'school-1', db_password_encrypted: 'secret', code: 'school1' }]);
    await expect(service.findAll()).resolves.toEqual([{ id: 'school-1', code: 'school1' }]);
  });
});
