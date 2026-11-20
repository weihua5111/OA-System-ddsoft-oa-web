import { chromium } from 'playwright';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const BASE = 'http://localhost:9527';
// 截图落到系统临时目录，跨平台通用，也不会把图片写进仓库
const SHOT = join(tmpdir(), 'ap-affair-progress-check.png');
const browser = await chromium.launch({ headless: true });
const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const page = await context.newPage();
const pageErrors = [];
page.on('pageerror', e => pageErrors.push(String(e)));

try {
  await page.goto(`${BASE}/affair-progress`, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForSelector('form', { timeout: 30000 });
  const checkbox = page.locator('.n-checkbox').first();
  if (await checkbox.count()) await checkbox.click();
  await page.locator('button.n-button--primary-type').first().click();
  await page.waitForURL(u => !u.pathname.startsWith('/login'), { timeout: 60000 });

  await page.goto(`${BASE}/affair-progress`, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForSelector('.ap-affair-item, .ap-affair-empty', { timeout: 60000 });
  await page.waitForTimeout(1200);

  const text = (await page.locator('body').textContent()) ?? '';
  console.log('URL', page.url());
  console.log('ITEM_COUNT', await page.locator('.ap-affair-item').count());
  console.log('PERCENT_NUMBERS', JSON.stringify(text.match(/\d+%/g) || []));
  console.log('PROGRESS_TRACK_COUNT', await page.locator('.ap-affair-progress-track').count());
  console.log('STEP_LABEL_COUNT', await page.locator('.ap-affair-step').count());
  console.log('HAS_OLD_FAKE_NO', text.includes('DJ202608150001'));
  console.log('STATS', JSON.stringify(await page.locator('.ap-affair-stat').allInnerTexts()));
  console.log('ITEM0', (await page.locator('.ap-affair-item').first().innerText()).replace(/\n/g, ' | '));
  console.log('ITEM1', (await page.locator('.ap-affair-item').last().innerText()).replace(/\n/g, ' | '));
  console.log('PAGE_ERRORS', JSON.stringify(pageErrors.slice(0, 3)));
  await page.screenshot({ path: SHOT, fullPage: true });
  console.log('SHOT', SHOT);
} catch (err) {
  console.log('SHOT_FAILED', String(err).slice(0, 300));
  console.log('URL', page.url());
} finally {
  await browser.close();
}
