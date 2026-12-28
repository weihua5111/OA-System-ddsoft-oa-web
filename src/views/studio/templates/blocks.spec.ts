/**
 * 20261227-chenweihua（STUDIO-AI-02-B2-WP3）
 * 页面级组合件 Block 模板单测：元数据完整性、依赖均已注册、节点可实例化且 id 唯一、
 * defaultProps 纯可序列化、AI 元数据非空，以及 validateUiDocument(strict) 校验通过。
 */

import { describe, expect, it } from 'vitest';
import { readComponentTypes } from '../../../../scripts/studio/studio-catalog';
import { capabilityTable } from '../core/capabilities';
import { compile, validateUiDocument } from '../core/document';
import type { ComponentSchema } from '../types/schema';
import { BLOCK_TEMPLATES, findBlockTemplate } from './catalog';
import type { BlockTemplate } from './blocks';

const REGISTERED_TYPES = new Set<string>(readComponentTypes());
const CAPS = capabilityTable();

/** 校验值为纯 JSON 可序列化数据（无函数 / Symbol / BigInt / undefined / NaN / 非纯对象） */
function assertPlainJson(value: unknown, path: string): void {
  if (value === null) return;
  const kind = typeof value;
  if (kind === 'string' || kind === 'boolean') return;
  if (kind === 'number') {
    expect(Number.isFinite(value as number), `${path} 不是有限数字`).toBe(true);
    return;
  }
  expect(['function', 'symbol', 'bigint', 'undefined'], `${path} 不可序列化（${kind}）`).not.toContain(kind);
  if (Array.isArray(value)) {
    value.forEach((item, index) => assertPlainJson(item, `${path}[${index}]`));
    return;
  }
  const proto = Object.getPrototypeOf(value) as unknown;
  expect(proto === Object.prototype || proto === null, `${path} 不是纯对象`).toBe(true);
  for (const [key, item] of Object.entries(value as Record<string, unknown>)) {
    assertPlainJson(item, `${path}.${key}`);
  }
}

function buildBlock(template: BlockTemplate, left = 0, top = 0): ComponentSchema[] {
  return template.build(left, top);
}

function validateNodes(nodes: ComponentSchema[]): void {
  const compiled = compile({ nodes });
  expect(compiled.ok, `compile 失败: ${JSON.stringify(compiled.errors)}`).toBe(true);
  const summary = validateUiDocument(compiled.document, { catalogPolicy: 'strict' });
  const detail = summary.errors.map(issue => `${issue.code} ${issue.path} ${issue.message}`);
  expect(detail, 'validateUiDocument(strict) 报错').toEqual([]);
  expect(summary.ok).toBe(true);
  const unlisted = summary.warnings.filter(issue => issue.code === 'CATALOG_TYPE_NOT_LISTED');
  expect(unlisted.map(issue => `${issue.path} ${issue.message}`)).toEqual([]);
}

describe('页面级组合件 Block 模板清单', () => {
  it('7 个 Block 元数据完整：id 唯一、分类合法、AI 元数据非空', () => {
    expect(BLOCK_TEMPLATES).toHaveLength(7);
    const ids = BLOCK_TEMPLATES.map(template => template.id);
    expect(new Set(ids).size).toBe(7);
    const categories = new Set(['chart', 'data', 'filter', 'toolbar', 'table', 'detail', 'steps']);
    for (const template of BLOCK_TEMPLATES) {
      expect(template.name.trim(), `${template.id} 缺少名称`).not.toBe('');
      expect(template.description.trim(), `${template.id} 缺少描述`).not.toBe('');
      expect(categories.has(template.category), `${template.id} 分类非法: ${template.category}`).toBe(true);
      expect(template.ai.whenToUse.trim(), `${template.id} whenToUse 为空`).not.toBe('');
      expect(template.ai.promptHint.trim(), `${template.id} promptHint 为空`).not.toBe('');
      expect(findBlockTemplate(template.id)).toBe(template);
    }
    expect(findBlockTemplate('block-not-exist')).toBeUndefined();
  });

  it('依赖列表非空、去重且全部为已注册 ComponentType（schema / 能力表）', () => {
    for (const template of BLOCK_TEMPLATES) {
      expect(template.dependencies.length, `${template.id} dependencies 为空`).toBeGreaterThan(0);
      expect(new Set(template.dependencies).size, `${template.id} dependencies 重复`).toBe(
        template.dependencies.length
      );
      for (const type of template.dependencies) {
        expect(REGISTERED_TYPES.has(type), `${template.id} 依赖未注册类型 ${type}`).toBe(true);
        expect(CAPS.has(type), `${template.id} 依赖缺少能力定义 ${type}`).toBe(true);
      }
    }
  });

  it('defaultProps 为纯可序列化数据且非空', () => {
    for (const template of BLOCK_TEMPLATES) {
      expect(Object.keys(template.defaultProps).length, `${template.id} defaultProps 为空`).toBeGreaterThan(0);
      assertPlainJson(template.defaultProps, `${template.id}.defaultProps`);
      expect(JSON.parse(JSON.stringify(template.defaultProps))).toEqual(template.defaultProps);
    }
  });

  it('build() 生成节点全部合法：类型已注册、id 唯一、脚本字段完整、依赖覆盖一致', () => {
    const seenIds = new Set<string>();
    for (const template of BLOCK_TEMPLATES) {
      const nodes = buildBlock(template, 0, 0);
      expect(nodes.length, `${template.id} 未生成节点`).toBeGreaterThan(0);
      const builtTypes = new Set<string>();

      for (const node of nodes) {
        expect(REGISTERED_TYPES.has(node.type), `${template.id} 节点类型未注册: ${node.type}`).toBe(true);
        expect(CAPS.has(node.type), `${template.id} 节点类型缺少能力定义: ${node.type}`).toBe(true);
        expect(node.id, `${template.id} 节点 id 重复: ${node.id}`).not.toBe('');
        expect(seenIds.has(node.id), `${template.id} 跨块 id 冲突: ${node.id}`).toBe(false);
        seenIds.add(node.id);
        builtTypes.add(node.type);

        expect(node.name.trim(), `${template.id}.${node.id} 缺少 name`).not.toBe('');
        for (const key of ['left', 'top', 'width', 'height', 'rotate'] as const) {
          expect(Number.isFinite(node[key]), `${template.id}.${node.id}.${key} 非有限数字`).toBe(true);
        }
        expect(node.width, `${template.id}.${node.id} 宽度必须大于 0`).toBeGreaterThan(0);
        expect(node.height, `${template.id}.${node.id} 高度必须大于 0`).toBeGreaterThan(0);
        assertPlainJson(node.style, `${template.id}.${node.id}.style`);
        assertPlainJson(node.props, `${template.id}.${node.id}.props`);
        assertPlainJson(node, `${template.id}.${node.id}`);
      }

      // dependencies 必须与实际生成用到的类型集合一致（避免声明与实际漂移）
      expect([...builtTypes].sort(), `${template.id} dependencies 与实际节点类型不一致`).toEqual(
        [...template.dependencies].sort()
      );
    }

    // 跨块 id 均不重复（seenIds 已逐块累加断言）
    expect(seenIds.size).toBeGreaterThan(20);
  });

  it('重复 build 每次生成全新 id（不缓存节点对象）', () => {
    for (const template of BLOCK_TEMPLATES) {
      const first = buildBlock(template, 0, 0).map(node => node.id);
      const second = buildBlock(template, 0, 0).map(node => node.id);
      expect(second).toHaveLength(first.length);
      for (const id of second) expect(first).not.toContain(id);
    }
  });
});

describe('Block 生成文档 validateUiDocument(strict) 校验', () => {
  it('每个 Block 单独成文档均通过 strict 校验（无未登记类型）', () => {
    for (const template of BLOCK_TEMPLATES) {
      const nodes = buildBlock(template, 0, 0);
      const compiled = compile({ nodes });
      expect(compiled.ok, `${template.id} compile 失败: ${JSON.stringify(compiled.errors)}`).toBe(true);
      const summary = validateUiDocument(compiled.document, { catalogPolicy: 'strict' });
      const detail = summary.errors.map(issue => `${template.id} ${issue.code} ${issue.path} ${issue.message}`);
      expect(detail).toEqual([]);
      expect(summary.warnings.filter(issue => issue.code === 'CATALOG_TYPE_NOT_LISTED')).toEqual([]);
    }
  });

  it('7 个 Block 合并为一个页面时全部节点通过 strict 校验', () => {
    const nodes = BLOCK_TEMPLATES.flatMap(template => buildBlock(template, 0, 0));
    expect(nodes.length).toBeGreaterThan(20);
    expect(new Set(nodes.map(node => node.id)).size).toBe(nodes.length);
    validateNodes(nodes);
  });
});
