import { expect, test, type Route } from '@playwright/test';

const SUPABASE_AUTH_STORAGE_KEY = 'sb-127-auth-token';

const apiJson = async (route: Route, body: unknown, status = 200) => {
  await route.fulfill({
    status,
    headers: {
      'access-control-allow-headers': 'authorization, content-type, x-client-info, apikey',
      'access-control-allow-methods': 'GET,POST,PUT,DELETE,OPTIONS',
      'access-control-allow-origin': '*',
      'content-type': 'application/json',
    },
    body: JSON.stringify(body),
  });
};

test.describe('auth session cleanup', () => {
  test('clears expired stale Supabase sessions without surfacing refresh-token console errors', async ({ page }) => {
    const consoleErrors: string[] = [];

    page.on('console', (message) => {
      if (message.type() === 'error') {
        consoleErrors.push(message.text());
      }
    });
    page.on('pageerror', (error) => {
      consoleErrors.push(error.message);
    });

    await page.addInitScript((storageKey) => {
      const staleSession = JSON.stringify({
          access_token: 'eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiJzdGFsZS11c2VyIn0.stale-signature',
          token_type: 'bearer',
          expires_in: 3_600,
          expires_at: Math.floor(Date.now() / 1000) - 60,
          refresh_token: 'revoked-refresh-token',
          user: {
            id: 'stale-user',
            aud: 'authenticated',
            role: 'authenticated',
            email: 'stale@example.com',
            app_metadata: {},
            user_metadata: {},
            created_at: '2026-05-28T00:00:00.000Z',
            updated_at: '2026-05-28T00:00:00.000Z',
          },
      });

      window.localStorage.setItem(storageKey, staleSession);
    }, SUPABASE_AUTH_STORAGE_KEY);

    await page.route('**/auth/v1/token**', async (route) => {
      if (route.request().method() === 'OPTIONS') {
        await apiJson(route, { success: true }, 204);
        return;
      }
      await apiJson(route, {
        code: 'refresh_token_not_found',
        message: 'Invalid Refresh Token: Refresh Token Not Found',
      }, 400);
    });

    await page.route('**/api/v1/products**', async (route) => {
      if (route.request().method() === 'OPTIONS') {
        await apiJson(route, { success: true }, 204);
        return;
      }
      await apiJson(route, { success: true, data: [] });
    });

    await page.goto('/');

    await expect.poll(async () => (
      page.evaluate((storageKey) => window.localStorage.getItem(storageKey), SUPABASE_AUTH_STORAGE_KEY)
    )).toBeNull();
    expect(consoleErrors.join('\n')).not.toContain('Invalid Refresh Token');
  });
});
