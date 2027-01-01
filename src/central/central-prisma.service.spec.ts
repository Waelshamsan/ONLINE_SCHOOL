jest.mock('@prisma/adapter-pg', () => ({ PrismaPg: jest.fn() }));
jest.mock('../generated/central/client', () => ({
  PrismaClient: jest.fn().mockImplementation(() => ({
    $connect: jest.fn().mockResolvedValue(undefined),
    $disconnect: jest.fn().mockResolvedValue(undefined),
    $connect: jest.fn().mockResolvedValue(undefined),
  })),
}));

import { ConfigService } from '@nestjs/config';
import { PrismaClient } from '../generated/central/client';
import { CentralPrismaService } from './central-prisma.service';

describe('CentralPrismaService', () => {
  let config: { getOrThrow: jest.Mock };
  let service: CentralPrismaService;

  beforeEach(() => {
    (PrismaClient as unknown as jest.Mock).mockClear();
    config = { getOrThrow: jest.fn().mockReturnValue('postgresql://central:secret@localhost:5432/school_central_db') };
    service = new CentralPrismaService(config as unknown as ConfigService);
  });

  it('constructs the Prisma client using the central database URL', () => {
    expect(config.getOrThrow).toHaveBeenCalledWith('CENTRAL_DATABASE_URL');
    expect(PrismaClient).toHaveBeenCalledTimes(1);
  });

  it('connects during module initialization', async () => {
    await service.onModuleInit();
    expect(service.$connect).toHaveBeenCalledTimes(1);
  });

  it('disconnects during module destruction', async () => {
    await service.onModuleDestroy();
    expect(service.$disconnect).toHaveBeenCalledTimes(1);
  });

  it('propagates connection errors during initialization', async () => {
    (service.$connect as jest.Mock).mockRejectedValueOnce(new Error('connect failed'));
    await expect(service.onModuleInit()).rejects.toThrow('connect failed');
  });

  it('propagates disconnection errors during destruction', async () => {
    (service.$disconnect as jest.Mock).mockRejectedValueOnce(new Error('disconnect failed'));
    await expect(service.onModuleDestroy()).rejects.toThrow('disconnect failed');
  });
});
