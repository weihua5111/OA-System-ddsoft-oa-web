/**
 * 20261111-chenweihua：把 oa-office 静态产物并入 oa-web dist，一次部署同时带上线两个应用。
 *
 * 【为什么不做构建】oa-office 的 public/ 本身就是产物，没有构建步骤，整目录复制即可。
 * 【为什么单独脚本】与既有同步脚本互不依赖，两个产物可独立上线或回滚；
 * 生产由 pnpm build:with-oa 调用，缺产物时直接失败而不是装出半截状态。
 *
 * 【用法】node scripts/sync-oa-office.mjs [--src <oa-office/public 路径>]
 */
import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';

const DEFAULT_SRC = path.resolve(import.meta.dirname, '../../oa-office/public');
const OUT_DIR = path.resolve(import.meta.dirname, '../dist/oa-office');

const argIdx = process.argv.indexOf('--src');
const srcDir = argIdx >= 0 ? path.resolve(process.argv[argIdx + 1]) : DEFAULT_SRC;

function fail(msg) {
  console.error(`[sync-oa-office] ${msg}`);
  process.exit(1);
}

// 三个 app 页与桥接层缺一不可：少一个会出现「编辑器能打开但保存下载到本地」的半截状态
for (const required of ['quire/index.html', 'ledger/index.html', 'lectern/index.html', 'common/oa-bridge.js']) {
  if (!fs.existsSync(path.join(srcDir, required))) {
    fail(`产物缺少 ${required}：${srcDir}`);
  }
}

fs.rmSync(OUT_DIR, { recursive: true, force: true });
fs.cpSync(srcDir, OUT_DIR, { recursive: true });

const fileCount = fs.readdirSync(OUT_DIR, { recursive: true }).length;
console.log(`[sync-oa-office] 已并入 ${path.relative(process.cwd(), OUT_DIR)}（${fileCount} 个文件，来源 ${srcDir}）`);
