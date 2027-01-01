import { ConfigService } from '@nestjs/config';
import { CentralPrismaService } from '../central/central-prisma.service';
import { ConnectionManager } from './connection-manager.service';

const integration =
  process.env.RUN_TENANT_INTEGRATION === 'true' ? describe : describe.skip;

integration('Tenant database integration', () => {
  let central: CentralPrismaService | undefined;
  let manager: ConnectionManager | undefined;

  beforeAll(async () => {
    if (
      !process.env.CENTRAL_DATABASE_URL ||
      !process.env.TENANT_DB_PASSWORD_KEY
    ) {
      throw new Error(
        'CENTRAL_DATABASE_URL and TENANT_DB_PASSWORD_KEY are required',
      );
    }
    if (!process.env.TENANT_INTEGRATION_SCHOOL_ID) {
      throw new Error('TENANT_INTEGRATION_SCHOOL_ID is required');
    }
    const config = {
      getOrThrow: (key: string) => {
        const value = process.env[key];
        if (!value) throw new Error(`${key} is required`);
        return value;
      },
    } as unknown as ConfigService;
    central = new CentralPrismaService(config);
    await central.$connect();
    manager = new ConnectionManager(central, config);
  });

  afterAll(async () => {
    if (manager) await manager.onModuleDestroy();
    if (central) await central.$disconnect();
  });

  it('resolves the configured school and connects to its tenant database', async () => {
    if (!manager || !process.env.TENANT_INTEGRATION_SCHOOL_ID) {
      throw new Error('Tenant integration dependencies were not initialized');
    }
    const tenant = await manager.getClient(
      process.env.TENANT_INTEGRATION_SCHOOL_ID,
    );
    const rows = await tenant.$queryRaw<
      Array<{ value: number }>
    >`SELECT 1 AS value`;
    expect(rows[0]?.value).toBe(1);
  });
});
