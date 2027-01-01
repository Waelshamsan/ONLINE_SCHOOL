import { INestApplication } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import type { AddressInfo } from 'node:net';
import { DatabaseModule } from '../src/database/database.module';
import { JwtAuthGuard } from '../src/auth/guards/jwt-auth.guard';
import { HealthModule } from '../src/health/health.module';
import { PrismaModule } from '../src/prisma/prisma.module';

const integrationDescribe =
  process.env.RUN_DB_INTEGRATION === 'true' ? describe : describe.skip;

class IntegrationAuthenticatedGuard {
  canActivate(context: {
    switchToHttp: () => { getRequest: () => { user?: unknown } };
  }) {
    context.switchToHttp().getRequest().user = {
      id: 'integration-developer',
      role: 'developer',
    };
    return true;
  }
}

integrationDescribe('Health endpoints integration', () => {
  let app: INestApplication;
  let baseUrl: string;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({ isGlobal: true, ignoreEnvFile: true }),
        PrismaModule,
        DatabaseModule,
        HealthModule,
      ],
    })
      .overrideProvider(JwtAuthGuard)
      .useClass(IntegrationAuthenticatedGuard)
      .compile();

    app = moduleRef.createNestApplication();
    app.setGlobalPrefix('api/v1');
    await app.listen(0, '127.0.0.1');

    const address = app.getHttpServer().address() as AddressInfo;
    baseUrl = `http://127.0.0.1:${address.port}/api/v1/health`;
  });

  afterAll(async () => {
    await app?.close();
  });

  it('serves the public health endpoint without a bearer token', async () => {
    const response = await fetch(baseUrl);
    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({
      status: 'ok',
      checks: { db: 'ok', memory: 'ok', disk: 'ok' },
    });
  });

  it('serves detailed health metrics to an authenticated developer', async () => {
    const response = await fetch(`${baseUrl}/detailed`);
    expect(response.status).toBe(200);
    const body = (await response.json()) as {
      status: string;
      checks: {
        db: { status: string; latency: number };
        memory: { used: number; total: number };
        disk: { used: number; total: number };
      };
    };
    expect(body.status).toBe('ok');
    expect(body.checks.db.status).toBe('ok');
    expect(body.checks.memory.total).toBeGreaterThan(0);
    expect(body.checks.disk.total).toBeGreaterThan(0);
  });
});
