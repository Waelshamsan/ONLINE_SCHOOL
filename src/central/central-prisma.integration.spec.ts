import { ConfigService } from '@nestjs/config';
import { CentralPrismaService } from './central-prisma.service';

const integration =
  process.env.RUN_TENANT_INTEGRATION === 'true' ? describe : describe.skip;

integration('Central database integration', () => {
  let central: CentralPrismaService | undefined;

  beforeAll(async () => {
    const config = {
      getOrThrow: (key: string) => {
        if (
          key !== 'CENTRAL_DATABASE_URL' ||
          !process.env.CENTRAL_DATABASE_URL
        ) {
          throw new Error('CENTRAL_DATABASE_URL is required');
        }
        return process.env.CENTRAL_DATABASE_URL;
      },
    };
    central = new CentralPrismaService(config as unknown as ConfigService);
    await central.$connect();
  });

  afterAll(async () => {
    if (central) await central.$disconnect();
  });

  it('can read the central developer_sessions table', async () => {
    if (!central) throw new Error('Central Prisma service was not initialized');
    const rows = await central.$queryRaw<
      Array<{ count: bigint }>
    >`SELECT COUNT(*)::bigint AS count FROM developer_sessions`;
    expect(rows).toHaveLength(1);
    expect(rows[0]?.count).toBeGreaterThanOrEqual(0n);
  });
});
