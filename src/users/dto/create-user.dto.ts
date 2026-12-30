import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsEmail,
  IsIn,
  IsOptional,
  IsString,
  Length,
  MaxLength,
} from 'class-validator';
import { SCHOOL_ROLES } from '../constants/user.constants';
export class CreateUserDto {
  @ApiProperty() @IsEmail() @MaxLength(255) email!: string;
  @ApiProperty() @IsString() @Length(1, 255) full_name!: string;
  @ApiProperty({ enum: SCHOOL_ROLES })
  @IsIn(SCHOOL_ROLES)
  role!: (typeof SCHOOL_ROLES)[number];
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
  @ApiPropertyOptional({ enum: ['ar', 'en'], default: 'ar' })
  @IsOptional()
  @IsIn(['ar', 'en'])
  preferred_language?: string;
  @ApiPropertyOptional({ minLength: 8, maxLength: 128 })
  @IsOptional()
  @IsString()
  @Length(8, 128)
  password?: string;
}
