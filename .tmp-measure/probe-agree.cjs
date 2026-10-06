const { chromium } = require('playwright-core');
(async () => {
  const b = await chromium.launch({ headless: true });
  const p = await b.newPage();
  await p.goto('http://localhost:9527/login', { waitUntil: 'networkidle', timeout: 60000 });
  await p.waitForTimeout(1500);
  const cands = await p.evaluate(() => {
    const out = [];
    document.querySelectorAll('*').forEach(el => {
      const t = (el.textContent || '').trim();
      if (t.includes('我已阅读并同意') && el.children.length < 12) {
        out.push({ tag: el.tagName, cls: el.className.toString().slice(0, 90), txt: t.slice(0, 30) });
      }
    });
    return out;
  });
  console.log(JSON.stringify(cands, null, 1).slice(0, 2000));
  const ncb = await p.$$eval('.n-checkbox', els => els.map(e => ({ cls: e.className, html: e.outerHTML.slice(0, 200) })));
  console.log('n-checkbox:', JSON.stringify(ncb, null, 1).slice(0, 1200));
  await b.close();
})();
