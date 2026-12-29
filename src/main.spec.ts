jest.mock('@nestjs/core', () => ({
  NestFactory: { create: jest.fn() },
}));
jest.mock('@nestjs/swagger', () => {
  const actual = jest.requireActual('@nestjs/swagger');
  return {
    ...actual,
    DocumentBuilder: jest.fn().mockImplementation(() => ({
      setTitle: jest.fn().mockReturnThis(),
      setDescription: jest.fn().mockReturnThis(),
      setVersion: jest.fn().mockReturnThis(),
      addBearerAuth: jest.fn().mockReturnThis(),
      build: jest.fn().mockReturnValue({ title: 'test' }),
    })),
    SwaggerModule: {
      setup: jest.fn(),
      createDocument: jest.fn().mockReturnValue({ openapi: '3.0.0' }),
    },
  };
});

import { NestFactory } from '@nestjs/core';
import { SwaggerModule } from '@nestjs/swagger';
import { ConfigService } from '@nestjs/config';
import { bootstrap } from './main';
import { AppModule } from './app.module';

describe('bootstrap', () => {
  it('configures validation, Swagger, prefix and port', async () => {
    const app = {
      setGlobalPrefix: jest.fn(),
      useGlobalPipes: jest.fn(),
      get: jest.fn().mockReturnValue({
        get: jest.fn().mockReturnValue(3100),
      }),
      listen: jest.fn().mockResolvedValue(undefined),
    };
    (NestFactory.create as jest.Mock).mockResolvedValue(app);
    await bootstrap();
    expect(NestFactory.create).toHaveBeenCalledWith(AppModule);
    expect(app.setGlobalPrefix).toHaveBeenCalledWith('api/v1');
    expect(app.useGlobalPipes).toHaveBeenCalledTimes(1);
    expect(SwaggerModule.setup).toHaveBeenCalledWith('api/docs', app, {
      openapi: '3.0.0',
    });
    expect(app.get).toHaveBeenCalledWith(ConfigService);
    expect(app.listen).toHaveBeenCalledWith(3100, '0.0.0.0');
  });
});
