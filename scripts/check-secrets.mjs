/**
 * 提交前 / CI 密钥扫描（20261114 开源前独立安全审计 M6）。
 *
 * 为什么需要：本仓库历史上出现过 `.env` 中的完整 RSA 私钥、docs 里的明文
 * 数据库口令、源码里的真实管理员口令。只靠人工 review 挡不住第二次。
 *
 * 设计取舍：
 *  - 默认只扫**传入的文件**（pre-commit 传暂存文件，CI 传本次变更文件），
 *    不扫全仓——存量历史问题由 B1–B3 单独清理，避免门禁一上来就全红；
 *  - `--all` 用于 B1–B3 清理完成后做全量验收（扫 git ls-files）；
 *  - 只报高置信度模式，占位符/模板/文档中的尖括号示例不报，减少误报；
 *  - 不打印匹配到的密钥原文，只报文件:行号 + 规则名。
 *
 * 用法：
 *   node scripts/check-secrets.mjs <file1> <file2> ...
 *   node scripts/check-secrets.mjs --staged
 *   node scripts/check-secrets.mjs --all          # 全量（存量命中按基线豁免）
 *   node scripts/check-secrets.mjs --all --strict # 全量且不豁免（B2 清理后的验收）
 *   node scripts/check-secrets.mjs --all --write  # 记录当前全量命中为「存量基线」
 *
 * 基线（scripts/secrets-baseline.json）的存在是为了让 CI 立刻可用：
 * 仓库当前仍残留 B2 的 58 处明文口令（历史文档），这些在清理完成前会让全量
 * 扫描恒红，恒红的门禁等于没有门禁。基线只记录**文件路径 + 命中条数**，
 * 不记录命中内容；条数增加（同一文件又写进新的密钥）仍然阻断。
 * B2 清理完成后执行 --write 把基线刷成空即可。
 */
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const baselinePath = resolve(root, 'scripts/secrets-baseline.json');

const MAX_FILE_BYTES = 2 * 1024 * 1024;
const TEXT_EXT = /\.(?:[cm]?[jt]sx?|vue|json|ya?ml|toml|ini|conf|sh|bash|env|md|txt|html|xml|sql|properties|example|template)$/i;

const RULES = [
  {
    name: 'PEM 私钥头',
    re: /-----BEGIN (?:[A-Z ]+ )?PRIVATE KEY-----/
  },
  {
    name: 'PKCS8/RSA base64 私钥',
    re: /MII(?:Ev|Eow|BO|BI|Ai)[A-Za-z0-9+/]{60,}/
  },
  {
    name: '云厂商 AccessKey',
    re: /(?:AKIA|ASIA)[0-9A-Z]{16}/
  },
  {
    name: '连接串内明文口令',
    re: /(?:postgres(?:ql)?|mysql|redis|mongodb(?:\+srv)?):\/\/[^:\s/]+:(?!<|\$\{|your_|CHANGE_ME|\*)[^\s@'"]{4,}@/
  },
  {
    name: '密钥类字段硬编码赋值',
    re: /(?:password|passwd|appsecret|api[_-]?key|webhook[_-]?secret|access[_-]?key|private[_-]?key)\s*[:=]\s*['"](?!your_|CHANGE_ME|<|\$\{|\*|xxx|\$\$)[^'"\s]{12,}['"]/i
  }
];

/** 明显是占位/文档示例的行，跳过以免误报 */
const PLACEHOLDER_RE = /(?:your[_-]|CHANGE_ME|<[^>]+>|\{\{|\$\{|example\.com|localhost|placeholder|占位|示例)/i;

function git(args) {
  return execFileSync('git', args, { encoding: 'utf8' }).trim();
}

function resolveFiles() {
  const args = process.argv.slice(2);
  if (args.includes('--all')) {
    return git(['ls-files']).split('\n').filter(Boolean);
  }
  if (args.includes('--staged')) {
    return git(['diff', '--cached', '--name-only', '--diff-filter=ACM']).split('\n').filter(Boolean);
  }
  return args.filter(a => !a.startsWith('--'));
}

function isScannable(file) {
  if (file.startsWith('node_modules/') || file.startsWith('dist/') || file.startsWith('.git/')) return false;
  if (file === 'pnpm-lock.yaml' || file.endsWith('.min.js') || file.endsWith('.map')) return false;
  if (!TEXT_EXT.test(file) && !/\.env(?:\..*)?$/.test(file)) return false;
  try {
    return existsSync(file) && statSync(file).isFile() && statSync(file).size <= MAX_FILE_BYTES;
  } catch {
    return false;
  }
}

const files = resolveFiles().filter(isScannable);
const findings = [];

for (const file of files) {
  let content;
  try {
    content = readFileSync(file, 'utf8');
  } catch {
    continue;
  }
  const lines = content.split('\n');
  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];
    if (PLACEHOLDER_RE.test(line)) continue;
    for (const rule of RULES) {
      rule.re.lastIndex = 0;
      if (rule.re.test(line)) {
        findings.push({ file, line: i + 1, rule: rule.name });
      }
    }
  }
}

/** 按文件聚合命中条数（基线以「文件 → 条数」为粒度） */
function countByFile(list) {
  const map = {};
  for (const item of list) map[item.file] = (map[item.file] || 0) + 1;
  return map;
}

const args = process.argv.slice(2);
const isAll = args.includes('--all');
const isStrict = args.includes('--strict');

if (isAll && args.includes('--write')) {
  const counts = countByFile(findings);
  const sorted = Object.fromEntries(Object.entries(counts).sort(([a], [b]) => a.localeCompare(b)));
  writeFileSync(
    baselinePath,
    `${JSON.stringify({ note: '存量命中基线：仅记录文件与条数，不记录内容。清理后执行 --write 刷新。', files: sorted }, null, 2)}\n`
  );
  console.log(`[check-secrets] 存量基线已写入 ${Object.keys(sorted).length} 个文件 / ${findings.length} 条`);
  process.exit(0);
}

let blocking = findings;

if (isAll && !isStrict && existsSync(baselinePath)) {
  const base = JSON.parse(readFileSync(baselinePath, 'utf8')).files || {};
  const legacy = [];
  const used = {};
  blocking = findings.filter(item => {
    const allowed = base[item.file] || 0;
    const already = used[item.file] || 0;
    // 同一文件最多豁免「基线条数」条；超出的（新写进去的密钥）照样阻断
    if (already < allowed) {
      used[item.file] = already + 1;
      legacy.push(item);
      return false;
    }
    return true;
  });
  if (legacy.length) {
    console.log(`[check-secrets] 存量豁免 ${legacy.length} 条（B2 清理项，见审计报告）；新增 ${blocking.length} 条`);
  }
}

if (blocking.length) {
  console.error('[check-secrets] 检测到疑似硬编码密钥/口令，已阻止提交：');
  for (const item of blocking.slice(0, 50)) console.error(`  - ${item.file}:${item.line}  [${item.rule}]`);
  if (blocking.length > 50) console.error(`  ... 另有 ${blocking.length - 50} 条`);
  console.error('[check-secrets] 确认是误报时请改为占位符或走环境变量，不要直接跳过门禁。');
  process.exit(1);
}

console.log(`[check-secrets] 已扫描 ${files.length} 个文件，未发现新增硬编码密钥。`);
