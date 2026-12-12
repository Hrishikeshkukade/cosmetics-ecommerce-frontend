import { isRouteErrorResponse, useRouteError } from 'react-router';
import { AlertTriangle } from 'lucide-react';

/** Last-resort screen for errors thrown while rendering a route (e.g. a failed chunk download after a deploy). */
export function RouteError() {
  const error = useRouteError();
  const chunkFailed = error instanceof Error && /dynamically imported module|Importing a module script failed|Loading chunk/i.test(error.message);
  const title = isRouteErrorResponse(error) && error.status === 404 ? 'Page not found' : chunkFailed ? 'A new version is available' : 'Something went wrong';
  return (
    <div className="flex min-h-screen flex-col items-center justify-center px-6 text-center">
      <AlertTriangle className="size-10 text-accent-500" />
      <h1 className="mt-4 text-2xl font-bold">{title}</h1>
      <p className="mt-2 max-w-md text-stone-600">
        {chunkFailed ? 'Reload the page to get the latest version of the site.' : 'Please reload the page. If this keeps happening, contact our team.'}
      </p>
      <div className="mt-6 flex gap-3">
        <button type="button" onClick={() => window.location.reload()} className="rounded-lg bg-brand-800 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-900">Reload</button>
        <a href="/" className="rounded-lg border border-stone-300 px-4 py-2 text-sm font-semibold hover:bg-stone-50">Go home</a>
      </div>
    </div>
  );
}
