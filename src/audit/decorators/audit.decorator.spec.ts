import { Reflector } from '@nestjs/core';
import { AUDIT_METADATA_KEY, Audit } from './audit.decorator';

describe('Audit decorator', () => {
  it('stores action and entity metadata on the method', () => {
    class Example {
      @Audit({ action: 'users.create', entity: 'users' })
      create() {}
    }

    const metadata = new Reflector().get(
      AUDIT_METADATA_KEY,
      Example.prototype.create,
    );
    expect(metadata).toEqual({ action: 'users.create', entity: 'users' });
  });
});
