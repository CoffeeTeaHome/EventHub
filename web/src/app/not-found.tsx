import Link from 'next/link';

export default function NotFound() {
  return (
    <main className="content-shell narrow">
      <span className="eyebrow">404 / NOT FOUND</span>
      <h1 className="page-title">Страница <em>не найдена.</em></h1>
      <p className="page-lead">Возможно, событие было удалено или ссылка устарела.</p>
      <Link className="button button-dark" href="/">Вернуться к афише →</Link>
    </main>
  );
}
