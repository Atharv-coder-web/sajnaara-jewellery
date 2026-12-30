const { test, expect } = require("@playwright/test");
const fs = require("fs");
const path = require("path");

const supabaseProductsUrl = "https://qbaiphvglkqvidbzqwha.supabase.co/rest/v1/products";

test.beforeEach(async ({ page }) => {
  await page.route("**/js/backend-config.js", route => route.fulfill({
    contentType: "application/javascript",
    body: 'window.SAJNAARA_BACKEND = Object.freeze({ supabaseUrl: "", supabaseAnonKey: "", storageBucket: "product-images" });'
  }));
});

async function configureSupabase(page) {
  await page.route("**/js/backend-config.js", route => route.fulfill({
    contentType: "application/javascript",
    body: 'window.SAJNAARA_BACKEND = Object.freeze({ supabaseUrl: "https://qbaiphvglkqvidbzqwha.supabase.co", supabaseAnonKey: "test-publishable-key", storageBucket: "product-images" });'
  }));
}

async function disableCataloguePreview(page) {
  await page.route("**/js/config.js", async route => {
    const response = await route.fetch();
    const body = await response.text();
    await route.fulfill({ response, body: body.replace("catalogueMode: true", "catalogueMode: false") });
  });
}

async function mockAdmin(page, authorized = true, schemaReady = true) {
  await configureSupabase(page);
  await page.route("https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2", route => route.fulfill({
    contentType: "application/javascript",
    body: `window.__adminState = { products: [], inserts: [], updates: [], deletes: [], uploads: [], storageRemovals: [] };
      window.supabase = { createClient: function () {
        return {
          auth: {
            getSession: async function () { return { data: { session: { user: { id: "admin-test" } } }, error: null }; },
            onAuthStateChange: function () { return { data: { subscription: { unsubscribe: function () {} } } }; },
            signOut: async function () { return { error: null }; },
            signInWithPassword: async function () { return { error: null }; }
          },
          from: function (table) {
            const state = window.__adminState;
            const query = { action: "select", row: null, filter: null, payload: null };
            query.select = function () { return query; };
            query.eq = function (key, value) { query.filter = { key: key, value: value }; return query; };
            query.order = async function () {
              return ${schemaReady ? "true" : "false"}
                ? { data: state.products.slice(), error: null }
                : { data: null, error: { code: "42703", message: "column products.is_sample does not exist" } };
            };
            query.maybeSingle = async function () {
              if (table === "admin_users") return { data: ${authorized ? '{ user_id: "admin-test" }' : "null"}, error: null };
              const row = state.products.find(item => query.filter && item[query.filter.key] === query.filter.value);
              if (query.action === "update" && row) { Object.assign(row, query.payload); state.updates.push(query.payload); }
              if (query.action === "delete" && row) { state.products.splice(state.products.indexOf(row), 1); state.deletes.push(row.id); }
              return { data: row ? { id: row.id } : null, error: null };
            };
            query.single = async function () {
              if (query.action === "insert") {
                if (state.products.some(item => item.id === query.payload.id || item.sku === query.payload.sku)) {
                  return { data: null, error: { code: "23505", message: "duplicate key" } };
                }
                state.products.push(query.payload);
                state.inserts.push(query.payload);
                return { data: { id: query.payload.id }, error: null };
              }
              return query.maybeSingle();
            };
            query.insert = function (payload) { query.action = "insert"; query.payload = payload; return query; };
            query.update = function (payload) { query.action = "update"; query.payload = payload; return query; };
            query.delete = function () { query.action = "delete"; return query; };
            return query;
          },
          storage: { from: function () { return {
            upload: async function (path, file, options) {
              window.__adminState.uploads.push({ path: path, type: options.contentType, size: file.size });
              return { error: null };
            },
            getPublicUrl: function (path) { return { data: { publicUrl: "https://images.example.test/" + path } }; },
            remove: async function (paths) { window.__adminState.storageRemovals.push(paths); return { error: null }; }
          }; } }
        };
      } };`
  }));
}

function realProduct(overrides = {}) {
  return {
    id: "verified-earring",
    sku: "REAL-001",
    name: "Verified real earring",
    category: "earrings",
    price: 725,
    description: "A verified product",
    images: [],
    in_stock: true,
    is_sample: false,
    is_active: true,
    is_orderable: true,
    featured: true,
    date_added: "2026-12-01",
    ...overrides
  };
}

const pages = [
  "/index.html",
  "/shop.html",
  "/product.html?id=ear-001",
  "/cart.html",
  "/about.html",
  "/contact.html",
  "/policies.html"
];

test.describe("page loading", () => {
  for (const path of pages) {
    test(path + " loads and mounts shared layout without JavaScript errors", async ({ page }) => {
      const pageErrors = [];
      page.on("pageerror", error => pageErrors.push(error.message));

      const response = await page.goto(path);
      expect(response && response.status()).toBe(200);
      await expect(page.locator("#site-header .site-header")).toBeVisible();
      await expect(page.locator("#site-footer .site-footer")).toBeVisible();
      expect(pageErrors).toEqual([]);
    });
  }
});

test("header reservation matches mounted layout across breakpoints", async ({ page }) => {
  await page.route("https://fonts.googleapis.com/**", route => route.abort());
  await page.route("**/js/components.js", async route => {
    await new Promise(resolve => setTimeout(resolve, 300));
    await route.continue();
  });
  let maxLayoutShift = 0;
  await page.addInitScript(() => {
    window.__layoutShifts = [];
    new PerformanceObserver(list => {
      list.getEntries().forEach(entry => {
        if (!entry.hadRecentInput) window.__layoutShifts.push(entry.value);
      });
    }).observe({ type: "layout-shift", buffered: true });
  });

  for (const width of [390, 820, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/index.html", { waitUntil: "commit" });
    await page.waitForFunction(() => {
      const header = document.querySelector("#site-header");
      const styles = document.querySelector('link[href="css/responsive.css"]');
      return header && header.childElementCount === 0 &&
        getComputedStyle(header).display === "block" && styles && styles.sheet;
    });
    const reservedHeight = await page.locator("#site-header").evaluate(element => element.getBoundingClientRect().height);

    await expect(page.locator("#site-header .site-header")).toBeVisible();
    const mountedHeight = await page.locator("#site-header").evaluate(element =>
      Array.from(element.children).reduce((total, child) => total + child.getBoundingClientRect().height, 0)
    );
    expect(Math.abs(mountedHeight - reservedHeight), `header sizing at ${width}px`).toBeLessThan(1);
    maxLayoutShift = Math.max(maxLayoutShift, await page.evaluate(() =>
      window.__layoutShifts.reduce((total, value) => total + value, 0)
    ));
  }

  expect(maxLayoutShift).toBeLessThanOrEqual(0.1);
});

test("homepage shows a branded header fallback when its script is unavailable", async ({ browser }) => {
  for (const javaScriptEnabled of [true, false]) {
    const context = await browser.newContext({
      viewport: { width: 390, height: 844 },
      javaScriptEnabled
    });
    const page = await context.newPage();
    await page.route("https://fonts.googleapis.com/**", route => route.abort());
    if (javaScriptEnabled) {
      await page.route("**/js/components.js", route => route.abort());
    }
    await page.goto("http://127.0.0.1:4173/index.html");

    const fallback = await page.locator("#site-header").evaluate(element => ({
      empty: element.childElementCount === 0,
      text: getComputedStyle(element, "::before").content,
      height: element.getBoundingClientRect().height,
      mainTop: document.querySelector("main").getBoundingClientRect().top
    }));
    expect(fallback.empty).toBe(true);
    expect(fallback.text).toBe('"KANGNAARA JEWELLERY"');
    expect(fallback.height).toBeGreaterThan(0);
    expect(fallback.mainTop).toBeGreaterThanOrEqual(fallback.height);
    await context.close();
  }
});

test("catalogue preview does not expose sample prices, stock or ordering controls", async ({ page }) => {
  await page.goto("/shop.html");

  await expect(page.locator("#filterPanel")).toBeHidden();
  await expect(page.locator("#filterToggle")).toBeHidden();
  const sortValues = await page.locator("#sortSelect option").evaluateAll(options => options.map(option => option.value));
  expect(sortValues).not.toContain("price-asc");
  expect(sortValues).not.toContain("price-desc");
  await expect(page.locator(".product-card").first().locator(".badge--sample")).toHaveText("Sample");
  await expect(page.locator(".product-card").first().locator(".sample-status")).toHaveText("Preview only");

  const firstProductId = await page.evaluate(() => window.Sajnaara.products[0].id);
  await page.goto("/product.html?id=" + encodeURIComponent(firstProductId));
  await expect(page.locator(".product-info .notice--warn").first()).toBeVisible();
  await expect(page.locator("#addBtn")).toHaveCount(0);
  await expect(page.locator("#orderBtn")).toHaveCount(0);
  await expect(page.locator(".product-info .stock")).toHaveCount(0);
});

test("global preview mode blocks even an explicitly orderable real product", async ({ page }) => {
  await page.goto("/shop.html");
  const result = await page.evaluate(async () => {
    const product = window.Sajnaara.products[0];
    window.Sajnaara.products = [Object.freeze({
      ...product,
      isSample: false,
      isActive: true,
      isOrderable: true,
      inStock: true
    })];
    const add = window.Sajnaara.cart.add(product.id, 1);
    let orderError = "";
    try {
      await window.Sajnaara.whatsapp.buildProductOrderMessage({ id: product.id }, 1);
    } catch (error) {
      orderError = error.message;
    }
    return { add, orderError };
  });

  expect(result.add.ok).toBe(false);
  expect(result.add.message).toContain("sample catalogue");
  expect(result.orderError).toContain("preview is active");
});

test("local sample products remain non-orderable when preview mode is off", async ({ page }) => {
  await disableCataloguePreview(page);
  await page.goto("/shop.html");

  const result = await page.evaluate(async () => {
    const product = window.Sajnaara.products[0];
    let orderError = "";
    try {
      await window.Sajnaara.whatsapp.buildProductOrderMessage(product, 1);
    } catch (error) {
      orderError = error.message;
    }
    return {
      isSample: product.isSample,
      isActive: product.isActive,
      isOrderable: product.isOrderable,
      add: window.Sajnaara.cart.add(product.id, 1),
      orderError
    };
  });

  expect(result.isSample).toBe(true);
  expect(result.isActive).toBe(false);
  expect(result.isOrderable).toBe(false);
  expect(result.add.ok).toBe(false);
  expect(result.orderError).toContain("unavailable");
  await expect(page.locator(".product-card [data-add-to-cart]")).toHaveCount(0);
});

test("only active, verified, in-stock, orderable products get purchase controls", async ({ page }) => {
  await configureSupabase(page);
  await disableCataloguePreview(page);
  await page.route(supabaseProductsUrl + "**", route => route.fulfill({
    contentType: "application/json",
    body: JSON.stringify([
      realProduct(),
      realProduct({ id: "sample-item", name: "Sample item", is_sample: true }),
      realProduct({ id: "archived-item", name: "Archived item", is_active: false, is_orderable: false }),
      realProduct({ id: "not-orderable-item", name: "Not orderable item", is_orderable: false }),
      realProduct({ id: "sold-out-item", name: "Sold out item", in_stock: false })
    ])
  }));
  await page.goto("/shop.html");

  await expect(page.locator('[data-product-id="verified-earring"] [data-add-to-cart]')).toBeVisible();
  await expect(page.locator('[data-product-id="sample-item"] [data-add-to-cart]')).toHaveCount(0);
  await expect(page.locator('[data-product-id="sample-item"]')).toHaveCount(0);
  await expect(page.locator('[data-product-id="archived-item"]')).toHaveCount(0);
  await expect(page.locator('[data-product-id="not-orderable-item"] [data-add-to-cart]')).toHaveCount(0);
  await expect(page.locator('[data-product-id="sold-out-item"] [data-add-to-cart]')).toHaveCount(0);

  await page.goto("/product.html?id=sample-item");
  await expect(page.locator("#addBtn, #orderBtn")).toHaveCount(0);
  await expect(page.locator("#productRoot")).toContainText("Piece not found");
});

test("cart quantity updates reject a product that becomes inactive", async ({ page }) => {
  await configureSupabase(page);
  await disableCataloguePreview(page);
  await page.route(supabaseProductsUrl + "**", route => route.fulfill({
    contentType: "application/json",
    body: JSON.stringify([realProduct()])
  }));
  await page.goto("/shop.html");
  await page.locator('[data-product-id="verified-earring"] [data-add-to-cart]').click();

  const result = await page.evaluate(() => {
    const product = window.Sajnaara.products[0];
    window.Sajnaara.products = [Object.freeze({ ...product, isActive: false })];
    window.Sajnaara.cart.setQty(product.id, 2);
    return {
      quantity: window.Sajnaara.cart.qtyOf(product.id),
      add: window.Sajnaara.cart.add(product.id, 1)
    };
  });
  expect(result.quantity).toBe(1);
  expect(result.add.ok).toBe(false);
});

test("cart checkout revalidates the catalogue before opening WhatsApp", async ({ page }) => {
  await configureSupabase(page);
  await disableCataloguePreview(page);
  let requests = 0;
  await page.route(supabaseProductsUrl + "**", route => {
    requests += 1;
    const product = requests <= 2
      ? realProduct()
      : realProduct({ in_stock: false, is_orderable: false });
    return route.fulfill({ contentType: "application/json", body: JSON.stringify([product]) });
  });
  await page.goto("/shop.html");
  await page.locator('[data-product-id="verified-earring"] [data-add-to-cart]').click();
  await page.goto("/cart.html");
  await expect(page.locator("#checkoutForm")).toBeVisible();
  await page.locator("#coName").fill("Test Customer");
  await page.locator("#coPhone").fill("9876543210");
  await page.locator("#coAddress").fill("10 Test Street");
  await page.locator("#coCity").fill("Delhi");
  await page.locator("#coPin").fill("110001");

  const popups = [];
  page.on("popup", popup => popups.push(popup));
  await page.locator('#checkoutForm [type="submit"]').click();

  await expect(page.locator("#sendStatus")).toContainText("unavailable");
  expect(requests).toBe(3);
  expect(popups).toHaveLength(0);
});

test("order-message generation refreshes and rejects products that became unavailable", async ({ page }) => {
  await configureSupabase(page);
  await disableCataloguePreview(page);
  let requests = 0;
  await page.route(supabaseProductsUrl + "**", route => {
    requests += 1;
    const product = requests === 1
      ? realProduct()
      : realProduct({ is_active: false, is_orderable: false });
    return route.fulfill({ contentType: "application/json", body: JSON.stringify([product]) });
  });
  await page.goto("/product.html?id=verified-earring");
  await expect(page.locator("#orderBtn")).toBeVisible();
  const popups = [];
  page.on("popup", popup => popups.push(popup));

  await page.locator("#orderBtn").click();
  await expect(page.locator("#orderStatus")).toContainText("unavailable");
  expect(requests).toBe(2);
  expect(popups).toHaveLength(0);
});

test("product order page exposes a clickable retry with the validated order message", async ({ page }) => {
  await configureSupabase(page);
  await disableCataloguePreview(page);
  await page.route(supabaseProductsUrl + "**", route => route.fulfill({
    contentType: "application/json",
    body: JSON.stringify([realProduct()])
  }));
  await page.context().route("https://wa.me/**", route => route.fulfill({
    status: 200,
    contentType: "text/html",
    body: "<title>WhatsApp test handoff</title>"
  }));
  await page.context().route("https://api.whatsapp.com/**", route => route.fulfill({
    status: 200,
    contentType: "text/html",
    body: "<title>WhatsApp test handoff</title>"
  }));
  await page.goto("/product.html?id=verified-earring");
  await expect(page.locator("#orderBtn")).toBeVisible();
  await page.locator("#orderBtn").click();

  const retry = page.locator("#orderRetryLink");
  await expect(retry).toBeVisible();
  await expect(retry).toHaveAttribute("target", "_blank");
  const retryUrl = new URL(await retry.getAttribute("href"));
  const expectedMessage = retryUrl.searchParams.get("text");
  expect(retryUrl.hostname).toBe("wa.me");
  expect(expectedMessage).toContain("Verified real earring");
  expect(expectedMessage).toContain("₹725");
  await expect(page.locator("#orderStatus")).toContainText("Press Send there to place it");

  const popupPromise = page.waitForEvent("popup");
  await retry.click();
  const popup = await popupPromise;
  expect(new URL(popup.url()).searchParams.get("text")).toBe(expectedMessage);
});

test("order-message generation rejects a product whose price changed after refresh", async ({ page }) => {
  await configureSupabase(page);
  await disableCataloguePreview(page);
  let requests = 0;
  await page.route(supabaseProductsUrl + "**", route => {
    requests += 1;
    return route.fulfill({
      contentType: "application/json",
      body: JSON.stringify([realProduct({ price: requests === 1 ? 725 : 850 })])
    });
  });
  await page.goto("/shop.html");

  const errorMessage = await page.evaluate(async () => {
    const product = window.Sajnaara.products[0];
    try {
      await window.Sajnaara.whatsapp.prepareOrderMessage([
        { id: product.id, qty: 1, price: product.price, lineTotal: 1 }
      ], {});
      return "";
    } catch (error) {
      return error.message;
    }
  });

  expect(requests).toBe(2);
  expect(errorMessage).toContain("price has changed");
});

test("order messages use the verified catalogue values, not supplied totals", async ({ page }) => {
  await configureSupabase(page);
  await disableCataloguePreview(page);
  await page.route(supabaseProductsUrl + "**", route => route.fulfill({
    contentType: "application/json",
    body: JSON.stringify([realProduct()])
  }));
  await page.goto("/shop.html");

  const message = await page.evaluate(async () => {
    const product = window.Sajnaara.products[0];
    return window.Sajnaara.whatsapp.prepareOrderMessage([
      { id: product.id, qty: 1, price: product.price, lineTotal: 1 }
    ], {});
  });

  expect(message).toContain("Verified real earring");
  expect(message).toContain("₹725");
  expect(message).not.toContain("₹1");
});

test("order-message generation rejects sample, archived, unavailable and invalid products", async ({ page }) => {
  await configureSupabase(page);
  await disableCataloguePreview(page);
  await page.route(supabaseProductsUrl + "**", route => route.fulfill({
    contentType: "application/json",
    body: JSON.stringify([realProduct()])
  }));
  await page.goto("/shop.html");

  const errors = await page.evaluate(async () => {
    const original = window.Sajnaara.products[0];
    window.Sajnaara.refreshProducts = async () => window.Sajnaara.products;
    const cases = [
      { isSample: true },
      { isActive: false },
      { isOrderable: false },
      { inStock: false },
      { price: 0 },
      { name: "" }
    ];
    const results = [];
    for (const changes of cases) {
      window.Sajnaara.products = [Object.freeze({ ...original, ...changes })];
      try {
        await window.Sajnaara.whatsapp.buildOrderMessage([{ id: original.id, qty: 1 }], {});
        results.push("");
      } catch (error) {
        results.push(error.message);
      }
    }
    return results;
  });

  expect(errors).toHaveLength(6);
  for (const error of errors) {
    expect(error).toMatch(/unavailable|invalid/i);
  }
});

test("admin rejects orderable products when stock is unchecked", async ({ page }) => {
  await page.route("**/js/backend-config.js", route => route.fulfill({
    contentType: "application/javascript",
    body: 'window.SAJNAARA_BACKEND = Object.freeze({ supabaseUrl: "https://qbaiphvglkqvidbzqwha.supabase.co", supabaseAnonKey: "test-publishable-key", storageBucket: "product-images" });'
  }));
  await page.route("https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2", route => route.fulfill({
    contentType: "application/javascript",
    body: `window.__adminUpserts = [];
      window.supabase = { createClient: function () {
        const query = {
          select: function () { return query; },
          eq: function () { return query; },
          maybeSingle: async function () { return { data: { user_id: "admin-test" }, error: null }; },
          order: async function () { return { data: [], error: null }; },
          upsert: async function (row) { window.__adminUpserts.push(row); return { error: null }; },
          delete: async function () { return { error: null }; }
        };
        return {
          auth: {
            getSession: async function () { return { data: { session: { user: { id: "admin-test" } } } }; },
            onAuthStateChange: function () { return { data: { subscription: { unsubscribe: function () {} } } }; },
            signOut: async function () { return { error: null }; }
          },
          from: function () { return query; },
          storage: { from: function () { return {
            upload: async function () { return { error: null }; },
            getPublicUrl: function () { return { data: { publicUrl: "https://example.test/photo.jpg" } }; }
          }; } }
        };
      } };`
  }));
  await page.goto("/admin.html");
  await expect(page.locator("#dashboard")).toBeVisible();
  await page.locator("#newProductBtn").click();
  await page.locator("#productName").fill("Test product");
  await page.locator("#productSku").fill("TEST-001");
  await page.locator("#productCategory").selectOption("earrings");
  await page.locator("#productPrice").fill("100");
  await page.locator("#productDescription").fill("Test description");
  await page.locator("#productStock").uncheck();
  await page.locator("#productVerified").check();
  await page.locator("#productActive").check();
  await page.locator("#productOrderable").check();
  await page.locator("#saveProductBtn").click();

  await expect(page.locator("#formMessage")).toContainText("must be in stock");
  expect(await page.evaluate(() => window.__adminUpserts.length)).toBe(0);
});

test("database schema migrates old out-of-stock orderability and constrains future writes", () => {
  const schema = fs.readFileSync(path.join(__dirname, "../supabase/schema.sql"), "utf8");
  expect(schema).toMatch(/update\s+public\.products\s+set\s+is_orderable\s*=\s*false\s+where\s+is_orderable\s+and\s+not\s+in_stock\s*;/i);
  expect(schema).toMatch(/constraint\s+products_orderable_status_check\s+check\s*\(\s*not\s+is_orderable\s+or\s*\(\s*is_active\s+and\s+not\s+is_sample\s+and\s+in_stock\s*\)\s*\)/i);
  expect(schema).toMatch(/sku\s+text\s+not\s+null\s+unique/i);
  expect(schema).toMatch(/price\s+integer\s+not\s+null\s+check\s*\(price\s*>\s*0\)/i);
  expect(schema).toMatch(/file_size_limit\s*=\s*5242880/i);
  expect(schema).toMatch(/array\s*\[\s*'image\/jpeg'\s*,\s*'image\/png'\s*,\s*'image\/webp'\s*\]/i);
});

test("product writes and image uploads require an authenticated admin record", () => {
  const schema = fs.readFileSync(path.join(__dirname, "../supabase/schema.sql"), "utf8");
  expect(schema).toMatch(/for\s+insert\s+to\s+authenticated\s+with\s+check\s*\(\s*exists\s*\(\s*select\s+1\s+from\s+public\.admin_users\s+where\s+user_id\s*=\s*auth\.uid\(\)/i);
  expect(schema).toMatch(/for\s+update\s+to\s+authenticated\s+using\s*\(\s*exists\s*\(\s*select\s+1\s+from\s+public\.admin_users\s+where\s+user_id\s*=\s*auth\.uid\(\)/i);
  expect(schema).toMatch(/for\s+delete\s+to\s+authenticated\s+using\s*\(\s*exists\s*\(\s*select\s+1\s+from\s+public\.admin_users\s+where\s+user_id\s*=\s*auth\.uid\(\)/i);
  expect(schema).toMatch(/for\s+insert\s+to\s+authenticated\s+with\s+check\s*\(\s*bucket_id\s*=\s*'product-images'/i);
});

test("configured catalogue loads remote products without enabling ordering in preview mode", async ({ page }) => {
  await configureSupabase(page);
  await page.route(supabaseProductsUrl + "**", route => route.fulfill({
    contentType: "application/json",
    body: JSON.stringify([{
      id: "remote-earring",
      sku: "REMOTE-001",
      name: "Remote catalogue earring",
      category: "earrings",
      price: 725,
      description: "Verified remote product",
      images: [],
      in_stock: true,
      is_sample: false,
      is_active: true,
      featured: true,
      date_added: "2026-12-01"
    }])
  }));

  await page.goto("/shop.html");
  await expect(page.locator(".product-card-title")).toContainText("Remote catalogue earring");
  await expect(page.locator(".product-card .price-now")).toHaveText("₹725");
  await expect(page.locator(".product-card .sample-status").first()).toHaveText("Preview only");
  await expect(page.locator(".product-card [data-add-to-cart]")).toHaveCount(0);
  expect(await page.evaluate(() => window.Sajnaara.catalogueStatus)).toBe("ready");
});

test("remote catalogue hides samples and archived products but displays real prices and stock", async ({ page }) => {
  await configureSupabase(page);
  await page.route(supabaseProductsUrl + "**", route => route.fulfill({
    contentType: "application/json",
    body: JSON.stringify([
      realProduct({ id: "real-earring", name: "Real earring", price: 725 }),
      realProduct({ id: "archived-earring", name: "Archived earring", is_active: false }),
      realProduct({ id: "sample-earring", name: "Sample earring", is_sample: true })
    ])
  }));
  await page.goto("/shop.html");

  await expect(page.locator(".product-card")).toHaveCount(1);
  await expect(page.locator(".product-card")).toContainText("Real earring");
  await expect(page.locator(".product-card .price-now")).toHaveText("₹725");
  await expect(page.locator(".product-card")).toContainText("Preview only");
  await page.goto("/product.html?id=real-earring");
  await expect(page.locator(".product-info .price-now")).toHaveText("₹725");
  await expect(page.locator(".product-info .stock")).toHaveText("In stock");
  await expect(page.locator("#addBtn, #orderBtn")).toHaveCount(0);
  await page.goto("/product.html?id=archived-earring");
  await expect(page.locator("#productRoot")).toContainText("Piece not found");
});

test("catalogue search, category filtering, price sorting and stock filtering work", async ({ page }) => {
  await configureSupabase(page);
  await page.route(supabaseProductsUrl + "**", route => route.fulfill({
    contentType: "application/json",
    body: JSON.stringify([
      realProduct({ id: "ring-one", name: "Pearl ring", category: "rings", price: 900 }),
      realProduct({ id: "earring-one", name: "Jhumka earrings", category: "earrings", price: 300, tags: ["jhumka"] }),
      realProduct({ id: "earring-two", name: "Stone earrings", category: "earrings", price: 500, in_stock: false })
    ])
  }));
  await page.goto("/shop.html");

  await expect(page.locator("#filterPanel")).toBeVisible();
  await expect(page.locator("#sortSelect option[value=price-asc]")).toHaveCount(1);
  await page.locator("#searchInput").fill("jhumka");
  await expect(page.locator(".product-card")).toHaveCount(1);
  await expect(page.locator(".product-card")).toContainText("Jhumka earrings");
  await page.locator("#searchInput").fill("");
  await page.locator("#categoryChips [data-chip=earrings]").click();
  await page.locator("#sortSelect").selectOption("price-asc");
  await expect(page.locator(".product-card")).toHaveCount(2);
  await expect(page.locator(".product-card").first()).toContainText("Jhumka earrings");
  await page.locator("#inStockOnly").check();
  await expect(page.locator(".product-card")).toHaveCount(1);
  await expect(page.locator(".product-card").first()).toContainText("Jhumka earrings");
});

test("admin setup denies accounts missing an admin_users record", async ({ page }) => {
  await mockAdmin(page, false);
  await page.goto("/admin.html");

  await expect(page.locator("#loginPanel")).toBeVisible();
  await expect(page.locator("#dashboard")).toBeHidden();
  await expect(page.locator("#loginMessage")).toContainText("not authorised");
});

test("admin explains how to recover from an incomplete Supabase schema", async ({ page }) => {
  await mockAdmin(page, true, false);
  await page.goto("/admin.html");

  await expect(page.locator("#setupNotice")).toBeVisible();
  await expect(page.locator("#setupMessage")).toContainText("Stage 1 setup");
  await expect(page.locator("#dashboard")).toBeHidden();
  await expect(page.locator("#setupNotice a")).toHaveAttribute("href", "docs/product-admin-setup.md");
});

test("admin validates prices and actual image content before writing", async ({ page }) => {
  await mockAdmin(page);
  await page.goto("/admin.html");
  await page.locator("#newProductBtn").click();
  await page.locator("#productName").fill("Valid product");
  await page.locator("#productSku").fill("VALID-001");
  await page.locator("#productCategory").selectOption("earrings");
  await page.locator("#productDescription").fill("Product description");
  await page.locator("#productPrice").fill("1.5");

  await page.locator("#productForm").evaluate(form => form.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true })));
  await expect(page.locator("#formMessage")).toContainText("whole number");
  await page.locator("#productPrice").fill("100");
  await page.locator("#productImages").setInputFiles({
    name: "not-an-image.png",
    mimeType: "image/png",
    buffer: Buffer.from("not a PNG")
  });
  await page.locator("#productForm").evaluate(form => form.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true })));
  await expect(page.locator("#formMessage")).toContainText("does not contain a valid PNG");
  await page.locator("#imagePreview [data-remove-file]").click();
  const oversized = Buffer.alloc(5 * 1024 * 1024 + 1);
  oversized.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  await page.locator("#productImages").setInputFiles({
    name: "too-large.png",
    mimeType: "image/png",
    buffer: oversized
  });
  await page.locator("#productForm").evaluate(form => form.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true })));
  await expect(page.locator("#formMessage")).toContainText("larger than 5 MB");
  expect(await page.evaluate(() => ({
    inserts: window.__adminState.inserts.length,
    uploads: window.__adminState.uploads.length
  }))).toEqual({ inserts: 0, uploads: 0 });
});

test("admin creates, edits and deletes products while retaining storage images safely", async ({ page }) => {
  await mockAdmin(page);
  await page.goto("/admin.html");
  await page.locator("#newProductBtn").click();
  await page.locator("#productName").fill("Handmade product");
  await page.locator("#productSku").fill("HAND-001");
  await page.locator("#productCategory").selectOption("earrings");
  await page.locator("#productPrice").fill("725");
  await page.locator("#productMrp").fill("900");
  await page.locator("#productDescription").fill("A real catalogue item");
  await page.locator("#productVerified").check();
  await page.locator("#productActive").check();
  await page.locator("#productImages").setInputFiles([{
    name: "first.png",
    mimeType: "image/png",
    buffer: Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
  }]);
  await page.locator("#saveProductBtn").click();

  await expect(page.locator("#productList")).toContainText("Handmade product");
  const created = await page.evaluate(() => window.__adminState.products[0]);
  expect(created.id).toBe("hand-001");
  expect(created.sku).toBe("HAND-001");
  expect(created.price).toBe(725);
  expect(created.images).toHaveLength(1);
  expect(await page.evaluate(() => window.__adminState.uploads[0].type)).toBe("image/png");

  await page.locator(`[data-edit="${created.id}"]`).click();
  await expect(page.locator("#productId")).toHaveAttribute("readonly", "");
  await page.locator("#productName").fill("Updated product");
  await page.locator("#imagePreview [data-remove-existing]").click();
  await page.locator("#productImages").setInputFiles([
    { name: "second.jpg", mimeType: "image/jpeg", buffer: Buffer.from([0xff, 0xd8, 0xff, 0x00]) },
    { name: "third.webp", mimeType: "image/webp", buffer: Buffer.from("RIFF0000WEBP") }
  ]);
  await page.locator("#saveProductBtn").click();
  await expect(page.locator("#productList")).toContainText("Updated product");

  const updated = await page.evaluate(() => window.__adminState.products[0]);
  expect(updated.id).toBe(created.id);
  expect(updated.date_added).toBe(created.date_added);
  expect(updated.images).toHaveLength(2);
  expect(await page.evaluate(() => window.__adminState.uploads.map(file => file.type))).toEqual(["image/png", "image/jpeg", "image/webp"]);
  expect(await page.evaluate(() => window.__adminState.updates)).toHaveLength(1);

  page.on("dialog", dialog => dialog.accept());
  await page.locator(`[data-delete="${created.id}"]`).click();
  await expect(page.locator("#productList")).toContainText("No products yet");
  expect(await page.evaluate(() => window.__adminState.deletes)).toEqual([created.id]);
  expect(await page.evaluate(() => window.__adminState.storageRemovals)).toHaveLength(0);
});

test("configured catalogue with no products shows an empty-catalogue message", async ({ page }) => {
  await configureSupabase(page);
  await page.route(supabaseProductsUrl + "**", route => route.fulfill({
    contentType: "application/json",
    body: "[]"
  }));

  await page.goto("/shop.html");
  await expect(page.locator("#catalogueStatus")).toHaveCount(0);
  await expect(page.locator("#productGrid")).toContainText("No products available yet");
  await expect(page.locator("#productGrid .product-card")).toHaveCount(0);
  expect(await page.evaluate(() => window.Sajnaara.catalogueStatus)).toBe("empty");

  await page.goto("/");
  await expect(page.locator("#catalogueStatus")).toHaveCount(0);
  await expect(page.locator("#featuredGrid")).toContainText("No products available yet");

  await page.goto("/product.html?id=ear-001");
  await expect(page.locator("#catalogueStatus")).toHaveCount(0);
  await expect(page.locator("#productRoot")).toContainText("No products available yet");
});

test("catalogue request failure does not expose fallback products or order controls", async ({ page }) => {
  await configureSupabase(page);
  await page.route("**/js/config.js", async route => {
    const response = await route.fetch();
    const body = await response.text();
    await route.fulfill({ response, body: body.replace("catalogueMode: true", "catalogueMode: false") });
  });
  await page.route(supabaseProductsUrl + "**", route => route.fulfill({
    status: 503,
    contentType: "application/json",
    body: JSON.stringify({ message: "Service unavailable" })
  }));

  await page.goto("/shop.html");
  await expect(page.locator("#catalogueStatus")).toHaveCount(0);
  await expect(page.locator("#productGrid")).toContainText("Catalogue unavailable");
  await expect(page.locator("#productGrid .product-card")).toHaveCount(0);
  expect(await page.evaluate(() => window.Sajnaara.products.length)).toBe(0);
  expect(await page.evaluate(() => window.Sajnaara.catalogueStatus)).toBe("unavailable");

  const addResult = await page.evaluate(() => window.Sajnaara.cart.add("ear-001", 1));
  expect(addResult.ok).toBe(false);
  expect(addResult.message).toContain("catalogue is currently unavailable");

  await page.goto("/product.html?id=ear-001");
  await expect(page.locator("#catalogueStatus")).toHaveCount(0);
  await expect(page.locator("#productRoot")).toContainText("Catalogue unavailable");
  await expect(page.locator("#addBtn, #orderBtn")).toHaveCount(0);

  await page.goto("/");
  await expect(page.locator("#catalogueStatus")).toHaveCount(0);
  await expect(page.locator("#featuredGrid")).toContainText("Catalogue unavailable");

  await page.goto("/cart.html");
  await expect(page.locator("#catalogueStatus")).toContainText("The catalogue is currently unavailable");
});

test("robots directives keep the homepage indexable and private or sample pages excluded", async ({ page }) => {
  const expected = [
    ["/index.html", "index, follow"],
    ["/shop.html", "noindex, nofollow"],
    ["/product.html?id=ear-001", "noindex, follow"],
    ["/admin.html", "noindex, nofollow"],
    ["/cart.html", "noindex"],
    ["/404.html", "noindex"]
  ];

  for (const [path, directive] of expected) {
    await page.goto(path);
    const robots = page.locator('meta[name="robots"]');
    await expect(robots).toHaveCount(1);
    await expect(robots).toHaveAttribute("content", directive);
  }
});

test("cart checkout stays disabled in catalogue preview", async ({ page }) => {
  await page.goto("/cart.html");
  await expect(page.locator("#checkoutForm")).toBeHidden();
  await expect(page.locator("#sendStatus")).toContainText("sample catalogue");
});

test("mobile navigation opens and closes after navigation", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/index.html");

  const toggle = page.locator(".nav-toggle");
  await toggle.click();
  await expect(toggle).toHaveAttribute("aria-expanded", "true");
  await page.locator("#mainNav a").filter({ hasText: "About" }).click();
  await expect(page).toHaveURL(/about\.html$/);
  await expect(page.locator(".nav-toggle")).toHaveAttribute("aria-expanded", "false");
});

test("key pages do not create horizontal overflow on a phone viewport", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  for (const path of ["/index.html", "/shop.html", "/about.html", "/contact.html", "/policies.html"]) {
    await page.goto(path);
    const widths = await page.evaluate(() => ({
      viewport: document.documentElement.clientWidth,
      content: document.documentElement.scrollWidth
    }));
    expect(widths.content, path + " horizontal overflow").toBeLessThanOrEqual(widths.viewport);
  }
});

test("Shop product cards stay readable on iPad portrait and landscape", async ({ page }) => {
  await page.goto("/shop.html");
  const grid = page.locator(".shop-results .product-grid");
  const firstCard = grid.locator(".product-card").first();
  await expect(grid).toBeVisible();
  await expect(firstCard).toBeVisible();

  for (const viewport of [
    { width: 820, height: 1180 },
    { width: 1180, height: 820 }
  ]) {
    await page.setViewportSize(viewport);
    const cardWidth = await firstCard.evaluate(element => element.getBoundingClientRect().width);
    expect(cardWidth, `product card too narrow at ${viewport.width}px viewport`).toBeGreaterThanOrEqual(190);
  }
});


test("Clearance Corner page is discoverable and explains limited-time offers", async ({ page }) => {
  await page.goto("/clearance.html");
  await expect(page).toHaveTitle(/Clearance Corner \| KANGNAARA JEWELLERY/);
  await expect(page.getByRole("heading", { name: "Clearance Corner", level: 1 })).toBeVisible();
  await expect(page.locator("#clearanceGrid")).toContainText("No active offers right now");
  await expect(page.locator("#mainNav a").filter({ hasText: "Clearance Corner" })).toHaveAttribute("href", "clearance.html");
});

test("Clearance Corner page has no horizontal overflow on mobile", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/clearance.html");
  const widths = await page.evaluate(() => ({
    viewport: document.documentElement.clientWidth,
    content: document.documentElement.scrollWidth
  }));
  expect(widths.content, "Clearance Corner horizontal overflow").toBeLessThanOrEqual(widths.viewport);
});

test("Admin Dashboard exposes Clearance Corner only as a dedicated management view", async ({ page }) => {
  await page.goto("/admin/");
  await expect(page.locator('.nav-link[data-view="clearance"]')).toContainText("Clearance Corner");
  await expect(page.locator("#clearanceForm")).toHaveCount(1);
  await expect(page.locator("#clearanceProduct")).toHaveCount(1);
});
