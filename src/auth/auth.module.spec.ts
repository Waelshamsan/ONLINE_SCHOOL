import { AuthModule } from './auth.module';

describe('AuthModule', () => {
  it('registers both authentication controllers and providers', () => {
    const metadata = Reflect.getMetadata('controllers', AuthModule);
    const providers = Reflect.getMetadata('providers', AuthModule) as unknown[];
    expect(metadata).toHaveLength(2);
    expect(providers).toHaveLength(7);
  });
});
