import { ApiProperty } from '@nestjs/swagger';
import { ArrayUnique, IsArray, IsUUID } from 'class-validator';

export class SetRolePermissionsDto {
  @ApiProperty({ type: [String], example: ['uuid'] })
  @IsArray()
  @ArrayUnique()
  @IsUUID('4', { each: true })
  permission_ids!: string[];
}
