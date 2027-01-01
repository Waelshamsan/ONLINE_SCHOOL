import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsEmail,
  IsInt,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';

export class CreateTenantDto {
  @ApiProperty() @IsString() @MinLength(2) @MaxLength(100) name_ar!: string;
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(100)
  name_en?: string;
  @ApiProperty()
  @IsString()
  @Matches(/^[a-z0-9](?:[a-z0-9-]{0,48}[a-z0-9])?$/)
  code!: string;
  @ApiProperty()
  @IsString()
  @Matches(/^[a-zA-Z0-9_]+$/)
  @MaxLength(100)
  db_name!: string;
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(255)
  db_host?: string;
  @ApiPropertyOptional()
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(65535)
  db_port?: number;
  @ApiProperty() @IsString() @MaxLength(100) db_user!: string;
  @ApiProperty() @IsString() @MinLength(1) db_password!: string;
  @ApiProperty() @IsEmail() top_admin_email!: string;
  @ApiProperty()
  @IsString()
  @MinLength(2)
  @MaxLength(255)
  top_admin_full_name!: string;
  @ApiProperty()
  @IsString()
  @MinLength(8)
  @MaxLength(128)
  top_admin_password!: string;
  @ApiPropertyOptional() @IsOptional() @IsInt() @Min(1) max_branches?: number;
  @ApiPropertyOptional()
  @IsOptional()
  @IsInt()
  @Min(1)
  max_students_per_section?: number;
  @ApiPropertyOptional() @IsOptional() @IsInt() @Min(1) max_students?: number;
  @ApiPropertyOptional() @IsOptional() @IsInt() @Min(1) max_teachers?: number;
  @ApiPropertyOptional() @IsOptional() @IsInt() @Min(1) max_storage_gb?: number;
}
