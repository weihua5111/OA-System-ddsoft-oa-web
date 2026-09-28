/**
 * 文档 ↔ 代码路径同步（文档 11 §7.18 D20.13）。
 *
 * 意图：权威台账「落点」写了文件就必须真实存在，防止清单与实现脱钩。
 * 约束：
 *   1. 只扫权威白名单（文档 12 + PROGRESS；00/06/08 含过期路径，暂不进门禁）；
 *   2. 文档 12：只取 ✅/🔶 行的落点列；
 *   3. PROGRESS：全文反引号路径；
 *   4. 相对路径支持唯一后缀命中（如 panels/X.vue → components/panels/X.vue）；
 *   5. 裸文件名必须唯一，否则报歧义；
 *   6. 支持 `{a,b}` 花括号展开。
 * 20260924-chenweihua
 */

import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, normalize } from 'node:path';

const CODE_EXT = /\.(?:ts|tsx|vue|css|mjs|js|cjs)$/i;
const BACKTICK_PATH = /`([^`]+?\.(?:ts|tsx|vue|css|mjs|js|cjs))`/gi;

/**
 * 权威台账（相对 docs/Studio）。
 * 00/06/08 评估后含过期/仓外路径，暂不纳入硬门禁（见 MEMORY）。20260924-chenweihua
 */
export const AUTHORITATIVE_DOC_NAMES = [
  '20260917-Studio综合设计工具-12-实现状态总台账与超高性能基线.md',
  'PROGRESS.md'
] as const;

/** 按落点列解析的台账文 */
export const LEDGER_DOC_NAMES = new Set<string>([
  '20260917-Studio综合设计工具-12-实现状态总台账与超高性能基线.md'
]);

export type DocRefIssueKind = 'missing' | 'ambiguous';

export interface DocRefIssue {
  doc: string;
  raw: string;
  candidate: string;
  kind: DocRefIssueKind;
  hits?: string[];
}

export function expandBracePath(raw: string): string[] {
  const trimmed = raw.trim().replace(/\\/g, '/');
  const open = trimmed.indexOf('{');
  const close = trimmed.indexOf('}', open + 1);
  if (open < 0 || close < 0) return [trimmed];

  const prefix = trimmed.slice(0, open);
  const suffix = trimmed.slice(close + 1);
  const parts = trimmed
    .slice(open + 1, close)
    .split(',')
    .map(p => p.trim())
    .filter(Boolean);
  if (parts.length === 0) return [trimmed];
  return parts.map(p => `${prefix}${p}${suffix}`);
}

function normalizeRawPath(raw: string): string | null {
  let value = raw.trim().replace(/[，。；;、）)\]]+$/u, '');
  if (!CODE_EXT.test(value)) return null;
  if (/\s/.test(value) || value.includes('(')) return null;
  return value;
}

export function extractCodePaths(markdown: string): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  BACKTICK_PATH.lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = BACKTICK_PATH.exec(markdown)) !== null) {
    const raw = normalizeRawPath(match[1]!);
    if (!raw || seen.has(raw)) continue;
    seen.add(raw);
    out.push(raw);
  }
  return out;
}

/**
 * 只从「状态为 ✅/🔶」的表格行里取落点列。
 * 约定：单元格恰好为 ✅ 或 🔶 → 下一格为落点。
 */
export function extractLedgerDropPaths(markdown: string): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  const lines = markdown.split(/\r?\n/);

  for (const line of lines) {
    if (!line.includes('|') || (!line.includes('✅') && !line.includes('🔶'))) continue;
    const cells = line.split('|').map(c => c.trim());
    for (let i = 0; i < cells.length; i += 1) {
      const cell = cells[i]!;
      if (cell !== '✅' && cell !== '🔶') continue;
      const drop = cells[i + 1] ?? '';
      BACKTICK_PATH.lastIndex = 0;
      let match: RegExpExecArray | null;
      while ((match = BACKTICK_PATH.exec(drop)) !== null) {
        const raw = normalizeRawPath(match[1]!);
        if (!raw || seen.has(raw)) continue;
        seen.add(raw);
        out.push(raw);
      }
    }
  }
  return out;
}

export function extractPathsForDoc(fileName: string, markdown: string): string[] {
  if (LEDGER_DOC_NAMES.has(fileName)) return extractLedgerDropPaths(markdown);
  return extractCodePaths(markdown);
}

export interface StudioFileIndex {
  relFiles: Set<string>;
  byBase: Map<string, string[]>;
  /** 预计算：相对路径列表，供后缀匹配 */
  relList: string[];
}

export function buildStudioFileIndex(studioRoot: string): StudioFileIndex {
  const relFiles = new Set<string>();
  const byBase = new Map<string, string[]>();
  const stack = [''];

  while (stack.length > 0) {
    const relDir = stack.pop()!;
    const absDir = relDir ? join(studioRoot, relDir) : studioRoot;
    let entries: string[];
    try {
      entries = readdirSync(absDir);
    } catch {
      continue;
    }
    for (const name of entries) {
      if (name === 'node_modules' || name.startsWith('.')) continue;
      const abs = join(absDir, name);
      let st;
      try {
        st = statSync(abs);
      } catch {
        continue;
      }
      const rel = relDir ? `${relDir}/${name}` : name;
      if (st.isDirectory()) {
        stack.push(rel.replace(/\\/g, '/'));
        continue;
      }
      if (!st.isFile()) continue;
      const norm = rel.replace(/\\/g, '/');
      relFiles.add(norm);
      const list = byBase.get(name);
      if (list) list.push(norm);
      else byBase.set(name, [norm]);
    }
  }
  return { relFiles, byBase, relList: [...relFiles] };
}

export type PathResolveResult =
  | { ok: true }
  | { ok: false; kind: 'missing' }
  | { ok: false; kind: 'ambiguous'; hits: string[] };

function uniqueSuffixHits(index: StudioFileIndex, needle: string): string[] {
  const hits: string[] = [];
  for (const rel of index.relList) {
    if (rel === needle || rel.endsWith(`/${needle}`)) hits.push(rel);
  }
  return hits;
}

/**
 * 解析候选路径。
 * 顺序：精确相对路径 → 唯一后缀 → 裸名唯一。
 */
export function resolvePathInStudio(index: StudioFileIndex, relPath: string): PathResolveResult {
  let normalized = normalize(relPath.replace(/\\/g, '/')).replace(/\\/g, '/');
  if (normalized.startsWith('..')) return { ok: false, kind: 'missing' };

  const prefix = 'src/views/studio/';
  if (normalized.startsWith(prefix)) {
    normalized = normalized.slice(prefix.length);
  }

  if (index.relFiles.has(normalized)) return { ok: true };

  if (normalized.includes('/')) {
    const suffixHits = uniqueSuffixHits(index, normalized);
    if (suffixHits.length === 1) return { ok: true };
    if (suffixHits.length > 1) return { ok: false, kind: 'ambiguous', hits: suffixHits };
    return { ok: false, kind: 'missing' };
  }

  const hits = index.byBase.get(normalized) ?? [];
  if (hits.length === 1) return { ok: true };
  if (hits.length === 0) return { ok: false, kind: 'missing' };
  return { ok: false, kind: 'ambiguous', hits: [...hits] };
}

export function pathInStudioIndex(index: StudioFileIndex, relPath: string): boolean {
  return resolvePathInStudio(index, relPath).ok;
}

export interface CheckDocRefsOptions {
  studioRoot: string;
  docFiles: string[];
  allowMissing?: ReadonlySet<string>;
  index?: StudioFileIndex;
}

export function findDocRefIssues(options: CheckDocRefsOptions): DocRefIssue[] {
  const { studioRoot, docFiles, allowMissing = new Set() } = options;
  const index = options.index ?? buildStudioFileIndex(studioRoot);
  const issues: DocRefIssue[] = [];

  for (const absDoc of docFiles) {
    const docKey = absDoc.replace(/\\/g, '/');
    const fileName = docKey.split('/').pop() ?? docKey;
    let text: string;
    try {
      text = readFileSync(absDoc, 'utf8');
    } catch {
      continue;
    }
    for (const raw of extractPathsForDoc(fileName, text)) {
      for (const candidate of expandBracePath(raw)) {
        const keyPair = `${docKey}\t${candidate}`;
        if (allowMissing.has(candidate) || allowMissing.has(keyPair)) continue;
        const resolved = resolvePathInStudio(index, candidate);
        if (resolved.ok) continue;
        issues.push({
          doc: docKey,
          raw,
          candidate,
          kind: resolved.kind,
          hits: resolved.kind === 'ambiguous' ? resolved.hits : undefined
        });
      }
    }
  }
  return issues;
}

export function summarizeIssuesGrouped(issues: DocRefIssue[]): string {
  const missing = issues.filter(i => i.kind === 'missing');
  const ambiguous = issues.filter(i => i.kind === 'ambiguous');
  const blocks: string[] = [];

  if (missing.length > 0) {
    blocks.push(
      `[缺文件 ${missing.length}]`,
      ...missing.slice(0, 40).map(m => {
        const leaf = m.doc.split('/').pop() ?? m.doc;
        return `  ${m.candidate}  ←  ${m.raw}  (${leaf})`;
      })
    );
  }
  if (ambiguous.length > 0) {
    blocks.push(
      `[裸名歧义 ${ambiguous.length}]`,
      ...ambiguous.slice(0, 40).map(m => {
        const leaf = m.doc.split('/').pop() ?? m.doc;
        const hits = (m.hits ?? []).join(', ');
        return `  ${m.candidate}  →  ${hits}  (${leaf})`;
      })
    );
  }
  return blocks.join('\n');
}

export function summarizeMisses(issues: DocRefIssue[]): string[] {
  return issues.map(m => {
    const leaf = m.doc.split('/').pop() ?? m.doc;
    if (m.kind === 'ambiguous') {
      return `${m.candidate} [歧义] → ${(m.hits ?? []).join(', ')}  (${leaf})`;
    }
    return `${m.candidate}  ←  ${m.raw}  (${leaf})`;
  });
}

export function assertStudioRoot(studioRoot: string): boolean {
  return existsSync(studioRoot) && statSync(studioRoot).isDirectory();
}

export function resolveAuthoritativeDocs(docsStudioDir: string): string[] {
  const out: string[] = [];
  for (const name of AUTHORITATIVE_DOC_NAMES) {
    const abs = join(docsStudioDir, name);
    if (existsSync(abs)) out.push(abs);
  }
  return out;
}
