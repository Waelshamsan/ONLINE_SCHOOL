import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../src/prisma/prisma.service';

const integrationDescribe =
  process.env.RUN_DB_INTEGRATION === 'true' ? describe : describe.skip;

integrationDescribe('Audit logs database integration', () => {
  let prisma: PrismaService;

  beforeAll(async () => {
    const config = new ConfigService({
      DATABASE_URL: process.env.DATABASE_URL,
    });
    prisma = new PrismaService(config);
    await prisma.$connect();
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('creates audit rows and rejects updates and deletes', async () => {
    await expect(
      prisma.$transaction(async (tx) => {
        const row = await tx.audit_logs.create({
          data: {
            actor_id: null,
            action: 'integration.test',
            entity_type: 'integration',
          },
        });
        expect(row.action).toBe('integration.test');

        await tx.$executeRawUnsafe('SAVEPOINT audit_update_attempt');
        await expect(
          tx.audit_logs.update({
            where: { id: row.id },
            data: { action: 'tampered' },
          }),
        ).rejects.toThrow();
        await tx.$executeRawUnsafe(
          'ROLLBACK TO SAVEPOINT audit_update_attempt',
        );

        await tx.$executeRawUnsafe('SAVEPOINT audit_delete_attempt');
        await expect(
          tx.audit_logs.delete({ where: { id: row.id } }),
        ).rejects.toThrow();
        await tx.$executeRawUnsafe(
          'ROLLBACK TO SAVEPOINT audit_delete_attempt',
        );

        throw new Error('rollback audit integration transaction');
      }),
    ).rejects.toThrow('rollback audit integration transaction');
  });
});
