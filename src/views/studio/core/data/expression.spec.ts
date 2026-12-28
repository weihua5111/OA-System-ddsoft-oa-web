/**
 * 数据表达式 / 绑定 / 校验单测（P2-T33-01）。
 * 20260923-chenweihua
 */

import { describe, expect, it } from 'vitest';
import type { ComponentSchema } from '../../types/schema';
import type { DataSource } from '../../types/datasource';
import { buildDataRoots } from './buildContext';
import { evalDataBool, evalDataExpression, toDisplayScalar, unwrapMustache } from './expression';
import { resolveConditionEffect, resolveConditionHidden, resolveNodeBindings } from './resolveBinding';
import { validateField, validateFormTree } from './validateField';

function node(partial: Partial<ComponentSchema> & { id: string }): ComponentSchema {
  return {
    type: 'text',
    name: partial.name ?? partial.id,
    left: 0,
    top: 0,
    width: 100,
    height: 40,
    rotate: 0,
    opacity: 1,
    radius: 0,
    zIndex: 0,
    locked: false,
    hidden: false,
    parentId: null,
    groupId: null,
    style: {},
    props: {},
    ...partial
  } as ComponentSchema;
}

describe('core/data/expression', () => {
  it('unwrapMustache + 路径/算术/三元/白名单函数', () => {
    expect(unwrapMustache('{{ a.b }}')).toBe('a.b');
    const roots = {
      demo: { title: 'Hello', list: [{ n: 2 }, { n: 3 }] },
      score: 10
    };
    expect(evalDataExpression('{{ demo.title }}', roots)).toEqual({ ok: true, value: 'Hello' });
    expect(evalDataExpression('demo.list[0].n + 1', roots)).toEqual({ ok: true, value: 3 });
    expect(evalDataExpression('score > 5 ? "A" : "B"', roots)).toEqual({ ok: true, value: 'A' });
    expect(evalDataExpression('upper(demo.title)', roots)).toEqual({ ok: true, value: 'HELLO' });
    expect(evalDataExpression('len(demo.list)', roots)).toEqual({ ok: true, value: 2 });
    expect(evalDataExpression('default(null, "x")', roots)).toEqual({ ok: true, value: 'x' });
    expect(evalDataBool('score >= 10 && demo.title != ""', roots)).toBe(true);
    expect(toDisplayScalar({ a: 1 })).toBe('{"a":1}');
  });

  it('空串与语法错误失败不抛', () => {
    expect(evalDataExpression('', {}).ok).toBe(false);
    expect(evalDataExpression('1 +', {}).ok).toBe(false);
  });
});

describe('core/data/expression 安全限制（STUDIO-FE-08）', () => {
  const roots = {
    demo: { title: 'Hello', list: [1, 2, 3], nested: { ok: true } },
    score: 10
  };

  it('危险标识 / 原型链 / 宿主全局 / 代码执行一律失败且不抛', () => {
    const cases = [
      'constructor',
      '__proto__',
      'prototype',
      'demo.constructor',
      'demo.__proto__',
      'demo.list.constructor',
      'demo["__proto__"]',
      'demo["constructor"]',
      'demo.constructor.constructor("return 1")',
      'window.location',
      'globalThis.fetch',
      'document.cookie',
      'fetch("https://evil.example")',
      'XMLHttpRequest',
      'eval("1")',
      'Function("return 1")()',
      'import("x")',
      'require("fs")'
    ];
    for (const src of cases) {
      let result: ReturnType<typeof evalDataExpression> | undefined;
      expect(() => {
        result = evalDataExpression(src, roots);
      }, src).not.toThrow();
      expect(result!.ok, src).toBe(false);
    }
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
    // 正常字段不受影响
    expect(evalDataExpression('demo.nested.ok', roots)).toEqual({ ok: true, value: true });
  });

  it('脚本 / 模板注入串解析失败', () => {
    const cases = ['<script>alert(1)</script>', "'); alert(1);//", ['$', '{{7*7}}'].join(''), '{{demo.__proto__}}'];
    for (const src of cases) {
      expect(evalDataExpression(src, roots).ok, src).toBe(false);
      expect(evalDataBool(src, roots), src).toBe(false);
    }
  });

  it('仅读自有属性、数组越界安全、函数调用标量安全', () => {
    expect(evalDataExpression('demo.list[0]', roots)).toEqual({ ok: true, value: 1 });
    expect(evalDataExpression('demo.list[9]', roots)).toEqual({ ok: true, value: undefined });
    expect(evalDataExpression('demo.list[-1]', roots).ok).toBe(false);
    expect(evalDataExpression('demo.toString', roots)).toEqual({ ok: true, value: undefined });
    expect(evalDataExpression('demo["toString"]', roots)).toEqual({ ok: true, value: undefined });
    expect(evalDataExpression('toString', {})).toEqual({ ok: true, value: undefined });
    // 非标量传入字符串函数不触发原型方法
    expect(evalDataExpression('upper(demo)', roots)).toEqual({ ok: true, value: '' });
    expect(evalDataExpression('lower(demo.list)', roots)).toEqual({ ok: true, value: '' });
    expect(evalDataExpression('date(demo)', roots)).toEqual({ ok: true, value: null });
    expect(evalDataExpression('concat(demo, 1, "a")', roots)).toEqual({ ok: true, value: '1a' });
    expect(evalDataExpression('len(demo.list)', roots)).toEqual({ ok: true, value: 3 });
  });

  it('超长 / 深嵌套 / 连续取非 / 超宽平衡树触发上限失败不抛', () => {
    expect(evalDataExpression(`${'a.'.repeat(300)}a`, roots).ok).toBe(false);
    const deepParen = `${'('.repeat(30)}1${')'.repeat(30)}`;
    expect(evalDataExpression(deepParen, roots).ok).toBe(false);
    const deepNot = `${'!'.repeat(40)}true`;
    expect(evalDataExpression(deepNot, roots).ok).toBe(false);

    const build = (n: number): string => (n === 1 ? '1' : `(${build(n / 2)}+${build(n / 2)})`);
    const wide = build(64);
    expect(wide.length).toBeLessThanOrEqual(500);
    const r = evalDataExpression(wide, roots);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.reason).toContain('步数');
  });

  it('toDisplayScalar：忽略原型链/危险键/循环引用与 toJSON，输出安全 JSON', () => {
    const protoJson = JSON.parse('{"__proto__":{"polluted":true},"ok":1}') as unknown;
    expect(toDisplayScalar(protoJson)).toBe('{"ok":1}');
    expect(toDisplayScalar({ toJSON: () => 'HACK', ok: 1 })).toBe('{"ok":1}');
    const cyclic: Record<string, unknown> = { a: 1 };
    cyclic.self = cyclic;
    expect(toDisplayScalar(cyclic)).toBe('{"a":1}');
    expect(toDisplayScalar(null)).toBe('');
    expect(toDisplayScalar(undefined)).toBe('');
    expect(toDisplayScalar(12)).toBe('12');
    expect(toDisplayScalar('文本')).toBe('文本');
    expect(toDisplayScalar(() => 1)).toBe('');
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });
});

describe('core/data/buildContext + resolveBinding', () => {
  it('编辑态用 mock；绑定写 text 覆写；条件隐藏', () => {
    const sources: DataSource[] = [
      {
        id: 'ds1',
        name: 'demo',
        type: 'http',
        url: 'https://example.com',
        mock: { title: 'Mock' },
        staticData: { title: 'Static' }
      }
    ];
    const roots = buildDataRoots({ dataSources: sources, editor: true });
    expect(roots.demo).toEqual({ title: 'Mock' });
    expect(roots.ds1).toEqual({ title: 'Mock' });

    const textNode = node({
      id: 't1',
      bindings: [{ target: 'content', key: 'text', expression: '{{ demo.title }}' }],
      condition: { expression: 'demo.title == "Mock"', fallback: 'hide' }
    });
    const { override } = resolveNodeBindings(textNode, roots);
    expect(override.text).toBe('Mock');
    expect(resolveConditionHidden(textNode.condition, roots)).toBe(false);
    expect(resolveConditionHidden({ expression: 'false', fallback: 'hide' }, roots)).toBe(true);
  });

  it('条件不满足：hide 隐藏；placeholder 写占位文案', () => {
    const roots = { ok: false };
    expect(resolveConditionHidden({ expression: 'ok', fallback: 'hide' }, roots)).toBe(true);
    const effect = resolveConditionEffect({ expression: 'ok', fallback: 'placeholder' }, roots);
    expect(effect.hidden).toBe(false);
    expect(effect.placeholderText).toBe('—');
  });
});

describe('core/data/validateField', () => {
  it('必填 / 邮箱 / 长度', () => {
    expect(validateField('', { required: true, rules: [] }).ok).toBe(false);
    expect(validateField('a@b.com', { required: false, rules: ['email'] }).ok).toBe(true);
    expect(validateField('bad', { required: false, rules: ['email'] }).ok).toBe(false);
    expect(validateField('ab', { required: false, rules: ['length'], min: 3 }).ok).toBe(false);
  });

  it('validateFormTree 扫子树', () => {
    const nodes = [
      { id: 'form', parentId: null, props: {}, type: 'frame' },
      {
        id: 'in1',
        parentId: 'form',
        props: { validation: { required: true, rules: [] }, text: '' },
        type: 'input'
      }
    ];
    const r = validateFormTree(nodes, 'form');
    expect(r.ok).toBe(false);
    expect(r.failures[0]?.nodeId).toBe('in1');
  });
});
