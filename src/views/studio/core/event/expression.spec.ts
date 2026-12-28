/**
 * 表达式 / 内置变量单测（文档 34 E2-T5/T6）。
 * 20260923-chenweihua
 */

import { describe, expect, it } from 'vitest';
import { emptyBuiltinSnapshot, resolveBuiltin } from './builtin';
import {
  MAX_EXPR_LEN,
  MAX_PARSE_DEPTH,
  clearExpressionCache,
  evaluateBoolean,
  evaluateExpression,
  parseExpression,
  pickConditionActions
} from './expression';

describe('event/builtin', () => {
  it('$pi / 鼠标 / 循环内置', () => {
    expect(resolveBuiltin('$pi')).toBe(Math.PI);
    const snap = { ...emptyBuiltinSnapshot(), mouseX: 12, mouseY: 34, index: 2, item: 'row' };
    expect(resolveBuiltin('$mouseX', snap)).toBe(12);
    expect(resolveBuiltin('$mouseY', snap)).toBe(34);
    expect(resolveBuiltin('$index', snap)).toBe(2);
    expect(resolveBuiltin('$item', snap)).toBe('row');
    expect(resolveBuiltin('$unknown')).toBeUndefined();
  });
});

describe('event/expression', () => {
  const vars = new Map<string, string | number | boolean>([
    ['score', 80],
    ['flag', true],
    ['name', '首页'],
    ['topicsSelected', 2],
    ['输入', 'abc']
  ]);

  const ctx = {
    variables: vars,
    builtins: { mouseX: 50, mouseY: 10, index: 0, item: null },
    resolveNode: (name: string) => {
      if (name === '按钮') {
        return { props: { text: '确定' }, isEnabled: true, isVisible: true };
      }
      if (name === '同意') {
        return { isSelected: true };
      }
      return null;
    }
  };

  it('比较 / 逻辑 / 取非', () => {
    expect(evaluateBoolean('score > 60', ctx)).toBe(true);
    expect(evaluateBoolean('score == 0', ctx)).toBe(false);
    expect(evaluateBoolean('name != ""', ctx)).toBe(true);
    expect(evaluateBoolean('flag && topicsSelected > 0', ctx)).toBe(true);
    expect(evaluateBoolean('!flag', ctx)).toBe(false);
    expect(evaluateBoolean('false || true', ctx)).toBe(true);
  });

  it('内置变量与组件属性', () => {
    expect(evaluateBoolean('$mouseX < 100', ctx)).toBe(true);
    expect(evaluateBoolean('按钮.props.text == "确定"', ctx)).toBe(true);
    expect(evaluateBoolean('同意.isSelected', ctx)).toBe(true);
    expect(evaluateBoolean('len(输入) > 0', ctx)).toBe(true);
  });

  it('非法 / 超长 / 未知变量 → 失败（否则）', () => {
    expect(evaluateBoolean('unknownVar > 0', ctx)).toBe(false);
    expect(evaluateExpression('@@@', ctx).ok).toBe(false);
    const long = 'a'.repeat(MAX_EXPR_LEN + 1);
    expect(parseExpression(long)).toBeNull();
    expect(evaluateBoolean(long, ctx)).toBe(false);
  });

  it('条件构造器多分支 + AND/OR', () => {
    const actions = pickConditionActions(
      [
        {
          op: 'and',
          clauses: [{ expression: 'score < 60' }, { expression: 'flag' }],
          actions: [{ type: 'navigate', targetId: 'low' }]
        },
        {
          op: 'or',
          clauses: [{ expression: 'score > 70' }, { expression: 'flag == false' }],
          actions: [{ type: 'navigate', targetId: 'mid' }]
        },
        {
          clauses: [],
          actions: [{ type: 'navigate', targetId: 'else' }]
        }
      ],
      ctx
    );
    expect(actions).toEqual([{ type: 'navigate', targetId: 'mid' }]);
  });

  it('全未命中且无 else → 空动作', () => {
    clearExpressionCache();
    const actions = pickConditionActions(
      [
        {
          clauses: [{ expression: 'score < 0' }],
          actions: [{ type: 'back' }]
        }
      ],
      ctx
    );
    expect(actions).toEqual([]);
  });
});

describe('event/expression 安全限制（STUDIO-FE-08）', () => {
  const ctx = {
    variables: new Map<string, string | number | boolean>([
      ['score', 80],
      ['flag', true]
    ]),
    builtins: { mouseX: 50, mouseY: 10, index: 0, item: null },
    resolveNode: (name: string) => {
      if (name === '按钮') return { props: { text: '确定' }, isSelected: true };
      return null;
    }
  };

  it('原型链 / 宿主全局 / 代码执行标识一律拒绝且不抛', () => {
    const cases = [
      'constructor',
      '__proto__',
      'prototype',
      'window.location',
      'globalThis.fetch',
      'document.cookie',
      'localStorage',
      'fetch("x")',
      'XMLHttpRequest',
      'eval("1")',
      'Function("return 1")',
      'import("x")',
      'require("fs")',
      'alert(1)',
      'setTimeout("1", 0)',
      '按钮.constructor',
      '按钮.props.constructor',
      '按钮.__proto__',
      '按钮.props.__proto__',
      '按钮.props.prototype'
    ];
    for (const src of cases) {
      let result: ReturnType<typeof evaluateExpression> | undefined;
      expect(() => {
        result = evaluateExpression(src, ctx);
      }, src).not.toThrow();
      expect(result!.ok, src).toBe(false);
      expect(evaluateBoolean(src, ctx), src).toBe(false);
    }
    // 正常成员访问不受影响
    expect(evaluateBoolean('按钮.props.text == "确定"', ctx)).toBe(true);
    // 未污染 Object.prototype
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  it('脚本 / 模板注入串解析失败且不抛', () => {
    const cases = ['<script>alert(1)</script>', "'); alert(1);//", ['$', '{{7*7}}'].join(''), '{{demo.__proto__}}'];
    for (const src of cases) {
      expect(parseExpression(src), src).toBeNull();
      expect(evaluateExpression(src, ctx).ok, src).toBe(false);
      expect(evaluateBoolean(src, ctx), src).toBe(false);
    }
  });

  it('超长 / 深括号 / 连续取非超出解析上限 → 失败不抛', () => {
    const long = 'a'.repeat(MAX_EXPR_LEN + 1);
    expect(parseExpression(long)).toBeNull();
    expect(evaluateExpression(long, ctx).ok).toBe(false);

    const deepParen = `${'('.repeat(MAX_PARSE_DEPTH + 6)}1${')'.repeat(MAX_PARSE_DEPTH + 6)}`;
    expect(parseExpression(deepParen)).toBeNull();
    expect(evaluateExpression(deepParen, ctx).ok).toBe(false);

    const deepNot = `${'!'.repeat(MAX_PARSE_DEPTH + 10)}true`;
    expect(parseExpression(deepNot)).toBeNull();
    expect(evaluateExpression(deepNot, ctx).ok).toBe(false);
  });

  it('超宽平衡布尔树触发求值步数超限（深度远小于上限）', () => {
    const build = (n: number): string => (n === 1 ? '1' : `(${build(n / 2)}&&${build(n / 2)})`);
    const src = build(64);
    expect(src.length).toBeLessThanOrEqual(MAX_EXPR_LEN);
    expect(parseExpression(src)).not.toBeNull();
    const r = evaluateExpression(src, ctx);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.reason).toContain('步数');
  });
});
