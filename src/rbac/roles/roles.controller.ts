import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Put,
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
import { CreateRoleDto } from './dto/create-role.dto';
import { SetRolePermissionsDto } from './dto/set-role-permissions.dto';
import { UpdateRoleDto } from './dto/update-role.dto';
import { RolesService } from './roles.service';
import { Audit } from '../../audit/decorators/audit.decorator';

@ApiTags('roles')
@ApiBearerAuth()
@Controller('roles')
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class RolesController {
  constructor(private readonly roles: RolesService) {}

  @Get()
  @Permissions('roles.view')
  @ApiOperation({ summary: 'List roles' })
  @ApiResponse({ status: 200, description: 'Roles list' })
  findAll() {
    return this.roles.findAll();
  }

  @Get(':id/permissions')
  @Permissions('roles.view')
  @ApiOperation({ summary: 'List permissions assigned to a role' })
  getPermissions(@Param('id', ParseUUIDPipe) id: string) {
    return this.roles.getPermissions(id);
  }

  @Put(':id/permissions')
  @Audit({ action: 'roles.permissions.update', entity: 'roles' })
  @Permissions('roles.edit')
  @ApiOperation({ summary: 'Replace permissions assigned to a role' })
  setPermissions(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: SetRolePermissionsDto,
  ) {
    return this.roles.setPermissions(id, dto.permission_ids);
  }

  @Get(':id')
  @Permissions('roles.view')
  @ApiOperation({ summary: 'Get one role' })
  getRole(@Param('id', ParseUUIDPipe) id: string) {
    return this.roles.findOne(id);
  }

  @Post()
  @Audit({ action: 'roles.create', entity: 'roles' })
  @Permissions('roles.create')
  @ApiOperation({ summary: 'Create a custom role' })
  create(@Body() dto: CreateRoleDto) {
    return this.roles.create(dto);
  }

  @Patch(':id')
  @Audit({ action: 'roles.update', entity: 'roles' })
  @Permissions('roles.edit')
  @ApiOperation({ summary: 'Update role names; role code is immutable' })
  update(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateRoleDto) {
    return this.roles.update(id, dto);
  }

  @Delete(':id')
  @Audit({ action: 'roles.delete', entity: 'roles' })
  @Permissions('roles.delete')
  @ApiOperation({ summary: 'Delete a custom role' })
  remove(@Param('id', ParseUUIDPipe) id: string) {
    return this.roles.remove(id);
  }
}
