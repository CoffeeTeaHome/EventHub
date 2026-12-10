import { BadRequestException, ConflictException, Injectable, UnauthorizedException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { JwtService } from '@nestjs/jwt';
import { Model } from 'mongoose';
import * as bcrypt from 'bcryptjs';
import { User, UserRole } from '../database/schemas';
import { RegisterDto } from './dto/register.dto';
import { LoginDto } from './dto/login.dto';

@Injectable()
export class AuthService {
  constructor(@InjectModel(User.name) private readonly users: Model<User>, private readonly jwt: JwtService) {}
  private checkPassword(password: string) { if (Buffer.byteLength(password, 'utf8') > 72) throw new BadRequestException('Пароль превышает допустимые 72 байта'); }
  private async response(user: any) {
    const accessToken = await this.jwt.signAsync({ sub: user._id.toString() });
    return { accessToken, tokenType: 'Bearer', expiresIn: 3600, user: { id: user._id.toString(), displayName: user.displayName, email: user.email, role: user.role } };
  }
  async register(dto: RegisterDto) {
    this.checkPassword(dto.password);
    const email = dto.email.trim().toLowerCase();
    const passwordHash = await bcrypt.hash(dto.password, 12);
    try {
      const user = await this.users.create({ displayName: dto.displayName.trim(), email, passwordHash, role: UserRole.PARTICIPANT, active: true });
      return this.response(user);
    } catch (error) {
      if (typeof error === 'object' && error !== null && 'code' in error && error.code === 11000) throw new ConflictException('Пользователь с таким email уже существует');
      throw error;
    }
  }
  async login(dto: LoginDto) {
    this.checkPassword(dto.password);
    const user = await this.users.findOne({ email: dto.email.trim().toLowerCase() }).select('+passwordHash');
    if (!user || !user.active || !(await bcrypt.compare(dto.password, user.passwordHash))) throw new UnauthorizedException('Неверный email или пароль');
    return this.response(user);
  }
}
