import type { Prisma } from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { TransactionService } from './transaction.service';

describe('TransactionService', () => {
  const tx = {};
  let prisma: { $transaction: jest.Mock };
  let service: TransactionService;

  beforeEach(() => {
    prisma = {
      $transaction: jest.fn(async (callback) => callback(tx)),
    };
    service = new TransactionService(prisma as unknown as PrismaService);
  });

  it('runs a transaction with the default timeout', async () => {
    const callback = jest.fn().mockResolvedValue('done');
    await expect(service.withTransaction(callback)).resolves.toBe('done');
    expect(prisma.$transaction).toHaveBeenCalledWith(callback, {
      timeout: 5_000,
    });
  });

  it('runs a transaction with the requested isolation level and default timeout', async () => {
    const callback = jest.fn().mockResolvedValue('done');
    await expect(
      service.withTransactionIsolation(
        'Serializable' as Prisma.TransactionIsolationLevel,
        callback,
      ),
    ).resolves.toBe('done');
    expect(prisma.$transaction).toHaveBeenCalledWith(callback, {
      isolationLevel: 'Serializable',
      timeout: 5_000,
    });
  });
});
