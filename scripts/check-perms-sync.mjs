#!/usr/bin/env node
/**
 * scripts/check-perms-sync.mjs —— 按钮权限同步门禁（见 docs/20261015-按钮权限开发规范.md §6）
 *
 * 与 scan-perms.mjs 的分工：
 *   scan-perms.mjs     → 「生成」权威目录 docs/generated/perms-catalog.json（全量、信息性）
 *   check-perms-sync   → 「校验」并把违规变成非零退出码（增量、可阻断提交）
 *
 * 校验项：
 *   1. 硬编码字面量：src/views 下出现 hasAuth('a:b:c') / v-auth="'a:b:c'"，
 *      且文件不在白名单目录内 → error
 *   2. 命名规范：权限码不是 `模块:页面:动作` 三段（或四段子资源）→ error
 *   3. 归属健全性：扫描结果里出现 unassigned 权限点（说明某个按钮不在任何路由下，
 *      授权树永远看不到它）→ warn（可能是全局组件，需人工确认）
 *   4. 声明一致性：perms.ts 里的 code 在 sys_menu 中不存在 → warn
 *      （sys_menu 数据来自 --db=file.json 或 --sql-dir=... 的静态 SQL；连库仅在 CI 提供凭据时启用）
 *
 * 用法：
 *   node scripts/check-perms-sync.mjs                    # 只读代码，跑 1~3 项
 *   node scripts/check-perms-sync.mjs --staged           # 只查暂存区文件（pre-commit 用）
 *   node scripts/check-perms-sync.mjs --sql-dir=../oa-service/db   # 额外校验第 4 项
 *   node scripts/check-perms-sync.mjs --quiet
 *
 * 退出码：0 通过；1 有 error（阻断）；仅有 warn 时仍为 0（但会打印）。
 */

import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const ROOT = path.resolve(import.meta.dirname, '..');
const args = process.argv.slice(2);
const QUIET = args.includes('--quiet');
const STAGED = args.includes('--staged');
const SQL_DIR_ARG = args.find(a => a.startsWith('--sql-dir='));

const WHITELIST_PATH = path.join(ROOT, 'scripts/perms-whitelist.json');
const SRC = path.join(ROOT, 'src');

/** 合法权限码：模块:页面:动作，允许第四段 */
const PERM_CODE_RE = /^[\w-]+(:[\w.-]+){2,3}$/;
/** 动作词表（规范 §2.2）；出现表外动作只做提示，不算 error */
const KNOWN_ACTIONS = new Set([
  'query', 'add', 'edit', 'remove', 'export', 'import', 'audit', 'reply',
  'download', 'upload', 'view', 'list', 'execute', 'clean', 'copy', 'setDefault',
  'forceLogout', 'pause', 'resume', 'statistic', 'verify', 'genCode', 'refresh',
  'preview', 'delete', 'resetPwd'
]);

const errors = [];
const warns = [];

function rel(p) {
  return path.relative(ROOT, p).split(path.sep).join('/');
}

// ==================== 白名单 ====================

function loadWhitelist() {
  try {
    const json = JSON.parse(fs.readFileSync(WHITELIST_PATH, 'utf8'));
    return (json.legacyDirs ?? []).map(d => d.dir.replace(/\\/g, '/').replace(/\/+$/, ''));
  } catch {
    warns.push(`白名单文件缺失或非法 JSON：${rel(WHITELIST_PATH)}（将按无白名单处理，存量字面量会全部报错）`);
    return [];
  }
}

function inWhitelist(fileRel, whitelist) {
  return whitelist.some(dir => fileRel === dir || fileRel.startsWith(`${dir}/`));
}

// ==================== 文件收集 ====================

function walkFiles(dir, exts, acc = []) {
  let entries;
  try {
    entries = fs.readdirSync(dir, { withFileTypes: true });
  } catch {
    return acc;
  }
  for (const e of entries) {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) {
      if (e.name === 'node_modules' || e.name.startsWith('.')) continue;
      walkFiles(full, exts, acc);
    } else if (exts.some(x => e.name.endsWith(x))) {
      acc.push(full);
    }
  }
  return acc;
}

function stagedFiles() {
  try {
    const out = execFileSync(
      'git',
      ['diff', '--cached', '--name-only', '--diff-filter=d', '--', '*.ts', '*.tsx', '*.vue'],
      { cwd: ROOT, encoding: 'utf8' }
    );
    return out.split('\n').map(s => s.trim()).filter(Boolean).map(f => path.join(ROOT, f));
  } catch {
    return [];
  }
}

// ==================== 校验 1/2：字面量 + 命名 ====================

const LITERAL_RES = [
  // hasAuth('a:b:c') / has("a:b:c")
  /(?:hasAuth|has)\(\s*['"]([^'"]+)['"]\s*\)/g,
  // v-auth="'a:b:c'"
  /v-auth(?:\.\w+)?\s*=\s*['"]\s*'([^']+)'\s*['"]/g,
  // :v-auth="'a:b:c'" （动态绑定里塞字面量）
  /:v-auth(?:\.\w+)?\s*=\s*['"]\s*'([^']+)'\s*['"]/g
];

/**
 * 剥离注释，避免把注释里的示例（如「原为 hasAuth('system:database:edit')」）
 * 误判成真实代码。只需处理行注释与块注释，字符串内的 // 不处理也无妨——
 * 权限码字面量本身就在字符串里，过度剥离反而会漏报。
 */
function stripComments(text) {
  // 块注释：保留换行以维持行号
  let out = text.replace(/\/\*[\s\S]*?\*\//g, m => m.replace(/[^\n]/g, ' '));
  // 行注释：排除 http:// 这类（前面紧跟冒号的场景）
  out = out.replace(/(^|[^:'"\\])\/\/[^\n]*/g, (m, p1) => p1 + ' '.repeat(m.length - p1.length));
  // HTML/Vue 模板注释 <!-- ... -->：同样保留换行
  out = out.replace(/<!--[\s\S]*?-->/g, m => m.replace(/[^\n]/g, ' '));
  return out;
}

function checkLiterals(files, whitelist) {
  let scanned = 0;
  for (const file of files) {
    const fileRel = rel(file);
    if (inWhitelist(fileRel, whitelist)) continue;
    let raw;
    try {
      raw = fs.readFileSync(file, 'utf8');
    } catch {
      continue;
    }
    scanned += 1;
    const text = stripComments(raw);

    for (const re of LITERAL_RES) {
      re.lastIndex = 0;
      let m;
      while ((m = re.exec(text)) !== null) {
        const code = m[1];
        if (!PERM_CODE_RE.test(code)) continue; // 不是权限码（如 i18n key），跳过
        const line = text.slice(0, m.index).split('\n').length;
        errors.push(
          `${fileRel}:${line} 硬编码权限码字面量 '${code}'。` +
            `请在页面目录 perms.ts 声明常量后引用（见 docs/20261015-按钮权限开发规范.md §3）`
        );
      }
    }
  }
  return scanned;
}

// ==================== 校验 3：归属健全性 ====================

function checkUnassigned() {
  const catalogPath = path.join(ROOT, 'docs/generated/perms-catalog.json');
  if (!fs.existsSync(catalogPath)) {
    warns.push('docs/generated/perms-catalog.json 不存在，跳过归属校验（先跑 node scripts/scan-perms.mjs）');
    return;
  }
  let catalog;
  try {
    catalog = JSON.parse(fs.readFileSync(catalogPath, 'utf8'));
  } catch {
    warns.push('perms-catalog.json 解析失败，跳过归属校验');
    return;
  }
  const unassigned = catalog.unassigned ?? [];
  if (unassigned.length > 0) {
    warns.push(
      `有 ${unassigned.length} 个权限点未归属到任何路由（授权树上看不到）：` +
        unassigned.slice(0, 5).map(u => u.code).join(', ') +
        (unassigned.length > 5 ? ` …等 ${unassigned.length} 个` : '')
    );
  }
  // 命名规范：非三段/四段的权限码已经是硬错误
  const allPerms = Array.isArray(catalog.perms) ? catalog.perms : Object.values(catalog.perms ?? {});
  for (const p of allPerms) {
    if (!PERM_CODE_RE.test(p.code)) {
      errors.push(`权限码命名非法 '${p.code}'（应为 模块:页面:动作）。见规范 §2.1`);
      continue;
    }
    const segs = p.code.split(':');
    const action = segs[segs.length - 1];
    if (!KNOWN_ACTIONS.has(action) && segs.length === 3) {
      warns.push(`权限码 '${p.code}' 的动作词 '${action}' 不在词表中，请确认是否需要登记到规范 §2.2`);
    }
  }
}

// ==================== 校验 4：声明 ↔ sys_menu 一致性 ====================

function collectSqlPerms(sqlDir) {
  const set = new Set();
  if (!sqlDir) return set;
  const abs = path.resolve(ROOT, sqlDir);
  const files = walkFiles(abs, ['.sql']);
  for (const f of files) {
    let text;
    try {
      text = fs.readFileSync(f, 'utf8');
    } catch {
      continue;
    }
    const re = /['"]([a-zA-Z][\w-]*:[\w.-]+:[\w.-]+)['"]/g;
    let m;
    while ((m = re.exec(text)) !== null) set.add(m[1]);
  }
  return set;
}

function checkDeclaredAgainstSql(sqlPerms) {
  if (sqlPerms.size === 0) {
    warns.push('未提供 --sql-dir（或目录内无 SQL），跳过「perms.ts ↔ sys_menu」一致性校验');
    return;
  }
  const files = walkFiles(SRC, ['perms.ts']);
  let checked = 0;
  for (const file of files) {
    const text = fs.readFileSync(file, 'utf8');
    const re = /code\s*:\s*['"]([^'"]+)['"]/g;
    let m;
    while ((m = re.exec(text)) !== null) {
      const code = m[1];
      if (!PERM_CODE_RE.test(code)) continue;
      checked += 1;
      if (!sqlPerms.has(code)) {
        warns.push(`${rel(file)} 声明的 '${code}' 在 SQL 中未登记（需在 sys_menu 补 F 节点，或由授权弹框虚拟节点落库）`);
      }
    }
  }
  return checked;
}

// ==================== 主流程 ====================

function main() {
  const whitelist = loadWhitelist();
  const files = STAGED ? stagedFiles() : walkFiles(SRC, ['.ts', '.tsx', '.vue']);

  const scanned = checkLiterals(files, whitelist);
  checkUnassigned();
  const declaredChecked = checkDeclaredAgainstSql(collectSqlPerms(SQL_DIR_ARG ? SQL_DIR_ARG.slice('--sql-dir='.length) : ''));

  const head = STAGED ? '[check-perms-sync] 暂存区' : '[check-perms-sync] src 全量';
  if (!QUIET) {
    console.log(`${head}：扫描 ${scanned} 个文件（白名单目录 ${whitelist.length} 个）`);
    if (typeof declaredChecked === 'number') console.log(`[check-perms-sync] 校验 perms.ts 声明 ${declaredChecked} 个`);
  }

  if (warns.length > 0) {
    console.log(`\n[check-perms-sync] ⚠ ${warns.length} 条提示（不阻断）：`);
    warns.forEach(w => console.log(`  - ${w}`));
  }

  if (errors.length > 0) {
    console.log(`\n[check-perms-sync] ✖ ${errors.length} 条错误（阻断）：`);
    errors.slice(0, 50).forEach(e => console.log(`  - ${e}`));
    if (errors.length > 50) console.log(`  …另有 ${errors.length - 50} 条，见上方同类规则`);
    console.log('\n参考：docs/20261015-按钮权限开发规范.md');
    process.exit(1);
  }

  if (!QUIET) console.log('\n[check-perms-sync] ✔ 通过');
  process.exit(0);
}

main();
