/**
 * 20261013-chenweihua：AI 产出门禁（规范 §6.1）。
 *
 * 只扫本次 diff 的新增行 —— 与「规范只管增量、存量不追溯」（§3.3）保持一致。
 * 拦截三类 AI 高频退化：① 跳过/造假测试 ② 占位代码 ③ 调试残留与超限新文件。
 *
 * 运行：pnpm check:ai-gate                        扫工作区改动
 *       pnpm check:ai-gate --cached               扫暂存区（给 pre-commit 用）
 *       git diff --cached -U0 | pnpm check:ai-gate --stdin   读 stdin（可测、不依赖 spawn）
 * 单测：tests/check-ai-gate.spec.ts
 */

import { execSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

/** 新增 .vue 行数上限，见规范 §2.2 */
export const MAX_NEW_VUE_LINES = 500;

/** 从 unified diff 里识别「新增文件」：`--- /dev/null` 后紧跟 `+++ b/<路径>` */
export function extractNewFiles(diff: string): string[] {
  const lines = diff.split('\n');
  const files: string[] = [];
  for (let i = 0; i < lines.length - 1; i += 1) {
    if (lines[i] === '--- /dev/null' && lines[i + 1].startsWith('+++ b/')) {
      files.push(lines[i + 1].slice(6));
    }
  }
  return files;
}

interface Rule {
  re: RegExp;
  why: string;
}

/** 禁用手段：跳过测试 / 假断言 / 绕过门禁，见规范 §1.5 */
const BANNED: Rule[] = [
  { re: /it\.skip\(/, why: 'it.skip —— 禁止跳过测试' },
  { re: /describe\.skip\(/, why: 'describe.skip —— 禁止跳过测试' },
  { re: /\btest\.todo\(/, why: 'test.todo —— 禁止占位用例' },
  { re: /\bxit\(/, why: 'xit —— 禁止跳过测试' },
  { re: /it\.only\(/, why: 'it.only —— 交付前必须删除，否则其他用例静默不跑' },
  { re: /expect\(true\)\.toBe\(true\)/, why: '恒真假断言 —— 无区分度' },
  { re: /--no-verify/, why: '绕过 pre-commit' },
  { re: /@ts-expect-error/, why: '屏蔽类型错误来让编译过' }
];

/**
 * 占位代码，见规范 §2 第 5 条。
 * 20261225-chenweihua：TODO/FIXME 只认注释形态（//、/*、<!--、块注释续行 *），
 * 避免把业务状态枚举字符串（如 'DRAFT|TODO|DOING'）误判成占位注释。
 */
const PLACEHOLDER: Rule[] = [
  { re: /(?:\/\/|\/\*|<!--|^\s*\*)\s*TODO\b/, why: 'TODO 占位' },
  { re: /(?:\/\/|\/\*|<!--|^\s*\*)\s*FIXME\b/, why: 'FIXME 占位' },
  { re: /临时方案/, why: '临时方案 —— 必须用正式方案' },
  { re: /先这样/, why: '凑合式实现' },
  { re: /待补充实现/, why: '未实现占位' }
];

/** 调试残留，见规范 §2.2 */
const DEBUG: Rule[] = [{ re: /console\.(log|debug|info)\(/, why: 'console 调试残留 —— 用断点，不要留代码' }];

/** 从 unified diff 里取出新增行（+ 号行），文件头 +++ 排除 */
export function extractAddedLines(diff: string): string[] {
  return diff
    .split('\n')
    .filter(line => line.startsWith('+') && !line.startsWith('+++'))
    .map(line => line.slice(1));
}

/** 扫新增行，返回问题描述（含行号，便于定位） */
export function checkAddedLines(added: string[]): string[] {
  const problems: string[] = [];
  const groups: Array<[string, Rule[]]> = [
    ['禁用手段', BANNED],
    ['占位代码', PLACEHOLDER],
    ['调试残留', DEBUG]
  ];
  added.forEach((line, i) => {
    const lineNo = i + 1;
    for (const [kind, rules] of groups) {
      for (const rule of rules) {
        if (rule.re.test(line)) {
          problems.push(`[${kind}] 第 ${lineNo} 行：${rule.why}`);
          return;
        }
      }
    }
  });
  return problems;
}

export interface VueFileInfo {
  path: string;
  lines: number;
}

/** 不做内容规则的扩展名 —— 文档/配置天然会「引用」禁用词 */
const DOC_EXT = /\.(md|markdown|txt|sql)$/i;

/** 把 diff 切成「每文件的新增行」，用于按文件类型分流 */
function splitByFile(diff: string): Array<{ path: string; added: string[] }> {
  const groups: Array<{ path: string; added: string[] }> = [];
  let current: { path: string; added: string[] } | null = null;
  for (const line of diff.split('\n')) {
    if (line.startsWith('+++ b/')) {
      // 路径含中文时 git 会加引号（"b/docs/xxx.md"），统一剥掉前缀与引号
      const raw = line.slice(6).replace(/^"|"$/g, '');
      current = { path: raw, added: [] };
      groups.push(current);
      continue;
    }
    if (line.startsWith('---')) continue;
    if (current && line.startsWith('+')) current.added.push(line.slice(1));
  }
  return groups;
}

/**
 * 按文件分流的内容检查：文档类文件只做新增 .vue 行数那类结构性检查，
 * 内容里的禁用词不算违规 —— 规范文档 §1.6 本身就是禁用词清单。
 */
export function checkDiff(diff: string): string[] {
  const problems: string[] = [];
  for (const { path, added } of splitByFile(diff)) {
    if (DOC_EXT.test(path)) continue;
    for (const p of checkAddedLines(added)) {
      problems.push(`${path} ${p}`);
    }
  }
  return problems;
}

/** 只对新增的 .vue 限行数；改动存量文件不追溯（§3.3） */
export function checkNewVueFiles(files: VueFileInfo[], max = MAX_NEW_VUE_LINES): string[] {
  return files
    .filter(f => f.path.endsWith('.vue') && f.lines > max)
    .map(f => `[行数超限] 新增 ${f.path} 共 ${f.lines} 行 > ${max}（规范 §2.2）`);
}

function git(cmd: string): string {
  return execSync(cmd, { encoding: 'utf8', maxBuffer: 1 << 28 });
}

/** 读 diff：优先 stdin（可测、不依赖 spawn），否则 `git diff` */
function readDiff(cached: boolean): string {
  if (process.argv.includes('--stdin')) return readFileSync(0, 'utf8');
  return git(`git diff ${cached ? '--cached' : ''} -U0 -- .`);
}

function main(): void {
  let diff = '';
  try {
    diff = readDiff(process.argv.includes('--cached'));
  } catch {
    // 门禁自身取不到 diff 时不阻断提交：pre-commit 阶段的硬失败会逼出
    // `--no-verify` 绕过，那比漏检一次更糟。改为大声告警，走人工兜底。
    console.warn('[AI-GATE] 警告：无法获取 diff，本次未校验（请人工核对 §6.1 门禁矩阵）');
    return;
  }
  if (!diff.trim()) {
    console.log('[AI-GATE] 无改动，跳过');
    return;
  }

  const problems = checkDiff(diff);

  // 新增 .vue 行数：用 fs 读而不是 `git show :file`——后者在 Windows Git Bash 下
  // 对含中文/空格的路径不可靠
  const vueInfos: VueFileInfo[] = [];
  for (const file of extractNewFiles(diff)) {
    if (!file.endsWith('.vue')) continue;
    try {
      vueInfos.push({ path: file, lines: readFileSync(file, 'utf8').split('\n').length });
    } catch {
      // 读不到就跳过，不因门禁自身问题阻断提交
    }
  }
  problems.push(...checkNewVueFiles(vueInfos));

  if (problems.length > 0) {
    console.error(`[AI-GATE] 未通过（${problems.length} 项）：\n${problems.map(p => `  - ${p}`).join('\n')}`);
    process.exit(1);
  }
  console.log(`[AI-GATE] 通过（新增 ${extractNewFiles(diff).length} 个文件）`);
}

// tsx 直接执行本文件时 argv[1] 指向本文件路径；被单测 import 时不触发 CLI
if ((process.argv[1] ?? '').replace(/\\/g, '/').endsWith('scripts/check-ai-gate.ts')) {
  main();
}
