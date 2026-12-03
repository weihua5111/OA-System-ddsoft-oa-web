/* eslint-disable no-console */
/**
 * 把预览轻量产物并入主应用 dist（20261028-chenweihua）。
 *
 * 【为什么并入而不是独立目录】
 * dist-preview 与主 dist 部署在同一 nginx 根：/studio/preview/* 由 nginx 指到
 * preview.html，其余路径回落主应用 index.html。产物并到同一个 html 根，
 * vendor（文件预览 worker）、favicon、studio-plugins 等 public 资产天然共享，
 * Dockerfile 不用改 COPY 逻辑。
 *
 * 【拷贝内容】
 *   dist-preview/preview.html        → dist/preview.html
 *   dist-preview/assets/**           → dist/assets/  （文件名带内容 hash，与主构建
 *                                        产物同名即同内容，覆盖无害）
 *   dist-preview/**/*.gz             → 与源同相对路径（gzip_static 消费）
 * 只拷这三类，不动主 dist 的其它文件。
 *
 * 用法：pnpm build && pnpm build:preview && node scripts/sync-preview-dist.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';

const root = process.cwd();
const src = path.join(root, 'dist-preview');
const dest = path.join(root, 'dist');

function fail(msg) {
  console.error(`[sync-preview-dist] ${msg}`);
  process.exit(1);
}

if (!fs.existsSync(src)) fail('dist-preview 不存在，先执行 pnpm build:preview');
if (!fs.existsSync(dest)) fail('dist 不存在，先执行 pnpm build');
if (!fs.existsSync(path.join(src, 'preview.html'))) fail('dist-preview/preview.html 缺失，构建产物异常');

let copied = 0;

function copyIfExists(rel) {
  const from = path.join(src, rel);
  const to = path.join(dest, rel);
  if (!fs.existsSync(from)) return;
  fs.mkdirSync(path.dirname(to), { recursive: true });
  fs.copyFileSync(from, to);
  copied += 1;
}

// 入口 html（含其 .gz）
copyIfExists('preview.html');
copyIfExists('preview.html.gz');

// assets 与嵌套产物目录（assets/xxx.js、assets/xxx.css、assets/xxx.gz …）
function walk(dir, base = '') {
  if (!fs.existsSync(dir)) return;
  for (const name of fs.readdirSync(dir)) {
    const abs = path.join(dir, name);
    const rel = base ? `${base}/${name}` : name;
    const stat = fs.statSync(abs);
    if (stat.isDirectory()) {
      walk(abs, rel);
    } else if (/\.(js|mjs|css|json|svg|png|woff2?|ttf|gz)$/.test(name)) {
      copyIfExists(rel);
    }
  }
}

walk(path.join(src, 'assets'));

console.log(`[sync-preview-dist] 已拷贝 ${copied} 个文件进 dist/。部署后访问路径：/studio/preview/{projectId}[/{pageId}]`);
