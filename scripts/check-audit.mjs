#!/usr/bin/env node
/**
 * 依赖安全审计（SCA）：构建期过滤 + 例外登记 + 生产链待办清单
 *
 * 为什么不能直接看 `pnpm audit` 的原始输出：
 *   原始输出把「构建期工具链」（eslint / stylelint / vite 插件 / jsdom 等）
 *   与「会进浏览器产物的生产链」混在一起。本项目 99 条告警里 80+ 条来自
 *   永远不可能进产物的依赖，直接看容易麻木，真正要排期的反而被埋掉。
 *   另有少数依赖存在「登记在案的风险接受」（无修复版本、条件不触发）
 *   与「产物不可达」（预构建 bundle 未包含 / node 专属分支），需要显式记录理由。
 *
 * 本脚本对 `pnpm audit --json` 的每条告警做四分类：
 *   1. exception    已登记的风险接受（附理由与复审条件，见 EXCEPTIONS）
 *   2. no-runtime   浏览器产物不可达（附理由，见 NO_RUNTIME_PATH）
 *   3. build        构建期工具链（直接依赖见 BUILD_DIRECT_DEPS，或路径含 node 专属包）
 *   4. production   其余 —— 这才是需要排期处理的真实待办
 *
 * 用法：
 *   node scripts/audit-with-exceptions.mjs            # 软模式：只报告，退出码恒 0
 *   node scripts/audit-with-exceptions.mjs --strict   # 严格模式：生产链存在 high/critical 退出 1
 *   node scripts/audit-with-exceptions.mjs --json     # 额外输出机器可读摘要（stdout 末尾）
 *
 * 扩展方式：
 *   - 新增风险接受 → EXCEPTIONS 增加条目，必须写清「为什么不修」与「什么条件下重新评估」；
 *   - 新增产物不可达 → NO_RUNTIME_PATH 增加条目，理由须给出可验证的事实（如 browser 字段映射）；
 *   - 构建期清单会随依赖变动过期 → 脚本内置自检：若某个构建期依赖被 src/ 实际 import，
 *     会自动把它提升为 production 并醒目提示（防止清单过期造成漏报）。
 */
import { spawnSync } from 'node:child_process';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = dirname(dirname(fileURLToPath(import.meta.url)));

/* ------------------------------------------------------------------ *
 * 登记表一：风险接受（确无修复版本，或触发条件经逐条核实不成立）
 * key 为 GitHub advisory ID（pnpm audit 输出里的数字 ID）
 * ------------------------------------------------------------------ */
const EXCEPTIONS = new Map([
  // 20261114（开源前独立安全审计 H2）：fabric 6.x → 7.x 是跨 major 迁移，
  // 设计器有 30+ 个文件直接依赖 v6 的 Canvas / FabricObject / Point / controlsUtils API，
  // 本轮安全加固不做破坏性升级。两条 SVG 序列化 XSS 的**唯一业务出口**已在
  // src/views/design/hooks/useCanvasExport.ts 的 getSVGData() 用 DOMPurify
  // （sanitizeRichTextHtml）消毒，ExportSVG.vue 的 v-html 同样消毒；导出文件与
  // 预览都不再带 script/on*/危险协议。登记为「有缓解的风险接受」，不是忽略。
  ['1113328', {
    module: 'fabric',
    reason: 'Fabric.js SVG 导出存储型 XSS（high，修复 >=7.2.0）。本项目 SVG 导出的唯一调用链 useCanvasExport.getSVGData() 已在返回前经 sanitizeRichTextHtml(DOMPurify) 消毒，两个 ExportSVG.vue 的 v-html 亦消毒；src 全仓无其它 canvas.toSVG() 出口。fabric 7.x 为跨 major API 变更（设计器 30+ 文件依赖 v6 API），需在独立分支迁移并做全量画布回归',
    review: 'fabric 升级 7.4+ 后移除登记；期间若新增任何 toSVG 出口，必须同步接入 sanitizeRichTextHtml'
  }],
  ['1123703', {
    module: 'fabric',
    reason: 'Fabric.js Gradient colorStops 转义 XSS（moderate，修复 >=7.4.0）。同 1113328：SVG 序列化出口已统一消毒，触发链不可达',
    review: '同 1113328'
  }],
  ['1108110', {
    module: 'xlsx',
    reason: 'SheetJS 原型污染（CVE-2023-30533）。官方已停止 npm 发版，无修复版本；本项目已将 xlsx 替换为 exceljs，残留副本来自 @open-file-viewer/core 的已声明依赖，且经构建期 alias 剥离 + 运行时扩展名门禁 + Content-Type 补拦三层隔离（见 docs/20261016-前端安全审计报告.md 7.8.1/7.8.2）',
    review: '@open-file-viewer 升级到不再依赖 xlsx 的版本，或换用其他预览库时移除登记'
  }],
  ['1108111', {
    module: 'xlsx',
    reason: 'SheetJS ReDoS（CVE-2024-22363）。同上：无修复版本 + 三层隔离，不可达',
    review: '同 1108110'
  }],
  ['1107249', {
    module: 'ckeditor5',
    reason: 'CKEditor 5 剪贴板 XSS（CVE-2025-58064，low）。触发条件为启用 html-embed 插件或自定义 ViewRawElement 可编辑元素，本项目 classic 构建依赖清单无 html-embed、src 内零配置，逐条核实不触发；预构建包 latest 停在 44.3.0，升级 47.x 不可执行（详见审计报告 7.8.3）',
    review: '项目迁移到 Online Builder 自建构建或源码集成方案时重新评估'
  }],
  ['1107250', {
    module: '@ckeditor/ckeditor5-clipboard',
    reason: '同 1107249（同一 CVE 的 clipboard 子包条目）',
    review: '同 1107249'
  }],
  ['1114937', {
    module: 'ckeditor5',
    reason: 'CKEditor 5 HTML Support XSS（CVE-2026-28343，moderate）。触发条件为启用 General HTML Support 且允许插入不安全标记，本项目无 html-support 依赖、src 内 htmlSupport 零配置，不触发；预构建包停更同上',
    review: '同 1107249'
  }],
  ['1114938', {
    module: '@ckeditor/ckeditor5-html-support',
    reason: '同 1114937（html-support 子包条目）',
    review: '同 1114937'
  }],
  ['1243066', {
    module: 'zod',
    reason: 'Zod 校验超大受约束集合致内存耗尽 DoS（GHSA-mrhx-c7xc-m3w5，high）。路径 @umoteam/editor>@imgly/background-removal>zod@3.25.76：@imgly 声明 zod@^3 且 3.x 系无回移植修复（补丁仅在 4.6.6+，跨 major 不可 override）；其 z.object 仅校验库自身 removeBackground 的配置入参（publicPath/output/progress），全链无任何用户提交数据进入该 schema，DoS 触发条件（oversized constrained collections）不可达。@umoteam/viewer 的 zod 4.x 路径已由 overrides 钉至 4.6.7',
    review: '@umoteam/editor 升级并切换到 zod 4.6.6+（或 @imgly 移除 zod 依赖）时移除登记'
  }],
]);

/* ------------------------------------------------------------------ *
 * 登记表二：浏览器产物不可达（依赖在 node_modules 里，但进不了产物）
 * ------------------------------------------------------------------ */
const NO_RUNTIME_PATH = new Map([
  ['1119441', {
    module: 'uuid',
    reason: 'exceljs 的浏览器字段指向预构建产物 dist/exceljs.min.js，其中仅内联 uuid 的 v4（const{v4:n}=e("uuid")）；该 CVE 只影响 v3/v5/v6 传入 buf 参数的路径，exceljs 不调用。npm 侧改版本对预构建 bundle 无效',
    review: 'exceljs 发布包含新版 uuid 的浏览器构建时移除登记'
  }],
  ['1119438', {
    module: '@tootallnate/once',
    reason: '路径为 fabric>jsdom>http-proxy-agent>once。fabric 的浏览器构建 dist/fabric.min.mjs 中无 jsdom（零命中），该链是 fabric 的 node 专属分支，不进浏览器产物',
    review: 'fabric 升级到 7.x 时一并核对'
  }],
  ['1241202', {
    module: 'sprintf-js',
    reason: '路径为 mammoth>argparse>sprintf-js。argparse 只被 mammoth 的 CLI（bin）使用，mammoth/lib 下零引用，浏览器入口不经过它',
    review: 'mammoth 主版本升级时核对'
  }],
  ['1239765', {
    module: 'image-size',
    reason: '路径为 pptxgenjs>image-size。pptxgenjs 的 browser 字段显式把 image-size 映射为 false（浏览器构建排除），Vite 解析 browser 字段后该依赖不进产物',
    review: 'pptxgenjs 升级时核对 browser 字段是否仍排除'
  }],
  ['1239766', {
    module: 'image-size',
    reason: '同 1239765（image-size ICNS 解析器 DoS）',
    review: '同 1239765'
  }],
]);

/* ------------------------------------------------------------------ *
 * 构建期直接依赖：这些包的整条子树都只参与构建 / 检查 / 本地开发
 * 判定依据：package.json 的 devDependencies + 引入路径分析。
 * 注意：清单会随依赖变动过期，脚本末尾有 src import 自检兜底。
 * ------------------------------------------------------------------ */
const BUILD_DIRECT_DEPS = new Set([
  // lint / 格式检查
  '@soybeanjs/eslint-config', 'eslint-plugin-vue', 'stylelint-webpack-plugin',
  // 构建与插件
  'vite-plugin-html', 'vite-plugin-svg-icons', 'svg-sprite-loader',
  '@elegant-router/vue', '@babel/core', 'sass', 'postcss', 'esbuild',
  // 20261114：js-beautify 已从本清单移除——它在 dependencies 里且被
  // FormCreate 的 Struct.vue / StructEditor.vue 实际 import（设计器代码编辑器），
  // 属于运行时依赖，不能按「构建期」豁免，否则自检会持续误报。
  'typed-css-modules',
  // 本地开发 / 测试
  'jsdom', 'tsx', '@vitest/ui', 'packages__scripts',
  // 样式工具链的 CSS 选择器解析器：本项目命中路径全部来自
  // eslint-plugin-vue / stylelint / typed-css-modules 等工具
  'postcss-selector-parser',
]);

/* 路径中任意一段命中以下包名 → node 专属，不进浏览器产物 */
const NODE_ONLY_SEGMENTS = new Set(['jsdom', 'canvas', '@mapbox/node-pre-gyp']);

/* ------------------------------------------------------------------ *
 * 以下为实现
 * ------------------------------------------------------------------ */

/** 跑 pnpm audit 并解析 JSON。注意 audit 发现漏洞时退出码为 1，属正常，不当失败处理 */
function runAudit() {
  // Windows 上 pnpm 是 .cmd shim，spawn 不过 shell 找不到可执行文件，必须开 shell
  const proc = spawnSync('pnpm', ['audit', '--json'], {
    cwd: root,
    encoding: 'utf8',
    maxBuffer: 64 * 1024 * 1024,
    shell: process.platform === 'win32',
  });
  if (proc.error) {
    console.error(`[audit] 无法执行 pnpm audit: ${proc.error.message}`);
    process.exit(2);
  }
  try {
    return JSON.parse(proc.stdout);
  } catch {
    const stderr = proc.stderr || '';
    // 20261115：Windows corepack 的 pnpm.js 丢失时，spawn(shell) 仍会「成功」启动，
    // 但 stdout 为空、stderr 是一段 Node 堆栈——原提示会误判成 registry 不可达。
    if (/corepack|Cannot find module|pnpm\.js/iu.test(stderr)) {
      console.error('[audit] pnpm 命令不可用（corepack 入口损坏），SCA 门禁本次未执行，不能视为通过。');
      console.error('[audit] 修复：执行 `corepack enable pnpm` 或 `npm i -g pnpm@<lockfile 对应版本>` 后重跑；');
      console.error('[audit] 临时验证可用 `npx pnpm@<版本> audit --json`。CI 环境使用自有 pnpm，不受影响。');
    } else {
      console.error('[audit] pnpm audit 输出不是合法 JSON（registry 不可达或 lockfile 异常？），中止');
    }
    if (stderr) console.error(stderr.slice(0, 500));
    process.exit(2);
  }
}

/** 单条告警分类：exception / no-runtime / build / production */
function classify(advisory) {
  if (EXCEPTIONS.has(advisory.id)) return 'exception';
  if (NO_RUNTIME_PATH.has(advisory.id)) return 'no-runtime';
  const findings = advisory.findings || [];
  for (const finding of findings) {
    for (const rawPath of finding.paths || []) {
      // pnpm 路径形如 `.>a>b>c`：首段 `.` 是项目自身，第二个元素才是直接依赖。
      // 注意不能过滤空段——滤掉 `.` 会让后续索引整体前移，三级及以上路径全部误判
      const segments = rawPath.split('>').map(s => s.trim());
      const chain = segments[0] === '.' ? segments.slice(1) : segments;
      const direct = chain[0];
      if (BUILD_DIRECT_DEPS.has(direct)) continue;
      // 链首是 workspace 包名时（pnpm 把 packages/* 的依赖拍平在路径首段，
      // 如 packages__materials>typed-css-modules>postcss-selector-parser），
      // 构建工具出现在后段。只查链首会把这类「给 CSS 模块生成 .d.ts」的
      // 构建期路径误报成生产链——与 BUILD_DIRECT_DEPS 的注释相悖。
      if (chain.some(seg => BUILD_DIRECT_DEPS.has(seg))) continue;
      if (chain.some(s => NODE_ONLY_SEGMENTS.has(s))) continue;
      return 'production';
    }
  }
  return 'build';
}

/**
 * 自检：构建期依赖若被 src/ 以「值导入」方式引用，说明它已进产物，必须提升为 production。
 * 防止 BUILD_DIRECT_DEPS 清单过期造成漏报（shamefully-hoist 下这种误用是可能的）。
 * 两类引用不算数：
 *   - *.d.ts 声明文件（只有类型，编译期擦除）；
 *   - `import type ... from '...'`（类型导入，同样擦除）。
 *     elegant-router 的 transform.ts 就是只 import type @elegant-router/vue，
 *     其运行时不含该包任何代码，但会被朴素的正则误报。
 */
function findSrcImportsOfBuildDeps() {
  const hits = [];
  const importRe = /import\s+(?:type\s+)?(?:[\s\S]*?from\s*)?['"]([^'"]+)['"]/g;
  const dynamicRe = /(?:import|require)\s*\(/g;
  const walk = dir => {
    let entries;
    try { entries = readdirSync(dir, { withFileTypes: true }); } catch { return; }
    for (const entry of entries) {
      if (entry.name === 'node_modules' || entry.name.startsWith('.')) continue;
      const full = join(dir, entry.name);
      if (entry.isDirectory()) { walk(full); continue; }
      if (!/\.(ts|vue|js|mjs|cjs|tsx)$/.test(entry.name)) continue;
      // .d.ts 只有类型；剔除类型导入语句后再匹配，避免把 import type 当值导入
      if (entry.name.endsWith('.d.ts')) continue;
      let text;
      try { text = readFileSync(full, 'utf8'); } catch { continue; }
      const valueText = text.replace(/import\s+type\s+[^;'"]*(?:from\s*['"][^'"]+['"])?;?/g, '');
      for (const dep of BUILD_DIRECT_DEPS) {
        // 直接依赖名或 @scope/name 形式；子路径导入（dep/xxx）也算
        const bare = dep.replace('packages__', '');
        if (!valueText.includes(dep) && !valueText.includes(bare)) continue;
        let m;
        importRe.lastIndex = 0;
        while ((m = importRe.exec(valueText))) {
          const spec = m[1];
          if (spec === dep || spec === bare || spec.startsWith(dep + '/') || spec.startsWith(bare + '/')) {
            hits.push({ dep, file: full.slice(root.length + 1).replaceAll('\\', '/'), spec });
          }
        }
        // 动态 import()/require() 一律算值引用（保守方向）
        dynamicRe.lastIndex = 0;
        while (dynamicRe.test(valueText)) {
          const around = valueText.slice(dynamicRe.lastIndex, dynamicRe.lastIndex + 80);
          const qm = /['"]([^'"]+)['"]/.exec(around);
          if (qm && (qm[1] === dep || qm[1] === bare || qm[1].startsWith(dep + '/') || qm[1].startsWith(bare + '/'))) {
            hits.push({ dep, file: full.slice(root.length + 1).replaceAll('\\', '/'), spec: qm[1] });
          }
        }
      }
    }
  };
  walk(join(root, 'src'));
  for (const pkgDir of safeReaddir(join(root, 'packages'))) {
    const srcDir = join(root, 'packages', pkgDir, 'src');
    try { if (statSync(srcDir).isDirectory()) walk(srcDir); } catch { /* 无 src 目录 */ }
  }
  return hits;
}

function safeReaddir(dir) {
  try { return readdirSync(dir); } catch { return []; }
}

const pad = (s, n) => String(s).padEnd(n);
const SEV_ORDER = { critical: 0, high: 1, moderate: 2, low: 3 };

function main() {
  const strict = process.argv.includes('--strict');
  const jsonOut = process.argv.includes('--json');
  const audit = runAudit();
  const advisories = Object.entries(audit.advisories || {}).map(([id, v]) => ({ ...v, id }));

  const buckets = { exception: [], 'no-runtime': [], build: [], production: [] };
  for (const advisory of advisories) buckets[classify(advisory)].push(advisory);

  // 自检：构建期依赖被 src import → 提升并警告
  const srcHits = findSrcImportsOfBuildDeps();
  const promoted = [];
  for (const hit of srcHits) {
    const moved = buckets.build.filter(a => {
      const direct = (a.findings?.[0]?.paths?.[0] || '').split('>').map(s => s.trim())[1];
      return direct === hit.dep;
    });
    for (const a of moved) {
      buckets.build.splice(buckets.build.indexOf(a), 1);
      buckets.production.push(a);
      promoted.push(a);
    }
  }

  const countBy = list => list.reduce((acc, a) => { acc[a.severity] = (acc[a.severity] || 0) + 1; return acc; }, {});
  const fmtCounts = list => Object.entries(countBy(list)).sort((a, b) => SEV_ORDER[a[0]] - SEV_ORDER[b[0]])
    .map(([s, c]) => `${c} ${s}`).join(', ') || '0';

  console.log('================ 依赖安全审计（构建期过滤 + 例外登记）================');
  console.log(`审计源: pnpm audit --json   总告警: ${advisories.length} 条`);
  console.log('');
  console.log(`[1] 已登记例外（风险接受）      ${buckets.exception.length} 条  (${fmtCounts(buckets.exception)})`);
  for (const a of buckets.exception.sort((x, y) => SEV_ORDER[x.severity] - SEV_ORDER[y.severity])) {
    const info = EXCEPTIONS.get(a.id);
    console.log(`    ${pad(a.id, 8)} ${pad(a.severity, 9)} ${pad(a.module_name, 30)} ${a.title.slice(0, 60)}`);
    console.log(`      理由: ${info.reason}`);
    console.log(`      复审: ${info.review}`);
  }
  console.log('');
  console.log(`[2] 产物不可达（node 侧依赖）  ${buckets['no-runtime'].length} 条  (${fmtCounts(buckets['no-runtime'])})`);
  for (const a of buckets['no-runtime']) {
    const info = NO_RUNTIME_PATH.get(a.id);
    console.log(`    ${pad(a.id, 8)} ${pad(a.severity, 9)} ${pad(a.module_name, 30)} ${a.title.slice(0, 60)}`);
    console.log(`      理由: ${info.reason}`);
    console.log(`      复审: ${info.review}`);
  }
  console.log('');
  console.log(`[3] 构建期工具链（不进产物）    ${buckets.build.length} 条  (${fmtCounts(buckets.build)})`);
  const byDirect = {};
  for (const a of buckets.build) {
    const segs = (a.findings?.[0]?.paths?.[0] || '?').split('>').map(s => s.trim());
    const direct = segs.length > 1 ? segs[1] : segs[0];
    byDirect[direct] = (byDirect[direct] || 0) + 1;
  }
  console.log('    ' + Object.entries(byDirect).sort((a, b) => b[1] - a[1]).map(([d, c]) => `${d}×${c}`).join('  '));
  console.log('');
  console.log(`[4] 生产链剩余（需排期）        ${buckets.production.length} 条  (${fmtCounts(buckets.production)})`);
  for (const a of buckets.production.sort((x, y) => SEV_ORDER[x.severity] - SEV_ORDER[y.severity])) {
    const paths = a.findings?.[0]?.paths || [];
    console.log(`    ${pad(a.id, 8)} ${pad(a.severity, 9)} ${pad(a.module_name, 26)} 修复: ${pad(a.patched_versions || '无', 12)} ${a.title.slice(0, 52)}`);
    console.log(`      路径: ${paths[0] || '?'}`);
  }

  if (promoted.length) {
    console.log('');
    console.log(`!! 自检告警：${promoted.length} 条告警因构建期依赖被 src import 而提升为生产链`);
    for (const a of promoted) console.log(`   ${a.id} ${a.severity} ${a.module_name}`);
    for (const hit of srcHits) console.log(`   src 引用: ${hit.file}  import '${hit.spec}'`);
    console.log('   => 请把该依赖从 devDependencies 移到 dependencies，或从 BUILD_DIRECT_DEPS 移除并修正引用');
  }

  const blocking = buckets.production.filter(a => a.severity === 'high' || a.severity === 'critical');
  console.log('');
  if (blocking.length) {
    console.log(`生产链 high/critical: ${blocking.length} 条 → ${blocking.map(a => a.module_name).join(', ')}`);
  } else {
    console.log('生产链 high/critical: 0 条');
  }

  if (jsonOut) {
    console.log('---JSON---');
    console.log(JSON.stringify({
      total: advisories.length,
      exception: buckets.exception.map(a => a.id),
      noRuntime: buckets['no-runtime'].map(a => a.id),
      build: buckets.build.map(a => a.id),
      production: buckets.production.map(a => ({ id: a.id, severity: a.severity, module: a.module_name, patched: a.patched_versions })),
      promoted: promoted.map(a => a.id),
      blocking: blocking.map(a => a.id),
    }));
  }

  if (strict && blocking.length) {
    console.log('');
    console.log(`[strict] 生产链存在 ${blocking.length} 条 high/critical，按门禁要求失败`);
    process.exit(1);
  }
  process.exit(0);
}

main();
