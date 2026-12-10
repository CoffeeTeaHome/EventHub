import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { User } from '../database/schemas';
import type { AuthRequest } from '../common/auth.types';

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(private readonly jwt: JwtService, @InjectModel(User.name) private readonly users: Model<User>) {}
  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest<AuthRequest>();
    const [scheme, token] = req.headers.authorization?.split(' ') ?? [];
    if (scheme !== 'Bearer' || !token) throw new UnauthorizedException('Требуется авторизация');
    let payload: { sub: string };
    try { payload = await this.jwt.verifyAsync<{ sub: string }>(token); }
    catch { throw new UnauthorizedException('Недействительный или просроченный токен'); }
    if (!Types.ObjectId.isValid(payload.sub)) throw new UnauthorizedException('Некорректный токен');
    const user = await this.users.findOne({ _id: payload.sub, active: true });
    if (!user) throw new UnauthorizedException('Учетная запись недоступна');
    req.user = { id: user._id.toString(), displayName: user.displayName, email: user.email, role: user.role };
    return true;
  }
}
