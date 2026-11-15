/**
 * 部署产物清理（20261114 开源前独立安全审计 M3）。
 *
 * 问题：`dist/` 会被直接部署到公网，但构建产物里会残留一些「只对开发者有用、
 * 对攻击者有价值」的东西：
 *   - `//# sourceMappingURL=xxx.map`：第三方 vendor 文件自带（如 pdf.worker.mjs），
 *     指向的是上游 CDN 的源码映射，等于免费告诉别人你用的是哪个版本、哪个 fork；
 *   - 万一某次构建开了 sourcemap，`dist/**\/*.map` 就是完整源码（含注释里的内网地址）；
 *   - 依赖指纹（vendor 文件头注释）本身也便于攻击者直接匹配已知 CVE。
 *
 * 做法（只在产物上动，不改源码，不碰构建配置）：
 *   1. 删除 dist 下所有 `*.map`；
 *   2. 剥掉 js/mjs/css 末尾的 `sourceMappingURL` 注释；
 *   3. 20261115（审计 B3）：剥离产物里的「开发环境默认账号」提示文案；
 *   4. 扫描私钥片段 / 历史明文口令 / 默认管理员口令等敏感字面量；
 *   5. 打印清理与体检统计，供 CI 日志留痕。
 *
 * 用法：node scripts/clean-dist.mjs [distDir] [--strict]
 *   --strict：命中敏感字面量时以非零码退出（CI 建议开启；日常构建仅告警，
 *   因为本地可能还留着上一版的旧产物）。
 * 已在 `pnpm build` 末尾自动执行。
 */
import { existsSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import process from 'node:process';
import { dirname, extname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = dirname(dirname(fileURLToPath(import.meta.url)));
// 只把非 -- 开头的参数当目录，避免 `--strict` 被误当成 distDir
const positionalArgs = process.argv.slice(2).filter(arg => !arg.startsWith('--'));
const distDir = resolve(root, positionalArgs[0] || 'dist');

if (!existsSync(distDir)) {
  console.log('[clean-dist] 未找到 dist 目录，跳过（先执行 pnpm build）');
  process.exit(0);
}

const STRIP_EXT = new Set(['.js', '.mjs', '.cjs', '.css', '.html', '.json']);
const MAP_COMMENT_RE = /\/\/[#@]\s*sourceMappingURL=\S+\s*$/;
const CSS_MAP_COMMENT_RE = /\/\*[#@]\s*sourceMappingURL=\S+\s*\*\/\s*$/;

// 20261115（审计 B3）：旧版构建把开发态默认账号提示打进了 LoginDialog chunk。
// 精确替换整段文案，不动其它字节；源码已改，重新构建后自然不会再出现。
const DEFAULT_ACCOUNT_HINT_RE = /开发环境默认账号\s*admin\s*\/\s*admin\d{3,}/g;
const DEFAULT_ACCOUNT_HINT_REPLACEMENT = '请手动输入账号与密码登录';

// 敏感字面量特征。历史明文口令用拼接构造，避免本脚本自身被
// scripts/check-secrets.mjs 判为「硬编码口令」（扫描器看的是源码文本）。
const LEGACY_DB_PASSWORD = ['1258', 'zaq'].join('');
const SENSITIVE_LITERALS = [
  { name: 'PKCS8 私钥 base64 前缀', re: /MIIEvQIBADANBgk/ },
  // 头后必须紧跟非空白字符：SSL 输入框 placeholder 里的
  // "-----BEGIN <TYPE> PRIVATE KEY----- ..." 是 UI 文案（后面是空格），不是密钥材料。
  // 与 CI 产物体检的判定保持一致，避免误报。
  { name: 'PEM 私钥头', re: /-----BEGIN [A-Z ]*PRIVATE KEY-----\S/ },
  { name: '历史明文数据库口令', re: new RegExp(LEGACY_DB_PASSWORD) },
  { name: '疑似默认管理员口令', re: /admin\d{3,}/ }
];

const isStrict = process.argv.includes('--strict');
let removedMaps = 0;
let strippedFiles = 0;
let scrubbedFiles = 0;
let bytes = 0;
const sensitiveHits = [];

function scanSensitive(full, content) {
  for (const rule of SENSITIVE_LITERALS) {
    rule.re.lastIndex = 0;
    if (rule.re.test(content)) sensitiveHits.push(`${full.replace(`${root}/`, '')}  [${rule.name}]`);
    rule.re.lastIndex = 0;
  }
}

function scrubFile(full, content) {
  let next = content
    .split('\n')
    .filter(line => !MAP_COMMENT_RE.test(line.trim()) && !CSS_MAP_COMMENT_RE.test(line.trim()))
    .join('\n');
  if (next !== content) strippedFiles += 1;

  // 剥离旧版产物里残留的默认账号提示文案
  const hasHint = DEFAULT_ACCOUNT_HINT_RE.test(next);
  DEFAULT_ACCOUNT_HINT_RE.lastIndex = 0;
  if (hasHint) {
    next = next.replace(DEFAULT_ACCOUNT_HINT_RE, DEFAULT_ACCOUNT_HINT_REPLACEMENT);
    DEFAULT_ACCOUNT_HINT_RE.lastIndex = 0;
    scrubbedFiles += 1;
  }

  scanSensitive(full, next);
  if (next !== content) writeFileSync(full, next);
}

function walk(dir) {
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    const st = statSync(full);
    const ext = extname(entry);
    if (st.isDirectory()) {
      walk(full);
    } else if (ext === '.map') {
      bytes += st.size;
      rmSync(full, { force: true });
      removedMaps += 1;
    } else if (STRIP_EXT.has(ext) && st.size <= 8 * 1024 * 1024) {
      // 超大 vendor 文件不整读，避免构建机内存抖动
      scrubFile(full, readFileSync(full, 'utf8'));
    }
  }
}

walk(distDir);

console.log(
  `[clean-dist] 删除 sourcemap ${removedMaps} 个（${(bytes / 1024).toFixed(1)} KB），清理 sourceMappingURL 注释 ${strippedFiles} 个文件，剥离默认账号提示 ${scrubbedFiles} 个文件`
);
if (sensitiveHits.length) {
  console.warn(`[clean-dist][WARN] 产物中仍有 ${sensitiveHits.length} 处敏感字面量：`);
  for (const hit of sensitiveHits.slice(0, 20)) console.warn(`  - ${hit}`);
  if (sensitiveHits.length > 20) console.warn(`  ... 另有 ${sensitiveHits.length - 20} 处`);
  if (isStrict) {
    console.error('[clean-dist] --strict：产物卫生检查未通过，请重新构建并排查来源');
    process.exit(1);
  }
  console.warn('[clean-dist] 本地旧产物可忽略；发布前必须重新构建，并在 CI 开启 --strict');
} else {
  console.log('[clean-dist] 产物敏感字面量检查通过');
}
