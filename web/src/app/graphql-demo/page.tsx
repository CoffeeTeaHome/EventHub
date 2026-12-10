"use client";

import { useState } from 'react';
import { apiBase, getAccessToken } from '@/lib/api';

const example = `query EventCatalog {\n  events(page: 1, filter: { limit: 10 }) {\n    total\n    items { id title capacity confirmedCount startsAt }\n  }\n}`;

export default function GraphqlDemoPage() {
  const [query, setQuery] = useState(example);
  const [result, setResult] = useState('');
  const [busy, setBusy] = useState(false);

  async function runQuery() {
    setBusy(true);
    setResult('');
    try {
      const token = getAccessToken();
      const response = await fetch(`${new URL(apiBase()).origin}/graphql`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ query }),
      });
      const data = await response.json();
      setResult(JSON.stringify(data, null, 2));
    } catch (error) {
      setResult(error instanceof Error ? error.message : 'Не удалось выполнить GraphQL-запрос');
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="content-shell">
      <span className="eyebrow">ПРИМЕР GRAPHQL / 07</span>
      <h1 className="page-title">Запроси <em>данные.</em></h1>
      <p className="page-lead">
        Учебный GraphQL-запрос использует те же сервисы мероприятий и проверки доступа, что и REST API.
      </p>
      <section className="panel">
        <label htmlFor="graphql-query">GraphQL-запрос</label>
        <textarea id="graphql-query" rows={9} value={query} onChange={(event) => setQuery(event.target.value)} spellCheck={false} />
        <button className="button button-dark" disabled={busy || !query.trim()} onClick={() => void runQuery()}>
          {busy ? 'Выполняем…' : 'Выполнить запрос →'}
        </button>
        {result && <pre className="graphql-output" aria-live="polite">{result}</pre>}
      </section>
    </main>
  );
}
