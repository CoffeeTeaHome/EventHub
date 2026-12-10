import type { Request } from 'express';
import { UserRole } from '../database/schemas';
export interface AuthUser { id: string; displayName: string; email: string; role: UserRole; }
export interface AuthRequest extends Request { user: AuthUser; }
