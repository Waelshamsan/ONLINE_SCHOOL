import { ServiceUnavailableException } from '@nestjs/common';
import { USER_PERMISSIONS_KEY } from '../users/decorators/permissions.decorator';
import { HealthService, HealthSnapshot } from './health.service';
import { HealthController } from './health.controller';

describe('HealthController', () => {
  const healthy: HealthSnapshot = {
    status: 'ok',
    checks: {
      db: { status: 'ok', latency: 3 },
      memory: { status: 'ok', used: 10, total: 20 },
      disk: { status: 'ok', used: 30, total: 40 },
    },
  };
  let health: { check: jest.Mock };
  let controller: HealthController;

  beforeEach(() => {
    health = { check: jest.fn().mockResolvedValue(healthy) };
    controller = new HealthController(health as unknown as HealthService);
  });

  it('returns a minimal public response without diagnostic metrics', async () => {
    await expect(controller.getHealth()).resolves.toEqual({
      status: 'ok',
      checks: { db: 'ok', memory: 'ok', disk: 'ok' },
    });
  });

  it('returns detailed metrics for the protected endpoint', async () => {
    await expect(controller.getDetailedHealth()).resolves.toEqual({
      status: 'ok',
      checks: {
        db: { status: 'ok', latency: 3 },
        memory: { used: 10, total: 20 },
        disk: { used: 30, total: 40 },
      },
    });
    expect(
      Reflect.getMetadata(
        USER_PERMISSIONS_KEY,
        HealthController.prototype.getDetailedHealth,
      ),
    ).toEqual(['health.view']);
  });

  it('returns a sanitized 503 response for an unhealthy public endpoint', async () => {
    health.check.mockResolvedValue({
      ...healthy,
      status: 'error',
      checks: {
        ...healthy.checks,
        db: { status: 'error', latency: 8 },
      },
    });

    await expect(controller.getHealth()).rejects.toMatchObject({
      response: {
        status: 'error',
        checks: { db: 'error', memory: 'ok', disk: 'ok' },
      },
    });
  });

  it('returns detailed but sanitized metrics with HTTP 503 when unhealthy', async () => {
    health.check.mockResolvedValue({ ...healthy, status: 'error' });

    await expect(controller.getDetailedHealth()).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
  });
});
