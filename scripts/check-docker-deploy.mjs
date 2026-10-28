#!/usr/bin/env node
/**
 * oa-web Docker 部署自检脚本
 *
 * 用法：
 *   node scripts/check-docker-deploy.mjs                          # 默认检查 http://127.0.0.1:8080
 *   node scripts/check-docker-deploy.mjs http://1.2.3.4:8080
 *   node scripts/check-docker-deploy.mjs https://oa.example.com
 *   node scripts/check-docker-deploy.mjs https://127.0.0.1 --insecure   # 自签证书
 *
 * 【--insecure 是干嘛的】
 *   部署在 HTTPS 模式下时，如果证书是自签的（不是受信任 CA 签的），
 *   Node 的 fetch 会因为「无法验证证书链」直接抛错 —— 脚本会误报成「请求失败」。
 *   加 --insecure 跳过证书校验（仅用于本地自测，别对生产地址用）。
 *
 * 检查项（每项打印 PASS / FAIL，最后给总结）：
 *   1. 首页可访问，且返回的是前端页面（含 <div id="app"> 挂载点）
 *   2. 深层路由能回落到 index.html（验证 try_files，缺了会 404）
 *   3. /dev-api/ 已被反代到后端（响应不是 Nginx 的 HTML 404 页面）
 *   4. 带 hash 的静态资源是长缓存，index.html 是不缓存
 *   5. 资源地址是绝对路径（否则深链接下资源全 404）
 *   6. 安全响应头在首页和静态资源上都在
 *   7. gzip_static 命中（构建期预压缩的 .gz 被直接吐出来，没退化成实时压缩）
 *
 * 退出码：0 = 全部通过；1 = 有失败项（可用于 CI 卡点）
 */
import process from 'node:process';

const argv = process.argv.slice(2);
const insecure = argv.includes('--insecure');
if (insecure) {
  // 必须在任何 TLS 连接建立之前设置
  process.env.NODE_TLS_REJECT_UNAUTHORIZED = '0';
}
const positional = argv.filter(a => !a.startsWith('--'));
const baseUrl = (positional[0] || 'http://127.0.0.1:8080').replace(/\/+$/, '');

const results = [];

function record(name, ok, detail) {
  results.push({ name, ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `  —— ${detail}` : ''}`);
}

async function fetchText(path, init) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15000);
  try {
    const res = await fetch(`${baseUrl}${path}`, { redirect: 'manual', signal: controller.signal, ...init });
    const body = await res.text();
    return { res, body };
  } finally {
    clearTimeout(timer);
  }
}

console.log(`自检目标：${baseUrl}${insecure ? '  (已跳过证书校验)' : ''}\n`);

// ① 首页
try {
  const { res, body } = await fetchText('/');
  const isHtml = (res.headers.get('content-type') || '').includes('text/html');
  const hasMount = /id=["']app["']/.test(body);
  record('首页返回前端页面', res.status === 200 && isHtml && hasMount, `status=${res.status} content-type=${res.headers.get('content-type')}`);
} catch (err) {
  record('首页返回前端页面', false, `请求失败：${err.message}`);
}

// ② 深层路由回落（history 模式）
try {
  const { res, body } = await fetchText('/system/user');
  const isHtml = (res.headers.get('content-type') || '').includes('text/html');
  const hasMount = /id=["']app["']/.test(body);
  record('深层路由回落 index.html', res.status === 200 && isHtml && hasMount, `status=${res.status}（若 404 说明 Nginx 缺 try_files）`);
} catch (err) {
  record('深层路由回落 index.html', false, `请求失败：${err.message}`);
}

// ③ API 反代：/dev-api/ 应被转发到后端，而不是 Nginx 自己返回 404 HTML
try {
  const { res, body } = await fetchText('/dev-api/');
  const isHtml = (res.headers.get('content-type') || '').includes('text/html');
  const looksLikeNginx404 = /<html>[\s\S]*<title>404 Not Found/i.test(body) || /nginx/i.test(body.slice(0, 400));
  record('/dev-api/ 已反代到后端', !looksLikeNginx404 && !(res.status === 404 && isHtml), `status=${res.status}（后端返回 401/404/500 都算反代成功）`);
} catch (err) {
  record('/dev-api/ 已反代到后端', false, `请求失败：${err.message}`);
}

// ④ 缓存策略
try {
  const { res, body } = await fetchText('/');
  const indexCc = res.headers.get('cache-control') || '';
  record('index.html 不缓存', /no-cache|no-store/i.test(indexCc), `cache-control=${indexCc || '(未设置)'}`);

  const m = body.match(/\/assets\/[A-Za-z0-9._-]+\.js/);
  if (m) {
    const { res: assetRes } = await fetchText(m[0]);
    const cc = assetRes.headers.get('cache-control') || '';
    record('带 hash 的静态资源长缓存', /immutable|max-age=\d{5,}/i.test(cc), `${m[0]} cache-control=${cc || '(未设置)'}`);
  } else {
    record('带 hash 的静态资源长缓存', false, '首页里没找到 /assets/*.js 引用');
  }
} catch (err) {
  record('缓存策略检查', false, `请求失败：${err.message}`);
}

// ⑤ 资源地址必须是绝对路径
//    这是本次部署实际踩到的坑：.env.prod 里 VITE_BASE_URL 留空 → Vite 的 base 为空串
//    → 产物里写成 ./assets/xxx.js（相对路径）
//    → 直接访问 /system/user 时浏览器会请求 /system/assets/xxx.js → 全部 404
//    → 页面卡在「正在加载应用」，而首页能正常打开，极易被误判成「部署成功」。
try {
  const { body } = await fetchText('/');
  const refs = [...body.matchAll(/(?:src|href)="([^"]*\/assets\/[^"]+)"/g)].map(m => m[1]);
  if (!refs.length) {
    record('资源地址是绝对路径', false, 'index.html 里没找到 /assets/ 引用');
  } else {
    const relative = refs.filter(r => r.startsWith('./') || r.startsWith('../'));
    if (relative.length) {
      record(
        '资源地址是绝对路径',
        false,
        `发现相对路径 ${relative[0]}（深链接下会 404）—— 根因：.env.prod 的 VITE_BASE_URL 留空，应改为 /`
      );
    } else {
      const { res: assetRes } = await fetchText(refs[0]);
      record('资源地址是绝对路径', assetRes.status === 200, `${refs[0]} status=${assetRes.status}`);
    }
  }
} catch (err) {
  record('资源地址是绝对路径', false, `请求失败：${err.message}`);
}

// ⑥ 安全响应头
//    【为什么要单独查】nginx 的 add_header 有个反直觉的继承规则：
//    当前层级只要自己定义了任意一条 add_header，就完全不继承上层的 add_header。
//    本项目里 index.html 和静态资源两个 location 都自己定义了 Cache-Control，
//    所以安全头必须在**两个地方**都重新 include 一次（deploy/nginx/security-headers.conf）。
//    少一处 → 那类响应就悄悄少了安全头，而页面照样正常显示，肉眼根本发现不了。
try {
  const { res, body } = await fetchText('/');
  const idxHeaders = res.headers;
  const indexOk = !!idxHeaders.get('x-content-type-options') && !!idxHeaders.get('x-frame-options');
  record('首页有安全响应头', indexOk, `x-content-type-options=${idxHeaders.get('x-content-type-options') || '(缺失)'} x-frame-options=${idxHeaders.get('x-frame-options') || '(缺失)'}`);

  const m = body.match(/\/assets\/[A-Za-z0-9._-]+\.js/);
  if (m) {
    const { res: assetRes } = await fetchText(m[0]);
    const assetOk = !!assetRes.headers.get('x-content-type-options') && !!assetRes.headers.get('x-frame-options');
    record('静态资源有安全响应头', assetOk, `${m[0]} x-content-type-options=${assetRes.headers.get('x-content-type-options') || '(缺失)'}`);
  } else {
    record('静态资源有安全响应头', false, '首页里没找到 /assets/*.js 引用');
  }
} catch (err) {
  record('安全响应头检查', false, `请求失败：${err.message}`);
}

// ⑦ gzip_static 命中
//    构建期用 vite-plugin-compression 生成了同名 .gz，Nginx 开了 gzip_static 后
//    应该直接把这些预压缩文件吐给浏览器（Content-Encoding: gzip），
//    而不是每个请求实时压缩一遍。
//    没开的话：Content-Encoding 仍会是 gzip（实时压缩的结果），
//    但 Content-Length 会明显偏大 —— 所以要同时看两者。
try {
  const { body } = await fetchText('/');
  const m = body.match(/\/assets\/[A-Za-z0-9._-]+\.js/);
  if (!m) {
    record('gzip_static 命中', false, '首页里没找到 /assets/*.js 引用');
  } else {
    const { res: assetRes } = await fetchText(m[0], { headers: { 'accept-encoding': 'gzip' } });
    const enc = assetRes.headers.get('content-encoding') || '';
    const len = Number(assetRes.headers.get('content-length') || 0);
    // .gz 存在 = 预压缩文件在；命中后 Content-Length 应明显小于原文件
    const plain = await fetchText(m[0], { headers: { 'accept-encoding': 'identity' } });
    const plainLen = Number(plain.res.headers.get('content-length') || 0);
    const hit = /gzip/i.test(enc) && len > 0 && (plainLen === 0 || len < plainLen);
    record('gzip_static 命中', hit, `${m[0]} content-encoding=${enc || '(无)'} 压缩后=${len}B 未压缩=${plainLen}B`);
  }
} catch (err) {
  record('gzip_static 检查', false, `请求失败：${err.message}`);
}

const failed = results.filter(r => !r.ok);
console.log(`\n汇总：${results.length - failed.length}/${results.length} 项通过`);
if (failed.length) {
  console.log('失败项：');
  failed.forEach(f => console.log(`  - ${f.name}：${f.detail}`));
  process.exit(1);
}
console.log('部署可用。');
