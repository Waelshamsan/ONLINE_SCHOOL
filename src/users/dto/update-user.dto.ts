import { ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsBoolean,
  IsEmail,
  IsIn,
  IsOptional,
  IsString,
  Length,
  MaxLength,
} from 'class-validator';
import { SCHOOL_ROLES } from '../constants/user.constants';
export class UpdateUserDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @Length(1, 255)
  full_name?: string;
  @ApiPropertyOptional()
  @IsOptional()
  @IsEmail()
  @MaxLength(255)
  email?: string;
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(50)
  phone?: string;
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(50)
  national_id?: string;
  @ApiPropertyOptional({ enum: ['ar', 'en'] })
  @IsOptional()
  @IsIn(['ar', 'en'])
  preferred_language?: string;
  @ApiPropertyOptional({ enum: SCHOOL_ROLES })
  @IsOptional()
  @IsIn(SCHOOL_ROLES)
  role?: (typeof SCHOOL_ROLES)[number];
  @ApiPropertyOptional()
  @IsOptional()
  @IsIn(['active', 'suspended', 'pending'])
  status?: string;
  @ApiPropertyOptional() @IsOptional() @IsBoolean() is_suspended?: boolean;
}
