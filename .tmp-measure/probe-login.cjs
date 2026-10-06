/**
 * 探测登录页形态：是否要验证码、有哪些输入框、租户/客户端参数从哪来。
 */
const { chromium } = require('playwright-core');

(async () => {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage();
  const apis = [];
  page.on('response', r => {
    if (r.url().includes(':8083') || r.url().includes('/dev-api')) apis.push(`${r.status()} ${r.request().method()} ${r.url()}`);
  });
  await page.goto('http://localhost:9527/login', { waitUntil: 'networkidle', timeout: 60000 }).catch(e => console.log('nav:', e.message));
  await page.waitForTimeout(3000);
  const inputs = await page.$$eval('input', els => els.map(e => ({ type: e.type, name: e.name, ph: e.placeholder })));
  console.log('URL:', page.url());
  console.log('输入框:', JSON.stringify(inputs, null, 1));
  console.log('按钮:', await page.$$eval('button', els => els.map(e => e.innerText.trim()).filter(Boolean)));
  console.log('接口调用:\n' + apis.join('\n'));
  await page.screenshot({ path: '.tmp-measure/login.png', fullPage: true });
  await browser.close();
})();