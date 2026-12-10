import type { Metadata } from 'next';
import './globals.css';
import { AuthProvider } from '@/components/auth-provider';
import { SiteHeader } from '@/components/site-header';
export const metadata: Metadata = { title: 'EventHub — университетская афиша', description: 'Регистрация на университетские мероприятия' };
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) { return <html lang="ru"><body><AuthProvider><SiteHeader/>{children}<footer className="site-footer"><div className="footer-brand">EVENTHUB<span>®</span></div><div>УНИВЕРСИТЕТСКАЯ АФИША / ПАВЛОДАР</div><div>СОЗДАВАЙ СВОИ ИСТОРИИ.</div></footer></AuthProvider></body></html>; }
