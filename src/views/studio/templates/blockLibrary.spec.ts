/**
 * 20261227（STUDIO-AI-05-WP1）
 * Block 级模板库单测：≥30 项、id 唯一、元数据齐全、依赖已注册且与实现一致、
 * defaultProps / 节点纯可序列化、validateUiDocument(strict) 校验通过、插入等价、AI prompt 清单。
 */

import { describe, expect, it } from 'vitest';
import { readComponentTypes } from '../../../../scripts/studio/studio-catalog';
import { capabilityTable } from '../core/capabilities';
import { compile, validateUiDocument } from '../core/document';
import type { ComponentSchema } from '../types/schema';
import { nodesBounds, prepareTemplateAtViewCenter } from './apply';
import {
  BLOCK_LIBRARY,
  BLOCK_LIBRARY_CATEGORY_LABELS,
  BLOCK_LIBRARY_CATEGORY_ORDER,
  BLOCK_LIBRARY_IDS,
  blockLibraryPromptLines,
  blockLibraryPromptText,
  createBlockThumbnail,
  getBlockLibraryItem,
  listBlockLibraryByCategory
} from './blockLibrary';

const REGISTERED_TYPES = new Set<string>(readComponentTypes());
const CAPS = capabilityTable();

const REQUIRED_NODE_FIELDS = [
  'id',
  'type',
  'left',
  'top',
  'width',
  'height',
  'rotate',
  'name',
  'zIndex',
  'locked',
  'hidden',
  'groupId',
  'parentId',
  'style',
  'radius',
  'opacity',
  'props'
] as const;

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

function validateNodes(nodes: ComponentSchema[]): void {
  const compiled = compile({ nodes });
  expect(compiled.ok, `compile 失败: ${JSON.stringify(compiled.errors)}`).toBe(true);
  const summary = validateUiDocument(compiled.document, { catalogPolicy: 'strict' });
  const detail = summary.errors.map(issue => `${issue.code} ${issue.path} ${issue.message}`);
  expect(detail, 'validateUiDocument(strict) 报错').toEqual([]);
  expect(summary.ok).toBe(true);
  const unlisted = summary.warnings.filter(issue => issue.code === 'CATALOG_TYPE_NOT_LISTED');
  expect(unlisted.map(issue => `${issue.path} ${issue.message}`)).toEqual([]);
  const unavailable = summary.warnings.filter(issue => issue.code === 'CATALOG_UNAVAILABLE');
  expect(unavailable.map(issue => `${issue.path} ${issue.message}`)).toEqual([]);
}

describe('Block 模板库清单（STUDIO-AI-05）', () => {
  it('不少于 30 项、id 唯一且均以 block- 开头，可反查', () => {
    expect(BLOCK_LIBRARY.length).toBeGreaterThanOrEqual(30);
    const ids = BLOCK_LIBRARY.map(item => item.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(BLOCK_LIBRARY_IDS).toEqual(ids);
    for (const id of ids) {
      expect(id.startsWith('block-'), `Block id 必须以 block- 开头: ${id}`).toBe(true);
      expect(getBlockLibraryItem(id)?.id).toBe(id);
    }
    expect(getBlockLibraryItem('block-not-exist')).toBeUndefined();
  });

  it('分类覆盖规划列举用途，分组索引覆盖全部 Block 且无重复', () => {
    const categories = new Set(BLOCK_LIBRARY.map(item => item.category));
    for (const required of [
      'kpi',
      'filter',
      'table',
      'form',
      'detail',
      'approval',
      'calendar',
      'kanban',
      'chart',
      'auth',
      'profile',
      'settings',
      'empty'
    ] as const) {
      expect(categories.has(required), `缺少分类 ${required}`).toBe(true);
    }
    const groups = listBlockLibraryByCategory();
    expect(groups.map(group => group.category)).toEqual(
      BLOCK_LIBRARY_CATEGORY_ORDER.filter(cat => categories.has(cat))
    );
    const grouped = groups.flatMap(group => group.items.map(item => item.id));
    expect(grouped.sort()).toEqual([...BLOCK_LIBRARY_IDS].sort());
    for (const group of groups) {
      expect(group.label).toBe(BLOCK_LIBRARY_CATEGORY_LABELS[group.category]);
      expect(group.label.trim()).not.toBe('');
    }
  });

  it('元数据齐全：name/description/category/thumbnail/dependencies/defaultProps/ai', () => {
    for (const item of BLOCK_LIBRARY) {
      expect(item.name.trim(), `${item.id} 缺少 name`).not.toBe('');
      expect(item.description.trim(), `${item.id} 缺少 description`).not.toBe('');
      expect(BLOCK_LIBRARY_CATEGORY_ORDER, `${item.id} 分类非法`).toContain(item.category);
      expect(item.ai.whenToUse.trim(), `${item.id} ai.whenToUse 为空`).not.toBe('');
      expect(item.ai.promptHint.trim(), `${item.id} ai.promptHint 为空`).not.toBe('');
      if (item.ai.examples) {
        expect(item.ai.examples.length, `${item.id} ai.examples 不应为空数组`).toBeGreaterThan(0);
        for (const example of item.ai.examples) expect(example.trim()).not.toBe('');
      }

      // 缩略图：受管 / 版本化 / 确定性 / 无外部 URL
      const thumb = item.thumbnail;
      expect(thumb.protocol).toBe('studio-block-thumbnail');
      expect(thumb.version).toBe('v1');
      expect(thumb.icon.startsWith('i-lucide-'), `${item.id} 缩略图图标须为内置 lucide 图标名`).toBe(true);
      expect(thumb.regions.length, `${item.id} 缩略图区域为空`).toBeGreaterThan(0);
      for (const region of thumb.regions) {
        for (const key of ['x', 'y', 'w', 'h'] as const) {
          expect(Number.isFinite(region[key]), `${item.id} 缩略图区域 ${key} 非有限数字`).toBe(true);
        }
        expect(region.w).toBeGreaterThan(0);
        expect(region.h).toBeGreaterThan(0);
        expect(region.x + region.w).toBeLessThanOrEqual(100.001);
        expect(region.y + region.h).toBeLessThanOrEqual(100.001);
      }
      expect(thumb.svg.startsWith('<svg '), `${item.id} 缩略图 SVG 非法`).toBe(true);
      expect(thumb.svg).toContain('</svg>');
      expect(/https?:\/\//i.test(thumb.svg), `${item.id} 缩略图 SVG 不得引用外部 URL`).toBe(false);
      // 同一输入确定性输出（节点 id 不参与缩略图，几何与类型一致即恒等）
      expect(createBlockThumbnail(thumb.icon, item.build(0, 0))).toEqual(thumb);
    }
  });

  it('dependencies 非空、去重、全部为已注册 ComponentType 且覆盖能力表，并与实际 build 节点类型一致', () => {
    for (const item of BLOCK_LIBRARY) {
      expect(item.dependencies.length, `${item.id} dependencies 为空`).toBeGreaterThan(0);
      expect(new Set(item.dependencies).size, `${item.id} dependencies 重复`).toBe(item.dependencies.length);
      for (const type of item.dependencies) {
        expect(REGISTERED_TYPES.has(type), `${item.id} 依赖未注册类型 ${type}`).toBe(true);
        expect(CAPS.has(type), `${item.id} 依赖缺少能力定义 ${type}`).toBe(true);
      }
      const builtTypes = new Set(item.build(0, 0).map(node => node.type));
      expect([...builtTypes].sort(), `${item.id} dependencies 与实际节点类型不一致`).toEqual(
        [...item.dependencies].sort()
      );
    }
  });

  it('defaultProps 为纯可序列化数据且非空', () => {
    for (const item of BLOCK_LIBRARY) {
      expect(Object.keys(item.defaultProps).length, `${item.id} defaultProps 为空`).toBeGreaterThan(0);
      assertPlainJson(item.defaultProps, `${item.id}.defaultProps`);
      expect(JSON.parse(JSON.stringify(item.defaultProps))).toEqual(item.defaultProps);
    }
  });

  it('build(0,0) 输出非空合法节点：id 唯一、type 已注册、字段完整可序列化', () => {
    const seenIds = new Set<string>();
    for (const item of BLOCK_LIBRARY) {
      const nodes = item.build(0, 0);
      expect(nodes.length, `${item.id} 未生成节点`).toBeGreaterThan(0);
      for (const node of nodes) {
        expect(REGISTERED_TYPES.has(node.type), `${item.id} 节点类型未注册: ${node.type}`).toBe(true);
        expect(CAPS.has(node.type), `${item.id} 节点类型缺少能力定义: ${node.type}`).toBe(true);
        for (const field of REQUIRED_NODE_FIELDS) {
          expect(node, `${item.id}.${node.id} 缺少字段 ${field}`).toHaveProperty(field);
        }
        expect(node.id.trim(), `${item.id} 节点 id 为空`).not.toBe('');
        expect(seenIds.has(node.id), `${item.id} 跨块 id 冲突: ${node.id}`).toBe(false);
        seenIds.add(node.id);
        expect(node.name.trim(), `${item.id}.${node.id} 缺少 name`).not.toBe('');
        for (const key of ['left', 'top', 'width', 'height', 'rotate', 'zIndex', 'opacity'] as const) {
          expect(typeof node[key] === 'number' && Number.isFinite(node[key]), `${item.id}.${node.id}.${key} 非法`).toBe(
            true
          );
        }
        expect(node.width, `${item.id}.${node.id} 宽度必须大于 0`).toBeGreaterThan(0);
        expect(node.height, `${item.id}.${node.id} 高度必须大于 0`).toBeGreaterThan(0);
        expect(node.opacity, `${item.id}.${node.id} 透明度越界`).toBeGreaterThanOrEqual(0);
        expect(node.opacity, `${item.id}.${node.id} 透明度越界`).toBeLessThanOrEqual(1);
        expect(node.groupId === null || typeof node.groupId === 'string').toBe(true);
        expect(node.parentId === null || typeof node.parentId === 'string').toBe(true);
        assertPlainJson(node, `${item.id}.${node.id}`);
      }
      // 重复 build 每次生成全新 id（不缓存节点对象）
      const first = item.build(0, 0).map(node => node.id);
      const second = item.build(0, 0).map(node => node.id);
      expect(second).toHaveLength(first.length);
      for (const id of second) expect(first).not.toContain(id);
    }
    expect(seenIds.size).toBeGreaterThan(100);
  });
});

describe('Block 生成文档 validateUiDocument(strict) 校验', () => {
  it('每个 Block 单独成文档均通过 strict 校验（无未登记类型 / Catalog 可用）', () => {
    for (const item of BLOCK_LIBRARY) {
      const nodes = item.build(0, 0);
      const compiled = compile({ nodes });
      expect(compiled.ok, `${item.id} compile 失败: ${JSON.stringify(compiled.errors)}`).toBe(true);
      const summary = validateUiDocument(compiled.document, { catalogPolicy: 'strict' });
      const detail = summary.errors.map(issue => `${item.id} ${issue.code} ${issue.path} ${issue.message}`);
      expect(detail).toEqual([]);
      expect(summary.ok, `${item.id} strict 校验未通过`).toBe(true);
      expect(summary.warnings.filter(issue => issue.code === 'CATALOG_TYPE_NOT_LISTED')).toEqual([]);
    }
  });

  it('全部 Block 合并为一个页面时全部节点通过 strict 校验', () => {
    const nodes = BLOCK_LIBRARY.flatMap(item => item.build(0, 0));
    expect(nodes.length).toBeGreaterThan(200);
    expect(new Set(nodes.map(node => node.id)).size).toBe(nodes.length);
    validateNodes(nodes);
  });
});

describe('Block 可插入且与直接 build 等价', () => {
  const VIEW = { x: 0, y: 0, zoom: 1 };
  const VIEWPORT = { width: 1280, height: 800 };
  const CANVAS = { width: 1920, height: 1080 };

  it('prepareTemplateAtViewCenter 插入每个 Block：节点数量/类型/相对布局等价、id 全新、落点在画布内', () => {
    for (const item of BLOCK_LIBRARY) {
      const direct = item.build(0, 0);
      const directIds = new Set(direct.map(node => node.id));
      const inserted = prepareTemplateAtViewCenter(item.build, VIEW, VIEWPORT, CANVAS);
      expect(inserted.length, `${item.id} 插入节点数不一致`).toBe(direct.length);
      // 插入后节点 id 全部新建，不与直接 build 的 id 复用
      for (const node of inserted) expect(directIds.has(node.id), `${item.id} 插入复用了旧 id`).toBe(false);
      expect(new Set(inserted.map(node => node.id)).size).toBe(inserted.length);

      // 相对布局等价（整体平移 + 钳画布 + 层序稳定，不改变块内任一节点的相对位置/尺寸；
      // 层序稳定会把多 frame 块的所有 frame 提前，故用与顺序无关的签名集合比对）
      const directBox = nodesBounds(direct.filter(node => node.type !== 'connector'))!;
      const insertedBox = nodesBounds(inserted.filter(node => node.type !== 'connector'))!;
      const signature = (nodes: ComponentSchema[], box: { left: number; top: number }): string[] =>
        nodes
          .map(
            node =>
              `${node.type}@${Math.round(node.left - box.left)},${Math.round(node.top - box.top)}` +
              `/w${Math.round(node.width)}x${Math.round(node.height)}`
          )
          .sort();
      expect(signature(inserted, insertedBox), `${item.id} 插入后相对布局与直接 build 不一致`).toEqual(
        signature(direct, directBox)
      );

      // 落点钳入画布
      expect(insertedBox.left).toBeGreaterThanOrEqual(0);
      expect(insertedBox.top).toBeGreaterThanOrEqual(0);
      expect(insertedBox.left + insertedBox.width).toBeLessThanOrEqual(CANVAS.width + 0.001);
      expect(insertedBox.top + insertedBox.height).toBeLessThanOrEqual(CANVAS.height + 0.001);
    }
  });
});

describe('AI 引用清单 blockLibraryPromptLines', () => {
  it('纯函数确定性输出，覆盖全部 Block 且含 id / 名称 / 依赖 / AI 元数据', () => {
    const lines = blockLibraryPromptLines();
    expect(lines).toHaveLength(BLOCK_LIBRARY.length);
    expect(blockLibraryPromptLines()).toEqual(lines);
    BLOCK_LIBRARY.forEach((item, index) => {
      const line = lines[index]!;
      expect(line).toContain(`id: ${item.id}`);
      expect(line).toContain(item.name);
      expect(line).toContain(item.dependencies.join(', '));
      expect(line).toContain(item.ai.whenToUse);
      expect(line).toContain(item.ai.promptHint);
    });
    expect(blockLibraryPromptText()).toBe(lines.join('\n'));
  });
});
