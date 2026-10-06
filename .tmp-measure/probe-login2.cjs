const net = require('node:net');
const { chromium } = require('playwright-core');
function redisGet(key) {
  return new Promise((resolve, reject) => {
    const sock = net.createConnection({ host: '127.0.0.1', port: 6379 });
    const cmds = [['AUTH','1258zaq'],['SELECT','2'],['GET',key]];
    let i = 0, buf = Buffer.alloc(0);
    const t = setTimeout(() => { sock.destroy(); reject(new Error('timeout')); }, 8000);
    const send = () => {
      const [c, ...a] = cmds[i];
      let out = `*${a.length+1}\r\n$${c.length}\r\n${c}\r\n`;
      for (const x of a) out += `$${x.length}\r\n${x}\r\n`;
      sock.write(out);
    };
    sock.on('connect', send);
    sock.on('data', c => {
      buf = Buffer.concat([buf, c]);
      if (!buf.toString('latin1').includes('\r\n')) return;
      if (i < cmds.length - 1) { i++; buf = Buffer.alloc(0); send(); return; }
      clearTimeout(t); sock.end();
      const m = buf.toString('latin1').match(/^\$(\d+)\r\n/);
      if (!m) return resolve('');
      const n = +m[1], st = m[0].length;
      resolve(buf.subarray(st, st+n).toString('latin1').replace(/[^0-9+\-*/=]/g, ''));
    });
    sock.on('error', e => { clearTimeout(t); reject(e); });
  });
}
(async () => {
  const b = await chromium.launch({ headless: true });
  const p = await b.newPage();
  let uuid = null;
  p.on('response', async r => {
    if (r.url().includes('/auth/code')) { try { uuid = (await r.json())?.data?.uuid; } catch {} }
    if (r.url().includes('/auth/login')) console.log('LOGIN RESP:', r.status(), (await r.text()).slice(0, 300));
  });
  await p.goto('http://localhost:9527/login', { waitUntil: 'networkidle', timeout: 60000 });
  await p.waitForTimeout(1500);
  const ans = await redisGet(`global:captcha_codes:${uuid}`);
  console.log('uuid', uuid, '答案', JSON.stringify(ans));
  await p.fill('input[placeholder="请输入用户名"]', 'admin');
  await p.fill('input[placeholder="请输入密码"]', '123456');
  await p.fill('input[placeholder="请输入验证码"]', ans);
  await p.locator('.n-checkbox[role="checkbox"]', { hasText: '我已阅读' }).first().click();
  await p.waitForTimeout(300);
  await p.locator('button:has-text("继续登录")').click();
  await p.waitForTimeout(5000);
  console.log('落地', p.url().replace(/^https?:\/\/[^/]+/, ''));
  console.log('cookies:', (await p.context().cookies()).map(c => c.name).join(', '));
  await b.close();
})();
