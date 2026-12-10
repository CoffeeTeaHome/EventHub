"use client";

import { useEffect, useState } from 'react';
import { api, apiBase, getAccessToken } from '@/lib/api';

type EventItem = { _id: string; title: string };
type Report = {
  eventId: string;
  title: string;
  category: string;
  capacity: number;
  confirmed: number;
  attended: number;
  fillPercent: number;
  attendancePercent: number;
};
type CategoryReport = {
  items: Array<{ category: string; registered: number; attended: number }>;
};

export default function ReportsPage() {
  const [events, setEvents] = useState<EventItem[]>([]);
  const [eventId, setEventId] = useState('');
  const [report, setReport] = useState<Report | null>(null);
  const [categoryReport, setCategoryReport] = useState<CategoryReport | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [downloading, setDownloading] = useState(false);

  useEffect(() => {
    async function loadInitialData() {
      setLoading(true);
      setError('');
      try {
        const [eventItems, categoryItems] = await Promise.all([
          api<EventItem[]>('/events/mine'),
          api<CategoryReport>('/reports/categories'),
        ]);
        setEvents(eventItems);
        setCategoryReport(categoryItems);
      } catch (requestError) {
        setError(requestError instanceof Error ? requestError.message : 'Не удалось загрузить отчёты');
      } finally {
        setLoading(false);
      }
    }
    void loadInitialData();
  }, []);

  async function loadEventReport(id: string) {
    setEventId(id);
    setReport(null);
    setError('');
    if (!id) return;
    try {
      setReport(await api<Report>(`/events/${id}/report`));
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Не удалось загрузить отчёт');
    }
  }

  async function downloadCsv() {
    setDownloading(true);
    setError('');
    try {
      const token = getAccessToken();
      if (!token) throw new Error('Сначала войдите в аккаунт организатора');
      const from = new Date(Date.now() - 30 * 86400000).toISOString();
      const to = new Date(Date.now() + 30 * 86400000).toISOString();
      const response = await fetch(
        `${apiBase()}/reports/export.csv?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`,
        { headers: { Authorization: `Bearer ${token}` } },
      );
      if (!response.ok) {
        const body = await response.json().catch(() => null);
        throw new Error(body?.error?.message ?? 'Не удалось выгрузить CSV-отчёт');
      }
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = 'eventhub-capacity.csv';
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Ошибка выгрузки');
    } finally {
      setDownloading(false);
    }
  }

  return (
    <main className="content-shell">
      <span className="eyebrow">ОТЧЁТЫ / 06</span>
      <h1 className="page-title">Цифры <em>событий.</em></h1>
      <p className="page-lead">Заполняемость мероприятий и фактическая посещаемость.</p>

      {error && <div className="form-error" role="alert">{error}</div>}
      {loading ? (
        <div className="state-panel">Загружаем данные отчётов…</div>
      ) : (
        <>
          <section className="panel report-panel">
            <label htmlFor="event-report-select">Выбери мероприятие</label>
            <select id="event-report-select" value={eventId} onChange={(event) => void loadEventReport(event.target.value)}>
              <option value="">Выбрать…</option>
              {events.map((event) => <option key={event._id} value={event._id}>{event.title}</option>)}
            </select>

            {report && (
              <div className="report-grid">
                <div><span>ЗАНЯТО МЕСТ</span><strong>{report.confirmed}<small> / {report.capacity}</small></strong></div>
                <div><span>ЗАПОЛНЯЕМОСТЬ</span><strong>{report.fillPercent}%</strong></div>
                <div><span>ПОСЕТИЛИ</span><strong>{report.attended}</strong></div>
                <div><span>ЯВКА</span><strong>{report.attendancePercent}%</strong></div>
              </div>
            )}

            <button className="button button-dark" disabled={downloading} onClick={() => void downloadCsv()}>
              {downloading ? 'Готовим файл…' : 'Скачать CSV-отчёт ↓'}
            </button>
          </section>

          <section className="panel category-report">
            <span className="eyebrow">ПО КАТЕГОРИЯМ</span>
            <h2>Регистрации и посещения</h2>
            {categoryReport?.items.map((item) => (
              <div className="category-report-row" key={item.category}>
                <strong>{item.category}</strong>
                <span>Регистрации: {item.registered}</span>
                <span>Посещения: {item.attended}</span>
              </div>
            ))}
            {!categoryReport?.items.length && <p>Пока нет данных по категориям.</p>}
          </section>
        </>
      )}
    </main>
  );
}
