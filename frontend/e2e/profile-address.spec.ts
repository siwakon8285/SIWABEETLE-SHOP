import { expect, test, type Page, type Route } from '@playwright/test';

type SavedDelivery = {
  id: number;
  user_id: string;
  label: string;
  full_name: string;
  phone: string;
  address: string;
  note?: string;
  is_default: boolean;
};

const apiJson = async (route: Route, body: unknown, status = 200) => {
  await route.fulfill({
    status,
    headers: {
      'access-control-allow-headers': 'authorization, content-type, x-idempotency-key, x-totp-code',
      'access-control-allow-methods': 'GET,POST,PUT,DELETE,OPTIONS',
      'access-control-allow-origin': '*',
      'content-type': 'application/json',
    },
    body: JSON.stringify(body),
  });
};

const handleOptions = async (route: Route): Promise<boolean> => {
  if (route.request().method() !== 'OPTIONS') {
    return false;
  }

  await apiJson(route, { success: true }, 204);
  return true;
};

const installAuthSession = async (page: Page) => {
  await page.addInitScript(() => {
    const sessionPayload = JSON.stringify({
      access_token: 'eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiJlMmUifQ.e2e-signature',
      token_type: 'bearer',
      expires_in: 3_600,
      expires_at: 4_102_444_800,
      refresh_token: 'e2e-refresh-token',
      user: {
        id: 'e2e-user-1',
        aud: 'authenticated',
        role: 'authenticated',
        email: 'shopper@example.com',
        app_metadata: {},
        user_metadata: {},
        created_at: '2026-05-06T00:00:00.000Z',
        updated_at: '2026-05-06T00:00:00.000Z',
      },
    });

    window.localStorage.setItem('sb-hkfviknxdxdolmqdfzaw-auth-token', sessionPayload);
    window.localStorage.setItem('sb-127-auth-token', sessionPayload);
  });
};

test.describe('customer address UX', () => {
  test('customer can add a default delivery address from setup flow', async ({ page }) => {
    let savedDelivery: SavedDelivery | null = null;
    let postedBody: Record<string, unknown> | null = null;

    await installAuthSession(page);

    await page.route(/\/auth\/v1\/user(?:\?|$)/, async (route) => {
      if (await handleOptions(route)) return;
      await apiJson(route, {
        id: 'e2e-user-1',
        aud: 'authenticated',
        role: 'authenticated',
        email: 'shopper@example.com',
        app_metadata: {},
        user_metadata: {},
        created_at: '2026-05-06T00:00:00.000Z',
        updated_at: '2026-05-06T00:00:00.000Z',
      });
    });

    await page.route('**/api/v1/**', async (route) => {
      if (await handleOptions(route)) return;

      const url = new URL(route.request().url());
      const path = url.pathname;
      const method = route.request().method();

      if (path === '/api/v1/profile') {
        await apiJson(route, {
          success: true,
          data: {
            id: 'e2e-user-1',
            username: 'E2E Shopper',
            email: 'shopper@example.com',
            role: 'user',
          },
        });
        return;
      }

      if (path === '/api/v1/delivery' && method === 'GET') {
        await apiJson(route, { success: true, data: savedDelivery });
        return;
      }

      if (path === '/api/v1/delivery' && method === 'POST') {
        postedBody = route.request().postDataJSON() as Record<string, unknown>;
        savedDelivery = {
          id: 1,
          user_id: 'e2e-user-1',
          label: String(postedBody.label),
          full_name: String(postedBody.full_name),
          phone: String(postedBody.phone),
          address: String(postedBody.address),
          note: typeof postedBody.note === 'string' ? postedBody.note : undefined,
          is_default: postedBody.is_default === true,
        };
        await apiJson(route, { success: true, data: savedDelivery });
        return;
      }

      if (path === '/api/v1/delivery/addresses') {
        await apiJson(route, { success: true, data: savedDelivery ? [savedDelivery] : [] });
        return;
      }

      if (path === '/api/v1/orders') {
        await apiJson(route, { success: true, data: [] });
        return;
      }

      if (path === '/api/v1/notifications' || path === '/api/v1/wishlist') {
        await apiJson(route, { success: true, data: [] });
        return;
      }

      await apiJson(route, { success: true, data: null });
    });

    await page.goto('/profile?setupDelivery=true&next=/payment');

    const form = page.locator('section form').last();
    await form.locator('input').nth(0).fill('บ้าน');
    await form.locator('input').nth(1).fill('E2E Shopper');
    await form.locator('input').nth(2).fill('081-234-5678');
    await form.locator('textarea').nth(0).fill('123 Buriram Road, Muang Buriram');
    await form.locator('textarea').nth(1).fill('ฝากไว้หน้าบ้าน');
    await form.getByRole('button', { name: /บันทึกข้อมูลจัดส่ง/ }).click();

    await expect(page).toHaveURL(/\/payment$/);
    expect(postedBody).toMatchObject({
      label: 'บ้าน',
      full_name: 'E2E Shopper',
      phone: '0812345678',
      address: '123 Buriram Road, Muang Buriram',
      note: 'ฝากไว้หน้าบ้าน',
      is_default: true,
    });
  });
});
