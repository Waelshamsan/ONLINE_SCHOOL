import { GLOBAL_MODULE_METADATA } from '@nestjs/common/constants';
import { TerminusModule } from '@nestjs/terminus';
import { HealthController } from './health.controller';
import { HealthModule } from './health.module';
import { HealthService } from './health.service';

describe('HealthModule', () => {
  it(
    'registers the health controller, service, and Terminus module globally',
    () => {
      const imports = Reflect.getMetadata(
        'imports',
        HealthModule,
      ) as unknown[];
      const controllers = Reflect.getMetadata(
        'controllers',
        HealthModule,
      ) as unknown[];
      const providers = Reflect.getMetadata(
        'providers',
        HealthModule,
      ) as unknown[];

      expect(imports).toContain(TerminusModule);
      expect(controllers).toContain(HealthController);
      expect(providers).toContain(HealthService);
      expect(
        Reflect.getMetadata(GLOBAL_MODULE_METADATA, HealthModule),
      ).toBe(true);
    },
  );
});
