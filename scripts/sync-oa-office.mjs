/**
 * 20261111-chenweihua：把 oa-office 静态产物并入 oa-web dist，一次部署同时带上线两个应用。
 *
 * 【为什么不做构建】oa-office 的 public/ 本身就是产物，没有构建步骤，整目录复制即可。
 * 【为什么单独脚本】与既有同步脚本互不依赖，两个产物可独立上线或回滚；
 * 生产由 pnpm build:with-oa 调用，缺产物时直接失败而不是装出半截状态。
 *
 * 【首屏包也在产物里】oa-office 用 tools/bundle.mjs 把首屏脚本合并成几个大文件，
 * 复制是整目录复制，包文件与它们的 .gz 预压缩件一并带上（nginx 的 gzip_static 直接吐 .gz）。
 *
 * 【用法】node scripts/sync-oa-office.mjs [--src <oa-office/public 路径>] [--skip-bundle]
 *   --skip-bundle：跳过首屏包重生成，只做纯复制（本地调试产物时用）。
 */
import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { spawnSync } from 'node:child_process';

const OUT_DIR = path.resolve(import.meta.dirname, '../dist/oa-office');

/**
 * 20261128-chenweihua：源目录的候选名。
 *
 * <p>仓库改名过（oa-office → ddsoft-oa-office），只写死一个名字会让
 * 「找不到源目录」变成一句没头没尾的失败。按顺序探测，哪个存在用哪个；
 * 都找不到时把候选都列出来，比只报一个路径好定位。</p>
 */
const SRC_CANDIDATES = ['../../ddsoft-oa-office/public', '../../oa-office/public'];

function pickSrc() {
  const argIdx = process.argv.indexOf('--src');
  if (argIdx >= 0) return path.resolve(process.argv[argIdx + 1]);
  for (const c of SRC_CANDIDATES) {
    const p = path.resolve(import.meta.dirname, c);
    if (fs.existsSync(p)) return p;
  }
  return path.resolve(import.meta.dirname, SRC_CANDIDATES[0]);
}

const srcDir = pickSrc();

/**
 * 20261128-chenweihua：同步前先把 oa-office 的首屏包重生成一次。
 *
 * <p>首屏包（core.bundle.*.js / app.bundle.*.js）是 oa-office 仓库 tools/bundle.mjs 的产物。
 * 如果只做整目录复制，一旦 oa-office 源文件改了而包没重生成，线上就会带着
 * 「页面引用的新包名不存在」或「包内容与源文件不符」的旧包上线——这正是入口页
 * 设成 no-cache 却依然白屏的典型原因。</p>
 *
 * <p>重生成是幂等的：内容没变则文件名（内容 hash）不变，旧包会被工具自己清掉。
 * 仓库里没有 tools/bundle.mjs（比如换成别家编辑器产物）时直接跳过，不拦部署。</p>
 *
 * <p>--skip-bundle 可以跳过重生成，只做纯复制（本地调试产物时用）。</p>
 */
function regenerateBundles() {
  if (process.argv.includes('--skip-bundle')) {
    console.log('[sync-oa-office] 按 --skip-bundle 跳过首屏包重生成');
    return;
  }
  const repoRoot = path.dirname(srcDir); // public/ 的上一级就是 oa-office 仓库根
  const bundleTool = path.join(repoRoot, 'tools', 'bundle.mjs');
  if (!fs.existsSync(bundleTool)) {
    console.log(`[sync-oa-office] 没找到 ${bundleTool}，跳过首屏包重生成`);
    return;
  }
  console.log('[sync-oa-office] 重新生成 oa-office 首屏包…');
  const r = spawnSync(process.execPath, [bundleTool], { cwd: repoRoot, stdio: 'inherit' });
  if (r.status !== 0) {
    fail(`首屏包重生成失败（tools/bundle.mjs 退出码 ${r.status}），产物可能与源文件不一致，先修好再同步`);
  }
}

function fail(msg) {
  console.error(`[sync-oa-office] ${msg}`);
  process.exit(1);
}

// 三个 app 页与桥接层缺一不可：少一个会出现「编辑器能打开但保存下载到本地」的半截状态
for (const required of ['quire/index.html', 'ledger/index.html', 'lectern/index.html', 'common/oa-bridge.js']) {
  if (!fs.existsSync(path.join(srcDir, required))) {
    fail(
      `产物缺少 ${required}：${srcDir}\n` +
        `  已找过的候选：${SRC_CANDIDATES.map(c => path.resolve(import.meta.dirname, c)).join('、')}\n` +
        `  也可以用 --src <oa-office/public 路径> 显式指定`
    );
  }
}

regenerateBundles();

fs.rmSync(OUT_DIR, { recursive: true, force: true });
fs.cpSync(srcDir, OUT_DIR, { recursive: true });

const fileCount = fs.readdirSync(OUT_DIR, { recursive: true }).length;
console.log(`[sync-oa-office] 已并入 ${path.relative(process.cwd(), OUT_DIR)}（${fileCount} 个文件，来源 ${srcDir}）`);
