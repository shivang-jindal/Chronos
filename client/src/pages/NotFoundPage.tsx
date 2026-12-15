import { Link } from 'react-router-dom';
import { Compass, Globe2, MapPinOff } from 'lucide-react';

export function NotFoundPage() {
  return (
    <div className="flex h-full flex-col items-center justify-center p-6 text-center">
      <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-line bg-surface-raised text-brand-300">
        <MapPinOff className="h-7 w-7" aria-hidden="true" />
      </div>
      <p className="mt-5 font-mono text-sm text-brand-300">404</p>
      <h1 className="mt-1 text-2xl font-semibold text-ink">This timeline does not exist</h1>
      <p className="mt-2 max-w-md text-sm text-ink-muted">
        The view you are looking for may have moved, or the era has not been mapped yet.
      </p>
      <div className="mt-6 flex flex-wrap items-center justify-center gap-2">
        <Link to="/workbench" className="btn btn-primary">
          <Compass className="h-4 w-4" aria-hidden="true" />
          Go to the workbench
        </Link>
        <Link to="/globe" className="btn btn-ghost">
          <Globe2 className="h-4 w-4" aria-hidden="true" />
          Open the globe
        </Link>
      </div>
    </div>
  );
}
