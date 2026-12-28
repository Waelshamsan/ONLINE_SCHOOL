import { ConfigService } from '@nestjs/config';
import { PrismaService } from './prisma.service';

describe('PrismaService lifecycle', () => {
  let prismaService: PrismaService;
  let getOrThrow: jest.Mock;

  beforeEach(() => {
    getOrThrow = jest
      .fn()
      .mockReturnValue(
        'postgresql://USER:PASSWORD@localhost:5432/school_db?schema=public',
      );
    const configService = {
      getOrThrow,
    } as unknown as ConfigService;

    prismaService = new PrismaService(configService);
  });

  it('reads DATABASE_URL from ConfigService', () => {
    expect(getOrThrow).toHaveBeenCalledWith('DATABASE_URL');
  });

  it('connects during module initialization', async () => {
    const connectSpy = jest
      .spyOn(prismaService, '$connect')
      .mockResolvedValue(undefined);

    await prismaService.onModuleInit();

    expect(connectSpy).toHaveBeenCalledTimes(1);
  });

  it('disconnects during module destruction', async () => {
    const disconnectSpy = jest
      .spyOn(prismaService, '$disconnect')
      .mockResolvedValue(undefined);

    await prismaService.onModuleDestroy();

    expect(disconnectSpy).toHaveBeenCalledTimes(1);
  });
});
