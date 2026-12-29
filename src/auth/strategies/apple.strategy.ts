import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { Strategy as AppleStrategy } from '@arendajaelu/nestjs-passport-apple';

@Injectable()
export class AppleOAuthStrategy extends PassportStrategy(
  AppleStrategy,
  'apple',
) {
  constructor(config: ConfigService) {
    super({
      clientID: config.getOrThrow<string>('APPLE_CLIENT_ID'),
      teamID: config.getOrThrow<string>('APPLE_TEAM_ID'),
      keyID: config.getOrThrow<string>('APPLE_KEY_ID'),
      key: config.getOrThrow<string>('APPLE_PRIVATE_KEY').replace(/\\n/g, '\n'),
      callbackURL: config.getOrThrow<string>('APPLE_CALLBACK_URL'),
      scope: ['email', 'name'],
      passReqToCallback: false,
    });
  }

  validate(
    _accessToken: string,
    _refreshToken: string,
    profile: {
      id: string;
      email?: string;
      name?: { firstName?: string; lastName?: string };
    },
  ) {
    return {
      providerUserId: profile.id,
      email: profile.email,
      fullName: [profile.name?.firstName, profile.name?.lastName]
        .filter(Boolean)
        .join(' '),
    };
  }
}
