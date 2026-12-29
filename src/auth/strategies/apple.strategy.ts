import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import AppleStrategy from 'passport-apple';

@Injectable()
export class AppleOAuthStrategy extends PassportStrategy(AppleStrategy, 'apple') {
  constructor(config: ConfigService) {
    super({
      clientID: config.getOrThrow<string>('APPLE_CLIENT_ID'),
      teamID: config.getOrThrow<string>('APPLE_TEAM_ID'),
      keyID: config.getOrThrow<string>('APPLE_KEY_ID'),
      privateKeyString: config.getOrThrow<string>('APPLE_PRIVATE_KEY').replace(/\\n/g, '\n'),
      callbackURL: config.getOrThrow<string>('APPLE_CALLBACK_URL'),
      scope: ['name', 'email'],
      passReqToCallback: false,
    });
  }

  validate(_accessToken: string, _refreshToken: string, _idToken: string, profile: {
    id: string; email?: string; name?: { firstName?: string; lastName?: string };
  }) {
    return {
      providerUserId: profile.id,
      email: profile.email,
      fullName: [profile.name?.firstName, profile.name?.lastName].filter(Boolean).join(' '),
    };
  }
}
