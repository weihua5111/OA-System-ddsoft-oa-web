/**
 * 事件布尔表达式：递归下降解析 + 求值 + 条件构造器（文档 34 §7 / E2-T5）。
 *
 * 意图：条件/变量读值共用一套 DSL；禁止 eval / new Function。
 * 约束：长度 ≤500；求值深度 ≤20；失败不抛，走「否则」。
 * 20260923-chenweihua
 */

import type { EventAction, EventConditionBranch } from '../../types/event';
import { type BuiltinSnapshot, emptyBuiltinSnapshot, isBuiltinName, resolveBuiltin } from './builtin';
import {
  MAX_EVAL_DEPTH,
  MAX_EVAL_STEPS,
  MAX_EXPR_LEN,
  MAX_PARSE_DEPTH,
  isDangerousIdentifier,
  readOwnProperty
} from './expressionSafety';

const MAX_ELSE_IF = 5;

// —— 求值上下文 ——

/** 表达式可读的节点投影（一期只读 props / 状态位） */
export interface ExprNodeView {
  props?: Record<string, unknown>;
  isSelected?: boolean;
  isEnabled?: boolean;
  /** true = 可见；缺省 true */
  isVisible?: boolean;
  isFocused?: boolean;
}

export interface EvalContext {
  /** 变量名 → 当前值（含 global/page/local 已合并） */
  variables: ReadonlyMap<string, string | number | boolean>;
  builtins?: BuiltinSnapshot;
  /** 按节点 name 解析；找不到返回 null */
  resolveNode?: (name: string) => ExprNodeView | null;
}

export type Scalar = string | number | boolean | null;

export type EvalOk = { ok: true; value: Scalar };
export type EvalFail = { ok: false; reason: string };
export type EvalResult = EvalOk | EvalFail;

// —— AST ——

type AstNode =
  | { kind: 'lit'; value: string | number | boolean }
  | { kind: 'ident'; name: string }
  | { kind: 'unary'; op: '!'; arg: AstNode }
  | { kind: 'binary'; op: BinaryOp; left: AstNode; right: AstNode }
  | { kind: 'member'; root: string; path: string[] }
  | { kind: 'call'; name: 'len'; arg: AstNode };

type BinaryOp = '&&' | '||' | '==' | '!=' | '<' | '>' | '<=' | '>=';

type Token =
  | { t: 'num'; v: number }
  | { t: 'str'; v: string }
  | { t: 'ident'; v: string }
  | { t: 'op'; v: string }
  | { t: 'paren'; v: '(' | ')' }
  | { t: 'dot' }
  | { t: 'eof' };

// —— 词法 ——

function isIdentStart(ch: string): boolean {
  return /[\p{L}_$]/u.test(ch);
}

function isIdentCont(ch: string): boolean {
  return /[\p{L}\p{N}_$]/u.test(ch);
}

function tokenize(src: string): Token[] | null {
  const out: Token[] = [];
  let i = 0;
  const n = src.length;
  while (i < n) {
    const ch = src[i]!;
    if (ch === ' ' || ch === '\t' || ch === '\n' || ch === '\r') {
      i += 1;
      continue;
    }
    if (ch === '(' || ch === ')') {
      out.push({ t: 'paren', v: ch });
      i += 1;
      continue;
    }
    if (ch === '.') {
      out.push({ t: 'dot' });
      i += 1;
      continue;
    }
    if (ch === '"' || ch === "'") {
      const quote = ch;
      i += 1;
      let buf = '';
      while (i < n && src[i] !== quote) {
        if (src[i] === '\\' && i + 1 < n) {
          buf += src[i + 1];
          i += 2;
          continue;
        }
        buf += src[i];
        i += 1;
      }
      if (i >= n) return null;
      i += 1;
      out.push({ t: 'str', v: buf });
      continue;
    }
    if (ch >= '0' && ch <= '9') {
      let j = i + 1;
      while (j < n && ((src[j]! >= '0' && src[j]! <= '9') || src[j] === '.')) j += 1;
      const num = Number(src.slice(i, j));
      if (!Number.isFinite(num)) return null;
      out.push({ t: 'num', v: num });
      i = j;
      continue;
    }
    // 双字符运算符优先
    const two = src.slice(i, i + 2);
    if (two === '&&' || two === '||' || two === '==' || two === '!=' || two === '<=' || two === '>=') {
      out.push({ t: 'op', v: two });
      i += 2;
      continue;
    }
    if (ch === '!' || ch === '<' || ch === '>') {
      out.push({ t: 'op', v: ch });
      i += 1;
      continue;
    }
    if (isIdentStart(ch)) {
      let j = i + 1;
      while (j < n && isIdentCont(src[j]!)) j += 1;
      out.push({ t: 'ident', v: src.slice(i, j) });
      i = j;
      continue;
    }
    return null;
  }
  out.push({ t: 'eof' });
  return out;
}

// —— 语法 ——

class Parser {
  private i = 0;
  constructor(private readonly tokens: Token[]) {}

  parse(): AstNode | null {
    const node = this.parseOr(0);
    if (!node || this.peek().t !== 'eof') return null;
    return node;
  }

  private peek(): Token {
    return this.tokens[this.i] ?? { t: 'eof' };
  }

  private take(): Token {
    const t = this.peek();
    this.i += 1;
    return t;
  }

  private parseOr(depth: number): AstNode | null {
    if (depth > MAX_PARSE_DEPTH) return null;
    let left = this.parseAnd(depth);
    if (!left) return null;
    while (this.peek().t === 'op' && (this.peek() as { t: 'op'; v: string }).v === '||') {
      this.take();
      const right = this.parseAnd(depth);
      if (!right) return null;
      left = { kind: 'binary', op: '||', left, right };
    }
    return left;
  }

  private parseAnd(depth: number): AstNode | null {
    if (depth > MAX_PARSE_DEPTH) return null;
    let left = this.parseNot(depth);
    if (!left) return null;
    while (this.peek().t === 'op' && (this.peek() as { t: 'op'; v: string }).v === '&&') {
      this.take();
      const right = this.parseNot(depth);
      if (!right) return null;
      left = { kind: 'binary', op: '&&', left, right };
    }
    return left;
  }

  private parseNot(depth: number): AstNode | null {
    if (depth > MAX_PARSE_DEPTH) return null;
    if (this.peek().t === 'op' && (this.peek() as { t: 'op'; v: string }).v === '!') {
      this.take();
      const arg = this.parseNot(depth + 1);
      if (!arg) return null;
      return { kind: 'unary', op: '!', arg };
    }
    return this.parseCompare(depth);
  }

  private parseCompare(depth: number): AstNode | null {
    if (depth > MAX_PARSE_DEPTH) return null;
    const left = this.parsePrimary(depth);
    if (!left) return null;
    const p = this.peek();
    if (p.t !== 'op') return left;
    const op = p.v;
    if (op !== '==' && op !== '!=' && op !== '<' && op !== '>' && op !== '<=' && op !== '>=') {
      return left;
    }
    this.take();
    const right = this.parsePrimary(depth);
    if (!right) return null;
    return { kind: 'binary', op, left, right };
  }

  private parsePrimary(depth: number): AstNode | null {
    if (depth > MAX_PARSE_DEPTH) return null;
    const t = this.peek();
    if (t.t === 'paren' && t.v === '(') {
      this.take();
      const inner = this.parseOr(depth + 1);
      if (!inner) return null;
      const close = this.take();
      if (close.t !== 'paren' || close.v !== ')') return null;
      return inner;
    }
    if (t.t === 'num') {
      this.take();
      return { kind: 'lit', value: t.v };
    }
    if (t.t === 'str') {
      this.take();
      return { kind: 'lit', value: t.v };
    }
    if (t.t === 'ident') {
      const name = t.v;
      this.take();
      if (name === 'true') return { kind: 'lit', value: true };
      if (name === 'false') return { kind: 'lit', value: false };
      if (isDangerousIdentifier(name)) return null;
      // len(...)
      if (name === 'len' && this.peek().t === 'paren' && (this.peek() as { t: 'paren'; v: string }).v === '(') {
        this.take();
        const arg = this.parseOr(depth + 1);
        if (!arg) return null;
        const close = this.take();
        if (close.t !== 'paren' || close.v !== ')') return null;
        return { kind: 'call', name: 'len', arg };
      }
      // member: a.b.c
      if (this.peek().t === 'dot') {
        const path: string[] = [];
        while (this.peek().t === 'dot') {
          this.take();
          const part = this.take();
          if (part.t !== 'ident') return null;
          if (isDangerousIdentifier(part.v) || path.length >= MAX_EVAL_DEPTH) return null;
          path.push(part.v);
        }
        return { kind: 'member', root: name, path };
      }
      return { kind: 'ident', name };
    }
    return null;
  }
}

/** AST 缓存：同串只解析一次 */
const astCache = new Map<string, AstNode | null>();

export function parseExpression(src: string): AstNode | null {
  if (src.length > MAX_EXPR_LEN) return null;
  const hit = astCache.get(src);
  if (hit !== undefined) return hit;
  const tokens = tokenize(src.trim());
  if (!tokens) {
    astCache.set(src, null);
    return null;
  }
  const ast = new Parser(tokens).parse();
  astCache.set(src, ast);
  return ast;
}

/** 单测 / 热重载可清缓存 */
export function clearExpressionCache(): void {
  astCache.clear();
}

// —— 求值 ——

function toBool(v: Scalar): boolean {
  if (typeof v === 'boolean') return v;
  if (typeof v === 'number') return v !== 0 && !Number.isNaN(v);
  if (typeof v === 'string') return v.length > 0;
  return false;
}

function compare(op: BinaryOp, left: Scalar, right: Scalar): boolean | null {
  if (op === '==') return left === right;
  if (op === '!=') return left !== right;
  // 数值比较：两侧均可 Number()
  const a = typeof left === 'number' ? left : Number(left);
  const b = typeof right === 'number' ? right : Number(right);
  if (!Number.isFinite(a) || !Number.isFinite(b)) return null;
  if (op === '<') return a < b;
  if (op === '>') return a > b;
  if (op === '<=') return a <= b;
  if (op === '>=') return a >= b;
  return null;
}

function resolveIdent(name: string, ctx: EvalContext): EvalResult {
  if (isDangerousIdentifier(name)) return { ok: false, reason: `禁止访问标识 ${name}` };
  if (isBuiltinName(name)) {
    const v = resolveBuiltin(name, ctx.builtins ?? emptyBuiltinSnapshot());
    if (v === undefined) return { ok: false, reason: `未知内置 ${name}` };
    return { ok: true, value: v };
  }
  if (ctx.variables.has(name)) {
    return { ok: true, value: ctx.variables.get(name)! };
  }
  return { ok: false, reason: `未知变量 ${name}` };
}

function resolveMember(root: string, path: string[], ctx: EvalContext): EvalResult {
  if (isDangerousIdentifier(root) || path.some(part => isDangerousIdentifier(part))) {
    return { ok: false, reason: '非法成员访问' };
  }
  const node = ctx.resolveNode?.(root) ?? null;
  if (!node) return { ok: false, reason: `未知节点 ${root}` };
  if (path.length === 1) {
    const key = path[0]!;
    if (key === 'isSelected') return { ok: true, value: Boolean(node.isSelected) };
    if (key === 'isEnabled') return { ok: true, value: node.isEnabled !== false };
    if (key === 'isVisible') return { ok: true, value: node.isVisible !== false };
    if (key === 'isFocused') return { ok: true, value: Boolean(node.isFocused) };
  }
  if (path[0] === 'props' && path.length === 2) {
    const raw = readOwnProperty(node.props, path[1]!);
    if (typeof raw === 'string' || typeof raw === 'number' || typeof raw === 'boolean') {
      return { ok: true, value: raw };
    }
    if (raw == null) return { ok: true, value: null };
    return { ok: false, reason: `属性类型不支持 ${root}.props.${path[1]}` };
  }
  return { ok: false, reason: `非法成员 ${root}.${path.join('.')}` };
}

function evalAst(ast: AstNode, ctx: EvalContext, depth: number, steps: { n: number }): EvalResult {
  steps.n += 1;
  if (steps.n > MAX_EVAL_STEPS) return { ok: false, reason: '求值步数超限' };
  if (depth > MAX_EVAL_DEPTH) return { ok: false, reason: '求值深度超限' };
  switch (ast.kind) {
    case 'lit':
      return { ok: true, value: ast.value };
    case 'ident':
      return resolveIdent(ast.name, ctx);
    case 'unary': {
      const inner = evalAst(ast.arg, ctx, depth + 1, steps);
      if (!inner.ok) return inner;
      return { ok: true, value: !toBool(inner.value) };
    }
    case 'binary': {
      if (ast.op === '&&' || ast.op === '||') {
        const left = evalAst(ast.left, ctx, depth + 1, steps);
        if (!left.ok) return left;
        const lb = toBool(left.value);
        if (ast.op === '&&' && !lb) return { ok: true, value: false };
        if (ast.op === '||' && lb) return { ok: true, value: true };
        const right = evalAst(ast.right, ctx, depth + 1, steps);
        if (!right.ok) return right;
        return { ok: true, value: toBool(right.value) };
      }
      const left = evalAst(ast.left, ctx, depth + 1, steps);
      if (!left.ok) return left;
      const right = evalAst(ast.right, ctx, depth + 1, steps);
      if (!right.ok) return right;
      const cmp = compare(ast.op, left.value, right.value);
      if (cmp == null) return { ok: false, reason: '比较失败' };
      return { ok: true, value: cmp };
    }
    case 'member':
      return resolveMember(ast.root, ast.path, ctx);
    case 'call': {
      const arg = evalAst(ast.arg, ctx, depth + 1, steps);
      if (!arg.ok) return arg;
      if (ast.name === 'len') {
        if (typeof arg.value === 'string') return { ok: true, value: arg.value.length };
        if (arg.value == null) return { ok: true, value: 0 };
        return { ok: false, reason: 'len 仅支持字符串' };
      }
      return { ok: false, reason: '未知函数' };
    }
    default:
      return { ok: false, reason: '未知 AST' };
  }
}

/**
 * 求值表达式。失败返回 ok:false（调用方走「否则」）。
 */
export function evaluateExpression(src: string, ctx: EvalContext): EvalResult {
  if (!src || src.length > MAX_EXPR_LEN) {
    return { ok: false, reason: '表达式为空或超长' };
  }
  const ast = parseExpression(src);
  if (!ast) return { ok: false, reason: '解析失败' };
  return evalAst(ast, ctx, 0, { n: 0 });
}

/** 布尔语境：失败视为 false（否则分支） */
export function evaluateBoolean(src: string, ctx: EvalContext): boolean {
  const r = evaluateExpression(src, ctx);
  return r.ok ? toBool(r.value) : false;
}

/**
 * 编译一条分支的子句：AND/OR 组合。
 * 无子句 = else 分支（恒 true）。
 */
export function evaluateClauses(
  clauses: readonly { expression: string }[],
  op: 'and' | 'or' | undefined,
  ctx: EvalContext
): boolean {
  if (!clauses.length) return true;
  const mode = op === 'or' ? 'or' : 'and';
  if (mode === 'and') {
    for (const c of clauses) {
      if (!evaluateBoolean(c.expression, ctx)) return false;
    }
    return true;
  }
  for (const c of clauses) {
    if (evaluateBoolean(c.expression, ctx)) return true;
  }
  return false;
}

/**
 * 多分支条件构造器：按顺序命中第一条；全未命中返回 []。
 * else-if 最多 5 个（含首个 if 共 6 条有条件分支 + 1 条 else）。
 */
export function pickConditionActions(
  branches: readonly EventConditionBranch[] | null | undefined,
  ctx: EvalContext
): EventAction[] {
  if (!branches?.length) return [];
  let elseIfCount = 0;
  for (let i = 0; i < branches.length; i += 1) {
    const b = branches[i]!;
    const isElse = !b.clauses?.length;
    if (!isElse && i > 0) {
      elseIfCount += 1;
      if (elseIfCount > MAX_ELSE_IF) continue;
    }
    if (evaluateClauses(b.clauses ?? [], b.op, ctx)) {
      return b.actions ?? [];
    }
  }
  return [];
}

export { MAX_EXPR_LEN, MAX_EVAL_DEPTH, MAX_EVAL_STEPS, MAX_PARSE_DEPTH, MAX_ELSE_IF };
