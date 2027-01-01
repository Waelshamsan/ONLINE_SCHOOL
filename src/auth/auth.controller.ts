import {
  Body,
  Controller,
  Get,
  Post,
  Req,
  Res,
  UseGuards,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { Request, Response } from 'express';
import { AuthGuard } from '@nestjs/passport';
import { AuthService } from './auth.service';
import { Audit } from '../audit/decorators/audit.decorator';
import { LoginDto } from './dto/login.dto';
import { RefreshTokenDto } from './dto/refresh-token.dto';
import { LogoutDto } from './dto/logout.dto';
import { TwoFactorVerifyDto } from './dto/two-factor-verify.dto';
import { JwtAuthGuard } from './guards/jwt-auth.guard';
import { SetupOrAccessGuard } from './guards/setup-or-access.guard';
import {
  CurrentUser,
  AuthenticatedUser,
} from './decorators/current-user.decorator';

@ApiTags('Authentication')
@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Post('login')
  @Audit({ action: 'auth.login', entity: 'users' })
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Login with email, password and optional TOTP' })
  login(@Body() dto: LoginDto, @Req() request: Request) {
    return this.auth.login(dto, {
      ip: request.ip,
      userAgent: request.headers['user-agent'],
      tenant: request.tenant,
    });
  }

  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  refresh(@Body() dto: RefreshTokenDto) {
    return this.auth.refresh(dto.refreshToken);
  }

  @Post('logout')
  @Audit({ action: 'auth.logout', entity: 'users' })
  @HttpCode(HttpStatus.OK)
  logout(@Body() dto: LogoutDto) {
    return this.auth.logout(dto.refreshToken);
  }

  @Post('2fa/setup')
  @Audit({ action: 'auth.2fa.setup', entity: 'users' })
  @UseGuards(SetupOrAccessGuard)
  @ApiBearerAuth()
  setup(@CurrentUser() user: AuthenticatedUser) {
    return this.auth.setupTwoFactor(user.id, user.school_id);
  }

  @Post('2fa/verify')
  @Audit({ action: 'auth.2fa.verify', entity: 'users' })
  @UseGuards(SetupOrAccessGuard)
  @ApiBearerAuth()
  verify(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: TwoFactorVerifyDto,
  ) {
    return this.auth.verifyTwoFactor(
      user.id,
      dto.code,
      user.school_id,
      user.tokenScope === '2fa_setup',
    );
  }

  @Get('me')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  me(@CurrentUser() user: AuthenticatedUser) {
    return this.auth.me(user.id, user.school_id);
  }

  @Get('oauth/google')
  @UseGuards(AuthGuard('google'))
  googleStart() {}

  @Get('oauth/google/callback')
  @UseGuards(AuthGuard('google'))
  async googleCallback(
    @Req()
    request: Request & {
      user: { providerUserId: string; email?: string; fullName?: string };
    },
    @Res() response: Response,
  ) {
    const tokens = await this.auth.oauthLogin(
      'google',
      request.user.providerUserId,
      request.user,
      request.tenant,
    );
    response.json(tokens);
  }

  @Get('oauth/apple')
  @UseGuards(AuthGuard('apple'))
  appleStart() {}

  @Post('oauth/apple/callback')
  @UseGuards(AuthGuard('apple'))
  async appleCallback(
    @Req()
    request: Request & {
      user: { providerUserId: string; email?: string; fullName?: string };
    },
    @Res() response: Response,
  ) {
    const tokens = await this.auth.oauthLogin(
      'apple',
      request.user.providerUserId,
      request.user,
      request.tenant,
    );
    response.json(tokens);
  }
}
