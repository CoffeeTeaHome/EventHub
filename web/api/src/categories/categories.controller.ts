import { Body, Controller, Get, Post, UseGuards } from '@nestjs/common';
import { IsMongoId, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';
import { CategoriesService } from './categories.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { UserRole } from '../database/schemas';
import { ApiBearerAuth, ApiProperty, ApiPropertyOptional, ApiTags } from '@nestjs/swagger';
class CreateCategoryDto {
  @ApiProperty({ example: 'Наука и технологии', minLength: 2, maxLength: 100 })
  @IsString() @MinLength(2) @MaxLength(100)
  name!: string;

  @ApiPropertyOptional({ example: '655f2a7b9c1234567890abcd', description: 'Родительская категория' })
  @IsOptional() @IsMongoId()
  parentId?: string;
}
@ApiTags('categories')
@Controller('categories')
export class CategoriesController {
  constructor(private readonly service: CategoriesService) {}
  @Get() list() { return this.service.list(); }
  @Post() @ApiBearerAuth() @UseGuards(JwtAuthGuard, RolesGuard) @Roles(UserRole.ORGANIZER)
  create(@Body() dto: CreateCategoryDto) { return this.service.create(dto.name, dto.parentId); }
}
