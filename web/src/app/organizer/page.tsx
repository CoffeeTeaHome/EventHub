"use client";

import { FormEvent, useEffect, useState } from 'react';
import Link from 'next/link';
import { api } from '@/lib/api';

type Category = { _id: string; name: string };
type EventItem = {
  _id: string;
  title: string;
  description: string;
  startsAt: string;
  endsAt: string;
  status: string;
  capacity: number;
  confirmedCount: number;
  version: number;
  categoryId: { _id: string; name: string } | string;
};

function toDateTimeLocal(value: string) {
  const date = new Date(value);
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000)
    .toISOString()
    .slice(0, 16);
}

export default function OrganizerPage() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [events, setEvents] = useState<EventItem[]>([]);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [startsAt, setStartsAt] = useState('');
  const [endsAt, setEndsAt] = useState('');
  const [capacity, setCapacity] = useState(20);
  const [editing, setEditing] = useState<EventItem | null>(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);

  async function load() {
    try {
      const [nextCategories, nextEvents] = await Promise.all([
        api<Category[]>('/categories'),
        api<EventItem[]>('/events/mine'),
      ]);
      setCategories(nextCategories);
      setEvents(nextEvents);
      if (!categoryId && nextCategories[0]) setCategoryId(nextCategories[0]._id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Ошибка загрузки кабинета');
    }
  }

  useEffect(() => { void load(); }, []);

  function resetForm() {
    setEditing(null);
    setTitle('');
    setDescription('');
    setStartsAt('');
    setEndsAt('');
    setCapacity(20);
    if (categories[0]) setCategoryId(categories[0]._id);
  }

  function startEditing(event: EventItem) {
    const category = typeof event.categoryId === 'string'
      ? event.categoryId
      : event.categoryId?._id;
    setEditing(event);
    setTitle(event.title);
    setDescription(event.description);
    setCategoryId(category ?? '');
    setStartsAt(toDateTimeLocal(event.startsAt));
    setEndsAt(toDateTimeLocal(event.endsAt));
    setCapacity(event.capacity);
    setError('');
    setNotice(`Редактирование: ${event.title}`);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  async function save(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError('');
    setNotice('');
    const payload = {
      title,
      description,
      categoryId,
      startsAt: new Date(startsAt).toISOString(),
      endsAt: new Date(endsAt).toISOString(),
      capacity,
    };
    try {
      if (editing) {
        await api(`/events/${editing._id}`, {
          method: 'PATCH',
          body: JSON.stringify({ ...payload, version: editing.version }),
        });
        setNotice('Изменения сохранены.');
      } else {
        await api('/events', { method: 'POST', body: JSON.stringify(payload) });
        setNotice('Черновик мероприятия создан.');
      }
      resetForm();
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Не удалось сохранить мероприятие');
    } finally {
      setBusy(false);
    }
  }

  async function publish(id: string) {
    setError('');
    setNotice('');
    try {
      await api(`/events/${id}/publish`, { method: 'POST' });
      setNotice('Мероприятие опубликовано.');
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Не удалось опубликовать');
    }
  }

  return (
    <main className="content-shell">
      <span className="eyebrow">КАБИНЕТ ОРГАНИЗАТОРА / 04</span>
      <h1 className="page-title">Создавай <em>поводы.</em></h1>
      <p className="page-lead">Черновики, публикации и контроль вместимости.</p>
      {error && <div className="form-error">{error}</div>}
      {notice && <div className="state-panel">{notice}</div>}
      <div className="organizer-layout">
        <form className="panel create-panel" onSubmit={save}>
          <span className="eyebrow">{editing ? 'РЕДАКТИРОВАНИЕ' : 'НОВОЕ МЕРОПРИЯТИЕ'}</span>
          <h2>{editing ? 'Изменить мероприятие' : 'Добавить в афишу'}</h2>
          <label>Название<input value={title} onChange={e => setTitle(e.target.value)} required minLength={3} maxLength={120} /></label>
          <label>Описание<textarea value={description} onChange={e => setDescription(e.target.value)} required maxLength={4000} rows={4} /></label>
          <label>Категория<select value={categoryId} onChange={e => setCategoryId(e.target.value)} required>{categories.map(c => <option key={c._id} value={c._id}>{c.name}</option>)}</select></label>
          <div className="form-pair">
            <label>Начало<input type="datetime-local" value={startsAt} onChange={e => setStartsAt(e.target.value)} required /></label>
            <label>Окончание<input type="datetime-local" value={endsAt} onChange={e => setEndsAt(e.target.value)} required /></label>
          </div>
          <label>Вместимость<input type="number" min={1} value={capacity} onChange={e => setCapacity(Number(e.target.value))} required /></label>
          <button className="button button-dark" disabled={busy || !categories.length}>{busy ? 'Сохраняем…' : editing ? 'Сохранить изменения →' : 'Создать черновик →'}</button>
          {editing && <button className="button button-outline" type="button" onClick={resetForm}>Отменить редактирование</button>}
        </form>

        <section className="panel">
          <span className="eyebrow">МОИ СОБЫТИЯ</span>
          <h2>Твоя афиша</h2>
          {events.map(event => (
            <article className="organizer-event" key={event._id}>
              <div>
                <span className={`status-pill ${event.status.toLowerCase()}`}>{event.status === 'PUBLISHED' ? 'Опубликовано' : 'Черновик'}</span>
                <h3>{event.title}</h3>
                <p>{new Date(event.startsAt).toLocaleString('ru-RU', { timeZone: 'Asia/Almaty' })} · {event.confirmedCount}/{event.capacity}</p>
              </div>
              <div className="organizer-actions">
                {event.status === 'PUBLISHED' && <Link href={`/events/${event._id}`}>Открыть ↗</Link>}
                <button className="button button-small" onClick={() => startEditing(event)}>Редактировать</button>
                {event.status === 'DRAFT' && <button className="button button-small" onClick={() => void publish(event._id)}>Опубликовать</button>}
                <Link href={`/organizer/queue?eventId=${event._id}`}>Участники и очередь →</Link>
              </div>
            </article>
          ))}
          {!events.length && <div className="state-panel">Создай первое мероприятие.</div>}
        </section>
      </div>
    </main>
  );
}
