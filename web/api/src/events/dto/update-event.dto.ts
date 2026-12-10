import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsDateString, IsInt, IsMongoId, IsOptional, IsString, Matches, Max, MaxLength, Min, MinLength } from 'class-validator';

export class UpdateEventDto {
  @ApiProperty({ example: 2, minimum: 0, description: 'Версия мероприятия из последнего GET-запроса' })
  @IsInt() @Min(0)
  version!: number;

  @ApiPropertyOptional({ example: '655f2a7b9c1234567890abcd' })
  @IsOptional() @IsMongoId()
  categoryId?: string;

  @ApiPropertyOptional({ example: 'Открытая лаборатория', minLength: 3, maxLength: 120 })
  @IsOptional() @IsString() @MinLength(3) @MaxLength(120)
  title?: string;

  @ApiPropertyOptional({ example: 'Обновлённое описание встречи.', maxLength: 4000 })
  @IsOptional() @IsString() @MaxLength(4000)
  description?: string;

  @ApiPropertyOptional({ example: '2026-12-15T10:00:00+05:00', format: 'date-time' })
  @IsOptional() @IsDateString() @Matches(/T.*(?:Z|[+-]\d{2}:\d{2})$/)
  startsAt?: string;

  @ApiPropertyOptional({ example: '2026-12-15T12:00:00+05:00', format: 'date-time' })
  @IsOptional() @IsDateString() @Matches(/T.*(?:Z|[+-]\d{2}:\d{2})$/)
  endsAt?: string;

  @ApiPropertyOptional({ example: 40, minimum: 1 })
  @IsOptional() @IsInt() @Min(1) @Max(100000)
  capacity?: number;
}
