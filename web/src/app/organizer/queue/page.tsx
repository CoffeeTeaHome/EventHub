"use client";

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { api, getAccessToken } from '@/lib/api';
import { connectSocket } from '@/lib/socket';

type Person = { _id: string; displayName?: string; email?: string };
type RegistrationItem = { _id: string; status: string; registeredAt: string; checkedInAt: string | null; userId: Person | string };
type QueueItem = { _id: string; joinedAt: string; userId: Person | string; registrationId: string; status: string };
type Data = { eventId: string; registrations: RegistrationItem[]; queue: QueueItem[] };

function personLabel(value: Person | string) {
  return typeof value === 'string' ? value : `${value.displayName ?? 'Участник'} · ${value.email ?? ''}`;
}

function registrationStatusLabel(status: string) {
  if (status === 'CONFIRMED') return 'Место подтверждено';
  if (status === 'WAITLISTED') return 'Ожидает в очереди';
  if (status === 'CANCELLED') return 'Отменена';
  return status;
}

export default function OrganizerQueuePage() {
  const [eventId, setEventId] = useState('');
  const [data, setData] = useState<Data | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [checkInBusy, setCheckInBusy] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    const id = new URLSearchParams(window.location.search).get('eventId') ?? '';
    setEventId(id);
    if (id) void load(id);
    // Initial URL read is intentional; eventId is supplied by the organizer page.
  }, []);

  useEffect(() => {
    if (!eventId) return;
    const token = getAccessToken();
    if (!token) return;
    const socket = connectSocket(token);
    const refresh = (payload: { eventId?: string }) => {
      if (payload.eventId === eventId) void load(eventId);
    };
    socket.on('registration.changed', refresh);
    socket.on('event.capacity.changed', refresh);
    return () => {
      socket.off('registration.changed', refresh);
      socket.off('event.capacity.changed', refresh);
    };
  }, [eventId]);

  async function checkIn(registrationId: string) {
    setCheckInBusy(registrationId);
    setError('');
    setNotice('');
    try {
      await api(`/registrations/${registrationId}/check-in`, { method: 'POST' });
      setNotice('Посещение отмечено.');
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Не удалось отметить посещение');
    } finally {
      setCheckInBusy('');
    }
  }

  async function load(id = eventId) {
    if (!id) return;
    setLoading(true);
    setError('');
    try {
      setData(await api<Data>(`/events/${id}/registrations`));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Не удалось загрузить список');
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="content-shell">
      <Link className="back-link" href="/organizer">← К КАБИНЕТУ ОРГАНИЗАТОРА</Link>
      <span className="eyebrow" style={{ display: 'block', marginTop: 24 }}>УПРАВЛЕНИЕ РЕГИСТРАЦИЯМИ / 08</span>
      <h1 className="page-title">Участники <em>и очередь.</em></h1>
      <p className="page-lead">Подтверждённые и ожидающие участники. Очередь отсортирована сервером по времени постановки.</p>
      {!eventId && <div className="state-panel">В ссылке отсутствует eventId. Вернись в кабинет организатора и выбери мероприятие.</div>}
      {error && <div className="state-panel error">{error} <button className="text-link" onClick={() => void load()}>Повторить</button></div>}
      {notice && <div className="state-panel">{notice}</div>}
      {eventId && <button className="button button-dark" disabled={loading} onClick={() => void load()}>{loading ? 'Обновляем…' : 'Обновить список ↻'}</button>}
      {data && <div className="queue-layout">
        <section className="panel">
          <span className="eyebrow">РЕГИСТРАЦИИ / {data.registrations.length}</span>
          <h2>Все регистрации</h2>
          {data.registrations.map((item) => (
            <article className="queue-row" key={item._id}>
              <div><strong>{personLabel(item.userId)}</strong><small>{new Date(item.registeredAt).toLocaleString('ru-RU', { timeZone: 'Asia/Almaty' })}</small><small>ID регистрации: {item._id}</small></div>
              <span className={`status-pill ${item.status.toLowerCase()}`}>{registrationStatusLabel(item.status)}</span>
              {item.status === 'CONFIRMED' && (item.checkedInAt
                ? <span className="status-pill confirmed">Посещение отмечено</span>
                : <button className="button button-small" disabled={checkInBusy === item._id} onClick={() => void checkIn(item._id)}>{checkInBusy === item._id ? 'Отмечаем…' : 'Отметить посещение'}</button>)}
            </article>
          ))}
          {!data.registrations.length && <p>Регистраций пока нет.</p>}
        </section>
        <section className="panel queue-panel">
          <span className="eyebrow">ОЧЕРЕДЬ FIFO / {data.queue.length}</span>
          <h2>Очередь ожидания</h2>
          {data.queue.map((item, index) => (
            <article className="queue-row" key={item._id}>
              <div><strong><span className="queue-position">{String(index + 1).padStart(2, '0')}</span> {personLabel(item.userId)}</strong><small>{new Date(item.joinedAt).toLocaleString('ru-RU', { timeZone: 'Asia/Almaty' })}</small></div>
              <span className="status-pill waitlisted">Ожидает</span>
            </article>
          ))}
          {!data.queue.length && <p>Очередь пуста. Все свободные места доступны.</p>}
        </section>
      </div>}
    </main>
  );
}
