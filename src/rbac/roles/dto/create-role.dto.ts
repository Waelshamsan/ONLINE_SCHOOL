import { ApiProperty } from '@nestjs/swagger';
import { IsString, Length, MaxLength } from 'class-validator';

export class CreateRoleDto {
  @ApiProperty({ example: 'custom_coordinator' })
  @IsString()
  @Length(2, 50)
  code!: string;

  @ApiProperty({ example: 'منسق مخصص' })
  @IsString()
  @Length(1, 100)
  name_ar!: string;

  @ApiProperty({ example: 'Custom Coordinator' })
  @IsString()
  @Length(1, 100)
  name_en!: string;
}
