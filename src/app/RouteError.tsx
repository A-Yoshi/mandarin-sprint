import { Link, isRouteErrorResponse, useRouteError } from 'react-router-dom';

export function RouteError() {
  const error = useRouteError();
  const message = isRouteErrorResponse(error)
    ? error.status === 404
      ? 'That page does not exist.'
      : error.statusText
    : 'Something went wrong. Your progress is saved.';
  return (
    <main style={{ padding: 32, textAlign: 'center' }}>
      <h1>Oops</h1>
      <p style={{ color: 'var(--text-dim)' }}>{message}</p>
      <Link to="/">Back to Today</Link>
    </main>
  );
}
