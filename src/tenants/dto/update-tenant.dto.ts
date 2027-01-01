import { ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

export class UpdateTenantDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @Min(2)
  @MaxLength(100)
  name_ar?: string;
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(100)
  name_en?: string;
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
