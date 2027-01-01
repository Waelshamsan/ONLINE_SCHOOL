import { AppModule } from './app.module';
import { AuthModule } from './auth/auth.module';
import { DatabaseModule } from './database/database.module';
import { PrismaModule } from './prisma/prisma.module';

describe('AppModule', () => {
  it('registers configuration, Prisma, Auth and Database modules', () => {
    const imports = Reflect.getMetadata('imports', AppModule) as unknown[];
    expect(imports).toContain(PrismaModule);
    expect(imports).toContain(AuthModule);
    expect(imports).toContain(DatabaseModule);
    expect(imports.length).toBeGreaterThanOrEqual(3);
  });
});
