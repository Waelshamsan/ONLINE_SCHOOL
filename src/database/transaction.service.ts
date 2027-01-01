import { Injectable } from '@nestjs/common';
import type { Prisma } from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';

const DEFAULT_TRANSACTION_TIMEOUT_MS = 5_000;

@Injectable()
export class TransactionService {
  constructor(private readonly prisma: PrismaService) {}

  withTransaction<T>(
    callback: (tx: Prisma.TransactionClient) => Promise<T>,
  ): Promise<T> {
    return this.prisma.$transaction(callback, {
      timeout: DEFAULT_TRANSACTION_TIMEOUT_MS,
    });
  }

  withTransactionIsolation<T>(
    isolationLevel: Prisma.TransactionIsolationLevel,
    callback: (tx: Prisma.TransactionClient) => Promise<T>,
  ): Promise<T> {
    return this.prisma.$transaction(callback, {
      isolationLevel,
      timeout: DEFAULT_TRANSACTION_TIMEOUT_MS,
    });
  }
}
