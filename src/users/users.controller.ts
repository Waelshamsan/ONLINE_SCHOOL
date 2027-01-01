import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import {
  AuthenticatedUser,
  CurrentUser,
} from '../auth/decorators/current-user.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CreateUserDto } from './dto/create-user.dto';
import { ListUsersDto } from './dto/list-users.dto';
import { UpdateMeDto } from './dto/update-me.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import { Permissions } from './decorators/permissions.decorator';
import { PermissionsGuard } from './guards/permissions.guard';
import { UsersService } from './users.service';
import { Audit } from '../audit/decorators/audit.decorator';
@ApiTags('users')
@ApiBearerAuth()
@Controller('users')
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class UsersController {
  constructor(private readonly users: UsersService) {}
  @Get()
  @Permissions('users.view')
  @ApiOperation({ summary: 'List users with cursor pagination' })
  @ApiResponse({ status: 200, description: 'Sanitized user page' })
  findAll(@Query() q: ListUsersDto) {
    return this.users.findAll(q);
  }
  @Get('me') @ApiOperation({ summary: 'Get current user profile' }) me(
    @CurrentUser() u: AuthenticatedUser,
  ) {
    return this.users.findOne(u.id);
  }
  @Patch('me')
  @Audit({ action: 'users.profile.update', entity: 'users' })
  @ApiOperation({ summary: 'Update current user profile' })
  updateMe(@CurrentUser() u: AuthenticatedUser, @Body() dto: UpdateMeDto) {
    return this.users.updateMe(u.id, dto);
  }
  @Get(':id')
  @Permissions('users.view')
  @ApiOperation({ summary: 'Get one user; self-access allowed' })
  @ApiResponse({ status: 200, description: 'Sanitized user' })
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.users.findOne(id);
  }
  @Post()
  @Audit({ action: 'users.create', entity: 'users' })
  @Permissions('users.create')
  @ApiOperation({ summary: 'Create a school user' })
  create(@Body() dto: CreateUserDto) {
    return this.users.create(dto);
  }
  @Patch(':id')
  @Audit({ action: 'users.update', entity: 'users' })
  @Permissions('users.edit')
  @ApiOperation({ summary: 'Update a user' })
  async update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateUserDto,
    @CurrentUser() u: AuthenticatedUser,
  ) {
    this.users.assertCanSuspend(
      dto.is_suspended,
      await this.users.hasPermission(u.id, 'users.suspend'),
    );
    return this.users.update(id, dto);
  }
  @Delete(':id')
  @Audit({ action: 'users.delete', entity: 'users' })
  @Permissions('users.delete')
  @ApiOperation({ summary: 'Soft-delete a user' })
  remove(@Param('id', ParseUUIDPipe) id: string) {
    return this.users.remove(id);
  }
}
