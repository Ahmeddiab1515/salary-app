const { test, expect } = require('@playwright/test');

async function openFreshApp(page) {
  await page.goto('1.html', { waitUntil: 'load' });
  await page.locator('#splash').waitFor({ state: 'detached', timeout: 15000 });
  const skipBackup = page.locator('#skipOldBackup');
  if (await skipBackup.isVisible().catch(() => false)) await skipBackup.click();
  await expect(page.locator('#t0')).toHaveClass(/on/);
}

async function addPayroll(page, name, advance = '500') {
  await page.locator('#emp').fill(name);
  await page.locator('#sal').selectOption('6000');
  await page.locator('#adv').selectOption(advance);
  await page.locator('#abs').selectOption('1');
  await page.locator('#transfer').click();
  await expect(page.locator('#msg')).toContainText(/تم الحفظ في الأرشيف|تمت الإضافة على نفس الاسم/);
}

test('archive groups repeated worker entries and updates totals', async ({ page }) => {
  await openFreshApp(page);
  await addPayroll(page, 'أحمد اختبار');
  await addPayroll(page, 'أحمد اختبار');

  await page.locator('nav button[data-t="1"]').click();
  await expect(page.locator('#arch > tr')).toHaveCount(1);
  await expect(page.locator('#sCnt')).toHaveText('2');
  await expect(page.locator('#sAdv')).toHaveText('1000');
  await expect(page.locator('#sNet')).toHaveText('10600');

  await page.locator('#arch button.nm').click();
  await expect(page.locator('#arch tr.sub')).toHaveCount(2);
});

test('archive search filters workers and clearing search restores all results', async ({ page }) => {
  await openFreshApp(page);
  await addPayroll(page, 'أحمد اختبار');
  await addPayroll(page, 'محمد تجربة');

  await page.locator('nav button[data-t="1"]').click();
  await expect(page.locator('#arch > tr')).toHaveCount(2);
  await page.locator('#q').fill('أحمد');
  await expect(page.locator('#arch > tr')).toHaveCount(1);
  await expect(page.locator('#arch')).toContainText('أحمد اختبار');
  await expect(page.locator('#arch')).not.toContainText('محمد تجربة');
  await expect(page.locator('#qn')).toContainText('1');
  await page.locator('#qc').click();
  await expect(page.locator('#arch > tr')).toHaveCount(2);
});

test('archive partial receipt updates received and remaining amounts', async ({ page }) => {
  await openFreshApp(page);
  await addPayroll(page, 'أحمد اختبار');
  await page.locator('nav button[data-t="1"]').click();
  await page.locator('#arch button.nm').click();

  page.once('dialog', async dialog => {
    expect(dialog.type()).toBe('prompt');
    await dialog.accept('1000');
  });
  await page.locator('#arch tr.sub button').filter({ hasText: 'استلام جزء' }).click();
  await expect(page.locator('#sRec')).toHaveText('1000');
  await expect(page.locator('#sPend')).toHaveText('4300');
  await expect(page.locator('#arch')).toContainText('تم استلام جزء');
});

test('archive can delete one entry and cancel the delete-all confirmation safely', async ({ page }) => {
  await openFreshApp(page);
  await addPayroll(page, 'أحمد اختبار');
  await addPayroll(page, 'محمد تجربة');
  await page.locator('nav button[data-t="1"]').click();
  await page.locator('#arch button.nm').first().click();

  await page.locator('#arch tr.sub button').filter({ hasText: 'حذف' }).first().click();
  await expect(page.locator('#sCnt')).toHaveText('1');
  await expect(page.locator('#arch')).not.toContainText('أحمد اختبار');

  page.once('dialog', async dialog => {
    expect(dialog.type()).toBe('confirm');
    await dialog.dismiss();
  });
  await page.locator('#deleteArchive').click();
  await expect(page.locator('#sCnt')).toHaveText('1');
  await expect(page.locator('#arch')).toContainText('محمد تجربة');
});
