import { Body, Controller, Get, HttpCode, HttpStatus, Post, Req, UseGuards } from '@nestjs/common';
import { AuthService } from './auth.service';
import { RegisterDto } from './dto/register.dto';
import { LoginDto } from './dto/login.dto';
import { JwtAuthGuard } from './jwt-auth.guard';
import type { AuthRequest } from '../common/auth.types';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}
  @Post('register') register(@Body() dto: RegisterDto) { return this.auth.register(dto); }
  @Post('login') @HttpCode(HttpStatus.OK) login(@Body() dto: LoginDto) { return this.auth.login(dto); }
  @Post('logout') @HttpCode(HttpStatus.NO_CONTENT) logout(): void { /* JWT удаляется клиентом; серверного отзыва копий токена нет. */ }
  @Get('me') @ApiBearerAuth() @UseGuards(JwtAuthGuard) me(@Req() req: AuthRequest) { return req.user; }
}
