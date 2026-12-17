/**
 * Session context.
 *
 * The server owns the session: the browser only holds an HTTP-only cookie, so
 * this provider asks `/auth/session` who the caller is instead of trusting
 * anything stored locally. A 401 is the normal signed-out state.
 */

import type { ReactNode } from 'react';
import { createContext, useCallback, useContext, useMemo } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';

import type { SessionUser } from '@chronos/shared';

export interface AuthSessionPayload {
  user: SessionUser;
}

async function authRequest<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`/api/v1${path}`, {
    credentials: 'include',
    ...init,
    headers: {
      accept: 'application/json',
      ...(init?.body ? { 'content-type': 'application/json' } : {}),
      ...(init?.headers ?? {})
    }
  });

  if (!response.ok) {
    let message = `Request failed (${response.status})`;
    try {
      const body = (await response.json()) as { error?: { message?: string } };
      if (body.error?.message) message = body.error.message;
    } catch {
      // Keep the status-based message when the body is not JSON.
    }
    throw Object.assign(new Error(message), { status: response.status });
  }

  if (response.status === 204) return undefined as T;
  return (await response.json()) as T;
}

/** Exchanges the Firebase ID token from a Google popup for a server session. */
export function requestGoogleSignIn(idToken: string): Promise<AuthSessionPayload> {
  return authRequest<AuthSessionPayload>('/auth/google', {
    method: 'POST',
    body: JSON.stringify({ idToken })
  });
}

interface AuthValue {
  user: SessionUser | null;
  loading: boolean;
  refresh: () => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  const session = useQuery({
    queryKey: ['auth-session'],
    queryFn: async (): Promise<AuthSessionPayload | null> => {
      try {
        return await authRequest<AuthSessionPayload>('/auth/session');
      } catch (error) {
        if ((error as { status?: number }).status === 401) return null;
        throw error;
      }
    },
    retry: false,
    staleTime: 60_000
  });

  const logout = useMutation({
    mutationFn: () => authRequest<void>('/auth/logout', { method: 'POST' }),
    onSettled: () => {
      queryClient.clear();
      navigate('/', { replace: true });
    }
  });

  const signOut = useCallback(async () => {
    await logout.mutateAsync();
  }, [logout]);

  const value = useMemo<AuthValue>(
    () => ({
      user: session.data?.user ?? null,
      loading: session.isLoading,
      refresh: async () => {
        await session.refetch();
      },
      signOut
    }),
    [session, signOut]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthValue {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside <AuthProvider>');
  return context;
}
