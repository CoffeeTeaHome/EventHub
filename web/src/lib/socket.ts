import { io, type Socket } from 'socket.io-client';
let socket: Socket | null = null;
export function connectSocket(token: string) {
  if (socket?.connected) return socket;
  socket = io(process.env.NEXT_PUBLIC_SOCKET_URL ?? 'http://localhost:3000', { auth: { token }, transports: ['websocket', 'polling'] });
  return socket;
}
export function disconnectSocket() { socket?.disconnect(); socket = null; }
