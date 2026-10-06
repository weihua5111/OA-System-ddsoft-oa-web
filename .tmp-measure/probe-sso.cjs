const fs = require('fs');
const { chromium } = require('playwright-core');
const TOKEN = fs.readFileSync('.tmp-measure/tokens.txt', 'utf8').split('\n').filter(Boolean)[0];
const USER = encodeURIComponent(JSON.stringify({ userId:'1', username:'admin', name:'admin', roles:['superadmin'], perms:['*:*:*'] }));
(async () => {
  const b = await chromium.launch({ headless: true });
  const ctx = await b.newContext();
  const p = await ctx.newPage();
  p.on('console', m => { const t = m.text(); if (t.includes('SSO')||t.includes('guard')) console.log('CONSOLE:', t.slice(0,160)); });
  const apis = [];
  p.on('response', r => { if (r.url().includes('/dev-api')) apis.push(`${r.status()} ${r.request().method()} ${r.url().replace(/^https?:\/\/[^/]+/,'')}`); });
  await p.goto(`http://localhost:9527/studio/preview/2106539441921155074/2106539441921155076?token=${TOKEN}&user=${USER}`, { waitUntil:'domcontentloaded', timeout:60000 });
  await p.waitForTimeout(8000);
  console.log('落地:', p.url().replace(/^https?:\/\/[^/]+/,''));
  console.log('接口:\n' + apis.join('\n'));
  console.log('文本片段:', (await p.innerText('body')).replace(/\s+/g,' ').slice(0,150));
  await b.close();
})();
