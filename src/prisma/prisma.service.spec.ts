import { ConfigService } from '@nestjs/config';
import { PrismaService } from './prisma.service';

describe('PrismaService lifecycle', () => {
  it('connects and disconnects through Prisma lifecycle hooks', async () => {
    const service = new PrismaService({
      getOrThrow: jest
        .fn()
        .mockReturnValue('postgresql://user:pass@localhost:5432/school_db'),
    } as unknown as ConfigService);
    const connect = jest
      .spyOn(service, '$connect')
      .mockResolvedValue(undefined);
    const disconnect = jest
      .spyOn(service, '$disconnect')
      .mockResolvedValue(undefined);
    await service.onModuleInit();
    await service.onModuleDestroy();
    expect(connect).toHaveBeenCalledTimes(1);
    expect(disconnect).toHaveBeenCalledTimes(1);
    await service.$disconnect();
  });
});
