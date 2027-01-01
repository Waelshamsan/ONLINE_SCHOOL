import { ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtAuthGuard } from './jwt-auth.guard';

describe('JwtAuthGuard', () => {
  const handler = function handler() {};
  const controller = class TestController {};
  const context = {
    getHandler: () => handler,
    getClass: () => controller,
  } as unknown as ExecutionContext;

  it('allows a handler marked with @Public without invoking Passport', () => {
    const reflector = {
      getAllAndOverride: jest.fn().mockReturnValue(true),
    };
    const guard = new JwtAuthGuard(reflector as unknown as Reflector);

    expect(guard.canActivate(context)).toBe(true);
    expect(reflector.getAllAndOverride).toHaveBeenCalledWith('isPublic', [
      handler,
      controller,
    ]);
  });

  it('delegates protected handlers to the Passport JWT guard', () => {
    const reflector = {
      getAllAndOverride: jest.fn().mockReturnValue(false),
    };
    const guard = new JwtAuthGuard(reflector as unknown as Reflector);
    const passportGuard = Object.getPrototypeOf(JwtAuthGuard.prototype) as {
      canActivate: (executionContext: ExecutionContext) => boolean;
    };
    const canActivate = jest
      .spyOn(passportGuard, 'canActivate')
      .mockReturnValue(true);

    expect(guard.canActivate(context)).toBe(true);
    expect(canActivate).toHaveBeenCalledWith(context);

    canActivate.mockRestore();
  });
});
