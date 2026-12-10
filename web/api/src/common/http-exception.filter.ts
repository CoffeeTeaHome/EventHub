import { ArgumentsHost, Catch, ExceptionFilter, HttpException, HttpStatus } from '@nestjs/common';
import type { Request, Response } from 'express';
@Catch()
export class HttpExceptionFilter implements ExceptionFilter {
  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp(); const response = ctx.getResponse<Response>(); const request = ctx.getRequest<Request>();
    const status = exception instanceof HttpException ? exception.getStatus() : HttpStatus.INTERNAL_SERVER_ERROR;
    const raw = exception instanceof HttpException ? exception.getResponse() : null;
    const rawMessage = typeof raw === 'object' && raw !== null && 'message' in raw ? (raw as any).message : undefined;
    const message = Array.isArray(rawMessage) ? 'Проверьте введённые данные' : typeof rawMessage === 'string' ? rawMessage : status >= 500 ? 'Внутренняя ошибка сервера' : exception instanceof Error ? exception.message : 'Ошибка запроса';
    const fields = Array.isArray(rawMessage) ? rawMessage : undefined;
    response.status(status).json({ error: { code: status === 400 ? 'BAD_REQUEST' : status === 401 ? 'UNAUTHORIZED' : status === 403 ? 'FORBIDDEN' : status === 404 ? 'NOT_FOUND' : status === 409 ? 'CONFLICT' : status >= 500 ? 'INTERNAL_ERROR' : 'REQUEST_ERROR', message, ...(fields ? { fields } : {}) }, path: request.url, timestamp: new Date().toISOString() });
  }
}
