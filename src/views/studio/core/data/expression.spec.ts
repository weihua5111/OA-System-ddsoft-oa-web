/**
 * 数据表达式 / 绑定 / 校验单测（P2-T33-01）。
 * 20260923-chenweihua
 */

import { describe, expect, it } from 'vitest';
import { buildDataRoots } from './buildContext';
import { evalDataBool, evalDataExpression, toDisplayScalar, unwrapMustache } from './expression';
import { resolveConditionEffect, resolveConditionHidden, resolveNodeBindings } from './resolveBinding';
import { validateField, validateFormTree } from './validateField';
import type { ComponentSchema } from '../../types/schema';
import type { DataSource } from '../../types/datasource';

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
