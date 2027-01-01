import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../src/generated/prisma/client';
import { RLSService } from '../src/database/rls.service';

const runIntegration = process.env.RUN_RLS_INTEGRATION === 'true';
const branchId = process.env.RLS_TEST_BRANCH_ID;

(runIntegration ? describe : describe.skip)('RLS integration (local database)', () => {
  let prisma: PrismaClient | undefined;
  let service: RLSService | undefined;

  beforeAll(async () => {
    if (!process.env.DATABASE_URL || !branchId) {
      throw new Error(
        'DATABASE_URL and RLS_TEST_BRANCH_ID are required for RLS integration tests',
      );
    }
    prisma = new PrismaClient({
      adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
    });
    await prisma.$connect();
    service = new RLSService(prisma as never);
  });

  afterAll(async () => {
    await prisma?.$disconnect();
  });

  it('limits student rows to the selected branch', async () => {
    const rows = await service!.withRLS(branchId as string, (tx) =>
      tx.$queryRaw<Array<{ branch_id: string }>>`SELECT branch_id::text FROM students`,
    );
    expect(rows.length).toBeGreaterThan(0);
    expect(rows.every((row) => row.branch_id === branchId)).toBe(true);
  });
});
