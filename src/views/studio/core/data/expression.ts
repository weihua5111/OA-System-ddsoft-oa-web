/**
 * 数据绑定表达式求值（文档 10 §8.3 / P2-T33-01）。
 * 递归下降；禁 eval / new Function；AST 按源串缓存。
 * 支持：路径、算术、比较、逻辑、三元、白名单函数。
 * 20260923-chenweihua
 */

import {
  MAX_EVAL_DEPTH,
  MAX_EVAL_STEPS,
  MAX_EXPR_LEN,
  MAX_PARSE_DEPTH,
  isDangerousIdentifier
} from '../event/expressionSafety';

export type DataScalar = string | number | boolean | null;

export interface DataEvalOk {
  ok: true;
  value: unknown;
}

export interface DataEvalFail {
  ok: false;
  reason: string;
}

export type DataEvalResult = DataEvalOk | DataEvalFail;

/** 求值根：数据源 id/name、变量名、item/index 等 */
export type DataRoots = Readonly<Record<string, unknown>>;

type BinaryOp = '+' | '-' | '*' | '/' | '%' | '==' | '!=' | '<' | '>' | '<=' | '>=' | '&&' | '||';
type UnaryOp = '!' | '-';
type FnName = 'len' | 'upper' | 'lower' | 'round' | 'fixed' | 'date' | 'concat' | 'default';

type Ast =
  | { kind: 'lit'; value: string | number | boolean | null }
  | { kind: 'path'; root: string; segs: PathSeg[] }
  | { kind: 'unary'; op: UnaryOp; arg: Ast }
  | { kind: 'binary'; op: BinaryOp; left: Ast; right: Ast }
  | { kind: 'ternary'; cond: Ast; then: Ast; else: Ast }
  | { kind: 'call'; name: FnName; args: Ast[] };

type PathSeg = { kind: 'key'; key: string } | { kind: 'index'; index: number | string };

type Tok =
  | { t: 'num'; v: number }
  | { t: 'str'; v: string }
  | { t: 'ident'; v: string }
  | { t: 'op'; v: string }
  | { t: 'paren'; v: '(' | ')' }
  | { t: 'bracket'; v: '[' | ']' }
  | { t: 'dot' }
  | { t: 'comma' }
  | { t: 'qmark' }
  | { t: 'colon' }
  | { t: 'eof' };

const FN_SET = new Set<FnName>(['len', 'upper', 'lower', 'round', 'fixed', 'date', 'concat', 'default']);
const AST_CACHE = new Map<string, Ast | null>();
const AST_CACHE_MAX = 256;

function isIdentStart(ch: string): boolean {
  return /[\p{L}_$]/u.test(ch);
}

function isIdentCont(ch: string): boolean {
  return /[\p{L}\p{N}_$]/u.test(ch);
}

/** 剥 {{ }}；空串失败。20260923-chenweihua */
export function unwrapMustache(raw: string): string {
  const s = raw.trim();
  if (s.startsWith('{{') && s.endsWith('}}')) return s.slice(2, -2).trim();
  return s;
}

function tokenize(src: string): Tok[] | null {
  const out: Tok[] = [];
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
    if (ch === '[' || ch === ']') {
      out.push({ t: 'bracket', v: ch });
      i += 1;
      continue;
    }
    if (ch === '.') {
      out.push({ t: 'dot' });
      i += 1;
      continue;
    }
    if (ch === ',') {
      out.push({ t: 'comma' });
      i += 1;
      continue;
    }
    if (ch === '?') {
      out.push({ t: 'qmark' });
      i += 1;
      continue;
    }
    if (ch === ':') {
      out.push({ t: 'colon' });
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
    if (isIdentStart(ch)) {
      let j = i + 1;
      while (j < n && isIdentCont(src[j]!)) j += 1;
      out.push({ t: 'ident', v: src.slice(i, j) });
      i = j;
      continue;
    }
    // 多字符算符优先
    const two = src.slice(i, i + 2);
    if (two === '==' || two === '!=' || two === '<=' || two === '>=' || two === '&&' || two === '||') {
      out.push({ t: 'op', v: two });
      i += 2;
      continue;
    }
    if ('+-*/%!<>'.includes(ch)) {
      out.push({ t: 'op', v: ch });
      i += 1;
      continue;
    }
    return null;
  }
  out.push({ t: 'eof' });
  return out;
}

class Parser {
  private i = 0;
  constructor(private readonly toks: Tok[]) {}

  private peek(): Tok {
    return this.toks[this.i] ?? { t: 'eof' };
  }

  private take(): Tok {
    const t = this.peek();
    this.i += 1;
    return t;
  }

  private expectOp(v: string): boolean {
    const t = this.peek();
    if (t.t === 'op' && t.v === v) {
      this.take();
      return true;
    }
    return false;
  }

  parse(): Ast | null {
    const node = this.parseTernary(0);
    if (!node || this.peek().t !== 'eof') return null;
    return node;
  }

  private parseTernary(depth: number): Ast | null {
    if (depth > MAX_PARSE_DEPTH) return null;
    const cond = this.parseOr(depth);
    if (!cond) return null;
    if (this.peek().t !== 'qmark') return cond;
    this.take();
    const then = this.parseTernary(depth + 1);
    if (!then || this.peek().t !== 'colon') return null;
    this.take();
    const els = this.parseTernary(depth + 1);
    if (!els) return null;
    return { kind: 'ternary', cond, then, else: els };
  }

  private parseOr(depth: number): Ast | null {
    if (depth > MAX_PARSE_DEPTH) return null;
    let left = this.parseAnd(depth);
    if (!left) return null;
    while (this.expectOp('||')) {
      const right = this.parseAnd(depth);
      if (!right) return null;
      left = { kind: 'binary', op: '||', left, right };
    }
    return left;
  }

  private parseAnd(depth: number): Ast | null {
    if (depth > MAX_PARSE_DEPTH) return null;
    let left = this.parseCompare(depth);
    if (!left) return null;
    while (this.expectOp('&&')) {
      const right = this.parseCompare(depth);
      if (!right) return null;
      left = { kind: 'binary', op: '&&', left, right };
    }
    return left;
  }

  private parseCompare(depth: number): Ast | null {
    if (depth > MAX_PARSE_DEPTH) return null;
    let left = this.parseAdd(depth);
    if (!left) return null;
    while (true) {
      const t = this.peek();
      if (t.t !== 'op') break;
      if (t.v !== '==' && t.v !== '!=' && t.v !== '<' && t.v !== '>' && t.v !== '<=' && t.v !== '>=') break;
      this.take();
      const right = this.parseAdd(depth);
      if (!right) return null;
      left = { kind: 'binary', op: t.v as BinaryOp, left, right };
    }
    return left;
  }

  private parseAdd(depth: number): Ast | null {
    if (depth > MAX_PARSE_DEPTH) return null;
    let left = this.parseMul(depth);
    if (!left) return null;
    while (true) {
      const t = this.peek();
      if (t.t !== 'op' || (t.v !== '+' && t.v !== '-')) break;
      this.take();
      const right = this.parseMul(depth);
      if (!right) return null;
      left = { kind: 'binary', op: t.v, left, right };
    }
    return left;
  }

  private parseMul(depth: number): Ast | null {
    if (depth > MAX_PARSE_DEPTH) return null;
    let left = this.parseUnary(depth);
    if (!left) return null;
    while (true) {
      const t = this.peek();
      if (t.t !== 'op' || (t.v !== '*' && t.v !== '/' && t.v !== '%')) break;
      this.take();
      const right = this.parseUnary(depth);
      if (!right) return null;
      left = { kind: 'binary', op: t.v, left, right };
    }
    return left;
  }

  private parseUnary(depth: number): Ast | null {
    if (depth > MAX_PARSE_DEPTH) return null;
    const t = this.peek();
    if (t.t === 'op' && (t.v === '!' || t.v === '-')) {
      this.take();
      const arg = this.parseUnary(depth + 1);
      if (!arg) return null;
      return { kind: 'unary', op: t.v, arg };
    }
    return this.parsePrimary(depth);
  }

  private parsePrimary(depth: number): Ast | null {
    if (depth > MAX_PARSE_DEPTH) return null;
    const t = this.peek();
    if (t.t === 'num') {
      this.take();
      return { kind: 'lit', value: t.v };
    }
    if (t.t === 'str') {
      this.take();
      return { kind: 'lit', value: t.v };
    }
    if (t.t === 'ident') {
      this.take();
      if (t.v === 'true') return { kind: 'lit', value: true };
      if (t.v === 'false') return { kind: 'lit', value: false };
      if (t.v === 'null') return { kind: 'lit', value: null };
      if (isDangerousIdentifier(t.v)) return null;
      if (FN_SET.has(t.v as FnName) && this.peek().t === 'paren' && (this.peek() as { v: string }).v === '(') {
        this.take();
        const args: Ast[] = [];
        if (!(this.peek().t === 'paren' && (this.peek() as { v: string }).v === ')')) {
          for (;;) {
            const arg = this.parseTernary(depth + 1);
            if (!arg) return null;
            args.push(arg);
            if (this.peek().t === 'comma') {
              this.take();
              continue;
            }
            break;
          }
        }
        if (!(this.peek().t === 'paren' && (this.peek() as { v: string }).v === ')')) return null;
        this.take();
        return { kind: 'call', name: t.v as FnName, args };
      }
      const segs: PathSeg[] = [];
      for (;;) {
        const p = this.peek();
        if (p.t === 'dot') {
          this.take();
          const id = this.peek();
          if (id.t !== 'ident') return null;
          this.take();
          if (isDangerousIdentifier(id.v)) return null;
          segs.push({ kind: 'key', key: id.v });
          if (segs.length > MAX_EVAL_DEPTH) return null;
          continue;
        }
        if (p.t === 'bracket' && p.v === '[') {
          this.take();
          const idx = this.peek();
          if (idx.t === 'num') {
            this.take();
            segs.push({ kind: 'index', index: idx.v });
          } else if (idx.t === 'str') {
            this.take();
            if (isDangerousIdentifier(idx.v)) return null;
            segs.push({ kind: 'index', index: idx.v });
          } else if (idx.t === 'ident') {
            this.take();
            if (isDangerousIdentifier(idx.v)) return null;
            segs.push({ kind: 'index', index: idx.v });
          } else return null;
          if (!(this.peek().t === 'bracket' && (this.peek() as { v: string }).v === ']')) return null;
          this.take();
          if (segs.length > MAX_EVAL_DEPTH) return null;
          continue;
        }
        break;
      }
      return { kind: 'path', root: t.v, segs };
    }
    if (t.t === 'paren' && t.v === '(') {
      this.take();
      const inner = this.parseTernary(depth + 1);
      if (!inner || !(this.peek().t === 'paren' && (this.peek() as { v: string }).v === ')')) return null;
      this.take();
      return inner;
    }
    return null;
  }
}

function parseAst(src: string): Ast | null {
  if (src.length > MAX_EXPR_LEN) return null;
  const cached = AST_CACHE.get(src);
  if (cached !== undefined) return cached;
  const toks = tokenize(src);
  const ast = toks ? new Parser(toks).parse() : null;
  if (AST_CACHE.size >= AST_CACHE_MAX) AST_CACHE.clear();
  AST_CACHE.set(src, ast);
  return ast;
}

function readPath(roots: DataRoots, root: string, segs: PathSeg[]): unknown {
  if (isDangerousIdentifier(root)) return undefined;
  if (!Object.hasOwn(roots, root)) return undefined;
  let cur: unknown = roots[root];
  for (const seg of segs) {
    if (cur == null) return undefined;
    if (seg.kind === 'key') {
      if (typeof cur !== 'object') return undefined;
      if (isDangerousIdentifier(seg.key)) return undefined;
      if (!Object.hasOwn(cur, seg.key)) return undefined;
      cur = (cur as Record<string, unknown>)[seg.key];
      continue;
    }
    if (Array.isArray(cur)) {
      const i = typeof seg.index === 'number' ? seg.index : Number(seg.index);
      if (!Number.isInteger(i) || i < 0 || i >= cur.length) return undefined;
      cur = cur[i];
      continue;
    }
    if (typeof cur === 'object') {
      const key = String(seg.index);
      if (isDangerousIdentifier(key)) return undefined;
      if (!Object.hasOwn(cur, key)) return undefined;
      cur = (cur as Record<string, unknown>)[key];
      continue;
    }
    return undefined;
  }
  return cur;
}

function asNum(v: unknown): number | null {
  if (typeof v === 'number' && Number.isFinite(v)) return v;
  if (typeof v === 'string' && v.trim() !== '') {
    const n = Number(v);
    return Number.isFinite(n) ? n : null;
  }
  return null;
}

function truthy(v: unknown): boolean {
  return Boolean(v);
}

function safeText(value: unknown): string {
  if (value == null) return '';
  if (typeof value === 'string') return value;
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  return '';
}

function callFn(name: FnName, args: unknown[]): unknown {
  switch (name) {
    case 'len': {
      const a = args[0];
      if (typeof a === 'string' || Array.isArray(a)) return a.length;
      if (a && typeof a === 'object') return Object.keys(a as object).length;
      return 0;
    }
    case 'upper':
      return safeText(args[0]).toUpperCase();
    case 'lower':
      return safeText(args[0]).toLowerCase();
    case 'round': {
      const n = asNum(args[0]);
      return n == null ? null : Math.round(n);
    }
    case 'fixed': {
      const n = asNum(args[0]);
      const d = asNum(args[1]) ?? 0;
      return n == null ? null : n.toFixed(Math.max(0, Math.min(20, Math.floor(d))));
    }
    case 'date': {
      const raw = args[0];
      if (raw instanceof Date) return Number.isNaN(raw.getTime()) ? null : raw.toISOString();
      if (typeof raw !== 'string' && typeof raw !== 'number') return null;
      const d = new Date(raw);
      return Number.isNaN(d.getTime()) ? null : d.toISOString();
    }
    case 'concat':
      return args.map(a => safeText(a)).join('');
    case 'default':
      return args[0] == null || args[0] === '' ? args[1] : args[0];
    default:
      return null;
  }
}

function evalAst(ast: Ast, roots: DataRoots, depth: number, steps: { n: number }): DataEvalResult {
  steps.n += 1;
  if (steps.n > MAX_EVAL_STEPS) return { ok: false, reason: '求值步数超限' };
  if (depth > MAX_EVAL_DEPTH) return { ok: false, reason: '表达式过深' };
  switch (ast.kind) {
    case 'lit':
      return { ok: true, value: ast.value };
    case 'path':
      return { ok: true, value: readPath(roots, ast.root, ast.segs) };
    case 'unary': {
      const a = evalAst(ast.arg, roots, depth + 1, steps);
      if (!a.ok) return a;
      if (ast.op === '!') return { ok: true, value: !truthy(a.value) };
      {
        const n = asNum(a.value);
        return n == null ? { ok: false, reason: '一元减号需要数字' } : { ok: true, value: -n };
      }
    }
    case 'binary': {
      if (ast.op === '&&') {
        const l = evalAst(ast.left, roots, depth + 1, steps);
        if (!l.ok) return l;
        if (!truthy(l.value)) return { ok: true, value: false };
        const r = evalAst(ast.right, roots, depth + 1, steps);
        if (!r.ok) return r;
        return { ok: true, value: truthy(r.value) };
      }
      if (ast.op === '||') {
        const l = evalAst(ast.left, roots, depth + 1, steps);
        if (!l.ok) return l;
        if (truthy(l.value)) return { ok: true, value: true };
        const r = evalAst(ast.right, roots, depth + 1, steps);
        if (!r.ok) return r;
        return { ok: true, value: truthy(r.value) };
      }
      const l = evalAst(ast.left, roots, depth + 1, steps);
      if (!l.ok) return l;
      const r = evalAst(ast.right, roots, depth + 1, steps);
      if (!r.ok) return r;
      if (ast.op === '==') return { ok: true, value: l.value === r.value };
      if (ast.op === '!=') return { ok: true, value: l.value !== r.value };
      if (ast.op === '+' && (typeof l.value === 'string' || typeof r.value === 'string')) {
        return { ok: true, value: String(l.value ?? '') + String(r.value ?? '') };
      }
      const ln = asNum(l.value);
      const rn = asNum(r.value);
      if (ln == null || rn == null) return { ok: false, reason: '算术/比较需要数字' };
      switch (ast.op) {
        case '+':
          return { ok: true, value: ln + rn };
        case '-':
          return { ok: true, value: ln - rn };
        case '*':
          return { ok: true, value: ln * rn };
        case '/':
          return rn === 0 ? { ok: false, reason: '除零' } : { ok: true, value: ln / rn };
        case '%':
          return rn === 0 ? { ok: false, reason: '除零' } : { ok: true, value: ln % rn };
        case '<':
          return { ok: true, value: ln < rn };
        case '>':
          return { ok: true, value: ln > rn };
        case '<=':
          return { ok: true, value: ln <= rn };
        case '>=':
          return { ok: true, value: ln >= rn };
        default:
          return { ok: false, reason: '未知算符' };
      }
    }
    case 'ternary': {
      const c = evalAst(ast.cond, roots, depth + 1, steps);
      if (!c.ok) return c;
      return evalAst(truthy(c.value) ? ast.then : ast.else, roots, depth + 1, steps);
    }
    case 'call': {
      const args: unknown[] = [];
      for (const a of ast.args) {
        const r = evalAst(a, roots, depth + 1, steps);
        if (!r.ok) return r;
        args.push(r.value);
      }
      return { ok: true, value: callFn(ast.name, args) };
    }
    default:
      return { ok: false, reason: '未知 AST' };
  }
}

/**
 * 求值数据表达式。失败不抛。
 * 20260923-chenweihua
 */
export function evalDataExpression(raw: string, roots: DataRoots): DataEvalResult {
  const src = unwrapMustache(raw);
  if (!src) return { ok: false, reason: '空表达式' };
  if (src.length > MAX_EXPR_LEN) return { ok: false, reason: '表达式过长' };
  const ast = parseAst(src);
  if (!ast) return { ok: false, reason: '表达式语法错误' };
  return evalAst(ast, roots, 0, { n: 0 });
}

/** 布尔语义：失败视为 false。20260923-chenweihua */
export function evalDataBool(raw: string, roots: DataRoots): boolean {
  const r = evalDataExpression(raw, roots);
  return r.ok && truthy(r.value);
}

/** 仅自有属性、限深限宽的序列化副本：避免 toJSON / getter / 原型链参与。 */
function clonePlainForDisplay(value: unknown, depth: number, seen: WeakSet<object>): unknown {
  if (value == null || typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') {
    return value;
  }
  if (typeof value !== 'object') return undefined;
  if (depth > 6 || seen.has(value)) return undefined;
  seen.add(value);
  if (Array.isArray(value)) {
    return value.slice(0, 100).map(item => clonePlainForDisplay(item, depth + 1, seen));
  }
  const out: Record<string, unknown> = {};
  const keys = Object.keys(value).slice(0, 100);
  for (const key of keys) {
    if (isDangerousIdentifier(key)) continue;
    try {
      out[key] = clonePlainForDisplay((value as Record<string, unknown>)[key], depth + 1, seen);
    } catch {
      out[key] = undefined;
    }
  }
  return out;
}

/** 标量化（绑定写 text 用）。20260923-chenweihua */
export function toDisplayScalar(value: unknown): string {
  if (value == null) return '';
  if (typeof value === 'string') return value;
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  try {
    const plain = clonePlainForDisplay(value, 0, new WeakSet<object>());
    return plain === undefined ? '' : (JSON.stringify(plain) ?? '');
  } catch {
    return '';
  }
}
