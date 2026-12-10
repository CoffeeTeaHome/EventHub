"use client";
import Link from 'next/link';
import { useAuth } from './auth-provider';
export function SiteHeader() {
  const { user, signOut } = useAuth();
  return <header className="site-header"><Link href="/" className="brand"><span className="brand-mark">E</span><span>EVENT<span className="brand-light">HUB</span></span></Link><nav><Link href="/">Афиша</Link><Link href="/graphql-demo">GraphQL</Link>{user?.role === 'PARTICIPANT' && <Link href="/my">Мои события</Link>}{user?.role === 'ORGANIZER' && <Link href="/organizer">Организатор</Link>}{(user?.role === 'STAFF' || user?.role === 'ORGANIZER') && <Link href="/attendance">Посещение</Link>}{user?.role === 'ORGANIZER' && <Link href="/reports">Отчёты</Link>}</nav><div className="header-actions">{user ? <><span className="user-chip">{user.displayName}</span><button className="link-button" onClick={signOut}>Выйти</button></> : <><Link className="text-link" href="/login">Войти</Link><Link className="button button-small" href="/register">Создать аккаунт</Link></>}</div></header>;
}
