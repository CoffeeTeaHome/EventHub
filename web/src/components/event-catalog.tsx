"use client";

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { api } from '@/lib/api';

type EventItem = {
  _id: string;
  title: string;
  description: string;
  startsAt: string;
  endsAt: string;
  capacity: number;
  confirmedCount: number;
  categoryId?: { name?: string };
};
type Category = { _id: string; name: string };
type Page = { items: EventItem[]; total: number; page: number; limit: number };

export function EventCatalog() {
  const [data, setData] = useState<Page | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [search, setSearch] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  async function load(term = search, category = categoryId, pageNumber = page) {
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams({ page: String(pageNumber), limit: '9' });
      if (term.trim()) params.set('search', term.trim());
      if (category) params.set('categoryId', category);
      setData(await api<Page>(`/events?${params.toString()}`));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Не удалось загрузить события');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load('', '', 1);
    api<Category[]>('/categories').then(setCategories).catch(() => setCategories([]));
  }, []);

  const pages = Math.max(1, Math.ceil((data?.total ?? 0) / (data?.limit ?? 9)));

  function applyFilters() {
    setPage(1);
    void load(search, categoryId, 1);
  }

  return <>
    <section className="hero">
      <div className="hero-kicker"><span className="pulse-dot"/> УНИВЕРСИТЕТСКАЯ ЖИЗНЬ В ДВИЖЕНИИ</div>
      <div className="hero-grid">
        <div>
          <h1>Не просто<br/><em>посещай.</em><br/>Участвуй.</h1>
          <p className="hero-copy">Лекции, встречи, лаборатории и события кампуса. Найди то, что зажжёт твой интерес.</p>
          <a href="#catalog" className="button button-dark">Исследовать афишу <span>↘</span></a>
        </div>
        <div className="hero-art">
          <div className="hero-stamp">КУЛЬТУРА<br/>КАМПУСА<br/><strong>2026</strong></div>
          <div className="hero-orbit orbit-one"/><div className="hero-orbit orbit-two"/>
          <div className="hero-ticket"><span>ВХОД ОТКРЫТ</span><strong>ТВОЯ<br/>НОВАЯ<br/>ИСТОРИЯ</strong><small>EVENTHUB / 01</small></div>
          <div className="hero-index">01 — 07<br/>ПАВЛОДАР</div>
        </div>
      </div>
      <div className="hero-bottom"><span>СОБЫТИЯ · ЛЮДИ · ИДЕИ</span><span>ЛИСТАЙ НИЖЕ ↓</span></div>
    </section>

    <section id="catalog" className="section catalog-section">
      <div className="section-heading">
        <div><span className="eyebrow">КАЛЕНДАРЬ КАМПУСА / 001</span><h2>Выбери своё<br/><em>следующее событие.</em></h2></div>
        <div className="catalog-filters">
          <div className="search-box">
            <input value={search} onChange={event => setSearch(event.target.value)} onKeyDown={event => { if (event.key === 'Enter') applyFilters(); }} placeholder="Найти мероприятие" aria-label="Поиск мероприятий"/>
          </div>
          <select className="catalog-category" value={categoryId} onChange={event => { setCategoryId(event.target.value); setPage(1); void load(search, event.target.value, 1); }} aria-label="Фильтр по категории">
            <option value="">Все категории</option>
            {categories.map(category => <option key={category._id} value={category._id}>{category.name}</option>)}
          </select>
          <button className="button button-dark filter-button" onClick={applyFilters}>Найти →</button>
        </div>
      </div>

      {loading ? <div className="state-panel">Загружаем афишу…</div>
        : error ? <div className="state-panel error">{error} <button className="text-link" onClick={() => void load()}>Повторить</button></div>
        : !data?.items.length ? <div className="state-panel">Пока нет опубликованных мероприятий. Загляни чуть позже.</div>
        : <div className="event-grid">{data.items.map((event, index) => <Link href={`/events/${event._id}`} className={`event-card card-${index % 3}`} key={event._id}>
          <div className="event-card-top"><span className="event-number">{String((page - 1) * 9 + index + 1).padStart(2, '0')}</span><span className="event-category">{event.categoryId?.name ?? 'Кампус'}</span><span className="arrow-circle">↗</span></div>
          <h3>{event.title}</h3><p>{event.description}</p>
          <div className="event-card-bottom"><div><strong>{new Date(event.startsAt).toLocaleDateString('ru-RU', { day: '2-digit', month: 'short', timeZone: 'Asia/Almaty' })}</strong><span>{new Date(event.startsAt).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Almaty' })} · ПАВЛОДАР</span></div><div className="capacity"><span>{event.confirmedCount}/{event.capacity}</span><small>МЕСТ</small></div></div>
          <div className="card-stripe"/>
        </Link>)}</div>}

      <div className="catalog-pagination">
        <button className="button button-outline" disabled={page <= 1 || loading} onClick={() => { const next = page - 1; setPage(next); void load(search, categoryId, next); }}>← Назад</button>
        <span>СТРАНИЦА {page} / {pages}</span>
        <button className="button button-outline" disabled={page >= pages || loading} onClick={() => { const next = page + 1; setPage(next); void load(search, categoryId, next); }}>Дальше →</button>
      </div>
      <div className="catalog-footer"><span>{data?.total ?? 0} СОБЫТИЙ В АФИШЕ</span><span>ПРОКРУТИ. НАЙДИ. ПРИСОЕДИНИСЬ.</span></div>
    </section>
  </>;
}
