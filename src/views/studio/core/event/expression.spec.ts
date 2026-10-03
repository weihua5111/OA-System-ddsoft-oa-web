/**
 * 表达式 / 内置变量单测（文档 34 E2-T5/T6）。
 * 20260923-chenweihua
 */

import { describe, expect, it } from 'vitest';
import { emptyBuiltinSnapshot, resolveBuiltin } from './builtin';
import {
  MAX_EXPR_LEN,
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
