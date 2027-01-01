import { NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { CentralPrismaService } from '../central/central-prisma.service';
import { TenantProvisioningService } from './tenant-provisioning.service';
import { ConnectionManager } from './connection-manager.service';
import { TenantsService } from './tenants.service';

describe('TenantsService', () => {
  let central: {
    schools: {
      create: jest.Mock;
      findUnique: jest.Mock;
      findMany: jest.Mock;
      update: jest.Mock;
    };
  };
  let provisioning: { provision: jest.Mock };
  let config: { getOrThrow: jest.Mock };
  let connections: { invalidate: jest.Mock };
  let service: TenantsService;
  const school = (extra: Record<string, unknown> = {}) => ({
    id: 'school-1',
    code: 'school1',
    name_ar: 'مدرسة',
    name_en: null,
    db_name: 'school1_db',
    db_host: 'localhost',
    db_port: 5432,
    db_user: 'school_user',
    db_password_encrypted: 'encrypted-value',
    max_branches: 5,
    max_students_per_section: 30,
    max_students: 1000,
    max_teachers: 100,
    max_storage_gb: 50,
    status: 'active',
    created_by: null,
    created_at: new Date(),
    updated_at: null,
    logo_url: null,
    ...extra,
  });

  beforeEach(() => {
    central = {
      schools: {
        create: jest.fn(),
        findUnique: jest.fn(),
        findMany: jest.fn(),
        update: jest.fn(),
      },
    };
    provisioning = {
      provision: jest.fn().mockResolvedValue({ success: true }),
    };
    config = {
      getOrThrow: jest
        .fn()
        .mockReturnValue(Buffer.alloc(32, 3).toString('base64')),
    };
    connections = { invalidate: jest.fn().mockResolvedValue(undefined) };
    service = new TenantsService(
      central as unknown as CentralPrismaService,
      provisioning as unknown as TenantProvisioningService,
      config as unknown as ConfigService,
      connections as unknown as ConnectionManager,
    );
  });

  it('encrypts the database password and never returns ciphertext', async () => {
    central.schools.create.mockResolvedValue(school({ status: 'pending' }));
    central.schools.findUnique.mockResolvedValue(school());
    const result = await service.create({
      name_ar: 'مدرسة',
      code: 'school1',
      db_name: 'school1_db',
      db_user: 'school_user',
      db_password: 'plain-secret',
      top_admin_email: 'admin@example.com',
      top_admin_full_name: 'School Admin',
      top_admin_password: 'admin-password',
    });
    const input = central.schools.create.mock.calls[0][0].data;
    expect(input.db_password_encrypted).not.toBe('plain-secret');
    expect(input.db_password_encrypted.split('.')).toHaveLength(3);
    expect(input.status).toBe('pending');
    expect(input).not.toHaveProperty('db_password');
    expect(result).not.toHaveProperty('db_password_encrypted');
    expect(provisioning.provision).toHaveBeenCalledWith('school-1', {
      email: 'admin@example.com',
      fullName: 'School Admin',
      password: 'admin-password',
    });
  });

  it('supports hexadecimal encryption keys', async () => {
    config.getOrThrow.mockReturnValue(Buffer.alloc(32, 7).toString('hex'));
    central.schools.create.mockResolvedValue(school({ status: 'pending' }));
    central.schools.findUnique.mockResolvedValue(school());
    await service.create({
      name_ar: 'مدرسة',
      code: 'school1',
      db_name: 'school1_db',
      db_user: 'user',
      db_password: 'secret',
    } as never);
    expect(
      central.schools.create.mock.calls[0][0].data.db_password_encrypted,
    ).toContain('.');
  });

  it('rejects an invalid encryption key length', async () => {
    config.getOrThrow.mockReturnValue('short');
    await expect(
      service.create({ db_password: 'secret' } as never),
    ).rejects.toThrow('must encode exactly 32 bytes');
    expect(central.schools.create).not.toHaveBeenCalled();
  });

  it('returns sanitized tenant lists ordered by creation date', async () => {
    central.schools.findMany.mockResolvedValue([
      school(),
      school({ id: 'school-2' }),
    ]);
    const result = await service.findAll();
    expect(central.schools.findMany).toHaveBeenCalledWith({
      orderBy: { created_at: 'desc' },
    });
    expect(result).toHaveLength(2);
    expect(result[0]).not.toHaveProperty('db_password_encrypted');
  });

  it('returns one sanitized tenant', async () => {
    central.schools.findUnique.mockResolvedValue(school());
    const result = await service.findOne('school-1');
    expect(central.schools.findUnique).toHaveBeenCalledWith({
      where: { id: 'school-1' },
    });
    expect(result).not.toHaveProperty('db_password_encrypted');
  });

  it('throws when a tenant does not exist', async () => {
    central.schools.findUnique.mockResolvedValue(null);
    await expect(service.findOne('missing')).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('updates a tenant and invalidates its cached connection', async () => {
    central.schools.findUnique.mockResolvedValue(school());
    central.schools.update.mockResolvedValue(
      school({ name_ar: 'مدرسة جديدة' }),
    );
    const result = await service.update('school-1', { name_ar: 'مدرسة جديدة' });
    expect(central.schools.update).toHaveBeenCalledWith({
      where: { id: 'school-1' },
      data: { name_ar: 'مدرسة جديدة' },
    });
    expect(connections.invalidate).toHaveBeenCalledWith('school-1');
    expect(result).not.toHaveProperty('db_password_encrypted');
  });

  it('does not update a missing tenant', async () => {
    central.schools.findUnique.mockResolvedValue(null);
    await expect(service.update('missing', {})).rejects.toBeInstanceOf(
      NotFoundException,
    );
    expect(central.schools.update).not.toHaveBeenCalled();
  });

  it('soft deletes a tenant and invalidates its cached connection', async () => {
    central.schools.findUnique.mockResolvedValue(school());
    central.schools.update.mockResolvedValue(school({ status: 'deleted' }));
    const result = await service.remove('school-1');
    expect(central.schools.update).toHaveBeenCalledWith({
      where: { id: 'school-1' },
      data: { status: 'deleted' },
    });
    expect(connections.invalidate).toHaveBeenCalledWith('school-1');
    expect(result.status).toBe('deleted');
    expect(result).not.toHaveProperty('db_password_encrypted');
  });

  it('does not delete a missing tenant', async () => {
    central.schools.findUnique.mockResolvedValue(null);
    await expect(service.remove('missing')).rejects.toBeInstanceOf(
      NotFoundException,
    );
    expect(central.schools.update).not.toHaveBeenCalled();
  });

  it('provisions an existing tenant and returns its sanitized record', async () => {
    central.schools.findUnique.mockResolvedValue(school());
    const result = await service.provision('school-1', {
      top_admin_email: 'admin@example.com',
      top_admin_full_name: 'Admin',
      top_admin_password: 'pw',
    });
    expect(provisioning.provision).toHaveBeenCalledWith('school-1', {
      email: 'admin@example.com',
      fullName: 'Admin',
      password: 'pw',
    });
    expect(result.success).toBe(true);
    expect(result.school).not.toHaveProperty('db_password_encrypted');
  });

  it('does not provision a missing tenant', async () => {
    central.schools.findUnique.mockResolvedValue(null);
    await expect(service.provision('missing')).rejects.toBeInstanceOf(
      NotFoundException,
    );
    expect(provisioning.provision).not.toHaveBeenCalled();
  });

  it('propagates provisioning failure during create', async () => {
    central.schools.create.mockResolvedValue(school({ status: 'pending' }));
    provisioning.provision.mockRejectedValue(new Error('provision failed'));
    await expect(
      service.create({ db_password: 'secret' } as never),
    ).rejects.toThrow('provision failed');
  });
});
