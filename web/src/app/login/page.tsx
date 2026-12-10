"use client";
import { type FormEvent, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { api } from '@/lib/api';
import { useAuth, type SessionUser } from '@/components/auth-provider';
export default function LoginPage() {
  const [email,setEmail]=useState(''); const [password,setPassword]=useState(''); const [error,setError]=useState(''); const [busy,setBusy]=useState(false); const {signIn}=useAuth(); const router=useRouter();
  async function submit(e:FormEvent){e.preventDefault();setBusy(true);setError('');try{const result=await api<{accessToken:string;user:SessionUser}>('/auth/login',{method:'POST',body:JSON.stringify({email,password})});signIn(result.accessToken,result.user);router.push('/');}catch(err){setError(err instanceof Error?err.message:'Ошибка входа');}finally{setBusy(false);}}
  return <main className="auth-page"><div className="auth-aside"><span className="eyebrow">ДОСТУП К АККАУНТУ / 02</span><h1>Снова<br/><em>в центре.</em></h1><p>Войди, чтобы вернуться к своим событиям и новым возможностям.</p><div className="auth-aside-mark">EH<br/>↗</div></div><form className="auth-form" onSubmit={submit}><span className="eyebrow">ВОЙТИ В EVENTHUB</span><h2>Рады видеть.</h2><label>Email<input type="email" value={email} onChange={e=>setEmail(e.target.value)} required autoComplete="email"/></label><label>Пароль<input type="password" value={password} onChange={e=>setPassword(e.target.value)} required autoComplete="current-password"/></label>{error&&<p className="form-error">{error}</p>}<button className="button button-dark" disabled={busy}>{busy?'Входим…':'Войти в аккаунт →'}</button><p className="form-foot">Ещё нет аккаунта? <Link href="/register">Зарегистрироваться</Link></p></form></main>;
}
