import { GLOBAL_MODULE_METADATA } from '@nestjs/common/constants';
import { TerminusModule } from '@nestjs/terminus';
import { HealthController } from './health.controller';
import { HealthModule } from './health.module';
import { HealthService } from './health.service';

describe('HealthModule', () => {
  it('registers HealthModule metadata', () => {
    const imports = Reflect.getMetadata('imports', HealthModule);
    const controllers = Reflect.getMetadata('controllers', HealthModule);
    const providers = Reflect.getMetadata('providers', HealthModule);

    expect(imports).toContain(TerminusModule);
    expect(controllers).toContain(HealthController);
    expect(providers).toContain(HealthService);
    expect(Reflect.getMetadata(GLOBAL_MODULE_METADATA, HealthModule)).toBe(true);
  });
});
