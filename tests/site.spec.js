const { test, expect } = require("@playwright/test");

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

test("Shop product grid stays readable on iPad portrait and landscape", async ({ page }) => {
  await page.goto("/shop.html");
  const grid = page.locator(".shop-results .product-grid");
  await expect(grid).toBeVisible();
  await expect(grid.locator(".product-card").first()).toBeVisible();

  await page.setViewportSize({ width: 820, height: 1180 });
  const portraitColumns = await grid.evaluate(element => getComputedStyle(element).gridTemplateColumns.split(" ").length);
  expect(portraitColumns).toBe(2);

  await page.setViewportSize({ width: 1180, height: 820 });
  const landscapeColumns = await grid.evaluate(element => getComputedStyle(element).gridTemplateColumns.split(" ").length);
  expect(landscapeColumns).toBe(3);
});
