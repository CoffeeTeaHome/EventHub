"use client";
import { createContext, useContext, useMemo, useState } from 'react';
import { setAccessToken } from '@/lib/api';
import { disconnectSocket } from '@/lib/socket';
export type SessionUser = { id: string; displayName: string; email: string; role: 'PARTICIPANT'|'ORGANIZER'|'STAFF' };
type AuthContextValue = { user: SessionUser | null; signIn: (token: string, user: SessionUser) => void; signOut: () => void };
const Context = createContext<AuthContextValue | null>(null);
export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<SessionUser | null>(null);
  const value = useMemo<AuthContextValue>(() => ({
    user,
    signIn(token, nextUser) { setAccessToken(token); setUser(nextUser); },
    signOut() { setAccessToken(null); setUser(null); disconnectSocket(); },
  }), [user]);
  return <Context.Provider value={value}>{children}</Context.Provider>;
}
export function useAuth() { const value = useContext(Context); if (!value) throw new Error('useAuth must be used inside AuthProvider'); return value; }
