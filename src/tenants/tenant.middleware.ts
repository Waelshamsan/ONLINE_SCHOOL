import { BadRequestException, Injectable, NestMiddleware, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { NextFunction, Request, Response } from 'express';
import { CentralPrismaService } from '../central/central-prisma.service';

@Injectable()
export class TenantMiddleware implements NestMiddleware {
  constructor(private readonly central: CentralPrismaService, private readonly config: ConfigService) {}

  async use(request: Request, _response: Response, next: NextFunction): Promise<void> {
    const development = this.config.get<string>('NODE_ENV') === 'development';
    const host = (request.headers.host ?? '').split(':')[0].toLowerCase();
    const code = development
      ? (request.headers['x-tenant-code'] as string | undefined)?.trim().toLowerCase()
      : host.split('.').length > 2 ? host.split('.')[0] : undefined;
    if (!code) throw new BadRequestException('Tenant code could not be resolved');
    const school = await this.central.schools.findUnique({ where: { code } });
    if (!school || school.status !== 'active') throw new NotFoundException('School not found or inactive');
    const user = school.db_user;
    const encrypted = school.db_password_encrypted;
    if (!user || !encrypted) throw new NotFoundException('School database is not configured');
    request.tenant = {
      school_id: school.id,
      db_name: school.db_name,
      db_url: `postgresql://${encodeURIComponent(user)}:__encrypted__@${school.db_host ?? 'localhost'}:${school.db_port ?? 5432}/${encodeURIComponent(school.db_name)}?schema=public`,
    };
    next();
  }
}
