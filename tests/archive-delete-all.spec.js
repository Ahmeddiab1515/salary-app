const { test, expect } = require('@playwright/test');

async function openFreshApp(page) {
  await page.goto('1.html', { waitUntil: 'load' });
  await page.locator('#splash').waitFor({ state: 'detached', timeout: 15000 });
  const skipBackup = page.locator('#skipOldBackup');
  if (await skipBackup.isVisible().catch(() => false)) await skipBackup.click();
  await expect(page.locator('#t0')).toHaveClass(/on/);
}

async function addPayroll(page, name) {
  await page.locator('#emp').fill(name);
  await page.locator('#sal').selectOption('6000');
  await page.locator('#adv').selectOption('500');
  await page.locator('#abs').selectOption('1');
  await page.locator('#transfer').click();
  await expect(page.locator('#msg')).toContainText(/تم الحفظ في الأرشيف|تمت الإضافة على نفس الاسم/);
}

test('confirming delete-all empties archive but keeps employee directory', async ({ page }) => {
  await openFreshApp(page);
  await addPayroll(page, 'أحمد اختبار');
  await page.locator('nav button[data-t="1"]').click();

  page.once('dialog', async dialog => {
    expect(dialog.type()).toBe('confirm');
    await dialog.accept();
  });
  await page.locator('#deleteArchive').click();

  await expect(page.locator('#sCnt')).toHaveText('0');
  await expect(page.locator('#arch')).toContainText('لا توجد قيود');
  await page.locator('nav button[data-t="2"]').click();
  await expect(page.locator('#elist')).toContainText('أحمد اختبار');
});
