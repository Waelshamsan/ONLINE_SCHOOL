import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import type { Request } from 'express';
import { DeveloperAuthService } from './developer-auth.service';
import { DeveloperLoginDto } from './dto/developer-login.dto';
import { RefreshTokenDto } from './dto/refresh-token.dto';
import { LogoutDto } from './dto/logout.dto';
import { TwoFactorVerifyDto } from './dto/two-factor-verify.dto';
import {
  CurrentUser,
  AuthenticatedUser,
} from './decorators/current-user.decorator';
import { DeveloperSetupOrAccessGuard } from './guards/developer-setup-or-access.guard';

@ApiTags('Developer Authentication')
@Controller('auth/developer')
export class DeveloperAuthController {
  constructor(private readonly auth: DeveloperAuthService) {}

  @Post('login')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Developer login' })
  login(@Body() dto: DeveloperLoginDto, @Req() request: Request) {
    return this.auth.login(dto, {
      ip: request.ip,
      userAgent: request.headers['user-agent'],
    });
  }

  @Post('2fa/setup')
  @UseGuards(DeveloperSetupOrAccessGuard)
  setup(@CurrentUser() user: AuthenticatedUser) {
    return this.auth.setupTwoFactor(user.id);
  }

  @Post('2fa/verify')
  @UseGuards(DeveloperSetupOrAccessGuard)
  verify(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: TwoFactorVerifyDto,
    @Req() request: Request,
  ) {
    return this.auth.verifyTwoFactor(
      user.id,
      dto.code,
      user.tokenScope === 'developer_2fa_setup',
      { ip: request.ip, userAgent: request.headers['user-agent'] },
    );
  }

  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  refresh(@Body() dto: RefreshTokenDto, @Req() request: Request) {
    return this.auth.refresh(dto.refreshToken, {
      ip: request.ip,
      userAgent: request.headers['user-agent'],
    });
  }

  @Post('logout')
  @HttpCode(HttpStatus.OK)
  logout(@Body() dto: LogoutDto) {
    return this.auth.logout(dto.refreshToken);
  }
}
