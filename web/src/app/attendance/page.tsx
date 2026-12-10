"use client";

import { useState } from 'react';
import { api } from '@/lib/api';

export default function AttendancePage() {
  const [registrationId, setRegistrationId] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit() {
    setBusy(true);
    setMessage('');
    try {
      await api(`/registrations/${registrationId.trim()}/check-in`, { method: 'POST' });
      setMessage('Посещение успешно отмечено.');
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Не удалось отметить посещение');
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="content-shell narrow">
      <span className="eyebrow">ОТМЕТКА ПОСЕЩЕНИЯ / 05</span>
      <h1 className="page-title">Отметка <em>посещения.</em></h1>
      <p className="page-lead">
        Сотрудник отмечает подтверждённую регистрацию. Идентификатор можно скопировать
        из списка участников в кабинете организатора. Повторная отметка будет отклонена сервером.
      </p>
      <section className="panel">
        <label htmlFor="registration-id">Идентификатор регистрации</label>
        <input
          id="registration-id"
          value={registrationId}
          onChange={(event) => setRegistrationId(event.target.value)}
          placeholder="Вставьте идентификатор регистрации"
          required
        />
        <button
          className="button button-dark"
          disabled={busy || !registrationId.trim()}
          onClick={() => void submit()}
        >
          {busy ? 'Проверяем…' : 'Отметить посещение →'}
        </button>
        {message && <p className="ticket-message" role="status">{message}</p>}
      </section>
    </main>
  );
}
