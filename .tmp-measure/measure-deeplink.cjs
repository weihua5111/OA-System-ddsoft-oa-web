/**
 * 冷启动深链时序实测 —— 对应方案文档 6.3 的判据。
 *
 * 冷启动定义：全新浏览器 context，localStorage 无令牌、内存无令牌，
 * 令牌走守卫自带的 SSO 回填（?token=&user=）——这是冷启动下唯一不依赖
 * 账密密码的合法入口，回填成功后令牌进内存，后续 refresh 不再触发。
 *
 * 顺带验两件事：
 *   - 只读预览全程有没有写库请求（5.5 的越权红线，应为 0）
 *   - 预览内容是否真的渲染出来（否则时序数据没有意义）
 */
const fs = require('node:fs');
const { chromium } = require('playwright-core');

const WEB = 'http://localhost:9527';
const PROJECT_ID = '2106539441921155074';
const PAGE_ID = '2106539441921155076';

const TOKEN = fs.readFileSync('.tmp-measure/good-token.txt', 'utf8').trim();
const USER = encodeURIComponent(
  JSON.stringify({ userId: '1', username: 'admin', name: 'admin', roles: ['superadmin'], perms: ['*:*:*'] })
);

const WATCH = [
  { key: 'refresh', re: /\/auth\/refresh/ },
  { key: 'getRoutes', re: /\/system\/menu\/getRoutes/ },
  { key: 'getInfo', re: /\/system\/user\/getInfo/ },
  { key: 'getProject', re: /\/studio\/project\/\d+/ },
  { key: 'previewBundle', re: /preview-bundle/ }
];

(async () => {
  const browser = await chromium.launch({ headless: true });
  const ctx = await browser.newContext();
  const page = await ctx.newPage();

  const t0 = Date.now();
  const log = [];
  const writes = [];
  page.on('request', req => {
    const u = req.url();
    if (!u.includes('/dev-api')) return;
    const hit = WATCH.find(w => w.re.test(u));
    if (hit) log.push({ key: hit.key, ms: Date.now() - t0, url: u.replace(/^https?:\/\/[^/]+/, '') });
    const m = req.method();
    if (m !== 'GET' && !u.includes('/auth/')) writes.push(`${m} ${u.replace(/^https?:\/\/[^/]+/, '')}`);
  });

  const url = `${WEB}/studio/preview/${PROJECT_ID}/${PAGE_ID}?token=${TOKEN}&user=${USER}`;
  await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForTimeout(14000);

  console.log('落地路径:', page.url().replace(/^https?:\/\/[^/]+/, '').slice(0, 80));
  console.log('\n=== 关键请求发起顺序（相对导航起点 ms）===');
  for (const e of log) console.log(`${String(e.ms).padStart(6)}ms  ${e.key.padEnd(14)} ${e.url}`);

  const first = k => log.find(e => e.key === k)?.ms;
  const bundle = first('previewBundle');
  const routes = first('getRoutes');
  console.log('\n=== 判据（6.3：preview-bundle 早于或与 getRoutes 平齐）===');
  if (bundle === undefined) {
    console.log('✗ 未观察到 preview-bundle');
  } else {
    console.log(`preview-bundle @ ${bundle}ms`);
    console.log(`getRoutes      @ ${routes}ms`);
    if (routes !== undefined) {
      const d = bundle - routes;
      console.log(
        `差值 ${d >= 0 ? '+' : ''}${d}ms → ` +
          (d <= 0 ? '✓ 通过：预览数据请求不晚于 getRoutes，两者并行' : '✗ 未通过：仍串行排在 getRoutes 之后')
      );
    } else console.log('→ getRoutes 未出现，无法比对');
  }

  console.log('\n=== 只读预览写库请求（5.5 红线，应为 0）===');
  console.log(writes.length ? writes.join('\n') : '（无）');

  const text = (await page.innerText('body')).replace(/\s+/g, ' ').trim();
  console.log('\n渲染文本长度:', text.length);
  console.log('文本片段:', text.slice(0, 140));
  await page.screenshot({ path: '.tmp-measure/preview.png' });
  await browser.close();
})();