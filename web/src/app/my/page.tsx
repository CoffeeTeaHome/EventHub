"use client";

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { api } from '@/lib/api';

type Registration = {
  _id: string;
  status: 'CONFIRMED' | 'WAITLISTED' | 'CANCELLED';
  registeredAt: string;
  eventId: {
    _id: string;
    title: string;
    startsAt: string;
    categoryId?: { name: string };
  };
};

function statusLabel(status: Registration['status']) {
  if (status === 'CONFIRMED') return 'Место подтверждено';
  if (status === 'WAITLISTED') return 'Очередь ожидания';
  return 'Регистрация отменена';
}

export default function MyPage() {
  const [items, setItems] = useState<Registration[]>([]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState('');
  const [loading, setLoading] = useState(true);

  async function load() {
    setLoading(true);
    setError('');
    try {
      setItems(await api<Registration[]>('/registrations/mine'));
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Не удалось загрузить регистрации');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
  }, []);

  async function cancel(registrationId: string) {
    setBusy(registrationId);
    setError('');
    try {
      await api(`/registrations/${registrationId}/cancel`, { method: 'POST' });
      await load();
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Не удалось отменить регистрацию');
    } finally {
      setBusy('');
    }
  }

  return (
    <main className="content-shell">
      <span className="eyebrow">ЛИЧНЫЙ КАБИНЕТ / 03</span>
      <h1 className="page-title">Мои <em>события.</em></h1>
      <p className="page-lead">Твои планы, регистрации и места в очереди.</p>

      {error && (
        <div className="state-panel error" role="alert">
          {error} <button className="text-link" onClick={() => void load()}>Повторить</button>
        </div>
      )}

      {loading ? (
        <div className="state-panel">Загружаем регистрации…</div>
      ) : items.length ? (
        <div className="table-list">
          {items.map((item) => (
            <article className="list-row" key={item._id}>
              <div>
                <span className="eyebrow">{item.eventId?.categoryId?.name ?? 'СОБЫТИЕ'}</span>
                <h3>
                  <Link href={`/events/${item.eventId?._id}`}>
                    {item.eventId?.title ?? 'Мероприятие'}
                  </Link>
                </h3>
                <p>
                  {item.eventId?.startsAt
                    ? new Date(item.eventId.startsAt).toLocaleString('ru-RU', { timeZone: 'Asia/Almaty' })
                    : 'Дата не указана'}
                </p>
              </div>
              <span className={`status-pill ${item.status.toLowerCase()}`}>
                {statusLabel(item.status)}
              </span>
              {item.status !== 'CANCELLED' && (
                <button
                  className="button button-outline"
                  disabled={busy === item._id}
                  onClick={() => void cancel(item._id)}
                >
                  {busy === item._id ? 'Отменяем…' : 'Отменить'}
                </button>
              )}
            </article>
          ))}
        </div>
      ) : (
        <div className="state-panel">
          У тебя пока нет регистраций. <Link href="/">Посмотреть афишу →</Link>
        </div>
      )}
    </main>
  );
}
