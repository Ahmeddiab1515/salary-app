const { test, expect } = require('@playwright/test');

test('published salary app opens without a browser error', async ({ page }) => {
  const pageErrors = [];
  page.on('pageerror', error => pageErrors.push(error.message));

  const response = await page.goto('1.html', { waitUntil: 'domcontentloaded' });

  expect(response, 'The app URL should return a response').not.toBeNull();
  expect(response.status(), 'The app URL should return HTTP 200').toBe(200);
  await expect(page.locator('body')).toBeVisible();
  await expect(page.locator('body')).not.toBeEmpty();

  // Report runtime errors separately; do not interact with or alter app data.
  expect(pageErrors, 'Unexpected uncaught browser errors').toEqual([]);
});
