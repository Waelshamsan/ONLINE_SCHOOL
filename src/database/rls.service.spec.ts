import { BadRequestException } from '@nestjs/common';
import type { PrismaClient } from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { RLSService } from './rls.service';

describe('RLSService', () => {
  const branchId = '8c4a2b8e-4e35-4f1d-9c52-6b5e4a8f2d10';
  let service: RLSService;
  let tx: { $executeRawUnsafe: jest.Mock };
  let prisma: { $transaction: jest.Mock };

  beforeEach(() => {
    tx = { $executeRawUnsafe: jest.fn().mockResolvedValue(0) };
    prisma = {
      $transaction: jest.fn(async (callback) => callback(tx)),
    };
    service = new RLSService(prisma as unknown as PrismaService);
  });

  it('validates UUID branch identifiers', () => {
    expect(() => service.validateBranchId(branchId)).not.toThrow();
    expect(() => service.validateBranchId('not-a-uuid')).toThrow(
      BadRequestException,
    );
  });

  it('sets the branch context inside the transaction and returns callback output', async () => {
    const callback = jest.fn().mockResolvedValue('result');
    await expect(
      service.withRLS(branchId, callback, prisma as unknown as PrismaClient),
    ).resolves.toBe('result');
    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
    expect(tx.$executeRawUnsafe).toHaveBeenCalledWith(
      `SET LOCAL app.current_branch = '${branchId}'`,
    );
    expect(callback).toHaveBeenCalledWith(tx);
  });

  it('uses the default PrismaService when no client is supplied', async () => {
    const defaultClient = {
      $transaction: jest.fn(async (callback) => callback(tx)),
    };
    service = new RLSService(defaultClient as unknown as PrismaService);
    await service.withRLS(branchId, async () => 'ok');
    expect(defaultClient.$transaction).toHaveBeenCalledTimes(1);
  });

  it('rejects an invalid branch before opening a transaction', async () => {
    await expect(
      service.withRLS('invalid', async () => undefined, prisma as never),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('does not invoke the callback if setting the branch context fails', async () => {
    tx.$executeRawUnsafe.mockRejectedValue(new Error('RLS setup failed'));
    const callback = jest.fn();
    await expect(
      service.withRLS(branchId, callback, prisma as never),
    ).rejects.toThrow('RLS setup failed');
    expect(callback).not.toHaveBeenCalled();
  });
});
