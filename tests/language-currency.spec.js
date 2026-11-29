const { test, expect } = require('@playwright/test');

async function openFreshApp(page) {
  await page.goto('1.html', { waitUntil: 'load' });
  await page.locator('#splash').waitFor({ state: 'detached', timeout: 15000 });
  const skipBackup = page.locator('#skipOldBackup');
  if (await skipBackup.isVisible().catch(() => false)) await skipBackup.click();
  await expect(page.locator('#t0')).toHaveClass(/on/);
}

async function openLanguageSettings(page) {
  await page.locator('nav button[data-t="3"]').click();
  const panel = page.locator('#langFontPanel');
  if (await panel.isHidden()) await page.locator('#langFontToggle').click();
  await expect(panel).toBeVisible();
}

test('switching to English translates main navigation and archive headings, then Arabic restores RTL', async ({ page }) => {
  await openFreshApp(page);
  await openLanguageSettings(page);
  await page.locator('#lEn').click();

  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(page.locator('html')).toHaveAttribute('dir', 'ltr');
  await expect(page.locator('nav')).toContainText('Entry');
  await expect(page.locator('nav')).toContainText('Archive');
  await expect(page.locator('nav')).toContainText('Employees');
  await expect(page.locator('nav')).toContainText('Settings');

  await page.locator('nav button[data-t="1"]').click();
  await expect(page.locator('#t1')).toContainText('Worker');
  await expect(page.locator('#t1')).toContainText('Base salary');
  await expect(page.locator('#t1')).toContainText('Advance');
  await expect(page.locator('#t1')).toContainText('Absence');
  await expect(page.locator('#t1')).toContainText('Net total');

  await openLanguageSettings(page);
  await page.locator('#lAr').click();
  await expect(page.locator('html')).toHaveAttribute('lang', 'ar');
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  await expect(page.locator('nav')).toContainText('الأرشيف');
  await expect(page.locator('nav')).toContainText('الإعدادات');
});

test('language selection persists after reloading the page', async ({ page }) => {
  await openFreshApp(page);
  await openLanguageSettings(page);
  await page.locator('#lEn').click();
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await page.reload({ waitUntil: 'load' });
  await page.locator('#splash').waitFor({ state: 'detached', timeout: 15000 });
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(page.locator('html')).toHaveAttribute('dir', 'ltr');
  await expect(page.locator('nav')).toContainText('Archive');
});

test('currency can be switched repeatedly without changing numeric salary values or leaving old symbols', async ({ page }) => {
  await openFreshApp(page);
  await page.locator('#emp').fill('Currency test');
  await page.locator('#sal').selectOption('6000');
  await page.locator('#adv').selectOption('500');
  await page.locator('#abs').selectOption('1');
  await expect(page.locator('#net')).toContainText('5,300');

  await page.locator('nav button[data-t="3"]').click();
  const currency = page.locator('#currencySelect');
  await currency.selectOption('USD');
  await expect(page.locator('#net')).toContainText('$');
  await expect(page.locator('#net')).not.toContainText('د.إ');
  await expect(page.locator('#net')).toContainText('5,300');

  await currency.selectOption('EGP');
  await expect(page.locator('#net')).toContainText('ج.م');
  await expect(page.locator('#net')).not.toContainText('$');
  await expect(page.locator('#net')).toContainText('5,300');

  await currency.selectOption('CNY');
  await expect(page.locator('#net')).toContainText('¥');
  await expect(page.locator('#net')).not.toContainText('ج.م');

  await currency.selectOption('AED');
  await expect(page.locator('#net')).toContainText('د.إ');
  await expect(page.locator('#net')).not.toContainText('¥');
  await expect(page.locator('#net')).toContainText('5,300');
});


test('diagnostic: reports remaining Arabic UI text while English is selected', async ({ page }) => {
  await openFreshApp(page);
  await openLanguageSettings(page);
  await page.locator('#lEn').click();
  await page.locator('nav button[data-t="3"]').click();
  const leftovers = await page.evaluate(() => {
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    const found = [];
    while (walker.nextNode()) {
      const node = walker.currentNode;
      const parent = node.parentElement;
      if (!parent || !/[\\u0600-\\u06FF]/.test(node.nodeValue)) continue;
      if (parent.closest('script,style,option,[data-no-translate],.nm,.emp-name,input,textarea,#empPick,#empList')) continue;
      if (parent.closest('#splash')) continue;
      const range = document.createRange();
      range.selectNodeContents(parent);
      if (range.getBoundingClientRect().width === 0 || range.getBoundingClientRect().height === 0) continue;
      found.push(node.nodeValue.trim());
    }
    return [...new Set(found)].filter(Boolean);
  });
  console.log('ENGLISH_MODE_REMAINING_ARABIC_UI_TEXT:', JSON.stringify(leftovers));
  expect(page.locator('html')).toHaveAttribute('lang', 'en');
});
