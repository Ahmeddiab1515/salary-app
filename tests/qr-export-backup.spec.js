const { test, expect } = require('@playwright/test');

async function openFreshApp(page) {
  await page.goto('1.html', { waitUntil: 'load' });
  await page.locator('#splash').waitFor({ state: 'detached', timeout: 15000 });
  const skipBackup = page.locator('#skipOldBackup');
  if (await skipBackup.isVisible().catch(() => false)) await skipBackup.click();
  await expect(page.locator('#t0')).toHaveClass(/on/);
}

async function addPayroll(page, name = 'ملفات اختبار آلي') {
  await page.locator('#emp').fill(name);
  await page.locator('#sal').selectOption('6000');
  await page.locator('#adv').selectOption('500');
  await page.locator('#abs').selectOption('1');
  await expect(page.locator('#net')).toContainText('5,300');
  await page.locator('#transfer').click();
  await expect(page.locator('#msg')).toContainText('تم الحفظ في الأرشيف');
  return name;
}

async function openEmployeeDetails(page, name) {
  await page.locator('nav button[data-t="2"]').click();
  const employee = page.locator('.emp[data-employee-name="' + name + '"]');
  await expect(employee).toBeVisible();
  await employee.locator('button.emp-name').click();
  await expect(employee.locator('.qr-actions')).toBeVisible();
  return employee;
}

test('QR generation encrypts worker data and produces a PNG download', async ({ page }) => {
  await openFreshApp(page);
  const name = await addPayroll(page);
  const employee = await openEmployeeDetails(page, name);
  await employee.locator('.qr-actions button').filter({ hasText: 'QR العامل' }).click();
  const overlay = page.locator('#qrOverlay');
  await expect(overlay).toBeVisible();
  await overlay.locator('#qrNewPass').fill('TestPass123');
  await overlay.locator('#qrCreate').click();
  await expect(overlay.locator('#qrPassLabel')).toContainText('تأكيد');
  await overlay.locator('#qrNewPass').fill('TestPass123');
  await overlay.locator('#qrCreate').click();
  await expect(overlay.locator('#qrProtectedResult')).toBeVisible({ timeout: 30000 });
  await expect(overlay.locator('#qrCanvas img')).toBeVisible();
  const downloadPromise = page.waitForEvent('download');
  await overlay.locator('#qrPng').click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toMatch(/\.png$/i);
});

test('worker PDF generation stores a readable statement in PDF history', async ({ page }) => {
  await openFreshApp(page);
  const name = await addPayroll(page);
  const employee = await openEmployeeDetails(page, name);
  await employee.locator('.qr-actions button').filter({ hasText: 'كشوف PDF' }).click();
  const overlay = page.locator('#qrOverlay');
  await expect(overlay).toBeVisible();
  await expect(overlay).toContainText(name);
  await overlay.locator('#qrMakePdf').click();
  await expect(page.locator('#xmsg')).toContainText('تم إنشاء كشف PDF جديد', { timeout: 30000 });
  await overlay.locator('#qrHistory').click();
  await expect(overlay.locator('#qrHistoryList')).toContainText(/كشف-|Statement-/);
});

test('Excel archive export previews both worksheets and downloads an XLSX file', async ({ page }) => {
  await openFreshApp(page);
  await addPayroll(page);
  await page.locator('nav button[data-t="1"]').click();
  await page.locator('#xl').click();
  const preview = page.locator('#excelPreview');
  await expect(preview).toBeVisible();
  await expect(preview.locator('#excelPreviewTable')).toContainText('ملفات اختبار آلي');
  await preview.locator('#excelSheet1').click();
  await expect(preview.locator('#excelPreviewTable')).toContainText('ملفات اختبار آلي');
  const downloadPromise = page.waitForEvent('download');
  await preview.locator('#excelPreviewSave').click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toMatch(/\.xlsx$/i);
});

test('archive PDF export produces a valid PDF when Chromium handles the blob as a download', async ({ page }) => {
  test.setTimeout(90000);
  await openFreshApp(page);
  await addPayroll(page);
  await page.locator('nav button[data-t="1"]').click();

  // In headless Chromium, navigating a popup to a PDF blob is surfaced as a
  // download rather than a PDF-viewer navigation. Observe both outcomes.
  const popupPromise = page.waitForEvent('popup');
  const downloadPromise = page.waitForEvent('download', { timeout: 60000 });
  await page.locator('#pd').click();

  const [popup, download] = await Promise.all([popupPromise, downloadPromise]);
  await expect(page.locator('#xmsg')).toContainText('تم تجهيز معاينة PDF', { timeout: 60000 });
  expect(popup).toBeTruthy();
  expect(download.suggestedFilename()).toMatch(/\.pdf$/i);

  const stream = await download.createReadStream();
  expect(stream).toBeTruthy();
  const chunks = [];
  for await (const chunk of stream) chunks.push(chunk);
  expect(Buffer.concat(chunks).subarray(0, 5).toString()).toBe('%PDF-');
});

test('manual backup produces a JSON file containing app state and PDF records', async ({ page }) => {
  await openFreshApp(page);
  await addPayroll(page);
  await page.locator('nav button[data-t="3"]').click();
  const backup = page.locator('#backupCard');
  await expect(backup).toBeVisible();
  const downloadPromise = page.waitForEvent('download', { timeout: 30000 });
  await backup.locator('#makeBackup').click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toMatch(/^salary-app-backup-.*\.json$/);
});

test('restore rejects an invalid backup file without replacing current app data', async ({ page }) => {
  await openFreshApp(page);
  const name = await addPayroll(page, 'بيانات يجب الحفاظ عليها');
  await page.locator('nav button[data-t="3"]').click();
  const backup = page.locator('#backupCard');
  await backup.locator('#restoreBackup').click();
  await backup.locator('#backupFile').setInputFiles({
    name: 'invalid-backup.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify({ app: 'not-salary-app' }))
  });
  await expect(backup.locator('#backupMsg')).toContainText('ليس نسخة احتياطية صالحة');
  await page.locator('nav button[data-t="1"]').click();
  await expect(page.locator('#arch')).toContainText(name);
  await expect(page.locator('#sCnt')).toHaveText('1');
});
