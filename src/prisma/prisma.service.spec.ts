import { ConfigService } from '@nestjs/config';
import { PrismaService } from './prisma.service';

describe('PrismaService lifecycle', () => {
  let prismaService: PrismaService;

  beforeEach(() => {
    const configService = {
      getOrThrow: jest.fn().mockReturnValue(
        'postgresql://USER:PASSWORD@localhost:5432/school_db?schema=public',
      ),
    } as unknown as ConfigService;

    prismaService = new PrismaService(configService);
  });

  afterEach(async () => {
    await prismaService.$disconnect();
  });

  it('connects during module initialization', async () => {
    const connectSpy = jest
      .spyOn(prismaService, '$connect')
      .mockResolvedValue(prismaService);

    await prismaService.onModuleInit();

    expect(connectSpy).toHaveBeenCalledTimes(1);
  });

  it('disconnects during module destruction', async () => {
    const disconnectSpy = jest
      .spyOn(prismaService, '$disconnect')
      .mockResolvedValue(prismaService);

    await prismaService.onModuleDestroy();

    expect(disconnectSpy).toHaveBeenCalledTimes(1);
  });
});
