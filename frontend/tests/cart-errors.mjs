// Run after npm run build and playwright install chromium.
import assert from "node:assert/strict";
import { chromium } from "playwright";

const origin = "http://delivery.test";
const product = {
  id: 8,
  title: "Тестовый чай",
  price: 90,
  count: 10,
  in_stock: 10,
  ratings: [],
  pictures: "/shopping-cart.svg",
};
const item = {
  id: 9,
  productId: product.id,
  count: 1,
  totalPrice: 90,
  product,
};
let cart = [];
let readStatus = 200;
let writeStatus = 400;
const writes = [];
const errors = [];

const browser = await chromium.launch();
try {
  const page = await browser.newPage();
  page.setDefaultTimeout(7500);
  page.on("pageerror", (error) => errors.push(error.message));
  await page.addInitScript(() =>
    localStorage.setItem("token", JSON.stringify("demo"))
  );
  await page.route("**/*", (route) => {
    const request = route.request();
    const url = new URL(request.url());
    if (url.origin !== origin) return route.abort();
    const path = url.pathname;
    if (request.isNavigationRequest())
      return route.fulfill({ path: "dist/index.html" });
    if (path.startsWith("/assets/") || path === product.pictures) {
      return route.fulfill({ path: "dist" + path });
    }
    const respond = (json, status = 200) => route.fulfill({ status, json });
    if (path === "/api/user/me")
      return respond({ profile: { id: 2, email: "fixture@example.test" } });
    if (path === "/api/food") return respond({ foods: [product] });
    if (path === "/api/shopping-cart/my")
      return respond({ shoppingCart: cart }, readStatus);
    if (path.startsWith("/api/shopping-cart")) {
      writes.push([request.method(), path, request.postDataJSON()]);
      return respond({ message: "Internal diagnostic" }, writeStatus);
    }
    if (path.startsWith("/api/"))
      return respond({ categories: [], banner: [] });
    return route.abort();
  });

  const button = (name) => page.getByRole("button", { name });
  await page.goto(origin + "/menu");
  await button(/Добавить в корзину/).click();
  await page.getByText("Проверьте товар и количество.").waitFor();
  assert.deepEqual(writes, [
    ["POST", "/api/shopping-cart", { productId: 8, count: 1 }],
  ]);

  readStatus = 503;
  await page.goto(origin + "/shopping-cart");
  await page.getByText("Не удалось загрузить корзину.").waitFor();
  const empty = page.getByText("В вашей корзине пока пусто");
  assert.equal(await empty.count(), 0);

  cart = [item];
  readStatus = 200;
  await button("Повторить").click();
  const pickup = page.getByRole("checkbox", { name: "Самовывозом" });
  await pickup.check();
  const total = page.getByText("Итог: 90₽", { exact: true });
  await total.waitFor();

  writeStatus = 409;
  await button(/Увеличить количество/).click();
  await page.getByText(/Состав корзины или остаток товара изменился/).waitFor();
  assert.deepEqual(writes[1], [
    "PUT",
    "/api/shopping-cart",
    { id: 9, count: 2 },
  ]);
  assert(await total.isVisible());

  writeStatus = readStatus = 503;
  await button(/Удалить из корзины/).click();
  await page.getByText(/Корзина временно недоступна/).waitFor();
  await page.getByText(/Показаны последние полученные данные/).waitFor();
  assert(await total.isVisible());
  assert(await pickup.isChecked());
  assert(await button(/оформить/i).isDisabled());
  assert(await button(/Увеличить количество/).isDisabled());
  assert.equal(await page.getByText("Internal diagnostic").count(), 0);

  readStatus = 200;
  await button("Повторить").click();
  await button("Повторить").waitFor({ state: "hidden" });
  assert(await pickup.isChecked());
  writeStatus = 404;
  cart = [];
  await button(/Удалить из корзины/).click();
  await page
    .getByText(/Товар или позиция корзины больше не доступны/)
    .waitFor();
  await empty.waitFor();
  assert.deepEqual(
    writes.slice(2),
    Array(2).fill(["DELETE", "/api/shopping-cart/9", null])
  );
  assert.deepEqual(errors, []);
  console.log(
    "PASS cart HTTP 400, 409, 503, 404, stale checkout lock, pickup recovery, no repeated writes"
  );
} finally {
  await browser.close();
}
