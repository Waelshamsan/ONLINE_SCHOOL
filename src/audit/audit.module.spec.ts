import { MODULE_METADATA } from '@nestjs/common/constants';
import { APP_INTERCEPTOR } from '@nestjs/core';
import { AuditModule } from './audit.module';

describe('AuditModule', () => {
  it('registers the audit controller and global interceptor', () => {
    expect(
      Reflect.getMetadata(MODULE_METADATA.CONTROLLERS, AuditModule),
    ).toHaveLength(1);
    const providers = Reflect.getMetadata(
      MODULE_METADATA.PROVIDERS,
      AuditModule,
    ) as Array<{
      provide?: unknown;
      useClass?: unknown;
    }>;
    expect(providers).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ provide: APP_INTERCEPTOR }),
      ]),
    );
  });
});
