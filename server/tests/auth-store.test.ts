import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

import { AuthStore } from '../src/store/authStore.js';

describe('auth store isolation', () => {
  it('does not resurrect users or sessions after its file disappears', async () => {
    const directory = await mkdtemp(join(tmpdir(), 'chronos-auth-'));
    const file = join(directory, 'auth.json');
    try {
      const store = new AuthStore(file);
      const user = await store.upsertUser({ email: 'analyst@example.com', displayName: 'Analyst' });
      await store.createSession({
        userId: user.id,
        tokenHash: 'hash-1',
        userAgent: null,
        ipAddress: null,
        expiresAt: new Date(Date.now() + 3_600_000).toISOString()
      });
      await rm(file, { force: true });

      const reopened = new AuthStore(file);
      expect(await reopened.findUserById(user.id)).toBeNull();
      expect(await reopened.findSessionByTokenHash('hash-1')).toBeNull();
    } finally {
      await rm(directory, { recursive: true, force: true });
    }
  });

  it('scopes sessions per store instance even when both start empty', async () => {
    const directory = await mkdtemp(join(tmpdir(), 'chronos-auth-'));
    try {
      const first = new AuthStore(join(directory, 'first.json'));
      const second = new AuthStore(join(directory, 'second.json'));
      await first.createSession({
        userId: 'u1',
        tokenHash: 'only-in-first',
        userAgent: null,
        ipAddress: null,
        expiresAt: new Date(Date.now() + 3_600_000).toISOString()
      });
      expect(await second.findSessionByTokenHash('only-in-first')).toBeNull();
    } finally {
      await rm(directory, { recursive: true, force: true });
    }
  });
});
