import { ApiProperty } from '@nestjs/swagger';
import { IsEmail, IsString, MaxLength, MinLength } from 'class-validator';

export class RegisterDto {
  @ApiProperty({ example: 'Алексей Смирнов', minLength: 2, maxLength: 80 })
  @IsString() @MinLength(2) @MaxLength(80)
  displayName!: string;

  @ApiProperty({ example: 'student@example.com', maxLength: 254 })
  @IsEmail() @MaxLength(254)
  email!: string;

  @ApiProperty({ example: 'StudentPassword!2026', minLength: 10, description: 'Минимум 10 символов; максимум 72 байта в UTF-8' })
  @IsString() @MinLength(10)
  password!: string;
}
