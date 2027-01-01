import { ExecutionContext, Logger } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { of, throwError } from 'rxjs';
import { AuditInterceptor } from './audit.interceptor';
import { AuditService } from './audit.service';
import { AUDIT_METADATA_KEY } from './decorators/audit.decorator';

describe('AuditInterceptor', () => {
  let interceptor: AuditInterceptor;
  const reflector = { getAllAndOverride: jest.fn() };
  const audit = { log: jest.fn() };

  const context = (method: string, request: Record<string, unknown> = {}) =>
    ({
      switchToHttp: () => ({
        getRequest: () => ({
          method,
          headers: {},
          ...request,
        }),
      }),
      getHandler: () => 'handler',
      getClass: () => 'controller',
    }) as unknown as ExecutionContext;

  beforeEach(() => {
    jest.clearAllMocks();
    reflector.getAllAndOverride.mockReturnValue({
      action: 'users.create',
      entity: 'users',
    });
    audit.log.mockResolvedValue({});
    interceptor = new AuditInterceptor(
      reflector as unknown as Reflector,
      audit as unknown as AuditService,
    );
  });

  it('logs successful mutations using actor id and response entity id', () => {
    interceptor
      .intercept(
        context('POST', {
          user: { id: 'actor-1' },
          ip: '127.0.0.1',
          headers: { 'user-agent': 'test-agent' },
        }),
        { handle: () => of({ id: 'entity-1' }) },
      )
      .subscribe();

    expect(reflector.getAllAndOverride).toHaveBeenCalledWith(
      AUDIT_METADATA_KEY,
      ['handler', 'controller'],
    );
    expect(audit.log).toHaveBeenCalledWith({
      actor_id: 'actor-1',
      action: 'users.create',
      entity_type: 'users',
      entity_id: 'entity-1',
      ip_address: '127.0.0.1',
      user_agent: 'test-agent',
    });
  });

  it('prefers request parameter id and supports sub and array user-agent', () => {
    interceptor
      .intercept(
        context('PATCH', {
          user: { sub: 'actor-sub', id: 'ignored' },
          params: { id: 'param-id' },
          headers: { 'user-agent': ['one', 'two'] },
        }),
        { handle: () => of({ id: 'response-id' }) },
      )
      .subscribe();

    expect(audit.log).toHaveBeenCalledWith(
      expect.objectContaining({
        actor_id: 'actor-sub',
        entity_id: 'param-id',
        user_agent: 'one, two',
      }),
    );
  });

  it('does not log unsupported methods or methods without metadata', () => {
    interceptor
      .intercept(context('GET'), { handle: () => of({ id: 'x' }) })
      .subscribe();
    expect(reflector.getAllAndOverride).not.toHaveBeenCalled();

    reflector.getAllAndOverride.mockReturnValue(undefined);
    interceptor
      .intercept(context('DELETE'), { handle: () => of({ id: 'x' }) })
      .subscribe();
    expect(audit.log).not.toHaveBeenCalled();
  });

  it('does not log failed requests', () => {
    const errors: unknown[] = [];
    interceptor
      .intercept(context('POST'), {
        handle: () => throwError(() => new Error('failed')),
      })
      .subscribe({ error: (error) => errors.push(error) });

    expect(errors).toHaveLength(1);
    expect(audit.log).not.toHaveBeenCalled();
  });

  it('logs anonymous operations with null entity id', () => {
    interceptor
      .intercept(context('DELETE', { headers: {} }), {
        handle: () => of({ success: true }),
      })
      .subscribe();

    expect(audit.log).toHaveBeenCalledWith(
      expect.objectContaining({
        actor_id: null,
        entity_id: null,
        ip_address: null,
        user_agent: null,
      }),
    );
  });

  it('reports persistence failures without failing the request', async () => {
    const errorSpy = jest
      .spyOn(Logger.prototype, 'error')
      .mockImplementation(() => undefined);
    audit.log.mockRejectedValueOnce(new Error('db down'));

    interceptor
      .intercept(context('POST'), { handle: () => of({}) })
      .subscribe();
    await Promise.resolve();

    expect(errorSpy).toHaveBeenCalledWith(
      'Failed to persist audit log',
      expect.any(String),
    );
    errorSpy.mockRestore();
  });
});
