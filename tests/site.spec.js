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
  await expect(page.locator('[data-product-id="sample-item"]')).toContainText("Sample listing");
  await expect(page.locator('[data-product-id="sample-item"]')).not.toContainText("₹");
  await expect(page.locator('[data-product-id="archived-item"]')).toHaveCount(0);
  await expect(page.locator('[data-product-id="not-orderable-item"] [data-add-to-cart]')).toHaveCount(0);
  await expect(page.locator('[data-product-id="sold-out-item"] [data-add-to-cart]')).toHaveCount(0);

  await page.goto("/product.html?id=sample-item");
  await expect(page.locator("#addBtn, #orderBtn")).toHaveCount(0);
  await expect(page.locator("#productRoot")).toContainText("Sample listing");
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
      featured: true,
      date_added: "2026-12-01"
    }])
  }));

  await page.goto("/shop.html");
  await expect(page.locator(".product-card-title")).toContainText("Remote catalogue earring");
  await expect(page.locator("#catalogueStatus")).toHaveCount(0);
  await expect(page.locator(".product-card .sample-status").first()).toHaveText("Preview only");
  await expect(page.locator(".product-card [data-add-to-cart]")).toHaveCount(0);
  expect(await page.evaluate(() => window.Sajnaara.catalogueStatus)).toBe("ready");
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
    ["/product.html?id=ear-001", "noindex, nofollow"],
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
