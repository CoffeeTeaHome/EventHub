import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsMongoId, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator';

export class EventsQueryDto {
  @ApiPropertyOptional({ example: 1, default: 1, minimum: 1, maximum: 100000 })
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(100000)
  page = 1;

  @ApiPropertyOptional({ example: 20, default: 20, minimum: 1, maximum: 100 })
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(100)
  limit = 20;

  @ApiPropertyOptional({ example: '655f2a7b9c1234567890abcd' })
  @IsOptional() @IsMongoId()
  categoryId?: string;

  @ApiPropertyOptional({ example: 'лаборатория', maxLength: 100 })
  @IsOptional() @IsString() @MaxLength(100)
  search?: string;
}
