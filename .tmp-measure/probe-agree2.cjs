const { chromium } = require('playwright-core');
(async () => {
  const b = await chromium.launch({ headless: true });
  const p = await b.newPage();
  await p.goto('http://localhost:9527/login', { waitUntil: 'networkidle', timeout: 60000 });
  await p.waitForTimeout(1500);
  const boxes = p.locator('.n-checkbox[role="checkbox"]');
  const n = await boxes.count();
  console.log('n-checkbox 数量:', n);
  for (let i = 0; i < n; i++) {
    const el = boxes.nth(i);
    console.log(i, 'checked=', await el.getAttribute('aria-checked'),
      'visible=', await el.isVisible(),
      'text=', (await el.innerText()).replace(/\s+/g,' ').slice(0,30));
  }
  // 点带「我已阅读」文本的那一个
  const target = p.locator('.n-checkbox[role="checkbox"]', { hasText: '我已阅读' });
  console.log('带文本的匹配数:', await target.count());
  if (await target.count()) {
    await target.first().click();
    await p.waitForTimeout(400);
    console.log('点击后 checked=', await target.first().getAttribute('aria-checked'));
    console.log('按钮 disabled=', await p.locator('button:has-text("继续登录")').isDisabled());
  }
  await b.close();
})();
