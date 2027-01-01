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
  const school = {
    id: 'school-1',
    code: 'school1',
    db_name: 'school_school1',
    status: 'active',
  };
  const request = (hostname: string, headers: Record<string, string> = {}) =>
    ({ hostname, headers }) as unknown as Request;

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
    config.get.mockImplementation((key: string) =>
      key === 'NODE_ENV' ? 'production' : 'online-school.com',
    );
    central.schools.findUnique.mockResolvedValue(school);
    const req = request('school1.online-school.com');
    await middleware.use(req, {} as unknown as Response, next);
    expect(central.schools.findUnique).toHaveBeenCalledWith({
      where: { code: 'school1' },
    });
    expect(req.tenant).toEqual({
      school_id: 'school-1',
      db_name: 'school_school1',
    });
    expect(next).toHaveBeenCalledTimes(1);
  });

  it('normalizes the development header', async () => {
    config.get.mockReturnValue('development');
    central.schools.findUnique.mockResolvedValue(school);
    await middleware.use(
      request('localhost', { 'x-tenant-code': ' SCHOOL1 ' }),
      {} as unknown as Response,
      next,
    );
    expect(central.schools.findUnique).toHaveBeenCalledWith({
      where: { code: 'school1' },
    });
  });

  it('rejects missing production base domain', async () => {
    config.get.mockImplementation((key: string) =>
      key === 'NODE_ENV' ? 'production' : undefined,
    );
    await expect(
      middleware.use(
        request('school1.online-school.com'),
        {} as unknown as Response,
        next,
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('rejects hosts outside the configured base domain', async () => {
    config.get.mockImplementation((key: string) =>
      key === 'NODE_ENV' ? 'production' : 'online-school.com',
    );
    await expect(
      middleware.use(
        request('evil.example.com'),
        {} as unknown as Response,
        next,
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('rejects a missing or nested production subdomain', async () => {
    config.get.mockImplementation((key: string) =>
      key === 'NODE_ENV' ? 'production' : 'online-school.com',
    );
    await expect(
      middleware.use(
        request('online-school.com'),
        {} as unknown as Response,
        next,
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
    await expect(
      middleware.use(
        request('a.b.online-school.com'),
        {} as unknown as Response,
        next,
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('rejects missing and non-string development headers', async () => {
    config.get.mockReturnValue('development');
    await expect(
      middleware.use(request('localhost'), {} as unknown as Response, next),
    ).rejects.toBeInstanceOf(BadRequestException);
    const req = {
      hostname: 'localhost',
      headers: { 'x-tenant-code': ['school1'] },
    } as unknown as Request;
    await expect(
      middleware.use(req, {} as unknown as Response, next),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('allows active and pending schools', async () => {
    config.get.mockReturnValue('development');
    central.schools.findUnique
      .mockResolvedValueOnce(school)
      .mockResolvedValueOnce({ ...school, status: 'pending' });
    await middleware.use(
      request('localhost', { 'x-tenant-code': 'school1' }),
      {} as unknown as Response,
      next,
    );
    await middleware.use(
      request('localhost', { 'x-tenant-code': 'school1' }),
      {} as unknown as Response,
      next,
    );
    expect(next).toHaveBeenCalledTimes(2);
  });

  it('rejects unknown and unavailable schools', async () => {
    config.get.mockReturnValue('development');
    central.schools.findUnique
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ ...school, status: 'deleted' });
    await expect(
      middleware.use(
        request('localhost', { 'x-tenant-code': 'school1' }),
        {} as unknown as Response,
        next,
      ),
    ).rejects.toBeInstanceOf(NotFoundException);
    await expect(
      middleware.use(
        request('localhost', { 'x-tenant-code': 'school1' }),
        {} as unknown as Response,
        next,
      ),
    ).rejects.toBeInstanceOf(NotFoundException);
  });
});
