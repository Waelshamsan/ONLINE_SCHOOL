import { PrismaModule } from './prisma.module';
import { PrismaService } from './prisma.service';

describe('PrismaModule', () => {
  it('exports PrismaService as a global module', () => {
    expect(Reflect.getMetadata('__module:global__', PrismaModule)).toBe(true);
    expect(Reflect.getMetadata('providers', PrismaModule)).toContain(
      PrismaService,
    );
    expect(Reflect.getMetadata('exports', PrismaModule)).toContain(
      PrismaService,
    );
  });
});
