/**
 * 受限 JS 求值引擎（安全审计 L-10 的求值侧落地）
 *
 * 背景：avue 配置回调（formatter/rowClassName/spanMethod 等）与设计器事件的
 * successCondition 此前直接 `new Function` 编译执行——求值面等于完整 JS，
 * 浏览器全局、原型链、网络能力全部可达。这既是 CSP `unsafe-eval` 无法移除的
 * 根因，也让文本扫描告警层（avueOptionSecurity）只剩提示价值。
 *
 * 本模块实现一个只覆盖「数据级表达式」的递归下降解释器：
 *   支持——字面量/模板串（含 ${}）/数组/对象、成员与下标访问（含可选链）、
 *   算术/比较/逻辑/三元/一元/typeof、函数调用（作用域内函数 + 白名单全局）、
 *   if/return/const 语句、箭头与 function 函数体、对象方法简写；
 *   拒绝——赋值、循环、async/await、try/catch、new（Date 除外）、展开语法、
 *   解构、位运算、with、class、生成器等一切超出「对行数据做判断和拼装」
 *   所需的能力；`__proto__`/`constructor`/`prototype` 属性访问一律抛错，
 *   从求值器内部断掉经原型链逃逸到 Function 构造器的路径。
 *
 * 关键性质：解释器本身不经过 eval/new Function，运行在普通 JS 里，
 * CSP 收紧（移除 unsafe-eval）后仍可工作——这是替换能解锁 CSP 的原因。
 *
 * 兼容策略（调用方约定）：
 * - 能编译 → 走本引擎，全程无 eval（绝大多数存量简单配置落在这里）；
 * - 编译失败（超出子集）→ 返回 null，由调用方决定：
 *     · avue 回调：回退 new Function 并 console.warn 留审计痕迹——自定义
 *       数据源列等合法复杂配置不能被拦死（与告警层"非阻断"同一设计约束）；
 *       回退命中数会随配置迁移逐步归零，归零后即可移除 unsafe-eval；
 *     · successCondition：无已知复杂用法，失败即按求值异常处理，不回退 eval。
 */

/* eslint-disable no-continue, max-depth -- 词法扫描/递归下降解析天然需要分支跳过与深嵌套，改写只会降低可读性 */

/* ============================ 词法 ============================ */

type Token =
  | { kind: 'num'; value: number }
  | { kind: 'str'; value: string }
  | { kind: 'tmpl'; parts: Array<{ text: string } | { expr: string }> }
  | { kind: 'id'; value: string }
  | { kind: 'op'; value: string };

/** 运算符表：长优先（=== 先于 == 先于 =） */
const OPS = [
  '===',
  '!==',
  '==',
  '!=',
  '<=',
  '>=',
  '&&',
  '||',
  '??',
  '?.',
  '=>',
  '+',
  '-',
  '*',
  '/',
  '%',
  '!',
  '<',
  '>',
  '=',
  '(',
  ')',
  '[',
  ']',
  '{',
  '}',
  ',',
  '.',
  ':',
  ';',
  '?'
];

/** 字符串/模板串公共转义表 */
const COMMON_ESCAPES: Record<string, string> = { n: '\n', t: '\t', r: '\r', b: '\b', f: '\f', v: '\v' };
/** 模板串转义表：在公共表之外还原 ` 与 $ */
const TMPL_ESCAPES: Record<string, string> = { ...COMMON_ESCAPES, '`': '`', $: '$' };

/** 在 pos 处匹配最长运算符（提到循环外规避 no-loop-func 误报，语义不变） */
function findOp(src: string, pos: number): string | undefined {
  return OPS.find(o => src.startsWith(o, pos));
}

/** 扫描器：跳过空白与注释；不做 ASI 推断，语句须以 ; 或换行块自然结束 */
// eslint-disable-next-line complexity -- 词法扫描天然是多分支平铺结构，拆分会打散状态机可读性
function tokenize(src: string): Token[] {
  const tokens: Token[] = [];
  let i = 0;
  while (i < src.length) {
    const c = src[i];
    if (/\s/.test(c)) {
      i += 1;
      continue;
    }
    if (c === '/' && src[i + 1] === '/') {
      while (i < src.length && src[i] !== '\n') i += 1;
      continue;
    }
    if (c === '/' && src[i + 1] === '*') {
      const end = src.indexOf('*/', i + 2);
      if (end === -1) throw new CompileAbort('未闭合块注释');
      i = end + 2;
      continue;
    }
    if (/[0-9]/.test(c)) {
      const m = /^\d+(\.\d+)?([eE][+-]?\d+)?/.exec(src.slice(i));
      if (!m) throw new CompileAbort(`非法数字 @${i}`);
      tokens.push({ kind: 'num', value: Number(m[0]) });
      i += m[0].length;
      continue;
    }
    if (c === '"' || c === "'") {
      let out = '';
      i += 1;
      while (i < src.length && src[i] !== c) {
        if (src[i] === '\\') {
          const n = src[i + 1];
          out += Object.hasOwn(COMMON_ESCAPES, n) ? COMMON_ESCAPES[n] : n;
          i += 2;
          continue;
        }
        out += src[i];
        i += 1;
      }
      if (src[i] !== c) throw new CompileAbort('未闭合字符串');
      i += 1;
      tokens.push({ kind: 'str', value: out });
      continue;
    }
    if (c === '`') {
      const parts: Array<{ text: string } | { expr: string }> = [];
      let text = '';
      i += 1;
      while (i < src.length && src[i] !== '`') {
        if (src[i] === '\\') {
          const n = src[i + 1];
          // 常见转义还原（\` 与 \$ 透传为字符本身，\n 等还原控制字符）
          text += TMPL_ESCAPES[n] ?? n;
          i += 2;
          continue;
        }
        if (src[i] === '$' && src[i + 1] === '{') {
          if (text) {
            parts.push({ text });
            text = '';
          }
          i += 2;
          let depth = 1;
          let expr = '';
          while (i < src.length && depth > 0) {
            const ch = src[i];
            if (ch === '{') depth += 1;
            else if (ch === '}') {
              depth -= 1;
              if (depth === 0) break;
            }
            expr += ch;
            i += 1;
          }
          if (depth !== 0) throw new CompileAbort('未闭合模板插值');
          i += 1;
          parts.push({ expr });
          continue;
        }
        text += src[i];
        i += 1;
      }
      if (src[i] !== '`') throw new CompileAbort('未闭合模板串');
      i += 1;
      if (text) parts.push({ text });
      tokens.push({ kind: 'tmpl', parts });
      continue;
    }
    if (/[A-Za-z_$]/.test(c)) {
      let id = '';
      while (i < src.length && /[\w$]/.test(src[i])) {
        id += src[i];
        i += 1;
      }
      tokens.push({ kind: 'id', value: id });
      continue;
    }
    const op = findOp(src, i);
    if (!op) throw new CompileAbort(`无法识别字符 ${JSON.stringify(c)} @${i}`);
    tokens.push({ kind: 'op', value: op });
    i += op.length;
  }
  return tokens;
}

/* ============================ 语法 ============================ */

/** 编译失败信号（语法错误 / 子集外构造），compile* 入口统一转 null */
class CompileAbort extends Error {}
/** 运行期越界信号（拒止属性、越界标识符），整次求值作废；导出供调用方判定回退 */
export class RuntimeAbortError extends Error {}

type Node =
  | { t: 'num'; v: number }
  | { t: 'str'; v: string }
  | { t: 'bool'; v: boolean }
  | { t: 'null' }
  | { t: 'undef' }
  | { t: 'tmpl'; parts: Array<{ text: string } | { expr: Node }> }
  | { t: 'arr'; items: Node[] }
  | { t: 'obj'; props: Array<{ key: Node | string; val: Node }> }
  | { t: 'id'; name: string }
  | { t: 'member'; obj: Node; key: Node | string; opt?: boolean }
  | { t: 'call'; callee: Node; args: Node[]; opt?: boolean }
  | { t: 'newDate'; args: Node[] }
  | { t: 'un'; op: string; e: Node }
  | { t: 'bin'; op: string; l: Node; r: Node }
  | { t: 'logic'; op: string; l: Node; r: Node }
  | { t: 'cond'; test: Node; yes: Node; no: Node }
  | { t: 'fn'; params: string[]; body: StmtNode[] | Node };

type StmtNode =
  | { s: 'return'; e?: Node }
  | { s: 'const'; name: string; init: Node }
  | { s: 'if'; test: Node; then: StmtNode[]; else?: StmtNode[] }
  | { s: 'expr'; e: Node };

class Parser {
  private toks: Token[];
  private pos = 0;

  constructor(toks: Token[]) {
    this.toks = toks;
  }

  private peek(offset = 0): Token | undefined {
    return this.toks[this.pos + offset];
  }

  private isOp(v: string, offset = 0): boolean {
    const t = this.peek(offset);
    // 早退写法同时满足 TS 窄化（后续要读 t.value）与 no-implicit-coercion
    if (!t || t.kind !== 'op') return false;
    return t.value === v;
  }

  private next(): Token {
    const t = this.toks[this.pos];
    if (!t) throw new CompileAbort('表达式意外结束');
    this.pos += 1;
    return t;
  }

  private eatOp(op: string): boolean {
    if (this.isOp(op)) {
      this.pos += 1;
      return true;
    }
    return false;
  }

  private expectOp(op: string): void {
    if (!this.eatOp(op)) throw new CompileAbort(`期望 ${op}，实际 ${JSON.stringify(this.peek())}`);
  }

  private isId(name: string): boolean {
    const t = this.peek();
    if (!t || t.kind !== 'id') return false;
    return t.value === name;
  }

  private eatId(name: string): boolean {
    if (this.isId(name)) {
      this.pos += 1;
      return true;
    }
    return false;
  }

  /** 整段文本 = 单个表达式（successCondition 入口） */
  parseProgram(): Node {
    const expr = this.parseExpr();
    if (this.pos < this.toks.length) throw new CompileAbort('表达式后有残留');
    return expr;
  }

  parseStmts(): StmtNode[] {
    const list: StmtNode[] = [];
    while (!this.isOp('}') && this.pos < this.toks.length) {
      list.push(this.parseStmt());
      this.eatOp(';');
    }
    return list;
  }

  parseBlockOrStmt(): StmtNode[] {
    if (this.eatOp('{')) {
      const list = this.parseStmts();
      this.expectOp('}');
      return list;
    }
    return [this.parseStmt()];
  }

  parseStmt(): StmtNode {
    const t = this.peek();
    if (t?.kind === 'id') {
      if (t.value === 'return') {
        this.pos += 1;
        if (!this.peek() || this.isOp(';') || this.isOp('}')) return { s: 'return' };
        return { s: 'return', e: this.parseExpr() };
      }
      if (t.value === 'const' || t.value === 'let') {
        this.pos += 1;
        const nameTok = this.next();
        if (nameTok.kind !== 'id') throw new CompileAbort('const 目标必须是简单标识符（不支持解构）');
        this.expectOp('=');
        return { s: 'const', name: nameTok.value, init: this.parseExpr() };
      }
      if (t.value === 'if') {
        this.pos += 1;
        this.expectOp('(');
        const test = this.parseExpr();
        this.expectOp(')');
        const then = this.parseBlockOrStmt();
        let elseBranch: StmtNode[] | undefined;
        if (this.eatId('else')) elseBranch = this.parseBlockOrStmt();
        return { s: 'if', test, then, else: elseBranch };
      }
      // for/while/do/try/throw/var/function/class 等子集外关键字：一律拒绝
      throw new CompileAbort(`不支持的语句关键字 ${t.value}`);
    }
    return { s: 'expr', e: this.parseExpr() };
  }

  parseExpr(): Node {
    const test = this.parseNullish();
    if (this.eatOp('?')) {
      const yes = this.parseExpr();
      this.expectOp(':');
      const no = this.parseExpr();
      return { t: 'cond', test, yes, no };
    }
    return test;
  }

  private parseNullish(): Node {
    let l = this.parseOr();
    while (this.eatOp('??')) l = { t: 'logic', op: '??', l, r: this.parseOr() };
    return l;
  }

  private parseOr(): Node {
    let l = this.parseAnd();
    while (this.eatOp('||')) l = { t: 'logic', op: '||', l, r: this.parseAnd() };
    return l;
  }

  private parseAnd(): Node {
    let l = this.parseCompare();
    while (this.eatOp('&&')) l = { t: 'logic', op: '&&', l, r: this.parseCompare() };
    return l;
  }

  private parseCompare(): Node {
    let l = this.parseAdd();
    for (;;) {
      const t = this.peek();
      if (t?.kind === 'op' && ['===', '!==', '==', '!=', '<', '>', '<=', '>='].includes(t.value)) {
        this.pos += 1;
        l = { t: 'bin', op: t.value, l, r: this.parseAdd() };
      } else return l;
    }
  }

  private parseAdd(): Node {
    let l = this.parseMul();
    for (;;) {
      const t = this.peek();
      if (t?.kind === 'op' && (t.value === '+' || t.value === '-')) {
        this.pos += 1;
        l = { t: 'bin', op: t.value, l, r: this.parseMul() };
      } else return l;
    }
  }

  private parseMul(): Node {
    let l = this.parseUnary();
    for (;;) {
      const t = this.peek();
      if (t?.kind === 'op' && ['*', '/', '%'].includes(t.value)) {
        this.pos += 1;
        l = { t: 'bin', op: t.value, l, r: this.parseUnary() };
      } else return l;
    }
  }

  private parseUnary(): Node {
    const t = this.peek();
    if (t?.kind === 'op' && (t.value === '!' || t.value === '-')) {
      this.pos += 1;
      return { t: 'un', op: t.value, e: this.parseUnary() };
    }
    if (this.isId('typeof')) {
      this.pos += 1;
      return { t: 'un', op: 'typeof', e: this.parseUnary() };
    }
    return this.parsePostfix();
  }

  /** 后缀链：成员 / 下标 / 调用 / 可选链；赋值出现在这里之后由调用方 expectOp 检查兜底拒绝 */
  private parsePostfix(): Node {
    let node: Node;
    if (this.eatId('new')) {
      const callee = this.next();
      if (callee.kind !== 'id' || callee.value !== 'Date') throw new CompileAbort('new 仅支持 Date');
      const args: Node[] = [];
      if (this.eatOp('(')) {
        if (!this.isOp(')')) {
          for (;;) {
            args.push(this.parseExpr());
            if (!this.eatOp(',')) break;
          }
        }
        this.expectOp(')');
      }
      node = { t: 'newDate', args };
    } else {
      node = this.parsePrimary();
    }
    for (;;) {
      if (this.eatOp('.')) {
        const key = this.next();
        if (key.kind !== 'id') throw new CompileAbort('属性名非法');
        node = { t: 'member', obj: node, key: key.value };
      } else if (this.eatOp('?.')) {
        if (this.eatOp('(')) {
          const args = this.parseArgs();
          node = { t: 'call', callee: node, args, opt: true };
        } else if (this.eatOp('[')) {
          const key = this.parseExpr();
          this.expectOp(']');
          node = { t: 'member', obj: node, key, opt: true };
        } else {
          const key = this.next();
          if (key.kind !== 'id') throw new CompileAbort('可选链属性名非法');
          node = { t: 'member', obj: node, key: key.value, opt: true };
        }
      } else if (this.eatOp('[')) {
        const key = this.parseExpr();
        this.expectOp(']');
        node = { t: 'member', obj: node, key };
      } else if (this.isOp('(')) {
        this.pos += 1;
        const args = this.parseArgs();
        node = { t: 'call', callee: node, args };
      } else return node;
    }
  }

  /** 实参列表（已吃掉左括号）；展开语法直接拒绝 */
  private parseArgs(): Node[] {
    const args: Node[] = [];
    if (this.isOp(')')) {
      this.pos += 1;
      return args;
    }
    for (;;) {
      const dot = this.peek(1);
      if (this.isOp('.') && dot?.kind === 'op' && (dot as { kind: 'op'; value: string }).value === '.') {
        // '..' 不会出现，'...' 被 '.'+.. 拆词后在此显式拒绝
        throw new CompileAbort('不支持展开语法');
      }
      args.push(this.parseExpr());
      if (!this.eatOp(',')) break;
    }
    this.expectOp(')');
    return args;
  }

  // eslint-disable-next-line class-methods-use-this, complexity -- 首要元素分派是平铺多分支，拆分无益可读性
  private parsePrimary(): Node {
    const t = this.next();
    if (t.kind === 'num') return { t: 'num', v: t.value };
    if (t.kind === 'str') return { t: 'str', v: t.value };
    if (t.kind === 'tmpl') {
      return {
        t: 'tmpl',
        parts: t.parts.map(p => ('text' in p ? p : { expr: new Parser(tokenize(p.expr)).parseProgram() }))
      };
    }
    if (t.kind === 'id') {
      if (t.value === 'true') return { t: 'bool', v: true };
      if (t.value === 'false') return { t: 'bool', v: false };
      if (t.value === 'null') return { t: 'null' };
      if (t.value === 'undefined') return { t: 'undef' };
      if (t.value === 'function') return this.parseFunctionExpr();
      if (
        ['async', 'await', 'class', 'new', 'this', 'super', 'yield', 'delete', 'in', 'instanceof'].includes(t.value)
      ) {
        // new 已在 parsePostfix 处理；这里的 new 出现在非法位置同样拒绝
        throw new CompileAbort(`不支持的关键字 ${t.value}`);
      }
      if (this.eatOp('=>')) return { t: 'fn', params: [t.value], body: this.parseArrowBody() };
      return { t: 'id', name: t.value };
    }
    // t.kind === 'op'
    if (t.value === '(') {
      // 先看括号组能否整体作箭头参数列表：平衡找 ')'，其后紧跟 '=>' 才按参数解析
      const closeIdx = this.matchParen();
      const afterParen = this.toks[closeIdx + 1];
      if (
        closeIdx !== -1 &&
        afterParen?.kind === 'op' &&
        (afterParen as { kind: 'op'; value: string }).value === '=>'
      ) {
        const params = this.parseParamList();
        this.expectOp(')');
        this.expectOp('=>');
        return { t: 'fn', params, body: this.parseArrowBody() };
      }
      const inner = this.parseExpr();
      this.expectOp(')');
      return inner;
    }
    if (t.value === '[') {
      const items: Node[] = [];
      if (!this.eatOp(']')) {
        for (;;) {
          if (this.eatOp(']')) break; // 尾逗号
          items.push(this.parseExpr());
          if (!this.eatOp(',')) {
            this.expectOp(']');
            break;
          }
        }
      }
      return { t: 'arr', items };
    }
    if (t.value === '{') {
      const props: Array<{ key: Node | string; val: Node }> = [];
      while (!this.eatOp('}')) {
        props.push(this.parseObjProp());
        if (!this.eatOp(',')) {
          this.expectOp('}');
          break;
        }
      }
      return { t: 'obj', props };
    }
    throw new CompileAbort(`非法起始 token ${JSON.stringify(t)}`);
  }

  /** 从当前 pos 找与已消耗 '(' 匹配的 ')' 在 toks 中的下标；不平衡返回 -1 */
  private matchParen(): number {
    let depth = 1;
    for (let p = this.pos; p < this.toks.length; p += 1) {
      const t = this.toks[p];
      if (t.kind === 'op' && t.value === '(') depth += 1;
      if (t.kind === 'op' && t.value === ')') {
        depth -= 1;
        if (depth === 0) return p;
      }
    }
    return -1;
  }

  private parseParamList(): string[] {
    const params: string[] = [];
    if (this.isOp(')')) return params;
    for (;;) {
      const t = this.next();
      if (t.kind !== 'id') throw new CompileAbort('参数必须是简单标识符（不支持解构/默认值）');
      params.push(t.value);
      if (!this.eatOp(',')) return params;
    }
  }

  private parseArrowBody(): StmtNode[] | Node {
    if (this.eatOp('{')) {
      const stmts = this.parseStmts();
      this.expectOp('}');
      return stmts;
    }
    return this.parseExpr();
  }

  private parseFunctionExpr(): Node {
    if (this.peek()?.kind === 'id') this.pos += 1; // 函数名可选，忽略
    this.expectOp('(');
    const params = this.parseParamList();
    this.expectOp(')');
    this.expectOp('{');
    const body = this.parseStmts();
    this.expectOp('}');
    return { t: 'fn', params, body };
  }

  private parseObjProp(): { key: Node | string; val: Node } {
    const t = this.next();
    let key: Node | string;
    if (t.kind === 'str') key = t.value;
    else if (t.kind === 'num') key = String(t.value);
    else if (t.kind === 'id') key = t.value;
    else if (t.kind === 'op' && t.value === '[') {
      key = this.parseExpr();
      this.expectOp(']');
    } else throw new CompileAbort('非法对象键');
    if (this.eatOp(':')) return { key, val: this.parseExpr() };
    // 到这里必是简写或方法形态；计算键 [expr] 无法简写，必须跟冒号（上面已分支）
    if (typeof key !== 'string') throw new CompileAbort('计算键必须跟冒号');
    if (this.isOp('(')) {
      // 方法简写：{ rowClassName(row) { ... } }
      this.pos += 1;
      const params = this.parseParamList();
      this.expectOp(')');
      this.expectOp('{');
      const body = this.parseStmts();
      this.expectOp('}');
      return { key: key as string, val: { t: 'fn', params, body } };
    }
    // {x} 简写
    if (typeof key === 'string') return { key, val: { t: 'id', name: key } };
    throw new CompileAbort('非法对象成员');
  }
}

/* ============================ 求值 ============================ */

/**
 * 与原全局 isNaN/isFinite 语义一致（先 ToNumber 再判定）的包装：
 * Number.isNaN 不做类型转换，直接引用会把 isNaN("abc") 从 true 改成 false，
 * 求值器必须复刻原生语义。
 */
const globalIsNaN = (v: unknown): boolean => Number.isNaN(Number(v));
const globalIsFinite = (v: unknown): boolean => Number.isFinite(Number(v));

/** 全局白名单：只有这些名字可裸用；其余标识符必须在作用域内 */
const GLOBALS: Record<string, unknown> = {
  Math,
  JSON,
  Number,
  String,
  Boolean,
  Array,
  Object,
  Date,
  isNaN: globalIsNaN,
  isFinite: globalIsFinite,
  parseInt: Number.parseInt,
  parseFloat: Number.parseFloat,
  encodeURIComponent,
  decodeURIComponent
};

/** 属性访问拒止表：断掉经原型链逃逸到 Function/eval 的路径 */
const FORBIDDEN_PROPS = new Set(['__proto__', 'constructor', 'prototype']);

/** 表达式 AST 缓存：表格渲染循环里同一串被反复求值，编译一次 */
const exprCache = new Map<string, Node>();
/** 函数编译产物缓存（与 exprCache 共生命周期，页面刷新自然重置） */
const fnCache = new Map<string, SafeFunction>();

/**
 * 函数源码旁路：配置序列化靠 fn.toString() 取用户代码，而解释器闭包只能吐出外壳，
 * 故把规范化后的源码挂在函数上。用 Symbol 做键——不进 JSON、不参与 Vue 遍历。
 */
const FN_SOURCE = Symbol('fnSource');

interface Scope {
  vars: Map<string, unknown>;
  parent?: Scope;
}

function lookup(scope: Scope, name: string): unknown {
  let s: Scope | undefined = scope;
  while (s) {
    if (s.vars.has(name)) return s.vars.get(name);
    s = s.parent;
  }
  if (Object.hasOwn(GLOBALS, name)) return GLOBALS[name];
  throw new RuntimeAbortError(`越界标识符 ${name}`);
}

// eslint-disable-next-line complexity -- AST 求值器按节点类型分派，天然高复杂度
function evalNode(node: Node, scope: Scope): unknown {
  switch (node.t) {
    case 'num':
    case 'str':
    case 'bool':
      return node.v;
    case 'null':
      return null;
    case 'undef':
      return undefined;
    case 'id':
      return lookup(scope, node.name);
    case 'tmpl': {
      let out = '';
      for (const p of node.parts) {
        if ('text' in p) out += p.text;
        else out += String(evalNode(p.expr, scope) ?? '');
      }
      return out;
    }
    case 'arr':
      return node.items.map(i => evalNode(i, scope));
    case 'obj': {
      const o: Record<string, unknown> = {};
      for (const { key, val } of node.props) {
        const k = typeof key === 'string' ? key : String(evalNode(key, scope));
        if (FORBIDDEN_PROPS.has(k)) throw new RuntimeAbortError(`非法属性键 ${k}`);
        o[k] = evalNode(val, scope);
      }
      return o;
    }
    case 'member': {
      const obj = evalNode(node.obj, scope);
      const key = typeof node.key === 'string' ? node.key : String(evalNode(node.key, scope));
      if (FORBIDDEN_PROPS.has(key)) throw new RuntimeAbortError(`非法属性访问 ${key}`);
      if (obj === null || obj === undefined) {
        if (node.opt) return undefined;
        throw new RuntimeAbortError(`访问 ${String(obj)} 的属性 ${key}`);
      }
      return (obj as Record<string, unknown>)[key];
    }
    case 'call':
      return evalCall(node, scope);
    case 'newDate': {
      // Date 构造器重载不收 unknown[]，用 Reflect.construct 转接（等价 new Date(...args)）
      return Reflect.construct(Date, evalArgs(node.args, scope) as ConstructorParameters<typeof Date>);
    }
    case 'un': {
      const v = evalNode(node.e, scope);
      if (node.op === '!') return !v;
      if (node.op === '-') return -(v as number);
      return typeof v;
    }
    case 'logic': {
      const l = evalNode(node.l, scope);
      if (node.op === '&&') return l ? evalNode(node.r, scope) : l;
      if (node.op === '||') return l || evalNode(node.r, scope);
      return l ?? evalNode(node.r, scope);
    }
    case 'bin': {
      const l = evalNode(node.l, scope);
      const r = evalNode(node.r, scope);
      switch (node.op) {
        case '+':
          return (l as never) + (r as never);
        case '-':
          return (l as number) - (r as number);
        case '*':
          return (l as number) * (r as number);
        case '/':
          return (l as number) / (r as number);
        case '%':
          return (l as number) % (r as number);
        case '==':
          return l == r; // eslint-disable-line eqeqeq -- 求值器必须复刻 JS 标准语义
        case '!=':
          return l != r; // eslint-disable-line eqeqeq
        case '===':
          return l === r;
        case '!==':
          return l !== r;
        case '<':
          return (l as number) < (r as number);
        case '>':
          return (l as number) > (r as number);
        case '<=':
          return (l as number) <= (r as number);
        case '>=':
          return (l as number) >= (r as number);
        default:
          throw new RuntimeAbortError(`非法运算符 ${node.op}`);
      }
    }
    case 'cond':
      return evalNode(node.test, scope) ? evalNode(node.yes, scope) : evalNode(node.no, scope);
    case 'fn':
      return makeClosure(node, scope);
    default:
      throw new RuntimeAbortError('未知节点');
  }
}

function evalArgs(args: Node[], scope: Scope): unknown[] {
  return args.map(a => evalNode(a, scope));
}

function evalCall(node: { callee: Node; args: Node[]; opt?: boolean }, scope: Scope): unknown {
  const argv = evalArgs(node.args, scope);
  if (node.callee.t === 'member') {
    const m = node.callee;
    const holder = evalNode(m.obj, scope);
    const key = typeof m.key === 'string' ? m.key : String(evalNode(m.key, scope));
    if (FORBIDDEN_PROPS.has(key)) throw new RuntimeAbortError(`非法方法调用 ${key}`);
    if (holder === null || holder === undefined) {
      if (m.opt) return undefined;
      throw new RuntimeAbortError(`调用 ${String(holder)} 的方法 ${key}`);
    }
    const fn = (holder as Record<string, unknown>)[key];
    if (typeof fn !== 'function') throw new RuntimeAbortError(`${key} 不是方法`);
    return (fn as (...a: unknown[]) => unknown).apply(holder, argv);
  }
  const calleeVal = evalNode(node.callee, scope);
  if (typeof calleeVal !== 'function') throw new RuntimeAbortError('调用目标不是函数');
  return (calleeVal as (...a: unknown[]) => unknown)(...argv);
}

const RETURN_MARK = Symbol('return');

interface ReturnBox {
  value?: unknown;
}

function runStmts(stmts: StmtNode[], scope: Scope, ret: ReturnBox): unknown {
  for (const st of stmts) {
    switch (st.s) {
      case 'const':
        scope.vars.set(st.name, evalNode(st.init, scope));
        break;
      case 'return': {
        ret.value = st.e ? evalNode(st.e, scope) : undefined;
        return RETURN_MARK;
      }
      case 'if': {
        const branch = evalNode(st.test, scope) ? st.then : st.else;
        if (branch && runStmts(branch, scope, ret) === RETURN_MARK) return RETURN_MARK;
        break;
      }
      case 'expr':
        evalNode(st.e, scope);
        break;
      default:
        throw new RuntimeAbortError('未知语句');
    }
  }
  return undefined;
}

function makeClosure(
  node: { params: string[]; body: StmtNode[] | Node },
  defScope: Scope
): (...args: unknown[]) => unknown {
  return (...args: unknown[]) => {
    const local: Scope = { vars: new Map(), parent: defScope };
    node.params.forEach((p, i) => local.vars.set(p, args[i]));
    if (Array.isArray(node.body)) {
      const ret: ReturnBox = {};
      runStmts(node.body, local, ret);
      return ret.value;
    }
    return evalNode(node.body, local);
  };
}

/* ============================ 公共 API ============================ */

export type SafeFunction = (...args: unknown[]) => unknown;

/**
 * 编译「布尔条件表达式」为受限求值函数。
 * 供设计器事件 successCondition 使用（形如 `response.code === 200 && response.data`）。
 *
 * @param exprText 表达式源码
 * @returns 编译成功返回求值函数（输入超出子集返回 null）；求值越界时抛 RuntimeAbort，
 *          调用方 catch 后按求值失败处理（不回退 eval）
 */
export function compileSafeCondition(exprText: string): ((vars: Record<string, unknown>) => unknown) | null {
  let ast: Node;
  try {
    const cached = exprCache.get(exprText);
    if (cached) ast = cached;
    else {
      ast = new Parser(tokenize(exprText)).parseProgram();
      exprCache.set(exprText, ast);
    }
  } catch {
    return null;
  }
  return (vars: Record<string, unknown>) => evalNode(ast, { vars: new Map(Object.entries(vars)) });
}

/**
 * 编译「函数源代码字符串」为受限函数（avue 回调 / 配置器 makeFn 的求值侧）。
 * 支持：箭头、function 表达式、对象方法简写（与既有 reviveFn 归一化等价）。
 * 拒绝：async、超出子集的构造（返回 null，调用方决定回退）。
 *
 * @param source 函数源码（fn.toString() 或配置器代码字段）
 * @param argNames 若 source 是「函数体」（makeFn 形态），提供形参名列表合成函数
 */
export function compileSafeFunction(source: string, argNames?: string[]): SafeFunction | null {
  const key = `${argNames ? `body:${argNames.join(',')}:` : ''}${source}`;
  const cached = fnCache.get(key);
  if (cached) return cached;
  try {
    let src = source.trim();
    if (!src && !argNames) return null;
    if (/^async\b/.test(src)) return null;
    if (argNames) {
      // makeFn 形态：把语句体合成 function 表达式
      src = `function(${argNames.join(',')}){${src}}`;
    } else if (!/^(function\b)/.test(src) && !src.includes('=>') && /^[A-Za-z_$][\w$]*\s*\(/.test(src)) {
      // 对象方法简写归一化（rowClassName(row){...} → function (row){...}）
      src = src.replace(/^[A-Za-z_$][\w$]*\s*\(/, 'function (');
    }
    const node = new Parser(tokenize(src)).parseProgram();
    if (node.t !== 'fn') return null;
    const fn = makeClosure(node, { vars: new Map() });
    // 20261114-chenweihua：序列化协议靠 fn.toString() 取用户代码存库，而这里返回的是解释器闭包，
    // toString() 只会吐出 restricted(...args) 这层壳——落库后重载必然丢回调。
    // 把规范化后的完整函数源码挂回函数，供 fnSource 取用（Symbol 键，不进 JSON、不参与遍历）。
    Object.defineProperty(fn, FN_SOURCE, { value: src, enumerable: false });
    fnCache.set(key, fn);
    return fn;
  } catch {
    return null;
  }
}

/**
 * 取函数的原始源码：优先用编译时挂上的源码旁路，没有才退回 `toString()`。
 *
 * 20261114-chenweihua：配置序列化（avueOption / 配置器生成代码）必须走这里。
 * 直接 `toString()` 拿到的是解释器外壳，既不是用户写的代码，也无法在加载时重新编译。
 */
export function fnSource(fn: unknown): string {
  if (typeof fn !== 'function') return '';
  const source = (fn as { [FN_SOURCE]?: string })[FN_SOURCE];
  return typeof source === 'string' ? source : fn.toString();
}

/**
 * 编译 + 严格求值组合器：调用方拿到的函数只走受限解释器。
 *
 * 20261112-chenweihua：移除运行期 new Function 回退（审计 M4）。原设计在解释器
 * 判定越界时惰性降级为裸 new Function——攻击者可构造「编译期通过、运行期越界」的
 * 表达式稳定触发回退，等价于任意 JS 执行，受限引擎形同虚设，CSP unsafe-eval 也
 * 被迫保留。现在越界即拒绝执行（console.error 留审计痕迹，返回 undefined 让
 * 单条回调失效而不炸整条渲染链），配置者需把回调改写到受限子集内。
 *
 * @param source 函数源码
 * @param argNames makeFn 形态的形参名（source 为函数体时提供）
 * @param label 日志标识（哪个配置项）
 * @returns 可调用函数；source 连编译都无法通过时返回 null（调用方自决）
 */
export function compileStrict(source: string, argNames: string[] | undefined, label: string): SafeFunction | null {
  const restricted = compileSafeFunction(source, argNames);
  if (!restricted) return null;
  let rejected = false;
  const wrapped: SafeFunction = (...args: unknown[]) => {
    try {
      return restricted(...args);
    } catch (e) {
      if (e instanceof RuntimeAbortError) {
        if (!rejected) {
          rejected = true;
          console.error(`[safeEvaluator] ${label} 超出受限求值子集（${e.message}），已拒绝执行，请改写配置`);
        }
        return undefined;
      }
      throw e;
    }
  };
  // 20261114-chenweihua：调用方拿到的是这层包装，源码必须跟着一起带过去——
  // 否则序列化时 fnSource 取回的是包装函数自身的 toString（restricted(...args) 外壳）。
  Object.defineProperty(wrapped, FN_SOURCE, { value: fnSource(restricted), enumerable: false });
  return wrapped;
}

/** 求值期越界判定（供调用方区分「解释器拒绝」与「业务异常」） */
export function isRuntimeAbort(e: unknown): e is RuntimeAbortError {
  return e instanceof RuntimeAbortError;
}
