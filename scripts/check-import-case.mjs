#!/usr/bin/env node
/**
 * 相对 import 的**文件名大小写**自检（跨平台构建必备）
 *
 * 用法：
 *   node scripts/check-import-case.mjs            # 扫 src/ 与 packages/
 *   node scripts/check-import-case.mjs src        # 只扫某个目录
 *
 * 为什么需要它：
 *   Windows / macOS 的文件系统默认**不区分大小写**，Linux 区分。
 *   于是「import './EBookBody.vue'」在 Windows 上能编译，在 Linux 上报：
 *       Could not resolve "./EBookBody.vue" from "..."
 *   本机 pnpm build 一切正常，但 Docker 多阶段构建 / CI（Linux）直接中断 ——
 *   而且报错发生在构建的最后阶段，前面十几分钟全白跑。
 *
 *   本项目 2026-10-25 就在这里踩过：library/eBook/index.vue 的 3 个 import
 *   与磁盘文件名大小写不一致，Windows 构建通过、Docker 构建失败。
 *
 * 退出码：0 = 没有大小写不一致；1 = 有（阻断发布）
 */
import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';

const roots = process.argv.slice(2).length ? process.argv.slice(2) : ['src', 'packages', 'build', 'scripts'];
const repoRoot = path.resolve(import.meta.dirname, '..');

const EXT_RE = /\.(vue|ts|tsx|js|jsx|mjs|cjs|json|css|scss|less)$/i;
const IMPORT_RE = /(?:from\s+|import\s*\(\s*|import\s+)['"](\.[^'"]+)['"]/g;

/** 取目录下所有文件路径（小写 → 真实路径），用于大小写不敏感地判断"文件存在" */
function collectFiles(dir, out = []) {
  let entries;
  try {
    entries = fs.readdirSync(dir, { withFileTypes: true });
  } catch {
    return out;
  }
  for (const e of entries) {
    if (e.name === 'node_modules' || e.name === '.git' || e.name === 'dist') continue;
    const full = path.join(dir, e.name);
    if (e.isDirectory()) collectFiles(full, out);
    else out.push(full);
  }
  return out;
}

/** 解析 import 路径对应的真实文件（允许省略扩展名 / 目录 index） */
function resolveImport(fromFile, spec) {
  let base;
  if (spec.startsWith('@/')) {
    // 别名路径：@ → src/（vite.config 的 alias）
    base = path.resolve(repoRoot, 'src', spec.slice(2));
  } else if (spec.startsWith('~@/')) {
    base = path.resolve(repoRoot, 'src', spec.slice(3));
  } else if (spec.startsWith('.')) {
    base = path.resolve(path.dirname(fromFile), spec);
  } else {
    return []; // 裸包名，不归本脚本管
  }
  const candidates = [];
  if (EXT_RE.test(base)) candidates.push(base);
  else {
    for (const ext of ['.vue', '.ts', '.tsx', '.js', '.jsx', '.mjs', '.cjs', '.json', '.css', '.scss', '.less']) {
      candidates.push(base + ext);
    }
  }
  candidates.push(path.join(base, 'index.ts'), path.join(base, 'index.js'), path.join(base, 'index.vue'));
  return candidates;
}

const problems = [];
let scanned = 0;

for (const root of roots) {
  const rootDir = path.resolve(repoRoot, root);
  if (!fs.existsSync(rootDir)) continue;

  const allFiles = collectFiles(rootDir);
  // 小写路径 → 真实路径（同一目录下若有仅大小写不同的两个文件，这里会暴露）
  const byLower = new Map();
  for (const f of allFiles) {
    const key = f.toLowerCase();
    if (!byLower.has(key)) byLower.set(key, []);
    byLower.get(key).push(f);
  }

  for (const file of allFiles) {
    if (!/\.(vue|ts|tsx|js|jsx)$/.test(file)) continue;
    let src;
    try {
      src = fs.readFileSync(file, 'utf8');
    } catch {
      continue;
    }
    scanned++;
    IMPORT_RE.lastIndex = 0;
    let m;
    while ((m = IMPORT_RE.exec(src))) {
      const spec = m[1];
      const candidates = resolveImport(file, spec);

      // ⚠️ 不能用 fs.existsSync 判存在：Windows 上它**不区分大小写**，
      //    会把「大小写不一致」误判成「存在且正确」——本脚本就踩过这个坑。
      //    正确做法：拿「小写路径 → 真实路径」映射反查，再逐字符比较大小写。
      let mismatch = null;
      let exact = false;
      for (const c of candidates) {
        const list = byLower.get(c.toLowerCase());
        if (!list || !list.length) continue;
        const real = list[0];
        if (real === c) {
          exact = true;
          break;
        }
        mismatch = real;
      }
      if (exact) continue;
      if (mismatch) {
        problems.push({
          file: path.relative(repoRoot, file),
          spec,
          real: path.relative(repoRoot, mismatch)
        });
      }
    }
  }
}

console.log(`已扫描 ${scanned} 个源文件`);
if (!problems.length) {
  console.log('PASS  没有发现 import 路径大小写不一致');
  process.exit(0);
}

console.error(`FAIL  发现 ${problems.length} 处 import 路径大小写不一致：`);
for (const p of problems) {
  console.error(`  ${p.file}\n      引用: ${p.spec}\n      实际: ${p.real}`);
}
console.error('\n在 Linux（Docker / CI）上这些引用会直接构建失败。');
process.exit(1);
