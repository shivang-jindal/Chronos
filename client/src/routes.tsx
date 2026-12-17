import type { ReactNode } from 'react';
import { Navigate, RouteObject, useLocation, useRoutes } from 'react-router-dom';
import { AppShell } from './components/AppShell';
import { useAuth } from './lib/auth';
import { GlobePage } from './pages/GlobePage';
import { WorkbenchPage } from './pages/WorkbenchPage';
import { ChangeDetectionPage } from './pages/ChangeDetectionPage';
import { ForecastingPage } from './pages/ForecastingPage';
import { ScenarioBuilderPage } from './pages/ScenarioBuilderPage';
import { AIChatPage } from './pages/AIChatPage';
import { SceneSearchPage } from './pages/SceneSearchPage';
import { SettingsPage } from './pages/SettingsPage';
import { SignInPage } from './pages/SignInPage';
import { NotFoundPage } from './pages/NotFoundPage';

/**
 * Only saved work needs an account. Globe, forecasting, scenario building,
 * scene search and the assistant stay available to anonymous visitors.
 */
function RequireAuth({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="flex min-h-[40vh] items-center justify-center text-sm text-ink-muted" role="status">
        Checking your session…
      </div>
    );
  }
  if (!user) return <Navigate to="/sign-in" replace state={{ from: location.pathname }} />;
  return <>{children}</>;
}

export const routes: RouteObject[] = [
  { path: '/sign-in', element: <SignInPage /> },
  {
    path: '/',
    element: <AppShell />,
    children: [
      { index: true, element: <Navigate to="/workbench" replace /> },
      {
        path: 'workbench',
        element: (
          <RequireAuth>
            <WorkbenchPage />
          </RequireAuth>
        )
      },
      { path: 'globe', element: <GlobePage /> },
      {
        path: 'change-detection',
        element: (
          <RequireAuth>
            <ChangeDetectionPage />
          </RequireAuth>
        )
      },
      { path: 'forecasting', element: <ForecastingPage /> },
      { path: 'scenario-builder', element: <ScenarioBuilderPage /> },
      { path: 'ai-chat', element: <AIChatPage /> },
      { path: 'data-explorer', element: <Navigate to="/scenes" replace /> },
      { path: 'scenes', element: <SceneSearchPage /> },
      { path: 'settings', element: <SettingsPage /> },
      { path: '*', element: <NotFoundPage /> }
    ]
  }
];

export function AppRouter() {
  return useRoutes(routes);
}
