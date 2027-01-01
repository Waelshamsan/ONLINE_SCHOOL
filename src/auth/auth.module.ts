import { Global, Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { CentralPrismaModule } from '../central/central-prisma.module';
import { AuthController } from './auth.controller';
import { DeveloperAuthController } from './developer-auth.controller';
import { AuthService } from './auth.service';
import { DeveloperAuthService } from './developer-auth.service';
import { JwtStrategy } from './strategies/jwt.strategy';
import { GoogleStrategy } from './strategies/google.strategy';
import { AppleOAuthStrategy } from './strategies/apple.strategy';
import { JwtAuthGuard } from './guards/jwt-auth.guard';
import { RolesGuard } from './guards/roles.guard';
import { SetupOrAccessGuard } from './guards/setup-or-access.guard';
import { DeveloperSetupOrAccessGuard } from './guards/developer-setup-or-access.guard';

@Global()
@Module({
  imports: [
    ConfigModule,
    PassportModule,
    JwtModule.register({}),
    CentralPrismaModule,
  ],
  controllers: [AuthController, DeveloperAuthController],
  providers: [
    AuthService,
    DeveloperAuthService,
    JwtStrategy,
    GoogleStrategy,
    AppleOAuthStrategy,
    JwtAuthGuard,
    RolesGuard,
    SetupOrAccessGuard,
    DeveloperSetupOrAccessGuard,
  ],
  exports: [
    AuthService,
    DeveloperAuthService,
    JwtAuthGuard,
    RolesGuard,
    SetupOrAccessGuard,
    DeveloperSetupOrAccessGuard,
  ],
})
export class AuthModule {}
