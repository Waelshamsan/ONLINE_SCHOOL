import {
  CallHandler,
  ExecutionContext,
  Injectable,
  Logger,
  NestInterceptor,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Observable, tap } from 'rxjs';
import { AuditService } from './audit.service';
import { AUDIT_METADATA_KEY } from './decorators/audit.decorator';
import type { AuditMetadata } from './decorators/audit.decorator';

interface AuditRequest {
  method: string;
  ip?: string;
  headers: Record<string, string | string[] | undefined>;
  params?: { id?: string };
  user?: { sub?: string; id?: string };
}

@Injectable()
export class AuditInterceptor implements NestInterceptor {
  private readonly logger = new Logger(AuditInterceptor.name);

  constructor(
    private readonly reflector: Reflector,
    private readonly audit: AuditService,
  ) {}

  intercept(
    context: ExecutionContext,
    next: CallHandler,
  ): Observable<unknown> {
    const request = context.switchToHttp().getRequest<AuditRequest>();
    if (
      !['POST', 'PATCH', 'PUT', 'DELETE'].includes(
        request.method.toUpperCase(),
      )
    ) {
      return next.handle();
    }

    const metadata = this.reflector.getAllAndOverride<AuditMetadata>(
      AUDIT_METADATA_KEY,
      [context.getHandler(), context.getClass()],
    );
    if (!metadata) return next.handle();

    return next.handle().pipe(
      tap((response: unknown) => {
        const responseId =
          typeof response === 'object' && response !== null && 'id' in response
            ? (response as { id?: unknown }).id
            : undefined;
        const entityId = request.params?.id ?? responseId;
        const userAgent = request.headers['user-agent'];
        const normalizedUserAgent = Array.isArray(userAgent)
          ? userAgent.join(', ')
          : userAgent ?? null;

        void this.audit
          .log({
            actor_id: request.user?.sub ?? request.user?.id ?? null,
            action: metadata.action,
            entity_type: metadata.entity,
            entity_id: typeof entityId === 'string' ? entityId : null,
            ip_address: request.ip ?? null,
            user_agent: normalizedUserAgent,
          })
          .catch((error: unknown) => {
            this.logger.error(
              'Failed to persist audit log',
              error instanceof Error ? error.stack : String(error),
            );
          });
      }),
    );
  }
}
