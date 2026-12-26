const { chromium } = require('../frontend/node_modules/playwright');
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { mkdirSync } = require('node:fs');
const { join } = require('node:path');
const { setTimeout: delay } = require('node:timers/promises');

async function createBuyer(request, base) {
  const username = `checkout-${randomUUID()}`;
  const email = `${username}@example.invalid`;
  const password = randomUUID();
  const registration = await request.post(`${base}/api/auth/register`, {
    data: { email, password, name: 'Checkout', surname: 'Browser-Test', username },
  });
  assert.equal(registration.status(), 201, 'Synthetic user registration');
  const login = await request.post(`${base}/api/auth/login`, { data: { email, password } });
  assert.equal(login.status(), 201);
  const { access_token: token } = await login.json();
  assert(token, 'Test account must receive an authentication token');

  async function api(path, expected = 200, method = 'GET', data) {
    const response = await request.fetch(`${base}/api/${path}`, {
      method, data, headers: { Authorization: `Bearer ${token}` }, maxRedirects: 0,
    });
    assert.equal(response.status(), expected, `${method} /api/${path} returned HTTP ${response.status()}`);
    if (response.ok()) return response.json();
  }
  return { token, api };
}

async function checkCart(api, title) {
  const { shoppingCart } = await api('shopping-cart/my');
  assert.equal(shoppingCart.length, 1, 'One item expected in the saved basket');
  const [item] = shoppingCart;
  assert.equal(item.product.title, title);
  assert.equal(item.count, 1);
  assert.equal(item.totalPrice, 190);
  return item;
}

async function checkPurchase(api, orderId, item, title) {
  const { shoppingCart } = await api('shopping-cart/my');
  assert.equal(shoppingCart.length, 0, 'Checkout must clear the persisted basket');
  const { orders } = await api('order/my');
  assert.deepEqual(orders.map(order => order.id), [orderId], 'A retry must create exactly one order');
  const { order } = await api(`order/${orderId}`);
  assert.equal(order.id, orderId);
  assert.equal(order.userId, item.userId);
  assert(!Object.hasOwn(order.user, 'password'), 'Order details must not expose a password hash');
  assert.equal(order.status, 'created');
  assert.equal(order.isPickUp, true);
  assert.equal(order.totalPrice, 190);
  assert.equal(order.products.length, 1);
  const [product] = order.products;
  assert.equal(product.id, item.productId);
  assert.equal(product.OrderFood.quantity, 1);
  assert.equal(product.OrderFood.productTitle, title);
  assert.equal(Number(product.OrderFood.unitPriceMinor), 19000);
}

async function main() {
  const base = (process.env.DEMO_URL || 'http://127.0.0.1:5173').replace(/\/$/, '');
  for (let attempt = 0; attempt < 30; attempt++) {
    try {
      const response = await fetch(`${base}/api/categories`, { signal: AbortSignal.timeout(3000) });
      if (response.ok) break;
    } catch { /* The local demo can be restarting during deployment. */ }
    if (attempt === 29) throw new Error('Demo API did not become ready');
    await delay(1000);
  }
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const page = await context.newPage();
  page.setDefaultTimeout(15000);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('response', response => {
    if (process.env.DEBUG_CHECKOUT && response.url().startsWith(`${base}/api/`)) {
      console.log(response.request().method(), response.status(), new URL(response.url()).pathname);
    }
    if (response.url().startsWith(`${base}/api/`) && response.status() >= 500) {
      errors.push(`HTTP ${response.status()} ${response.url()}`);
    }
  });
  try {
    const { token, api } = await createBuyer(context.request, base);
    await context.addInitScript(({ origin, token }) => {
      if (location.origin === origin) localStorage.setItem('token', JSON.stringify(token));
    }, { origin: new URL(base).origin, token });

    await page.goto(`${base}/menu`);
    await page.getByRole('button', { name: /Уведомления, непрочитанных:/ }).waitFor();
    const title = 'Демо: лимонад';
    const card = page.locator('.MuiCard-root').filter({ has: page.getByText(title, { exact: true }) });
    await card.waitFor();
    const add = card.getByRole('button', { name: `Добавить в корзину: ${title}`, exact: true });
    const [addResponse] = await Promise.all([
      page.waitForResponse(response => new URL(response.url()).pathname.replace(/\/$/, '') === '/api/shopping-cart' && response.request().method() === 'POST'),
      add.click(),
    ]);
    assert.equal(addResponse.status(), 201, 'Add to cart');
    const item = await checkCart(api, title);
    await api('shopping-cart', 400, 'PUT', { id: item.id, count: -1 });
    await api('shopping-cart', 409, 'POST', { productId: item.productId, count: 1 });
    await api('shopping-cart', 409, 'PUT', { id: item.id, count: 2_147_483_647 });
    await checkCart(api, title);
    console.log('PASS cart API: invalid quantity, duplicate and insufficient stock preserve the saved basket');

    await page.goto(`${base}/shopping-cart`);
    await page.getByText(title, { exact: true }).waitFor();
    await page.getByText('Итог: 190₽', { exact: true }).waitFor();
    // Only pickup is tested: no external address service and no real payment.
    const pickup = page.getByRole('checkbox', { name: 'Самовывозом' });
    await pickup.check();
    const rejectionMessage = 'Тест: заказ отклонён, повторите попытку';
    const orderEndpoint = `${base}/api/order`;
    await page.route(orderEndpoint, async route => {
      if (route.request().method() !== 'POST') return route.continue();
      await route.fulfill({ status: 409, contentType: 'application/json', body: JSON.stringify({ message: rejectionMessage }) });
    });
    await page.getByRole('button', { name: /оформить/i }).click();
    await page.getByText(rejectionMessage, { exact: true }).waitFor();
    assert.equal(await page.getByText('Успешное создание', { exact: true }).count(), 0, 'Rejected checkout must not show success');
    assert(await page.getByText(title, { exact: true }).isVisible(), 'Rejected checkout must preserve the basket');
    await page.getByText('Итог: 190₽', { exact: true }).waitFor();
    await page.unroute(orderEndpoint);
    await checkCart(api, title);
    assert.equal((await api('order/my')).orders.length, 0, 'Rejected checkout must not persist an order');
    console.log('PASS checkout rejection: visible error, no success toast, basket preserved');
    const [orderResponse] = await Promise.all([
      page.waitForResponse(response => new URL(response.url()).pathname.replace(/\/$/, '') === '/api/order' && response.request().method() === 'POST'),
      page.getByRole('button', { name: /оформить/i }).click(),
    ]);
    assert.equal(orderResponse.status(), 201, 'Create pickup order');
    const created = await orderResponse.json();
    assert(created.order?.id, 'Checkout must return the created order');
    assert.equal(created.order.isPickUp, true);
    assert.equal(Number(created.order.totalPrice), 190);
    await page.getByText('В вашей корзине пока пусто', { exact: true }).waitFor();
    await checkPurchase(api, created.order.id, item, title);

    // Both buyers are unique to this run. The second account only reads.
    const other = await createBuyer(context.request, base);
    await other.api(`order/${created.order.id}`, 404);
    await other.api('order', 403);
    assert.equal((await other.api('order/my')).orders.length, 0);
    console.log('PASS order privacy: buyer history is isolated and seller listing is forbidden');

    await page.goto(`${base}/profile`);
    await page.getByRole('tab', { name: 'Ваши заказы', exact: true }).click();
    await page.getByRole('tabpanel').filter({ visible: true }).getByText(title, { exact: true }).waitFor();
    assert.deepEqual(errors, [], 'Checkout must not produce browser runtime errors or API server errors');
    console.log(`PASS browser checkout: authenticated buyer, one demo item, pickup order #${created.order.id}, empty cart and profile order history`);
  } catch (error) {
    const output = join(__dirname, '..', 'test-results', 'checkout-browser');
    mkdirSync(output, { recursive: true });
    await page.screenshot({ path: join(output, 'failure.png'), fullPage: true }).catch(() => {});
    if (errors.length) console.error('Browser errors:', errors);
    throw error;
  } finally {
    await context.close();
    await browser.close();
  }
}

main().catch(error => { console.error(error); process.exitCode = 1; });
