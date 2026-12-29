import { ApiProperty } from '@nestjs/swagger';
import { IsString, Length, Matches } from 'class-validator';

export class TwoFactorVerifyDto {
  @ApiProperty()
  @IsString()
  @Length(6, 6)
  @Matches(/^\\d{6}$/)
  code!: string;
}
