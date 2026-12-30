import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, Length, MaxLength } from 'class-validator';

export class CreatePermissionDto {
  @ApiProperty({ example: 'attendance.view' })
  @IsString()
  @Length(2, 100)
  code!: string;

  @ApiProperty({ example: 'attendance' })
  @IsString()
  @Length(1, 50)
  module!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  description?: string;
}
