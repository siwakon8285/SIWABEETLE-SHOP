import { expect, test, type Page, type Route } from '@playwright/test';
import type { AdminOrderDetails, Order, OrderStatus, Profile } from '../src/types';

type Role = 'user' | 'admin';

type OrderUpdateBody = {
  status?: OrderStatus;
  tracking_number?: string;
  carrier?: string;
};

type SlipReviewBody = {
  approved?: boolean;
  rejection_reason?: string;
};

type SlipUploadBody = {
  slip_image?: string;
};

const product = {
  id: 1,
  name: 'E2E Beetle Box',
  category: 'accessory',
  price: 280,
  image: '/images/placeholder.png',
  stock: 4,
  description: 'E2E product',
};

const onePixelPngBase64 =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/p9sAAAAASUVORK5CYII=';
const slipDataUrl = `data:image/png;base64,${onePixelPngBase64}`;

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

const authUser = (role: Role) => ({
  id: role === 'admin' ? 'e2e-admin-1' : 'e2e-user-1',
  aud: 'authenticated',
  role: 'authenticated',
  email: role === 'admin' ? 'admin@example.com' : 'shopper@example.com',
  app_metadata: {},
  user_metadata: {},
  created_at: '2026-05-06T00:00:00.000Z',
  updated_at: '2026-05-06T00:00:00.000Z',
});

const profileForRole = (role: Role): Profile => ({
  id: role === 'admin' ? 'e2e-admin-1' : 'e2e-user-1',
  username: role === 'admin' ? 'E2E Admin' : 'E2E Shopper',
  email: role === 'admin' ? 'admin@example.com' : 'shopper@example.com',
  role,
  totp_enabled: role === 'admin',
});

const installAuthSession = async (page: Page, role: Role = 'user') => {
  await page.addInitScript((sessionRole) => {
    const storageKeys = [
      'sb-hkfviknxdxdolmqdfzaw-auth-token',
      'sb-127-auth-token',
    ];
    const userId = sessionRole === 'admin' ? 'e2e-admin-1' : 'e2e-user-1';
    const email = sessionRole === 'admin' ? 'admin@example.com' : 'shopper@example.com';

    const sessionPayload = JSON.stringify({
        access_token: 'eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiJlMmUifQ.e2e-signature',
        token_type: 'bearer',
        expires_in: 3_600,
        expires_at: 4_102_444_800,
        refresh_token: 'e2e-refresh-token',
        user: {
          id: userId,
          aud: 'authenticated',
          role: 'authenticated',
          email,
          app_metadata: {},
          user_metadata: {},
          created_at: '2026-05-06T00:00:00.000Z',
          updated_at: '2026-05-06T00:00:00.000Z',
        },
      });

    for (const storageKey of storageKeys) {
      window.localStorage.setItem(storageKey, sessionPayload);
    }
  }, role);
};

const seedCart = async (page: Page) => {
  await page.addInitScript((item) => {
    window.localStorage.setItem(
      'siwabeetle_cart',
      JSON.stringify([{ product: item, qty: 1 }]),
    );
  }, product);
};

const mockSupabaseUser = async (page: Page, role: Role) => {
  await page.route(/\/auth\/v1\/user(?:\?|$)/, async (route) => {
    if (await handleOptions(route)) return;
    await apiJson(route, authUser(role));
  });
};

const mockCommonApi = async (
  page: Page,
  role: Role,
  extraHandler?: (route: Route, path: string) => Promise<boolean>,
) => {
  await page.route('**/api/v1/**', async (route) => {
    if (await handleOptions(route)) return;

    const path = new URL(route.request().url()).pathname;
    if (extraHandler && await extraHandler(route, path)) {
      return;
    }

    if (path === '/api/v1/profile') {
      await apiJson(route, { success: true, data: profileForRole(role) });
      return;
    }
    if (path === '/api/v1/delivery') {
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
      return;
    }
    if (path === '/api/v1/delivery/addresses') {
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
      return;
    }
    if (path === '/api/v1/products') {
      await apiJson(route, { success: true, data: [product] });
      return;
    }
    if (path === '/api/v1/notifications') {
      await apiJson(route, { success: true, data: [] });
      return;
    }
    if (path === '/api/v1/wishlist') {
      await apiJson(route, { success: true, data: [] });
      return;
    }

    await apiJson(route, { success: true, data: null });
  });
};

const createOrder = (overrides: Partial<AdminOrderDetails> = {}): AdminOrderDetails => ({
  id: 'order-db-id-42',
  order_id: 'e2e-order-42',
  user_id: 'e2e-user-1',
  subtotal: 280,
  shipping: 100,
  total: 380,
  status: 'pending_confirmation',
  transfer_slip_url: 'payment-slips/e2e-order-42.png',
  transfer_slip_view_url: slipDataUrl,
  transfer_slip_uploaded_at: '2026-05-06T10:40:52.000Z',
  created_at: '2026-05-06T10:30:00.000Z',
  updated_at: '2026-05-06T10:40:52.000Z',
  items: [
    {
      id: 1,
      order_id: 'e2e-order-42',
      product_id: 1,
      product_name: product.name,
      price: 280,
      quantity: 1,
      subtotal: 280,
    },
  ],
  user: profileForRole('user'),
  delivery: {
    full_name: 'E2E Shopper',
    phone: '0812345678',
    address: 'Buriram test address',
  },
  ...overrides,
});

const orderSummary = (order: AdminOrderDetails): Order => ({
  id: order.id,
  order_id: order.order_id,
  user_id: order.user_id,
  subtotal: order.subtotal,
  shipping: order.shipping,
  total: order.total,
  status: order.status,
  tracking_number: order.tracking_number,
  carrier: order.carrier,
  transfer_slip_url: order.transfer_slip_url,
  transfer_slip_view_url: order.transfer_slip_view_url,
  transfer_slip_uploaded_at: order.transfer_slip_uploaded_at,
  payment_rejection_reason: order.payment_rejection_reason,
  created_at: order.created_at,
  updated_at: order.updated_at,
  items: order.items,
});

const setupAdminOrdersApi = async (
  page: Page,
  options: {
    order?: AdminOrderDetails;
    reviewBodies?: SlipReviewBody[];
    updateBodies?: OrderUpdateBody[];
  } = {},
) => {
  let currentOrder = options.order ?? createOrder();
  const reviewBodies = options.reviewBodies ?? [];
  const updateBodies = options.updateBodies ?? [];

  await installAuthSession(page, 'admin');
  await mockSupabaseUser(page, 'admin');
  await mockCommonApi(page, 'admin', async (route, path) => {
    const method = route.request().method();

    if (path === '/api/v1/admin/2fa/check' && method === 'POST') {
      await apiJson(route, { success: true, data: true });
      return true;
    }
    if (path === '/api/v1/admin/orders' && method === 'GET') {
      await apiJson(route, { success: true, data: [orderSummary(currentOrder)] });
      return true;
    }
    if (path === `/api/v1/admin/orders/${currentOrder.order_id}` && method === 'GET') {
      await apiJson(route, { success: true, data: currentOrder });
      return true;
    }
    if (path === `/api/v1/admin/orders/${currentOrder.order_id}` && method === 'PUT') {
      const body = route.request().postDataJSON() as OrderUpdateBody;
      updateBodies.push(body);
      currentOrder = {
        ...currentOrder,
        ...body,
        updated_at: '2026-05-06T11:00:00.000Z',
      };
      await apiJson(route, { success: true, data: orderSummary(currentOrder) });
      return true;
    }
    if (path === `/api/v1/admin/orders/${currentOrder.order_id}/payment-review` && method === 'PUT') {
      const body = route.request().postDataJSON() as SlipReviewBody;
      reviewBodies.push(body);
      currentOrder = {
        ...currentOrder,
        status: body.approved ? 'paid' : 'pending_payment',
        payment_rejection_reason: body.rejection_reason,
        updated_at: '2026-05-06T11:00:00.000Z',
      };
      await apiJson(route, { success: true, data: orderSummary(currentOrder) });
      return true;
    }

    return false;
  });
};

const openAdminOrder = async (page: Page, orderId = 'e2e-order-42', requireSlip = true) => {
  await page.goto('/admin/orders');
  await page.locator('input[placeholder="000000"]').fill('123456');
  await page.locator('section form').getByRole('button').click();
  await expect(page.getByText(orderId).first()).toBeVisible();

  const orderCard = page.locator('article').filter({ hasText: orderId }).first();
  await orderCard.getByRole('button').first().click();
  if (requireSlip) {
    await expect(orderCard.getByAltText('Payment slip')).toBeVisible();
  }
  return orderCard;
};

test.describe('phase 14.2 auth, payment, admin, and tracking coverage', () => {
  test('login surfaces auth errors without creating a session', async ({ page }) => {
    let authAttempted = false;

    await page.route(/\/auth\/v1\/token(?:\?|$)/, async (route) => {
      authAttempted = true;
      await apiJson(
        route,
        {
          error: 'invalid_grant',
          error_description: 'Invalid email format',
          msg: 'Invalid email format',
        },
        400,
      );
    });

    await page.goto('/auth/login');
    await page.locator('#email').fill('not-an-email@example.com');
    await page.locator('#password').fill('wrong-password');
    await page.locator('form').getByRole('button', { name: /login|เข้าสู่ระบบ/i }).click();

    await expect(page.getByRole('main').getByText('Invalid email format')).toBeVisible();
    expect(authAttempted).toBe(true);
    const savedSession = await page.evaluate(() => window.localStorage.getItem('sb-hkfviknxdxdolmqdfzaw-auth-token'));
    expect(savedSession).toBeNull();
  });

  test('customer can upload a payment slip after creating a PromptPay order', async ({ page }) => {
    let uploadedSlip = '';

    await installAuthSession(page, 'user');
    await seedCart(page);
    await mockSupabaseUser(page, 'user');
    await mockCommonApi(page, 'user', async (route, path) => {
      const method = route.request().method();

      if (path === '/api/v1/orders' && method === 'POST') {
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
        return true;
      }
      if (path === '/api/v1/orders' && method === 'GET') {
        await apiJson(route, { success: true, data: [] });
        return true;
      }
      if (path === '/api/v1/payment/promptpay' && method === 'POST') {
        await apiJson(route, {
          success: true,
          data: {
            order_id: 'e2e-order-1',
            qr_payload: '00020101021229370016A0000006770101110113006681234567853037645406380.005802TH6304ABCD',
            amount: 380,
          },
        });
        return true;
      }
      if (path === '/api/v1/orders/e2e-order-1/payment-slip' && method === 'POST') {
        const body = route.request().postDataJSON() as SlipUploadBody;
        uploadedSlip = body.slip_image ?? '';
        await apiJson(route, { success: true, data: true });
        return true;
      }

      return false;
    });

    await page.goto('/payment');
    await page.getByRole('button').filter({ has: page.locator('.fa-receipt') }).click();
    await expect(page.locator('input[type="file"]')).toBeVisible();

    await page.locator('input[type="file"]').setInputFiles({
      name: 'slip.png',
      mimeType: 'image/png',
      buffer: Buffer.from(onePixelPngBase64, 'base64'),
    });
    await expect(page.getByText('slip.png')).toBeVisible();

    await page.getByRole('button').filter({ has: page.locator('.fa-check') }).last().click();

    await expect.poll(() => uploadedSlip).toContain('data:image/png;base64,');
    await expect(page.locator('.fa-circle-check')).toBeVisible();
  });

  test('admin can approve a submitted payment slip after 2FA verification', async ({ page }) => {
    const reviewBodies: SlipReviewBody[] = [];
    await setupAdminOrdersApi(page, { reviewBodies });

    const orderCard = await openAdminOrder(page);
    await orderCard.locator('aside button').filter({ has: page.locator('.fa-check') }).click();

    await expect.poll(() => reviewBodies.length).toBe(1);
    expect(reviewBodies[0]).toEqual({ approved: true });
  });

  test('admin can reject a submitted payment slip with a reason modal', async ({ page }) => {
    const reviewBodies: SlipReviewBody[] = [];
    await setupAdminOrdersApi(page, { reviewBodies });

    const orderCard = await openAdminOrder(page);
    await orderCard.locator('aside button').filter({ has: page.locator('.fa-xmark') }).click();
    await page.locator('form textarea[required]').fill('Amount does not match the order total');
    await page.locator('form button[type="submit"]').click();

    await expect.poll(() => reviewBodies.length).toBe(1);
    expect(reviewBodies[0]).toEqual({
      approved: false,
      rejection_reason: 'Amount does not match the order total',
    });
  });

  test('admin can save tracking data and mark an order as shipped', async ({ page }) => {
    const updateBodies: OrderUpdateBody[] = [];
    await setupAdminOrdersApi(page, {
      order: createOrder({ status: 'preparing', transfer_slip_url: undefined, transfer_slip_view_url: undefined }),
      updateBodies,
    });

    const orderCard = await openAdminOrder(page, 'e2e-order-42', false);
    await orderCard.locator('select').selectOption('thailand_post');
    await orderCard.locator('input').last().fill('TH123456789TH');
    await orderCard.locator('button').filter({ has: page.locator('.fa-floppy-disk') }).click();
    await expect.poll(() => updateBodies.length).toBe(1);
    expect(updateBodies[0]).toMatchObject({
      carrier: 'thailand_post',
      tracking_number: 'TH123456789TH',
    });

    await orderCard.locator('.mt-3.flex.flex-wrap.gap-2 button').nth(5).click();
    await expect.poll(() => updateBodies.length).toBe(2);
    expect(updateBodies[1]).toMatchObject({
      status: 'shipped',
      carrier: 'thailand_post',
      tracking_number: 'TH123456789TH',
    });
  });

  test('customer tracking page shows carrier link for backend carrier whitelist values', async ({ page }) => {
    const shippedOrder = orderSummary(createOrder({
      status: 'shipped',
      carrier: 'thailand_post',
      tracking_number: 'TH123456789TH',
      transfer_slip_view_url: undefined,
    }));

    await installAuthSession(page, 'user');
    await mockSupabaseUser(page, 'user');
    await mockCommonApi(page, 'user', async (route, path) => {
      const method = route.request().method();

      if (path === '/api/v1/orders' && method === 'GET') {
        await apiJson(route, { success: true, data: [shippedOrder] });
        return true;
      }
      if (path === `/api/v1/orders/${shippedOrder.order_id}` && method === 'GET') {
        await apiJson(route, { success: true, data: shippedOrder });
        return true;
      }

      return false;
    });

    await page.goto('/profile?open=tracking');
    await expect(page.getByText(shippedOrder.order_id).first()).toBeVisible();
    const orderCard = page.locator('article').filter({ hasText: shippedOrder.order_id }).first();
    await orderCard.getByRole('button').first().click();

    await expect(orderCard.getByRole('code')).toHaveText('TH123456789TH');
    await expect(orderCard.locator('a[href^="https://track.thailandpost.co.th/"]')).toBeVisible();
  });
});
