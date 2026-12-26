#!/usr/bin/env node
/**
 * 20261226-chenweihua：AI 协作交付门禁（规范 §8.5）。
 *
 * 校验 docs/ai-native/evidence/<TASK-ID>/summary.json 是否为完整 E-A/E-B 证据包：
 *   任务卡存在、必过门禁全部 PASS（SKIPPED 不算通过）、证据附件非空、改动文件存在。
 *
 * 用法：
 *   node scripts/check-ai-delivery.mjs --task FE-AUDIT-100
 *   node scripts/check-ai-delivery.mjs --all
 */
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, isAbsolute, resolve } from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const EVIDENCE_DIR = resolve(ROOT, 'docs/ai-native/evidence');

/** 各任务类型必过门禁；非必过门禁可额外补录，但 status=FAIL 一律阻断 */
export const REQUIRED_GATES = {
  'frontend-page': ['lint', 'typecheck', 'runtime', 'aiGate'],
  'frontend-change': ['lint', 'typecheck', 'runtime', 'aiGate'],
  'frontend-perf': ['lint', 'typecheck', 'runtime', 'perf', 'aiGate'],
  backend: ['lint', 'typecheck', 'unit', 'build', 'aiGate'],
  docs: ['review']
};

const VALID_GATE_STATUS = new Set(['PASS', 'FAIL', 'SKIPPED']);
const REQUIRED_FIELDS = [
  'taskId',
  'title',
  'status',
  'spec',
  'taskType',
  'gates',
  'evidence',
  'files',
  'gaps',
  'finishedAt'
];
/** 证据目录下非任务证据包的工具子目录（如质量闭环运行记录） */
const NON_TASK_DIRS = new Set(['quality-loop']);

function isNonEmptyString(value) {
  return typeof value === 'string' && value.trim().length > 0;
}

function resolveEvidenceFile(evidenceDir, filePath) {
  if (isAbsolute(filePath)) return filePath;
  const fromRoot = resolve(ROOT, filePath);
  if (existsSync(fromRoot)) return fromRoot;
  return resolve(evidenceDir, filePath);
}

function checkFile(path, label, errors) {
  if (!existsSync(path)) {
    errors.push(`${label} 不存在：${path.replace(`${ROOT}/`, '')}`);
    return;
  }
  const stat = statSync(path);
  if (!stat.isFile()) {
    errors.push(`${label} 不是文件：${path.replace(`${ROOT}/`, '')}`);
    return;
  }
  if (stat.size === 0) errors.push(`${label} 为空文件：${path.replace(`${ROOT}/`, '')}`);
}

function validateIdentity(data, expectedTaskId, errors) {
  const taskId = isNonEmptyString(data.taskId) ? data.taskId : null;
  if (!taskId) errors.push('taskId 不能为空');
  if (expectedTaskId && taskId && taskId !== expectedTaskId) {
    errors.push(`taskId 不一致：summary=${taskId}，期望=${expectedTaskId}`);
  }
  if (!isNonEmptyString(data.title)) errors.push('title 不能为空');
  if (data.status !== 'PASS') errors.push(`status 必须为 PASS（当前=${String(data.status)}）`);
  if (!isNonEmptyString(data.finishedAt) || Number.isNaN(Date.parse(data.finishedAt))) {
    errors.push('finishedAt 必须是可解析的日期时间字符串');
  }
  return taskId;
}

function validateSpec(data, errors) {
  if (!isNonEmptyString(data.spec)) {
    errors.push('spec 不能为空（任务卡相对路径）');
    return;
  }
  checkFile(resolve(ROOT, data.spec), '任务卡 spec', errors);
}

function validateGateEntry(name, gate, { requiredGates, errors }) {
  if (!gate || typeof gate !== 'object') {
    errors.push(`门禁 ${name} 必须是对象`);
    return;
  }
  if (!isNonEmptyString(gate.command)) errors.push(`门禁 ${name} 缺少 command`);
  if (!isNonEmptyString(gate.summary)) errors.push(`门禁 ${name} 缺少 summary`);
  if (!VALID_GATE_STATUS.has(gate.status)) {
    errors.push(`门禁 ${name} 的 status 非法：${String(gate.status)}（PASS / FAIL / SKIPPED）`);
    return;
  }
  if (gate.status === 'FAIL') errors.push(`门禁 ${name} 为 FAIL`);
  if (requiredGates?.includes(name) && gate.status !== 'PASS') {
    errors.push(`必过门禁 ${name} 必须为 PASS（当前=${gate.status}）`);
  }
}

function validateGates(data, errors) {
  const requiredGates = REQUIRED_GATES[data.taskType];
  if (!requiredGates) {
    errors.push(`taskType 非法：${String(data.taskType)}（允许：${Object.keys(REQUIRED_GATES).join(' / ')}）`);
  }
  const gates = data.gates && typeof data.gates === 'object' && !Array.isArray(data.gates) ? data.gates : null;
  if (!gates) {
    errors.push('gates 必须是对象（字段名为门禁名，值为 { command, status, summary }）');
    return { passCount: 0, total: 0 };
  }
  for (const name of requiredGates ?? []) {
    if (!(name in gates)) errors.push(`缺少必过门禁：${name}`);
  }
  for (const [name, gate] of Object.entries(gates)) {
    validateGateEntry(name, gate, { requiredGates, errors });
  }
  const passCount = Object.values(gates).filter(gate => gate?.status === 'PASS').length;
  return { passCount, total: Object.keys(gates).length };
}

function validateEvidence(data, dir, errors) {
  if (!Array.isArray(data.evidence) || data.evidence.length === 0) {
    errors.push('evidence 至少需要 1 个证据附件路径');
    return;
  }
  data.evidence.forEach((item, index) => {
    if (!isNonEmptyString(item)) {
      errors.push(`evidence[${index}] 必须是非空路径字符串`);
      return;
    }
    if (/(TODO|待补|placeholder)/i.test(item)) {
      errors.push(`evidence[${index}] 含占位字样：${item}`);
      return;
    }
    checkFile(resolveEvidenceFile(dir, item), `证据附件 evidence[${index}]`, errors);
  });
}

function validateFiles(data, errors) {
  if (!Array.isArray(data.files)) {
    errors.push('files 必须是数组');
    return;
  }
  if (data.taskType !== 'docs' && data.files.length === 0) {
    errors.push('files 至少需要列出 1 个改动文件');
    return;
  }
  data.files.forEach((file, index) => {
    if (!isNonEmptyString(file)) {
      errors.push(`files[${index}] 必须是非空路径字符串`);
      return;
    }
    checkFile(resolve(ROOT, file), `改动文件 files[${index}]`, errors);
  });
}

/**
 * 校验单个任务证据包。
 * @returns {{ errors: string[], taskId: string | null, summary: string }}
 */
export function validateSummary(summaryPath, expectedTaskId, { evidenceDir } = {}) {
  if (!existsSync(summaryPath)) {
    return {
      errors: [`证据摘要不存在：${summaryPath.replace(`${ROOT}/`, '')}`],
      taskId: expectedTaskId ?? null,
      summary: ''
    };
  }

  let data;
  try {
    data = JSON.parse(readFileSync(summaryPath, 'utf8'));
  } catch (e) {
    return { errors: [`summary.json 不是合法 JSON：${e.message}`], taskId: expectedTaskId ?? null, summary: '' };
  }

  const errors = [];
  for (const field of REQUIRED_FIELDS) {
    if (!(field in data)) errors.push(`缺少必填字段：${field}`);
  }
  const dir = evidenceDir ?? dirname(summaryPath);
  const taskId = validateIdentity(data, expectedTaskId, errors);
  validateSpec(data, errors);
  const { passCount, total } = validateGates(data, errors);
  validateEvidence(data, dir, errors);
  validateFiles(data, errors);
  if (!Array.isArray(data.gaps)) errors.push('gaps 必须是数组（可为空）');
  else if (data.gaps.some(gap => !isNonEmptyString(gap))) errors.push('gaps 只能包含非空字符串');

  const summary = `${taskId ?? '(未命名)'} ${data.title ?? ''} gates=${passCount}/${total} evidence=${Array.isArray(data.evidence) ? data.evidence.length : 0}`;
  return { errors, taskId, summary };
}

function collectTargets(taskArg, runAll) {
  if (!runAll) return [{ taskId: taskArg, summaryPath: resolve(EVIDENCE_DIR, taskArg, 'summary.json') }];
  if (!existsSync(EVIDENCE_DIR)) {
    console.error(`证据目录不存在：${EVIDENCE_DIR.replace(`${ROOT}/`, '')}`);
    return [];
  }
  const targets = readdirSync(EVIDENCE_DIR, { withFileTypes: true })
    .filter(entry => entry.isDirectory() && !entry.name.startsWith('_') && !NON_TASK_DIRS.has(entry.name))
    .map(entry => ({ taskId: entry.name, summaryPath: resolve(EVIDENCE_DIR, entry.name, 'summary.json') }));
  if (targets.length === 0) console.error('证据目录下没有任何任务证据包');
  return targets;
}

function runCli() {
  const args = process.argv.slice(2);
  const taskIndex = args.indexOf('--task');
  const taskArg = taskIndex >= 0 ? args[taskIndex + 1] : null;
  const runAll = args.includes('--all');

  if (!runAll && !taskArg) {
    console.error('用法：node scripts/check-ai-delivery.mjs --task <TASK-ID> | --all');
    process.exit(1);
  }

  const targets = collectTargets(taskArg, runAll);
  if (targets.length === 0) process.exit(1);

  let failed = 0;
  for (const target of targets) {
    const { errors, summary } = validateSummary(target.summaryPath, target.taskId, {
      evidenceDir: resolve(EVIDENCE_DIR, target.taskId)
    });
    if (errors.length === 0) {
      console.log(`[PASS] ${summary}`);
    } else {
      failed += 1;
      console.error(`[FAIL] ${summary || target.taskId}`);
      errors.forEach(error => console.error(`  - ${error}`));
    }
  }

  if (failed > 0) {
    console.error(`\n交付门禁未通过：${failed}/${targets.length} 个任务证据包不合格`);
    process.exit(1);
  }
  console.log(`\n交付门禁通过：${targets.length} 个任务证据包全部合格`);
}

const isEntry = process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isEntry) runCli();
