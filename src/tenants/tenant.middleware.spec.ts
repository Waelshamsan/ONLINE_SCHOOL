import { BadRequestException, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { CentralPrismaService } from '../central/central-prisma.service';
import type { Request, Response } from 'express';
import { TenantMiddleware } from './tenant.middleware';

describe('TenantMiddleware', () => {
  let central: { schools: { findUnique: jest.Mock } };
  let config: { get: jest.Mock };
  let middleware: TenantMiddleware;
  const next = jest.fn();
  const school = { id: 'school-1', code: 'school1', db_name: 'school_school1', status: 'active' };

  beforeEach(() => {
    central = { schools: { findUnique: jest.fn() } };
    config = { get: jest.fn() };
    middleware = new TenantMiddleware(
      central as unknown as CentralPrismaService,
      config as unknown as ConfigService,
    );
    next.mockReset();
  });

  it('resolves production tenant from a validated subdomain', async () => {
    config.get.mockReturnValue('production');
    central.schools.findUnique.mockResolvedValue(school);
    const request = { hostname: 'school1.online-school.com', headers: {} } as unknown as Request;
    await middleware.use(request, {} as unknown as Response, next);
    expect(central.schools.findUnique).toHaveBeenCalledWith({ where: { code: 'school1' } });
    expect(request.tenant).toEqual({ school_id: 'school-1', db_name: 'school_school1' });
    expect(request.tenant.db_url).toBeUndefined();
    expect(next).toHaveBeenCalled();
  });

  it('uses X-Tenant-Code only in development', async () => {
    config.get.mockReturnValue('development');
    central.schools.findUnique.mockResolvedValue(school);
    const request = { hostname: 'localhost', headers: { 'x-tenant-code': ' SCHOOL1 ' } } as unknown as Request;
    await middleware.use(request, {} as unknown as Response, next);
    expect(central.schools.findUnique).toHaveBeenCalledWith({ where: { code: 'school1' } });
  });

  it('rejects production hosts outside the configured base domain', async () => {
    config.get.mockImplementation((key: string) => key === 'NODE_ENV' ? 'production' : 'online-school.com');
    await expect(middleware.use({ hostname: 'evil.example.com', headers: {} } as unknown as Request, {} as unknown as Response, next))
      .rejects.toBeInstanceOf(BadRequestException);
  });

  it('rejects unknown or unavailable schools', async () => {
    config.get.mockReturnValue('development');
    central.schools.findUnique.mockResolvedValue({ ...school, status: 'deleted' });
    await expect(middleware.use({ hostname: 'localhost', headers: { 'x-tenant-code': 'school1' } } as unknown as Request, {} as unknown as Response, next))
      .rejects.toBeInstanceOf(NotFoundException);
  });
});
