/**
 * 把 mini-office 的构建产物并入 oa-web dist，让一次部署同时带上线两个应用。
 *
 * 【背景】mini-office 是独立仓库（D:\dev\mini-office）、独立构建的 React SPA，
 *   以 iframe 形式嵌在 oa-web 的 /mini-office/ 同源子路径下。生产部署如果两个
 *   产物分开投，就会出现「主站上线了、编辑器 404」这类半截状态；并到一个 dist
 *   里由同一镜像分发，二者要么一起生效要么一起回滚，运维只面对一个包。
 *
 * 【前置条件】mini-office 侧必须用 `pnpm build`（vite base=/mini-office/）构建，
 *   产物里的资源引用都是 /mini-office/assets/… 绝对路径。脚本会校验这一点，
 *   拿错构建（比如 Tauri 的 build:tauri 根路径版）会直接报错而不是静默装歪。
 *
 * 【用法】pnpm build:with-mini（= vite build && 本脚本）
 *   或单独跑：node scripts/sync-mini-office.mjs [--src <mini-office dist 路径>]
 */
import fs from 'node:fs';
import path from 'node:path';
import process from 'process';

// 默认取同级的 mini-office 仓库（D:\dev\oa-web ↔ D:\dev\mini-office）
const DEFAULT_SRC = path.resolve(import.meta.dirname, '../../mini-office/apps/desktop/dist');
const OUT_DIR = path.resolve(import.meta.dirname, '../dist/mini-office');

const argIdx = process.argv.indexOf('--src');
const srcDir = argIdx >= 0 ? path.resolve(process.argv[argIdx + 1]) : DEFAULT_SRC;

function fail(msg) {
  console.error(`[sync-mini-office] ${msg}`);
  process.exit(1);
}

if (!fs.existsSync(srcDir)) {
  fail(`mini-office 产物不存在：${srcDir}\n请先在 mini-office 仓库执行 pnpm --filter @mini-office/desktop build`);
}
const indexHtml = path.join(srcDir, 'index.html');
if (!fs.existsSync(indexHtml)) {
  fail(`产物目录缺少 index.html：${srcDir}`);
}

// 校验资源引用带 /mini-office/ 前缀（即 vite base=/mini-office/ 构建的 web 版）。
// 万一拿成了 Tauri 根路径版，装进子目录后所有 assets 404，必须在这里拦下。
const html = fs.readFileSync(indexHtml, 'utf8');
const hasPrefixedAssets = /(?:src|href)="\/mini-office\/assets\//.test(html);
if (!hasPrefixedAssets) {
  fail(`${srcDir} 的产物资源没有 /mini-office/ 前缀——这不是 web 形态构建（可能是 build:tauri 的根路径版）。请在 mini-office 仓库跑 pnpm --filter @mini-office/desktop build`);
}

fs.rmSync(OUT_DIR, { recursive: true, force: true });
fs.cpSync(srcDir, OUT_DIR, { recursive: true });

const fileCount = fs.readdirSync(OUT_DIR, { recursive: true }).length;
console.log(`[sync-mini-office] 已并入 ${path.relative(process.cwd(), OUT_DIR)}（${fileCount} 个文件，来源 ${srcDir}）`);
