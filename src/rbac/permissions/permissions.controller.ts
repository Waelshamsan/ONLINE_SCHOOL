import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { JwtAuthGuard } from '../../auth/guards/jwt-auth.guard';
import { Permissions } from '../../users/decorators/permissions.decorator';
import { PermissionsGuard } from '../../users/guards/permissions.guard';
import { CreatePermissionDto } from './dto/create-permission.dto';
import { UpdatePermissionDto } from './dto/update-permission.dto';
import { PermissionsService } from './permissions.service';
import { Audit } from '../../audit/decorators/audit.decorator';

@ApiTags('permissions')
@ApiBearerAuth()
@Controller('permissions')
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class PermissionsController {
  constructor(private readonly permissions: PermissionsService) {}

  @Get()
  @Permissions('permissions.view')
  @ApiOperation({ summary: 'List permissions' })
  @ApiResponse({ status: 200, description: 'Permissions list' })
  findAll() {
    return this.permissions.findAll();
  }

  @Get(':id')
  @Permissions('permissions.view')
  @ApiOperation({ summary: 'Get one permission' })
  getPermission(@Param('id', ParseUUIDPipe) id: string) {
    return this.permissions.findOne(id);
  }

  @Post()
  @Audit({ action: 'permissions.create', entity: 'permissions' })
  @Permissions('permissions.create')
  @ApiOperation({ summary: 'Create a permission' })
  create(@Body() dto: CreatePermissionDto) {
    return this.permissions.create(dto);
  }

  @Patch(':id')
  @Audit({ action: 'permissions.update', entity: 'permissions' })
  @Permissions('permissions.edit')
  @ApiOperation({
    summary: 'Update permission description and module; code is immutable',
  })
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdatePermissionDto,
  ) {
    return this.permissions.update(id, dto);
  }

  @Delete(':id')
  @Audit({ action: 'permissions.delete', entity: 'permissions' })
  @Permissions('permissions.delete')
  @ApiOperation({ summary: 'Delete an unassigned permission' })
  remove(@Param('id', ParseUUIDPipe) id: string) {
    return this.permissions.remove(id);
  }
}
