/**
 * A2 第二轮深度审计回归（2026-11-12）。
 *
 * 覆盖本轮修复的 P0/P1：
 *   A 保存串行 + 只补存最后一次字节（P0-1）
 *   B 并发 401 共享一次 refresh（P1-1）
 *   C 409 业务码 / 字符串码归一化（P1-3、P1-4 的提示链）
 *   D 运行时编辑令牌过期（P1-2）
 *   E PUT 不回 versionNum 时回取 meta（P1-5）
 *   F 刷盘消息来源校验（P1-7）
 *   G meta.unlocked 同步内核（P0-2）
 *
 * 覆盖「行业顶尖三项」与收尾复核：
 *   H 权限未知态 fail-closed + 自愈
 *   I 409 瞬时版本锁安全重放 / 真冲突交回用户
 *   J 断网 → IndexedDB 离线队列 → 下次打开自动补交 → 清空
 *   K 十段耗时埋点 + 宿主收到 oa-office:metrics
 *   L 入队判据统一：网络/网关 5xx 入队，业务 4xx 不入队
 *
 * 所有 PUT / POST /values 一律被 route 拦截，探针不会写真实文档字节或表单值。
 * 运行：cd /d/dev/oa-web && node .work/a2-deep-audit.mjs
 */
import { chromium } from 'playwright';
import fs from 'node:fs';

const BASE = 'http://localhost:9527';
const FILE_ID = process.env.FILE_ID || '209';
const storageState = fs.existsSync('.work/auth.json')
  ? JSON.parse(fs.readFileSync('.work/auth.json', 'utf8')) : undefined;
const browser = await chromium.launch();
const results = [];

function check(name, ok, detail) {
  results.push({ name, ok: !!ok });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ' :: ' + detail : ''}`);
}

async function setup(extra) {
  const ctx = await browser.newContext({ storageState, viewport: { width: 1280, height: 800 } });
  const page = await ctx.newPage();
  const errors = [];
  const calls = [];
  page.on('pageerror', e => errors.push(String(e).slice(0, 180)));
  page.on('request', r => {
    const u = r.url();
    if (/\/dev-api\/fe\/file\/office\//.test(u) || /\/dev-api\/auth\/refresh/.test(u)) {
      calls.push({ method: r.method(), url: u.split('/dev-api/')[1], headers: r.headers() });
    }
  });

  // flags 由用例在 Node 侧改，route handler 在 Node 进程里读它 —— 用例可在运行中
  // 切换「权限失败→恢复」「断网→恢复」「409→成功」而不必重建 context。
  const flags = {
    permFail: !!extra?.permFail,
    putAbort: !!extra?.putAbort,
    valuesSeqIndex: 0
  };
  await page.route('**/dev-api/fe/file/office/mini/document/*', route => {
    if (route.request().method() !== 'PUT') return route.continue();
    if (flags.putAbort) return route.abort('failed');
    // L 组用真 HTTP 5xx + 非 JSON body 模拟网关短暂不可用，而不是业务 code=5xx
    const status = extra?.putStatus ?? 200;
    return route.fulfill({
      status, contentType: status >= 500 ? 'text/plain' : 'application/json',
      body: status >= 500
        ? 'Bad Gateway'
        : JSON.stringify(extra?.putBody ?? { code: 200, data: { versionNum: 99001 } })
    });
  });
  await page.route('**/dev-api/fe/file/office/quire/*/values', route => {
    if (route.request().method() !== 'POST') return route.continue();
    const seq = extra?.valuesSeq;
    const body = seq
      ? seq[Math.min(flags.valuesSeqIndex++, seq.length - 1)]
      : (extra?.valuesBody ?? { code: 200, data: { saved: true, rowCount: 0, rejected: [] } });
    const status = extra?.valuesStatus ?? 200;
    return route.fulfill({
      status, contentType: status >= 500 ? 'text/plain' : 'application/json',
      body: status >= 500 ? 'Bad Gateway' : JSON.stringify(body)
    });
  });
  if (extra?.metaBody) {
    await page.route('**/dev-api/fe/file/office/quire/*/meta', route => {
      if (route.request().method() !== 'GET') return route.continue();
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(extra.metaBody) });
    });
  }
  await page.route('**/field-permissions*', route => {
    if (route.request().method() !== 'GET') return route.continue();
    if (!flags.permFail) return route.continue();
    return route.fulfill({
      status: 200, contentType: 'application/json',
      body: JSON.stringify({ code: 500, data: null, msg: 'forced permission failure' })
    });
  });
  if (extra?.init) await page.addInitScript(extra.init);

  await page.goto(`${BASE}/login`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(2000);
  if (await page.locator('input[type="password"]').count()) {
    await page.fill('input[type="text"]', 'admin');
    await page.fill('input[type="password"]', process.env.TEST_ADMIN_PASSWORD || '');
    await page.keyboard.press('Enter');
    await page.waitForTimeout(4500);
  }
  const token = await page.evaluate(async () => {
    const r = await fetch('/dev-api/auth/refresh', { method: 'POST', credentials: 'include' });
    const b = await r.json().catch(() => null);
    return (b && b.data && b.data.access_token) || '';
  });
  return { ctx, page, token, errors, calls, flags };
}

async function openFrame(page, token, opts = {}) {
  await page.evaluate(async ({ token, FILE_ID, opts }) => {
    window.__msgs = [];
    window.addEventListener('message', e => {
      const d = e.data || {};
      if (d.type && d.type.startsWith('oa-office:')) window.__msgs.push(d);
    });
    if (opts.session) {
      for (const k of Object.keys(opts.session)) sessionStorage.setItem(k, String(opts.session[k]));
    }
    const f = document.createElement('iframe');
    f.id = 'oaq-main';
    f.style.cssText = 'width:1100px;height:760px';
    f.src = `/oa-office/quire/?embedded=1&fileId=${FILE_ID}&type=docx&mode=${opts.mode || 'fill'}&stepId=_doc&apiBase=/dev-api&token=${encodeURIComponent(token)}`;
    document.body.appendChild(f);
  }, { token, FILE_ID, opts });
  for (let i = 0; i < 90; i++) {
    await page.waitForTimeout(400);
    if (await page.evaluate(() => (window.__msgs || []).some(m => m.type === 'oa-office:ready'))) return true;
  }
  console.log('[diag] openFrame 超时，msgs =',
    JSON.stringify(await page.evaluate(() => window.__msgs || [])).slice(0, 900));
  const st = await frameEval(page, () => ({
    hasBridge: !!window.OaBridge,
    metrics: window.OaBridge && window.OaBridge.getMetrics
      ? window.OaBridge.getMetrics().map(m => m.name + ':' + m.ms) : null
  })).catch(e => ({ err: String(e).slice(0, 200) }));
  console.log('[diag] iframe 状态 =', JSON.stringify(st));
  return false;
}

// 同一 context 内重建 iframe：IndexedDB 按 origin 共享，可验证跨 iframe 的离线补交
async function reloadFrame(page, token) {
  await page.evaluate(({ token, FILE_ID }) => {
    window.__msgs = [];
    const old = document.getElementById('oaq-main');
    if (old) old.remove();
    const f = document.createElement('iframe');
    f.id = 'oaq-main';
    f.style.cssText = 'width:1100px;height:760px';
    f.src = `/oa-office/quire/?embedded=1&fileId=${FILE_ID}&type=docx&mode=fill&stepId=_doc&apiBase=/dev-api&token=${encodeURIComponent(token)}&_r=${Date.now()}`;
    document.body.appendChild(f);
  }, { token, FILE_ID });
  for (let i = 0; i < 90; i++) {
    await page.waitForTimeout(400);
    if (await page.evaluate(() => (window.__msgs || []).some(m => m.type === 'oa-office:ready'))) return true;
  }
  return false;
}

const frameEval = (page, fn, arg) => page.frameLocator('#oaq-main').locator('body').evaluate(fn, arg);
const msgs = page => page.evaluate(() => window.__msgs || []);
const hasMsg = (list, type, test) => list.find(m => m.type === 'oa-office:' + type && (!test || test(m)));

async function requestSave(page, id) {
  await page.evaluate(id => document.getElementById('oaq-main').contentWindow.postMessage(
    { type: 'oa-office:request-save', requestId: id }, location.origin), id);
  for (let i = 0; i < 40; i++) {
    await page.waitForTimeout(400);
    const list = await msgs(page);
    if (hasMsg(list, 'save-result', m => m.requestId === id)) break;
  }
  return msgs(page);
}

// ---------- A：并发保存不能吞掉后续修改 ----------
{
  const { ctx, page, token, errors } = await setup({});
  const ready = await openFrame(page, token);
  await frameEval(page, () => {
    window.__putBodies = [];
    const orig = window.fetch;
    window.fetch = function (url, init) {
      if (init && init.method === 'PUT' && String(url).includes('/mini/document/') && init.body && init.body.text) {
        init.body.text().then(t => window.__putBodies.push(t));
      }
      return orig.apply(this, arguments);
    };
    window.__saveCalls = [
      window.L.saveFile('probe.docx', new Blob(['AAA'], { type: 'application/octet-stream' })),
      window.L.saveFile('probe.docx', new Blob(['BBB'], { type: 'application/octet-stream' }))
    ];
    return true;
  });
  let bodies = [];
  for (let i = 0; i < 30; i++) {
    await page.waitForTimeout(400);
    bodies = await frameEval(page, () => window.__putBodies);
    if (bodies.length >= 2) break;
  }
  check('A 连续两次保存产生两次 PUT（第二次修改不丢）', bodies.length === 2, JSON.stringify(bodies));
  check('A 补存的是最后一次字节 BBB', bodies.includes('BBB'), JSON.stringify(bodies));
  check('A 首次与补存串行（无并发覆盖）', bodies[0] === 'AAA' && bodies[1] === 'BBB', JSON.stringify(bodies));
  check('A 无页面异常', errors.length === 0, errors.join(' | '));
  check('A iframe 就绪', ready);
  await ctx.close();
}

// ---------- B：并发 401 只换发一次 refresh ----------
{
  const init = () => {
    if (!location.search.includes('embedded=1')) return;
    const orig = window.fetch;
    window.__audit = { refreshCount: 0, forced401: 0 };
    window.fetch = function (url) {
      const u = String(url);
      if (u.includes('/auth/refresh')) {
        window.__audit.refreshCount++;
        return orig.apply(this, arguments);
      }
      // 只打并行的那一波（权限 + 文档）。/meta 是 boot 的第一步、串行在前面，
      // 把它也打成 401 会变成"两波独立过期"，refresh 调用 2 次本来就是对的
      const isSerialMeta = /\/quire\/\d+\/meta(\?|$)/.test(u);
      if (!isSerialMeta && u.includes('/dev-api/fe/file/office/') && window.__audit.forced401 < 2) {
        window.__audit.forced401++;
        return Promise.resolve(new Response('{"code":401,"msg":"forced"}', {
          status: 401, headers: { 'Content-Type': 'application/json' }
        }));
      }
      return orig.apply(this, arguments);
    };
  };
  const { ctx, page, token, errors } = await setup({ init });
  const ready = await openFrame(page, token);
  const audit = await frameEval(page, () => window.__audit).catch(() => null);
  check('B 两个并行业务请求被强制 401', audit && audit.forced401 === 2, JSON.stringify(audit));
  check('B refresh 只调用一次（单飞）', audit && audit.refreshCount === 1, JSON.stringify(audit));
  check('B 重放后仍能就绪', ready);
  check('B 无页面异常', errors.length === 0, errors.join(' | '));
  await ctx.close();
}

// ---------- C：409 业务码 + 字符串码归一化 ----------
for (const [label, code] of [['number 409', 409], ['string "409"', '409']]) {
  const { ctx, page, token, errors } = await setup({
    valuesBody: { code, data: null, msg: '文档已被他人修改' }
  });
  const ready = await openFrame(page, token);
  await page.evaluate(() => document.getElementById('oaq-main').contentWindow.postMessage(
    { type: 'oa-office:request-save', requestId: 'audit-c' }, location.origin));
  let list = [];
  for (let i = 0; i < 30; i++) {
    await page.waitForTimeout(400);
    list = await msgs(page);
    if (hasMsg(list, 'save-result')) break;
  }
  const notice = hasMsg(list, 'notice', m => /文档已被他人修改/.test(m.message || ''));
  const result = hasMsg(list, 'save-result');
  check(`C ${label} 命中 409 提示（codeOf 归一化）`, !!notice,
    notice ? notice.message : JSON.stringify(list.map(m => m.type)));
  check(`C ${label} 刷盘返回 ok:false`, result && result.ok === false, JSON.stringify(result));
  check(`C ${label} 无页面异常`, errors.length === 0, errors.join(' | '));
  check(`C ${label} iframe 就绪`, ready);
  await ctx.close();
}

// ---------- D：运行时令牌过期 ----------
{
  // 必须晚于 iframe 启动完成，否则会被 boot() 的"启动期清理"接住，
  // 那条路径按设计不弹提示；这里要测的是运行中到期
  const exp = Date.now() + 20000;
  const { ctx, page, token, calls, errors } = await setup({});
  const ready = await openFrame(page, token, {
    session: { [`oaq_edit_token_${FILE_ID}`]: 'stale-token-for-audit', [`oaq_edit_exp_${FILE_ID}`]: exp }
  });
  check('D iframe 就绪', ready);
  const bootMeta = calls.filter(c => c.method === 'GET' && /\/meta$/.test(c.url));
  check('D 启动期令牌有效（确认测的是运行时过期）', bootMeta.some(c => c.headers['x-edit-token']),
    `meta GET=${bootMeta.length} carried=${bootMeta.filter(c => c.headers['x-edit-token']).length}`);
  await page.waitForTimeout(21000);
  calls.length = 0;
  await frameEval(page, () => window.OaBridge.reloadPermissions());
  await page.waitForTimeout(900);
  const list = await msgs(page);
  const permCalls = calls.filter(c => /field-permissions/.test(c.url));
  const carried = permCalls.filter(c => c.headers['x-edit-token']);
  const expiredNotice = hasMsg(list, 'notice', m => /编辑授权已过期/.test(m.message || ''));
  check('D 过期后不再携带 X-Edit-Token', permCalls.length > 0 && carried.length === 0,
    `perm=${permCalls.length} carried=${carried.length}`);
  check('D 给出一次过期提示', !!expiredNotice,
    expiredNotice ? expiredNotice.message : JSON.stringify(list.map(m => m.type)));
  const st = await frameEval(page, () => ({ unlocked: window.OaBridge.unlocked,
    kernel: !!(window.L.oaForm && window.L.oaForm.isUnlocked && window.L.oaForm.isUnlocked()) }));
  check('D 桥接层与内核解锁态都已归零', st.unlocked === false && st.kernel === false, JSON.stringify(st));
  check('D 无页面异常', errors.length === 0, errors.join(' | '));
  await ctx.close();
}

// ---------- E：PUT 不回 versionNum 时回取 meta ----------
{
  const { ctx, page, token, calls, errors } = await setup({ putBody: { code: 200, data: null, msg: 'ok' } });
  const ready = await openFrame(page, token);
  calls.length = 0;
  await page.evaluate(() => document.getElementById('oaq-main').contentWindow.postMessage(
    { type: 'oa-office:request-save', requestId: 'audit-e' }, location.origin));
  for (let i = 0; i < 30; i++) {
    await page.waitForTimeout(400);
    if ((await msgs(page)).some(m => m.type === 'oa-office:save-result')) break;
  }
  const metaGets = calls.filter(c => c.method === 'GET' && /\/meta$/.test(c.url));
  const result = hasMsg(await msgs(page), 'save-result');
  check('E PUT 无版本号时补取 /meta', metaGets.length >= 1, `meta GET=${metaGets.length}`);
  check('E 刷盘仍成功', result && result.ok === true, JSON.stringify(result));
  check('E 无页面异常', errors.length === 0, errors.join(' | '));
  check('E iframe 就绪', ready);
  await ctx.close();
}

// ---------- F：刷盘消息来源校验 ----------
{
  const { ctx, page, token, errors } = await setup({});
  const ready = await openFrame(page, token);
  // 第三方 iframe 借 parent.document 拿到目标 window 发消息：source 不是宿主本人
  await page.evaluate(() => {
    const other = document.createElement('iframe');
    other.id = 'oaq-evil';
    other.srcdoc = `<script>parent.document.getElementById('oaq-main').contentWindow.postMessage(
      {type:'oa-office:request-save',requestId:'evil'}, parent.location.origin);<\/script>`;
    document.body.appendChild(other);
  });
  await page.waitForTimeout(2500);
  const afterEvil = await msgs(page);
  check('F 非宿主窗口的刷盘请求被拦截', !hasMsg(afterEvil, 'save-result', m => m.requestId === 'evil'),
    JSON.stringify(afterEvil.map(m => `${m.type}/${m.requestId || ''}`)));
  // 对照：宿主本人发的一次必须正常完成
  await page.evaluate(() => document.getElementById('oaq-main').contentWindow.postMessage(
    { type: 'oa-office:request-save', requestId: 'good' }, location.origin));
  let list = [];
  for (let i = 0; i < 30; i++) {
    await page.waitForTimeout(400);
    list = await msgs(page);
    if (hasMsg(list, 'save-result', m => m.requestId === 'good')) break;
  }
  const good = hasMsg(list, 'save-result', m => m.requestId === 'good');
  check('F 宿主本人刷盘正常完成', good && good.ok === true, JSON.stringify(good));
  check('F iframe 就绪', ready);
  check('F 无页面异常', errors.length === 0, errors.join(' | '));
  await ctx.close();
}

// ---------- G：meta.unlocked 同步内核 ----------
{
  const metaBody = {
    code: 200, msg: 'ok',
    data: { fileId: FILE_ID, fileName: 'probe.docx', versionNum: '18', protected: true,
      protectKind: 'forms', hasPassword: true, unlocked: true }
  };
  const { ctx, page, token, errors } = await setup({ metaBody });
  const ready = await openFrame(page, token, {
    session: { [`oaq_edit_token_${FILE_ID}`]: 'valid-token-for-audit',
      [`oaq_edit_exp_${FILE_ID}`]: Date.now() + 600000 }
  });
  const st = await frameEval(page, () => ({
    bridge: window.OaBridge.unlocked,
    kernel: !!(window.L.oaForm && window.L.oaForm.isUnlocked && window.L.oaForm.isUnlocked()),
    bar: (document.getElementById('oaq-modebar') || {}).textContent || ''
  }));
  check('G 桥接层认定已解锁', st.bridge === true, JSON.stringify(st));
  check('G 内核 state.unlocked 同步为 true', st.kernel === true, JSON.stringify(st));
  check('G 模式条切到编辑态', /退出编辑模式/.test(st.bar), st.bar);
  check('G iframe 就绪', ready);
  check('G 无页面异常', errors.length === 0, errors.join(' | '));
  await ctx.close();
}

// ---------- H：权限读取失败改为 fail-closed ----------
{
  const { ctx, page, token, errors, flags } = await setup({ permFail: true });
  const ready = await openFrame(page, token);
  const locked = await frameEval(page, () => ({
    locked: window.OaBridge.permissionsLocked,
    disabled: document.querySelectorAll('.oa-cc[data-cid].is-disabled').length,
    total: document.querySelectorAll('.oa-cc[data-cid]').length
  }));
  check('H 权限读取失败 → 未知态锁定', locked.locked === true, JSON.stringify(locked));
  check('H 所有已知组件锁为只读', locked.total > 0 && locked.disabled === locked.total, JSON.stringify(locked));
  const list = await msgs(page);
  check('H 给出锁定提示', !!hasMsg(list, 'notice', m => /字段权限读取失败/.test(m.message || '')),
    JSON.stringify(list.filter(m => m.type === 'oa-office:notice').map(m => m.message)));
  // 接口恢复后应能自愈，而不是一直锁死
  flags.permFail = false;
  await frameEval(page, () => window.OaBridge.reloadPermissions());
  const recovered = await frameEval(page, () => ({
    locked: window.OaBridge.permissionsLocked,
    disabled: document.querySelectorAll('.oa-cc[data-cid].is-disabled').length
  }));
  check('H 接口恢复后自动解锁', recovered.locked === false && recovered.disabled === 0, JSON.stringify(recovered));
  check('H iframe 就绪', ready);
  check('H 无页面异常', errors.length === 0, errors.join(' | '));
  await ctx.close();
}

// ---------- I：409 冲突——瞬时版本锁重放，真冲突交回用户 ----------
for (const [label, metaVersion, expectReplay] of [
  ['瞬时版本锁', '99001', true],
  ['真冲突', '99002', false]
]) {
  const metaBody = { code: 200, msg: 'ok', data: {
    fileId: FILE_ID, fileName: 'probe.docx', versionNum: metaVersion,
    protected: true, protectKind: 'forms', hasPassword: false, unlocked: false
  }};
  const { ctx, page, token, calls, errors } = await setup({
    metaBody,
    putBody: { code: 200, data: { versionNum: 99001 }, msg: 'ok' },
    valuesSeq: [
      { code: 409, data: null, msg: '文档已被他人修改' },
      { code: 200, data: { saved: true, rowCount: 0, rejected: [] }, msg: 'ok' }
    ]
  });
  const ready = await openFrame(page, token);
  calls.length = 0;
  const list = await requestSave(page, 'audit-i');
  const posts = calls.filter(c => c.method === 'POST' && /\/values$/.test(c.url));
  const result = hasMsg(list, 'save-result', m => m.requestId === 'audit-i');
  check(`I ${label} /values 调用次数`, posts.length === (expectReplay ? 2 : 1), `posts=${posts.length}`);
  check(`I ${label} 刷盘结果`, result && result.ok === expectReplay, JSON.stringify(result));
  if (!expectReplay) {
    check('I 真冲突给出明确措辞', !!hasMsg(list, 'notice', m => /正文已保存，但填写值未同步/.test(m.message || '')),
      JSON.stringify(list.filter(m => m.type === 'oa-office:notice').map(m => m.message)));
    const st = await frameEval(page, () => ({ pending: window.OaBridge.hasPendingSave }));
    check('I 真冲突不入队（避免覆盖他人版本）', st.pending === false, JSON.stringify(st));
  }
  check(`I ${label} iframe 就绪`, ready);
  check(`I ${label} 无页面异常`, errors.length === 0, errors.join(' | '));
  await ctx.close();
}

// ---------- J：断网保存 → IndexedDB 离线重放队列 ----------
{
  const { ctx, page, token, calls, errors, flags } = await setup({ putAbort: true });
  const ready = await openFrame(page, token);
  const failedList = await requestSave(page, 'offline');
  const failedResult = hasMsg(failedList, 'save-result', m => m.requestId === 'offline');
  const queued = await frameEval(page, () => ({ pending: window.OaBridge.hasPendingSave }));
  check('J 断网保存返回失败', failedResult && failedResult.ok === false, JSON.stringify(failedResult));
  check('J 失败内容进入离线队列', queued.pending === true, JSON.stringify(queued));
  // 等 IDB 事务落定再销毁 iframe，否则记录可能随 browsing context 一起丢
  await page.waitForTimeout(900);
  flags.putAbort = false;
  calls.length = 0;
  const reloaded = await reloadFrame(page, token);
  let list = [];
  for (let i = 0; i < 30; i++) {
    await page.waitForTimeout(400);
    list = await msgs(page);
    if (hasMsg(list, 'notice', m => /已自动补交/.test(m.message || ''))) break;
  }
  const puts = calls.filter(c => c.method === 'PUT' && /mini\/document/.test(c.url));
  const posts = calls.filter(c => c.method === 'POST' && /\/values$/.test(c.url));
  check('J 下次打开自动补交字节', puts.length >= 1, `puts=${puts.length}`);
  check('J 下次打开自动补交表单值', posts.length >= 1, `posts=${posts.length}`);
  check('J 给出补交提示', !!hasMsg(list, 'notice', m => /已自动补交/.test(m.message || '')),
    JSON.stringify(list.filter(m => m.type === 'oa-office:notice').map(m => m.message)));
  const cleared = await frameEval(page, () => ({ pending: window.OaBridge.hasPendingSave }));
  check('J 补交成功后清空队列', cleared.pending === false, JSON.stringify(cleared));
  check('J 重载后 iframe 就绪', reloaded);
  check('J 无页面异常', errors.length === 0, errors.join(' | '));
  await ctx.close();
}

// ---------- K：前端耗时埋点 ----------
{
  const { ctx, page, token, errors } = await setup({});
  const ready = await openFrame(page, token);
  await requestSave(page, 'metrics');
  const rows = await frameEval(page, () => window.OaBridge.getMetrics());
  const names = Array.from(new Set(rows.map(r => r.name)));
  const expected = ['meta', 'permissions', 'document', 'open', 'boot', 'outbox.replay',
    'save.put', 'save.values', 'save.total', 'host.flush'];
  const missing = expected.filter(n => !names.includes(n));
  check('K 十段耗时埋点齐全', missing.length === 0, `missing=${missing.join(',')} got=${names.join(',')}`);
  check('K 耗时数值有效', rows.length > 0 &&
    rows.every(r => typeof r.ms === 'number' && r.ms >= 0 && !Number.isNaN(r.ms)), `rows=${rows.length}`);
  check('K 环形缓冲上限 40', rows.length <= 40, `rows=${rows.length}`);
  const list = await msgs(page);
  const metricMsgs = list.filter(m => m.type === 'oa-office:metrics');
  check('K 宿主收到 oa-office:metrics', metricMsgs.length > 0, `metrics=${metricMsgs.length}`);
  check('K iframe 就绪', ready);
  check('K 无页面异常', errors.length === 0, errors.join(' | '));
  await ctx.close();
}

// ---------- L：入队判据统一——网络/网关失败留到下次，业务 4xx 不留 ----------
for (const [label, extra, expectPending] of [
  ['PUT 网关 502', { putStatus: 502 }, true],
  ['值同步网关 503', { valuesStatus: 503 }, true],
  ['值同步业务 400', { valuesBody: { code: 400, data: null, msg: '参数不合法' } }, false]
]) {
  const { ctx, page, token, errors } = await setup(extra);
  const ready = await openFrame(page, token);
  const list = await requestSave(page, 'audit-l');
  const result = hasMsg(list, 'save-result', m => m.requestId === 'audit-l');
  const st = await frameEval(page, () => ({ pending: window.OaBridge.hasPendingSave }));
  check(`L ${label} 刷盘返回失败`, result && result.ok === false, JSON.stringify(result));
  check(`L ${label} ${expectPending ? '进入离线队列' : '不入队（重放也不会成功）'}`,
    st.pending === expectPending, JSON.stringify(st));
  check(`L ${label} iframe 就绪`, ready);
  check(`L ${label} 无页面异常`, errors.length === 0, errors.join(' | '));
  await ctx.close();
}

await browser.close();
const failed = results.filter(r => !r.ok);
console.log(`\n==== A2 深度审计：${results.length - failed.length}/${results.length} 通过 ====`);
if (failed.length) {
  console.log('未通过：' + failed.map(r => r.name).join(' / '));
  process.exitCode = 1;
}
