import { Reflector } from '@nestjs/core';
import { Permissions, Roles } from './roles.decorator';
import { REQUIRED_PERMISSIONS, REQUIRED_ROLES } from '../guards/roles.guard';

describe('authorization decorators', () => {
  it('stores role metadata', () => {
    class TestController {
      @Roles('admin', 'developer') handler() {}
    }
    const reflector = new Reflector();
    expect(
      reflector.get(REQUIRED_ROLES, TestController.prototype.handler),
    ).toEqual(['admin', 'developer']);
  });

  it('stores permission metadata', () => {
    class TestController {
      @Permissions('users.read') handler() {}
    }
    const reflector = new Reflector();
    expect(
      reflector.get(REQUIRED_PERMISSIONS, TestController.prototype.handler),
    ).toEqual(['users.read']);
  });
});
