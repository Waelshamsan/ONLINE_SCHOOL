import { AuthModule } from './auth.module';

describe('AuthModule', () => {
  it('registers the authentication controller and providers', () => {
    const metadata = Reflect.getMetadata('controllers', AuthModule);
    const providers = Reflect.getMetadata('providers', AuthModule) as unknown[];
    expect(metadata).toHaveLength(1);
    expect(providers).toHaveLength(7);
  });
});
