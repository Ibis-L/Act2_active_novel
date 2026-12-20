import { test, expect } from "@playwright/test";

test("full solo match flow: lobby -> sequential draft -> prologue -> castle court -> vote ceremony", async ({
  page,
}) => {
  await page.goto("/");

  // 1. Lobby: Enter name and start Solo vs AI Rival
  await page.getByPlaceholder("Prince Damian").fill("Prince Damian");
  await page.getByRole("button", { name: /Solo vs AI Rival/i }).click();

  // 2. Round I -> select 3 cards -> Deal Round II -> select 2 cards -> Seal
  await expect(page.getByText(/Round 1 of 2/i)).toBeVisible();
  const r1Buttons = page.locator("button:has-text('Value:')");
  await r1Buttons.nth(0).click();
  await r1Buttons.nth(1).click();
  await r1Buttons.nth(2).click();
  await page.getByRole("button", { name: /Deal Round II Cards/i }).click();

  await expect(page.getByText(/Round 2 of 2/i)).toBeVisible();
  const r2Buttons = page.locator("button:has-text('Value:')");
  await r2Buttons.nth(0).click();
  await r2Buttons.nth(1).click();
  await page.getByRole("button", { name: /Seal 5 Legacy Cards/i }).click();

  // 3. Prologue -> Begin 15-Minute Succession Trial
  await expect(page.getByText(/The King's Throne Room/i)).toBeVisible();
  await page.getByRole("button", { name: /Begin 15-Minute Succession Trial/i }).click();

  // 4. Castle Court 2D Canvas is visible
  await expect(page.locator("canvas")).toBeVisible();

  // 5. Conclude & verify Throne Room Ceremony
  await page.getByRole("button", { name: /Conclude & Vote/i }).click();
  await expect(page.getByText(/Final Succession Verdict/i)).toBeVisible();
});
