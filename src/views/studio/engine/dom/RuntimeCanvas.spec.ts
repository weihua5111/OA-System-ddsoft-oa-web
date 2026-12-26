/**
 * 运行态画布的依赖守卫（20261215）。
 *
 * 为什么需要：运行态与设计态共用 DomNode 渲染，视觉不会漂移；真正会漂移的是「有人顺手给
 * RuntimeCanvas 引一个设计态模块」（吸附 / 标尺 / 覆盖层 / 框选……），一旦引进来，
 * 预览页的包体与首屏重活就悄悄退回改造前。这里把「运行态可达的设计态模块集合」钉死，
 * 集合只允许缩小，不允许扩大 —— 扩大即测试失败，逼迫改动者先说明理由。
 *
 * 断言口径：静态 import / export-from 边（跳过 type-only 与动态 import()），
 * 用 TypeScript 解析器取边，避免正则把注释里的 import 误判进来。
 */

import { existsSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';
import { describe, expect, it } from 'vitest';

const HERE = dirname(fileURLToPath(import.meta.url));
const SRC = resolve(HERE, '../../../..');
const ENTRY = join(HERE, 'RuntimeCanvas.vue');

const EXT = ['', '.ts', '.vue', '.js', '/index.ts', '/index.vue', '/index.js'];

function resolveSpec(spec: string, fromFile: string): string | null {
  let base: string;
  if (spec.startsWith('@/')) base = join(SRC, spec.slice(2));
  else if (spec.startsWith('.')) base = resolve(dirname(fromFile), spec);
  else return null;
  for (const ext of EXT) {
    const p = base + ext;
    if (existsSync(p) && statSync(p).isFile()) return p;
  }
  return null;
}

function scriptOf(file: string, code: string): string {
  if (!file.endsWith('.vue')) return code;
  const blocks: string[] = [];
  const re = /<script[^>]*>([\s\S]*?)<\/script>/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(code))) blocks.push(m[1]!);
  return blocks.join('\n');
}

function staticSpecsOf(file: string): string[] {
  const text = scriptOf(file, readFileSync(file, 'utf8'));
  const sf = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS);
  const out: string[] = [];
  const visit = (node: ts.Node) => {
    if (ts.isImportDeclaration(node) && ts.isStringLiteral(node.moduleSpecifier)) {
      const clause = node.importClause;
      const named = clause?.namedBindings;
      const allType =
        Boolean(named) &&
        ts.isNamedImports(named!) &&
        named!.elements.length > 0 &&
        named!.elements.every(e => e.isTypeOnly);
      if (!clause || (!clause.isTypeOnly && !allType)) out.push(node.moduleSpecifier.text);
    } else if (ts.isExportDeclaration(node) && node.moduleSpecifier && ts.isStringLiteral(node.moduleSpecifier)) {
      const named = node.exportClause;
      const allType = Boolean(named) && ts.isNamedExports(named!) && named!.elements.every(e => e.isTypeOnly);
      if (!node.isTypeOnly && !allType) out.push(node.moduleSpecifier.text);
    }
    ts.forEachChild(node, visit);
  };
  ts.forEachChild(sf, visit);
  return out;
}

function reachableFrom(start: string): string[] {
  const seen = new Set<string>();
  const queue = [start];
  while (queue.length) {
    const file = queue.shift()!;
    if (seen.has(file)) continue;
    seen.add(file);
    for (const spec of staticSpecsOf(file)) {
      const target = resolveSpec(spec, file);
      if (target && !seen.has(target)) queue.push(target);
    }
  }
  return [...seen];
}

// 设计态模块的识别口径：路径里带这些词即视为设计态专属实现。
const DESIGN_PATTERN =
  /(snap|spacing|assistMarks|sizeMatch|overlayPainter|OverlayCanvas|RulerArea|RulerCanvas|ruler|useBatchDrag|dragCreate|useMarquee|useMeasureHover|measure|VectorOverlay|CropOverlay|rotateSnap|stores\/guides|stores\/selection|stores\/tool|historySnapshot)/i;

/**
 * 当前允许出现在运行态依赖图里的设计态模块。
 * 它们不是「漏网」，是 document.ts / 预览会话复位逻辑带进来的间接依赖：
 *   - spacing / spacingCache / rotateSnap / historySnapshot：文档模型的撤销与几何工具，被 store 引用
 *   - stores/guides|selection|tool：document.ts 里重置编辑态时用到
 * 想把其中任何一条彻底移出运行态，得改 store 本身，属于另一件事；这里只保证集合不扩大。
 */
const ALLOWED_DESIGN_MODULES = [
  'views/studio/core/historySnapshot.ts',
  'views/studio/core/rotateSnap.ts',
  'views/studio/core/spacing.ts',
  'views/studio/core/spacingCache.ts',
  'views/studio/stores/guides.ts',
  'views/studio/stores/selection.ts',
  'views/studio/stores/tool.ts'
];

describe('engine/dom/RuntimeCanvas 依赖守卫', () => {
  const reachable = reachableFrom(ENTRY);
  const rel = (f: string) => relative(SRC, f).replace(/\\/g, '/');

  it('不直接依赖设计态画布容器', () => {
    expect(reachable.map(rel)).not.toContain('views/studio/engine/dom/CanvasDom.vue');
  });

  it('可达的设计态模块集合不得超出基线', () => {
    const hit = reachable
      .map(rel)
      .filter(p => DESIGN_PATTERN.test(p))
      .sort();
    expect(hit).toEqual([...ALLOWED_DESIGN_MODULES].sort());
  });

  it('节点视觉仍由 DomNode 渲染（不复制视觉逻辑）', () => {
    expect(reachable.map(rel)).toContain('views/studio/engine/dom/DomNode.vue');
  });
});
