import { describe, expect, it } from 'vitest';
import { RuntimeAbortError, compileSafeCondition, compileSafeFunction, compileWithFallback } from './safeEvaluator';

describe('safeEvaluator 受限求值引擎', () => {
  describe('表达式子集：与原生 JS 语义对齐', () => {
    const run = (expr: string, vars: Record<string, unknown> = {}) => {
      const fn = compileSafeCondition(expr);
      expect(fn, `编译应成功: ${expr}`).toBeTruthy();
      return fn!(vars);
    };

    it('字面量/算术/比较/逻辑/三元', () => {
      expect(run('1 + 2 * 3')).toBe(7);
      expect(run('a.b === 1 && !c || d ?? 42', { a: { b: 1 }, c: false, d: null })).toBe(true);
      expect(run('x > 10 ? "high" : "low"', { x: 20 })).toBe('high');
      expect(run("'a' + 1")).toBe('a1');
      expect(run('typeof x', { x: 1 })).toBe('number');
      expect(run('"1" == 1')).toBe(true);
      expect(run('"1" === 1')).toBe(false);
    });

    it('成员/下标/可选链（对齐原生短路语义）', () => {
      expect(run('a.b.c', { a: { b: { c: 1 } } })).toBe(1);
      expect(run('a?.b?.c', { a: null })).toBe(undefined);
      expect(run('a["b-c"]', { a: { 'b-c': 2 } })).toBe(2);
      // 非可选链访问 null 属性 → 求值异常（对齐 TypeError 的失败效果）
      expect(() => run('a.b.c', { a: null })).toThrow(RuntimeAbortError);
    });

    it('内建方法与白名单全局', () => {
      expect(run('[1,2,3].map(x => x * 2).join("-")')).toBe('2-4-6');
      expect(run('"abc".toUpperCase()')).toBe('ABC');
      expect(run('Math.max(1, 5, 3)')).toBe(5);
      expect(run('JSON.parse(s).v', { s: '{"v":7}' })).toBe(7);
      expect(run('String(12)')).toBe('12');
    });

    it('模板串含插值', () => {
      // eslint-disable-next-line no-template-curly-in-string -- 该反引号串是求值器的输入载荷，本就需要含 ${} 原文
      expect(run('`${row.name}-${row.id > 0 ? "hi" : "lo"}`', { row: { name: '张三', id: 1 } })).toBe('张三-hi');
    });

    it('new Date 白名单构造', () => {
      expect(run('new Date(2026, 0, 1).getFullYear()')).toBe(2026);
      expect(run('new Date("2026-05-01T00:00:00Z").getTime() > 0')).toBe(true);
      // new 仅放行 Date，其余构造器编译期即拒
      expect(compileSafeCondition('new Function("return 1")()')).toBeNull();
      expect(compileSafeCondition('new Object()')).toBeNull();
    });

    it('对象/数组字面量', () => {
      expect(run('({ a: 1, b: [2, 3], "c-d": true })')).toEqual({ a: 1, b: [2, 3], 'c-d': true });
    });
  });

  describe('successCondition 专项（不回退 eval 的收口面）', () => {
    it('典型条件：response.code === 200', () => {
      const fn = compileSafeCondition('response.code === 200 && response.data');
      expect(fn).toBeTruthy();
      expect(fn!({ response: { code: 200, data: [1] } })).toBeTruthy(); // && 返回末位操作数 [1]
      expect(fn!({ response: { code: 500, data: null } })).toBe(false);
    });

    it('越界标识符拒绝（不能摸浏览器全局）', () => {
      expect(() => compileSafeCondition('window.location')!({})).toThrow(RuntimeAbortError);
      expect(() => compileSafeCondition('document.cookie')!({})).toThrow(RuntimeAbortError);
      expect(() => compileSafeCondition('fetch("/x")')!({})).toThrow(RuntimeAbortError);
    });

    it('原型链逃逸路径全断', () => {
      expect(() => compileSafeCondition('response.constructor')!({ response: {} })).toThrow(RuntimeAbortError);
      expect(() => compileSafeCondition('response.__proto__')!({ response: {} })).toThrow(RuntimeAbortError);
      expect(() => compileSafeCondition('a.prototype')!({ a: Number })).toThrow(RuntimeAbortError);
    });

    it('子集外语法编译失败返回 null（调用方按失败处理）', () => {
      expect(compileSafeCondition('x = 1')).toBeNull();
      expect(compileSafeCondition('for (;;) {}')).toBeNull();
      expect(compileSafeCondition('try { x } catch (e) {}')).toBeNull();
      expect(compileSafeCondition('() => { while(1); }')).toBeNull();
    });
  });

  describe('函数编译（avue 回调 / makeFn 形态）', () => {
    it('箭头 / function / 方法简写 / 体形态', () => {
      expect(compileSafeFunction('(row) => row.name + "-fmt"')!({ name: '张三' })).toBe('张三-fmt');
      expect(compileSafeFunction('function (row, col) { return row + col; }')!(1, 2)).toBe(3);
      expect(compileSafeFunction('rowClassName() { return "row-even"; }')!()).toBe('row-even');
      // makeFn 形态：函数体 + 形参名
      expect(compileSafeFunction('return "a-" + row;', ['row'])!({ row: 'x' })).toBe('a-[object Object]');
      expect(compileSafeFunction('return "a-" + row.id;', ['row'])!({ id: 9 })).toBe('a-9');
    });

    it('if/return/const 语句体', () => {
      const fn = compileSafeFunction('(v) => { const n = Number(v); if (n > 0) { return "pos"; } return "neg"; }')!;
      expect(fn('3')).toBe('pos');
      expect(fn('-1')).toBe('neg');
    });

    it('async 拒绝', () => {
      expect(compileSafeFunction('async (x) => x')).toBeNull();
    });

    it('闭包捕获定义域参数正确', () => {
      const outer = compileSafeFunction('(a) => (b) => a + b')!;
      expect((outer(1) as (b: number) => number)(2)).toBe(3);
    });
  });

  describe('compileWithFallback 运行期回退', () => {
    it('白名单内求值不触回退', () => {
      const fn = compileWithFallback('(row) => row.v * 2', undefined, 'test')!;
      expect(fn({ v: 3 })).toBe(6);
    });

    it('越界标识符运行期回退 new Function 并成功执行', () => {
      // 该函数体引用白名单外全局（模拟自定义数据源列场景），解释器抛 RuntimeAbort，
      // 包装器回退 new Function —— new Function 在全局作用域执行，这里用一个必然存在
      // 的属性访问验证回退后确实执行了原始语义
      const fn = compileWithFallback('(s) => s.trim()', undefined, 'test-fallback')!;
      expect(fn('  hi  ')).toBe('hi');
      // 真正越界的：引用解释器白名单外的裸全局
      const fn2 = compileWithFallback('() => globalThisMarker', undefined, 'test-2')!;
      (globalThis as Record<string, unknown>).globalThisMarker = 42;
      expect(fn2()).toBe(42);
      delete (globalThis as Record<string, unknown>).globalThisMarker;
    });

    it('编译期失败返回 null（调用方自决）', () => {
      expect(compileWithFallback('!!!not valid js((( ', undefined, 'x')).toBeNull();
    });
  });
});
