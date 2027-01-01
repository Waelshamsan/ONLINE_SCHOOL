import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsEmail,
  IsOptional,
  IsString,
  Length,
  MinLength,
} from 'class-validator';

export class DeveloperLoginDto {
  @ApiProperty() @IsEmail() email!: string;
  @ApiProperty() @IsString() @MinLength(8) @Length(8, 128) password!: string;
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @Length(6, 32)
  twoFactorCode?: string;
}
