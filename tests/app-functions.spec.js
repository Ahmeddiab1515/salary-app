const { test, expect } = require('@playwright/test');

async function openFreshApp(page) {
  await page.goto('1.html', { waitUntil: 'load' });
  // The app intentionally shows its branded splash screen for about 3.65 seconds.
  await page.locator('#splash').waitFor({ state: 'detached', timeout: 15000 });

  // A clean browser context may show the optional first-run backup prompt.
  const skipBackup = page.locator('#skipOldBackup');
  if (await skipBackup.isVisible().catch(() => false)) {
    await skipBackup.click();
  }
  await expect(page.locator('#t0')).toHaveClass(/on/);
}

test('calculates salary after advance and absence, then saves it to the archive', async ({ page }) => {
  await openFreshApp(page);

  await page.locator('#emp').fill('اختبار آلي');
  await page.locator('#sal').selectOption('6000');
  await page.locator('#adv').selectOption('500');
  await page.locator('#abs').selectOption('1');

  // Default absence deduction is one thirtieth of the basic salary:
  // 6000 - 500 - 200 = 5300.
  await expect(page.locator('#net')).toContainText('5,300');

  await page.locator('#transfer').click();
  await expect(page.locator('#msg')).toContainText('تم الحفظ في الأرشيف');

  await page.locator('nav button[data-t="1"]').click();
  await expect(page.locator('#arch')).toContainText('اختبار آلي');
  await expect(page.locator('#sCnt')).toHaveText('1');
  await expect(page.locator('#sSal')).toHaveText('6000');
  await expect(page.locator('#sAdv')).toHaveText('500');
  await expect(page.locator('#sNet')).toHaveText('5300');
});

test('does not save a payroll record when the employee name is missing', async ({ page }) => {
  await openFreshApp(page);

  await page.locator('#sal').selectOption('6000');
  await page.locator('#transfer').click();

  await expect(page.locator('#msg')).toContainText('اكتب اسم العامل');
  await page.locator('nav button[data-t="1"]').click();
  await expect(page.locator('#sCnt')).toHaveText('0');
  await expect(page.locator('#arch')).toContainText('لا توجد قيود');
});
