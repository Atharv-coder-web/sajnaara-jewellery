const { test, expect } = require("@playwright/test");

test("shopping assistant opens and searches only the live catalogue", async ({ page }) => {
  await page.goto("/index.html");
  const catalogue = await page.evaluate(async () => {
    await window.Sajnaara.productsReady;
    return (window.Sajnaara.products || []).filter(p => p.category === "earrings" && Number(p.price) <= 700).sort((a,b) => Number(a.price)-Number(b.price)).slice(0,4).map(p => p.name);
  });
  const launcher = page.getByRole("button", { name: /open sajnaara shopping assistant/i });
  await expect(launcher).toBeVisible();
  await launcher.click();
  await expect(page.getByRole("dialog", { name: /sajnaara assistant/i })).toBeVisible();
  await expect(page.locator("#sj-chat-messages")).toContainText(/automated, rule-based/i);
  await page.locator("#sj-chat-input").fill("show earrings under 700");
  await page.locator("#sj-chat-form button[type=submit]").click();
  if (catalogue.length) {
    await expect(page.locator(".sj-chat-product-name")).toHaveCount(catalogue.length);
    await expect(page.locator("#sj-chat-messages")).toContainText(catalogue[0]);
  } else {
    await expect(page.locator("#sj-chat-messages")).toContainText(/couldn't find matching pieces/i);
  }
});

test("assistant explains preview mode and does not claim confirmed stock", async ({ page }) => {
  await page.goto("/index.html");
  await page.getByRole("button", { name: /open sajnaara shopping assistant/i }).click();
  await page.locator("#sj-chat-input").fill("show bangles");
  await page.locator("#sj-chat-form button[type=submit]").click();
  await expect(page.locator("#sj-chat-messages")).toContainText(/sample listings/i);
});

test("assistant policy answers match published returns policy", async ({ page }) => {
  await page.goto("/policies.html");
  await page.getByRole("button", { name: /open sajnaara shopping assistant/i }).click();
  await page.locator("#sj-chat-input").fill("what is your return policy");
  await page.locator("#sj-chat-form button[type=submit]").click();
  await expect(page.locator("#sj-chat-messages")).toContainText(/damaged or differs from what was confirmed/i);
});

test("assistant can be closed with Escape", async ({ page }) => {
  await page.goto("/index.html");
  await page.getByRole("button", { name: /open sajnaara shopping assistant/i }).click();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog", { name: /sajnaara assistant/i })).toBeHidden();
});
test("assistant understands Hindi-script category and budget queries", async ({ page }) => {
  await page.goto("/index.html");
  const catalogue = await page.evaluate(async () => {
    await window.Sajnaara.productsReady;
    return (window.Sajnaara.products || []).filter(p => p.category === "earrings" && Number(p.price) <= 700).map(p => p.name);
  });
  await page.getByRole("button", { name: /open sajnaara shopping assistant/i }).click();
  await page.locator("#sj-chat-input").fill("700 रुपये के अंदर झुमके दिखाओ");
  await page.locator("#sj-chat-form button[type=submit]").click();
  if (catalogue.length) await expect(page.locator("#sj-chat-messages")).toContainText(catalogue[0]);
  else await expect(page.locator("#sj-chat-messages")).toContainText(/couldn't find matching pieces/i);
  await expect(page.locator("#sj-chat-messages")).not.toContainText(/not matching sample text/i);
});
