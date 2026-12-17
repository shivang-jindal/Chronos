import { useEffect } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Clock } from 'lucide-react';

import { APP_NAME } from '@chronos/shared';

import { GoogleSignInButton } from '../components/GoogleSignInButton';
import { useAuth } from '../lib/auth';

/**
 * The only way into saved work. The analysis views stay public, so this page
 * always offers a way back to them.
 */
export function SignInPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, loading, refresh } = useAuth();
  const from = (location.state as { from?: string } | null)?.from ?? '/workbench';

  useEffect(() => {
    if (!loading && user) navigate(from, { replace: true });
  }, [loading, user, from, navigate]);

  return (
    <div className="flex min-h-screen items-center justify-center px-4 py-10">
      <div className="w-full max-w-sm">
        <div className="mb-6 flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-500">
            <Clock className="h-5 w-5 text-ink-on-accent" />
          </div>
          <div>
            <p className="text-base font-semibold tracking-tight text-ink">{APP_NAME}</p>
            <p className="font-mono text-3xs uppercase tracking-[0.16em] text-ink-faint">4D temporal earth engine</p>
          </div>
        </div>

        <div className="rounded-xl border border-line bg-surface p-5">
          <h1 className="text-lg">Sign in to {APP_NAME}</h1>
          <p className="mt-1 text-[13px] text-ink-muted">
            Google is the only sign-in method. There is no password to create, remember or reset.
          </p>
          <GoogleSignInButton
            onSignedIn={async () => {
              await refresh();
              navigate(from, { replace: true });
            }}
          />
        </div>

        <p className="mt-4 text-center text-[13px] text-ink-muted">
          <Link to="/globe" className="text-brand-200 underline decoration-brand-400/40 underline-offset-2 hover:text-brand-100">
            Continue without signing in
          </Link>{' '}
          to explore the temporal globe.
        </p>
        <p className="mt-6 text-center text-xs text-ink-faint">
          Saved projects and change briefs are tied to your Google account.
        </p>
      </div>
    </div>
  );
}
