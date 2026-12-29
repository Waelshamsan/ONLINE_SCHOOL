import { ApiProperty } from '@nestjs/swagger';
import { IsEmail, IsOptional, IsString, Length } from 'class-validator';

export class LoginDto {
  @ApiProperty()
  @IsEmail()
  email!: string;

  @ApiProperty()
  @IsString()
  @Length(8, 128)
  password!: string;

  @ApiProperty({
    required: false,
    description: 'TOTP code or one-time backup code',
  })
  @IsOptional()
  @IsString()
  @Length(6, 32)
  twoFactorCode?: string;

  @ApiProperty({ required: false, default: 'web' })
  @IsOptional()
  @IsString()
  deviceType?: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  deviceName?: string;
}
