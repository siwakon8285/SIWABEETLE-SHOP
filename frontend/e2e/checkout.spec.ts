import { expect, test, type Page, type Route } from '@playwright/test';

const product = {
  id: 1,
  name: 'กล่องเลี้ยงด้วง',
  category: 'accessory',
  price: 280,
  image: '/images/placeholder.png',
  stock: 4,
  description: 'กล่องพร้อมใช้งาน',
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

const mockGuestCatalogApi = async (page: Page) => {
  await page.route('**/api/v1/products**', async (route) => {
    if (await handleOptions(route)) return;
    await apiJson(route, { success: true, data: [product] });
  });
};

const installAuthSession = async (page: Page) => {
  await page.addInitScript(() => {
    const storageKeys = [
      'sb-hkfviknxdxdolmqdfzaw-auth-token',
      'sb-127-auth-token',
    ];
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

    for (const storageKey of storageKeys) {
      window.localStorage.setItem(storageKey, sessionPayload);
    }
  });
};

const seedCart = async (page: Page) => {
  await page.addInitScript((item) => {
    window.localStorage.setItem(
      'siwabeetle_cart',
      JSON.stringify([{ product: item, qty: 1 }]),
    );
  }, product);
};

type OrderRequestSnapshot = {
  idempotencyKey?: string;
  body?: {
    expected_total?: number;
    items?: Array<{ product_id: number; quantity: number }>;
  };
};

const mockAuthenticatedCheckoutApi = async (
  page: Page,
  orderHandler: (route: Route) => Promise<void>,
) => {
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

  await page.route('**/api/v1/profile', async (route) => {
    if (await handleOptions(route)) return;
    await apiJson(route, {
      success: true,
      data: {
        id: 'e2e-user-1',
        username: 'E2E Shopper',
        email: 'shopper@example.com',
        role: 'user',
      },
    });
  });

  await page.route('**/api/v1/delivery', async (route) => {
    if (await handleOptions(route)) return;
    await apiJson(route, {
      success: true,
      data: {
        id: 1,
        user_id: 'e2e-user-1',
        label: 'ที่อยู่หลัก',
        full_name: 'E2E Shopper',
        phone: '0812345678',
        address: 'Buriram test address',
        is_default: true,
      },
    });
  });

  await page.route('**/api/v1/delivery/addresses', async (route) => {
    if (await handleOptions(route)) return;
    await apiJson(route, {
      success: true,
      data: [{
        id: 1,
        user_id: 'e2e-user-1',
        label: 'ที่อยู่หลัก',
        full_name: 'E2E Shopper',
        phone: '0812345678',
        address: 'Buriram test address',
        is_default: true,
      }],
    });
  });

  await page.route('**/api/v1/products**', async (route) => {
    if (await handleOptions(route)) return;
    await apiJson(route, { success: true, data: [product] });
  });

  await page.route('**/api/v1/orders', async (route) => {
    if (await handleOptions(route)) return;
    if (route.request().method() === 'POST') {
      await orderHandler(route);
      return;
    }
    await apiJson(route, { success: true, data: [] });
  });

  await page.route('**/api/v1/payment/promptpay', async (route) => {
    if (await handleOptions(route)) return;
    await apiJson(route, {
      success: true,
      data: {
        order_id: 'e2e-order-1',
        qr_payload: '00020101021229370016A0000006770101110113006681234567853037645406380.005802TH6304ABCD',
        amount: 380,
      },
    });
  });
};

test.describe('checkout reliability', () => {
  test('guest can add product to cart and cart persists after reload', async ({ page }) => {
    await mockGuestCatalogApi(page);

    await page.goto('/');
    await expect(page.getByRole('heading', { name: product.name })).toBeVisible();

    await page.getByRole('button', { name: /เพิ่มลงตะกร้า/ }).click();
    await expect(page.getByText('ตะกร้าของคุณ')).toBeVisible();
    await expect(page.getByText(product.name).last()).toBeVisible();

    await page.reload();
    await page.getByTitle('ตะกร้า').click();

    await expect(page.getByText(product.name).last()).toBeVisible();
    await expect(page.getByText('380 บาท')).toBeVisible();
  });

  test('guest checkout redirects to login without dropping the cart', async ({ page }) => {
    await mockGuestCatalogApi(page);

    await page.goto('/');
    await page.getByRole('button', { name: /เพิ่มลงตะกร้า/ }).click();
    await page.getByRole('button', { name: /ชำระเงินด้วย PromptPay/ }).click();

    await expect(page).toHaveURL(/\/auth\/login\?next=%2Fpayment|\/auth\/login\?next=\/payment/);
    const savedCart = await page.evaluate(() => window.localStorage.getItem('siwabeetle_cart'));
    expect(savedCart).toContain(product.name);
  });

  test('authenticated checkout sends idempotency key and reaches QR step', async ({ page }) => {
    const orderRequest: OrderRequestSnapshot = {};

    await installAuthSession(page);
    await seedCart(page);
    await mockAuthenticatedCheckoutApi(page, async (route) => {
      orderRequest.idempotencyKey = route.request().headers()['x-idempotency-key'];
      orderRequest.body = route.request().postDataJSON() as OrderRequestSnapshot['body'];
      await apiJson(route, {
        success: true,
        data: {
          id: '00000000-0000-0000-0000-000000000001',
          order_id: 'e2e-order-1',
          user_id: 'e2e-user-1',
          subtotal: 280,
          shipping: 100,
          total: 380,
          status: 'pending_payment',
        },
      });
    });

    await page.goto('/payment');
    await page.getByRole('button', { name: /สร้างคำสั่งซื้อและ QR PromptPay/ }).click();

    await expect(page.getByText('อัปโหลดสลิปโอนเงิน')).toBeVisible();
    expect(orderRequest.idempotencyKey).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/,
    );
    expect(orderRequest.body?.expected_total).toBe(380);
    expect(orderRequest.body?.items).toEqual([{ product_id: 1, quantity: 1 }]);
  });

  test('stock error from backend is shown and product remains highlighted in summary', async ({ page }) => {
    await installAuthSession(page);
    await seedCart(page);
    await mockAuthenticatedCheckoutApi(page, async (route) => {
      await apiJson(
        route,
        { error: `สินค้า ${product.name} มีสต็อกไม่เพียงพอ (เหลือ 0 ชิ้น)` },
        400,
      );
    });

    await page.goto('/payment');
    await page.getByRole('button', { name: /สร้างคำสั่งซื้อและ QR PromptPay/ }).click();

    await expect(
      page.getByRole('main').getByText(`สินค้า ${product.name} มีสต็อกไม่เพียงพอ`, {
        exact: false,
      }),
    ).toBeVisible();
    await expect(page.getByText(`${product.name} x1`)).toBeVisible();
    await expect(page.getByRole('button', { name: /กลับไปเลือกสินค้า/ })).toBeEnabled();
    await expect(page.getByRole('button', { name: /ลองใหม่/ })).toHaveCount(0);
  });
});
