import { BadRequestException, Injectable } from '@nestjs/common';
import { isUUID } from 'class-validator';
import type { Prisma, PrismaClient } from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class RLSService {
  constructor(private readonly prismaService: PrismaService) {}

  validateBranchId(branchId: string): void {
    if (!isUUID(branchId)) {
      throw new BadRequestException('branchId must be a valid UUID');
    }
  }

  async setCurrentBranch(
    tx: Prisma.TransactionClient,
    branchId: string,
  ): Promise<void> {
    this.validateBranchId(branchId);
    // UUID validation makes this interpolation safe; PostgreSQL SET does not accept bind parameters.
    await tx.$executeRawUnsafe(
      `SET LOCAL app.current_branch = '${branchId}'`,
    );
  }

  async withRLS<T>(
    branchId: string,
    callback: (tx: Prisma.TransactionClient) => Promise<T>,
    prisma: PrismaClient = this.prismaService,
  ): Promise<T> {
    this.validateBranchId(branchId);
    return prisma.$transaction(async (tx) => {
      await this.setCurrentBranch(tx, branchId);
      return callback(tx);
    });
  }
}
