import { ApiProperty } from '@nestjs/swagger';
import { IsDateString, IsInt, IsMongoId, IsString, Max, MaxLength, Min, MinLength, Matches } from 'class-validator';

export class CreateEventDto {
  @ApiProperty({ example: '655f2a7b9c1234567890abcd', description: 'Идентификатор активной категории' })
  @IsMongoId()
  categoryId!: string;

  @ApiProperty({ example: 'Открытая лаборатория', minLength: 3, maxLength: 120 })
  @IsString() @MinLength(3) @MaxLength(120)
  title!: string;

  @ApiProperty({ example: 'Практическая встреча студентов и преподавателей.', maxLength: 4000 })
  @IsString() @MaxLength(4000)
  description!: string;

  @ApiProperty({ example: '2026-12-15T10:00:00+05:00', format: 'date-time' })
  @IsDateString() @Matches(/T.*(?:Z|[+-]\d{2}:\d{2})$/)
  startsAt!: string;

  @ApiProperty({ example: '2026-12-15T12:00:00+05:00', format: 'date-time' })
  @IsDateString() @Matches(/T.*(?:Z|[+-]\d{2}:\d{2})$/)
  endsAt!: string;

  @ApiProperty({ example: 30, minimum: 1, maximum: 100000 })
  @IsInt() @Min(1) @Max(100000)
  capacity!: number;
}
