import {
  BadRequestException,
  Injectable,
  NestMiddleware,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { NextFunction, Request, Response } from 'express';
import { CentralPrismaService } from '../central/central-prisma.service';

@Injectable()
export class TenantMiddleware implements NestMiddleware {
  constructor(
    private readonly central: CentralPrismaService,
    private readonly config: ConfigService,
  ) {}

  async use(
    request: Request,
    _response: Response,
    next: NextFunction,
  ): Promise<void> {
    const development = this.config.get<string>('NODE_ENV') === 'development';
    let code: string | undefined;
    if (development) {
      const header = request.headers['x-tenant-code'];
      code =
        typeof header === 'string' ? header.trim().toLowerCase() : undefined;
    } else {
      const host = (request.hostname || '').toLowerCase();
      const baseDomain = this.config.get<string>('TENANT_BASE_DOMAIN');
      if (!baseDomain)
        throw new BadRequestException('TENANT_BASE_DOMAIN is not configured');
      const suffix = `.${baseDomain.toLowerCase()}`;
      if (!host.endsWith(suffix))
        throw new BadRequestException('Invalid tenant host');
      const subdomain = host.slice(0, -suffix.length);
      if (!subdomain || subdomain.includes('.'))
        throw new BadRequestException('Invalid tenant subdomain');
      code = subdomain;
    }

    if (!code)
      throw new BadRequestException('Tenant code could not be resolved');
    const school = await this.central.schools.findUnique({ where: { code } });
    if (!school || !['active', 'pending'].includes(school.status ?? '')) {
      throw new NotFoundException('School not found or unavailable');
    }
    request.tenant = { school_id: school.id, db_name: school.db_name };
    next();
  }
}
