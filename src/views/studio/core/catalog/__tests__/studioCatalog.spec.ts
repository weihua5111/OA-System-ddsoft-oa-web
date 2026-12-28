/**
 * STUDIO-AI-01-WP1 单测：Studio Catalog 导出、覆盖率、分级、可序列化、确定性、一致性门禁。
 *
 * 只读使用真实源码与真实入库快照；篡改/缺失/非法 JSON 场景一律写入系统临时目录，不触碰真实快照。
 */
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import {
  CATALOG_GRADES,
  DEFAULT_CATALOG_PATH,
  PROP_FIELD_KEYS,
  StudioCatalogSerializationError,
  assertSerializable,
  buildCatalogFromInputs,
  buildStudioCatalog,
  checkCatalogConsistency,
  loadStudioSources,
  readComponentTypes,
  resolveCatalogPath,
  serializeCatalog,
  validateCatalogSnapshot
} from '../../../../../../scripts/studio/studio-catalog';
import { CORE_ACTION_TYPES, LOWCODE_ACTION_TYPES } from '../../event/actionCatalog';
import { NODE_TRIGGERS } from '../../event/triggers';

interface PropField {
  name: string;
  type: string;
  required: boolean;
  default: unknown;
  options: unknown;
  description: string | null;
}

interface CatalogComponent {
  type: string;
  displayName: string;
  category: string | null;
  group: string | null;
  description: string;
  grade: string;
  generatable: boolean;
  tier: number | null;
  complexity: number;
  propsSchema: PropField[];
  defaults: {
    size: { width: number; height: number } | null;
    radius: unknown;
    opacity: unknown;
    style: unknown;
    props: Record<string, unknown>;
  };
  acceptsChildren: boolean;
  childRules: { allowedTypes: string[]; maxChildren: number | null };
  sizeMode: { supported: string[]; default: string; basis: string };
  bindings: string[];
  events: string[];
  actions: string[];
  capabilities: string[];
  ai: {
    promptHint: string;
    whenToUse: string | null;
    examples: { type: string; name: string; width: number; height: number; props: Record<string, unknown> }[];
  };
}

interface CatalogShape {
  schemaVersion: string;
  counts: {
    total: number;
    generatable: number;
    nonGeneratable: number;
    byGrade: Record<string, number>;
    byGroup: Record<string, number>;
  };
  components: Record<string, unknown>[];
}

const ALL_ACTIONS = [...CORE_ACTION_TYPES, ...LOWCODE_ACTION_TYPES];

function validationOptions() {
  return {
    expectedTypes: readComponentTypes(),
    allowedActions: ALL_ACTIONS,
    allowedEvents: NODE_TRIGGERS
  };
}

function componentsOf(catalog: CatalogShape = buildStudioCatalog() as unknown as CatalogShape): CatalogComponent[] {
  return catalog.components as unknown as CatalogComponent[];
}

function clonedCatalog(): CatalogShape {
  return JSON.parse(serializeCatalog(buildStudioCatalog())) as CatalogShape;
}

function walkValues(value: unknown, visit: (value: unknown) => void): void {
  visit(value);
  if (value === null || typeof value !== 'object') return;
  if (Array.isArray(value)) {
    for (const item of value) walkValues(item, visit);
    return;
  }
  for (const item of Object.values(value as Record<string, unknown>)) walkValues(item, visit);
}

describe('STUDIO-AI-01 Catalog 覆盖率与分级', () => {
  it('ComponentType 共 188 种且 Catalog 100% 覆盖、无重复、无未知类型', () => {
    const types = readComponentTypes();
    expect(types).toHaveLength(188);
    expect(new Set(types).size).toBe(188);

    const catalog = buildStudioCatalog() as unknown as CatalogShape;
    const components = componentsOf(catalog);
    expect(components).toHaveLength(188);
    const catalogTypes = components.map(component => component.type);
    expect(new Set(catalogTypes).size).toBe(188);
    expect([...catalogTypes].sort()).toEqual([...types].sort());

    expect(catalog.schemaVersion).toBe('studio.catalog/v1');
    expect(catalog.counts.total).toBe(188);
    expect(catalog.counts.generatable).toBe(162);
    expect(catalog.counts.nonGeneratable).toBe(26);
    expect(catalog.counts.byGrade).toEqual({
      GENERATABLE: 84,
      BUSINESS: 78,
      DESIGN_ONLY: 2,
      WHITEBOARD_ONLY: 24
    });
    expect(Object.keys(catalog.counts.byGrade)).toEqual([...CATALOG_GRADES]);
    expect(validateCatalogSnapshot(catalog, validationOptions())).toEqual([]);
  });

  it('B2 新增 13 类均有 GENERATABLE 条目、可生成示例与 propsSchema 字段', () => {
    const byType = new Map(componentsOf().map(component => [component.type, component]));
    const b2Types = [
      'popselect',
      'scrollbar',
      'ellipsis',
      'qrcode',
      'watermark',
      'anchor',
      'backTop',
      'floatButton',
      'affix',
      'mention',
      'inputOtp',
      'menu',
      'carousel'
    ];
    for (const type of b2Types) {
      const component = byType.get(type);
      expect(component, type).toBeDefined();
      expect(component!.grade).toBe('GENERATABLE');
      expect(component!.generatable).toBe(true);
      expect(component!.propsSchema.length, `${type} propsSchema 为空`).toBeGreaterThan(0);
      expect(component!.ai.examples.length, `${type} 缺少 AI 示例`).toBeGreaterThanOrEqual(1);
      expect(component!.ai.whenToUse, `${type} 缺少 whenToUse`).toBeTruthy();
    }
  });

  it('DESIGN_ONLY / WHITEBOARD_ONLY 显式不可生成，业务按 tier 分级且可生成类型都有示例', () => {
    const components = componentsOf();
    const byType = new Map(components.map(component => [component.type, component]));

    for (const type of [
      'sticky',
      'pen',
      'connector',
      'comment',
      'shapeRect',
      'shapeHeart',
      'frameBoard',
      'textBoard'
    ]) {
      const component = byType.get(type);
      expect(component, type).toBeDefined();
      expect(component!.grade).toBe('WHITEBOARD_ONLY');
      expect(component!.generatable).toBe(false);
      expect(component!.tier).toBeNull();
      expect(component!.ai.examples).toEqual([]);
    }
    for (const type of ['group', 'vector']) {
      const component = byType.get(type);
      expect(component, type).toBeDefined();
      expect(component!.grade).toBe('DESIGN_ONLY');
      expect(component!.generatable).toBe(false);
      expect(component!.tier).toBeNull();
      expect(component!.ai.examples).toEqual([]);
    }
    expect(byType.get('table')!.grade).toBe('GENERATABLE');
    expect(byType.get('table')!.generatable).toBe(true);

    for (const component of components) {
      if (component.grade === 'DESIGN_ONLY' || component.grade === 'WHITEBOARD_ONLY') {
        expect(component.generatable).toBe(false);
        expect(component.tier).toBeNull();
        continue;
      }
      expect(component.generatable).toBe(true);
      expect(Number.isInteger(component.tier)).toBe(true);
      expect([1, 2, 3, 4]).toContain(component.tier);
      expect(component.ai.examples.length).toBeGreaterThanOrEqual(1);
      for (const example of component.ai.examples) {
        expect(example.type).toBe(component.type);
        expect(example.width).toBeGreaterThan(0);
        expect(example.height).toBeGreaterThan(0);
        expect(typeof example.props).toBe('object');
        expect(Array.isArray(example.props)).toBe(false);
      }
    }

    const bizComponents = components.filter(component => component.type.startsWith('biz-'));
    expect(bizComponents).toHaveLength(78);
    for (const component of bizComponents) {
      expect(component.grade).toBe('BUSINESS');
      expect(component.generatable).toBe(true);
      expect(typeof component.tier).toBe('number');
    }
    expect(byType.get('biz-quickApp')!.tier).toBe(4);
    expect(byType.get('biz-quickApp2')!.tier).toBe(4);
  });

  it('propsSchema 仅含白名单字段，动作/事件均来自源码，整份快照无函数/Symbol', () => {
    const catalog = buildStudioCatalog() as unknown as CatalogShape;
    const components = componentsOf(catalog);
    const allowedActions = new Set<string>(ALL_ACTIONS);
    const allowedEvents = new Set<string>(NODE_TRIGGERS);

    for (const component of components) {
      for (const field of component.propsSchema) {
        for (const key of Object.keys(field)) {
          expect(PROP_FIELD_KEYS).toContain(key);
        }
        expect(Object.keys(field).sort()).toEqual(['default', 'description', 'name', 'options', 'required', 'type']);
      }
      for (const action of component.actions) expect(allowedActions.has(action)).toBe(true);
      for (const event of component.events) expect(allowedEvents.has(event)).toBe(true);
      if (component.events.length === 0) expect(component.actions).toEqual([]);
      expect(component.bindings).toEqual(['content', 'prop', 'style']);
      expect(component.defaults.props).toBeTypeOf('object');
    }

    walkValues(catalog, value => {
      expect(typeof value).not.toBe('function');
      expect(typeof value).not.toBe('symbol');
      expect(typeof value).not.toBe('bigint');
      expect(value).not.toBeUndefined();
    });
    expect(() => assertSerializable(catalog)).not.toThrow();
  });
});

describe('STUDIO-AI-01 负向校验（重复 / 缺失 / 类型不一致 / 不可序列化）', () => {
  it('重复 type 被检出', () => {
    const catalog = clonedCatalog();
    catalog.components.push(JSON.parse(JSON.stringify(catalog.components[0])) as Record<string, unknown>);
    const errors = validateCatalogSnapshot(catalog, validationOptions());
    expect(errors.some(error => error.includes('重复 type'))).toBe(true);
  });

  it('缺失 ComponentType 被检出', () => {
    const catalog = clonedCatalog();
    catalog.components = catalog.components.filter(component => component.type !== 'rect');
    const errors = validateCatalogSnapshot(catalog, validationOptions());
    expect(errors.some(error => error.includes('缺失') && error.includes('rect'))).toBe(true);
  });

  it('generatable 非布尔 / propsSchema 非数组 / grade 非法 / 未知动作 / 分级不一致均被检出', () => {
    const catalog = clonedCatalog();
    const rect = catalog.components.find(component => component.type === 'rect') as Record<string, unknown>;
    rect.generatable = 'true';
    rect.propsSchema = { type: 'object' };
    rect.actions = ['totallyMadeUpAction'];
    rect.grade = 'UNKNOWN_GRADE';
    const errors = validateCatalogSnapshot(catalog, validationOptions());
    expect(errors.some(error => error.includes('generatable 必须是布尔值'))).toBe(true);
    expect(errors.some(error => error.includes('propsSchema 必须是数组'))).toBe(true);
    expect(errors.some(error => error.includes('grade 非法'))).toBe(true);
    expect(errors.some(error => error.includes('未知动作'))).toBe(true);

    const inconsistent = clonedCatalog();
    const sticky = inconsistent.components.find(component => component.type === 'sticky') as Record<string, unknown>;
    sticky.generatable = true;
    const stickyErrors = validateCatalogSnapshot(inconsistent, validationOptions());
    expect(stickyErrors.some(error => error.includes('与 grade=WHITEBOARD_ONLY 不一致'))).toBe(true);
  });

  it('可生成类型缺少示例 / 示例类型不匹配 / counts 不一致均被检出', () => {
    const catalog = clonedCatalog();
    const text = catalog.components.find(component => component.type === 'text') as Record<string, unknown>;
    const ai = text.ai as { examples: unknown[] };
    ai.examples = [];
    const errors = validateCatalogSnapshot(catalog, validationOptions());
    expect(errors.some(error => error.includes('ai.examples 为空'))).toBe(true);

    const badExample = clonedCatalog();
    const button = badExample.components.find(component => component.type === 'button') as Record<string, unknown>;
    (button.ai as { examples: { type: string }[] }).examples[0].type = 'rect';
    expect(
      validateCatalogSnapshot(badExample, validationOptions()).some(error => error.includes('必须等于 button'))
    ).toBe(true);

    const badCounts = clonedCatalog();
    badCounts.counts.total = 999;
    expect(validateCatalogSnapshot(badCounts, validationOptions()).some(error => error.includes('counts.total'))).toBe(
      true
    );
  });

  it('函数 / Vue 组件引用 / Symbol / 循环引用 / 非纯对象等不可序列化值被拒绝', () => {
    const vueComponentRef = { name: 'FakeVueComponent', setup: () => ({}), render: () => null };
    expect(() => assertSerializable({ onClick: () => 1 }, 'test')).toThrow(StudioCatalogSerializationError);
    expect(() => assertSerializable({ component: vueComponentRef }, 'test')).toThrow(StudioCatalogSerializationError);
    expect(() => assertSerializable({ token: Symbol('x') }, 'test')).toThrow(StudioCatalogSerializationError);
    expect(() => assertSerializable({ big: BigInt(1) }, 'test')).toThrow(StudioCatalogSerializationError);
    expect(() => assertSerializable({ value: Number.NaN }, 'test')).toThrow(StudioCatalogSerializationError);
    expect(() => assertSerializable({ value: undefined }, 'test')).toThrow(StudioCatalogSerializationError);
    expect(() => assertSerializable(new Map(), 'test')).toThrow(StudioCatalogSerializationError);
    const cyclic: Record<string, unknown> = {};
    cyclic.self = cyclic;
    expect(() => assertSerializable(cyclic, 'test')).toThrow(StudioCatalogSerializationError);
  });

  it('素材默认值混入函数时 Catalog 构建直接拒绝', () => {
    const sources = loadStudioSources();
    const badInputs = {
      ...sources,
      componentTypes: ['rect'],
      materials: [
        {
          key: 'basic.rect',
          label: '矩形',
          type: 'rect',
          category: 'basic',
          icon: 'i-lucide-square',
          defaultSize: { width: 10, height: 10 },
          create: () => ({ props: { onClick: () => 1 } })
        }
      ]
    };
    expect(() => buildCatalogFromInputs(badInputs)).toThrow(StudioCatalogSerializationError);
  });
});

describe('STUDIO-AI-01 确定性', () => {
  it('两次导出深度相等、字节完全一致、键顺序固定且无时间戳', () => {
    const first = buildStudioCatalog() as unknown as CatalogShape;
    const second = buildStudioCatalog() as unknown as CatalogShape;
    expect(first).toEqual(second);
    const firstText = serializeCatalog(first);
    const secondText = serializeCatalog(second);
    expect(firstText).toBe(secondText);
    expect(firstText).not.toMatch(/\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/);

    const parsed = JSON.parse(firstText) as CatalogShape;
    expect(Object.keys(parsed)).toEqual(['components', 'counts', 'schemaVersion']);
    const parsedTypes = parsed.components.map(component => component.type as string);
    expect(parsedTypes).toEqual([...parsedTypes].sort());
    expect(Object.keys(parsed.counts.byGrade)).toEqual([...CATALOG_GRADES].sort());
  });
});

describe('STUDIO-AI-01 一致性门禁 checkCatalogConsistency', () => {
  const tempDir = mkdtempSync(path.join(os.tmpdir(), 'studio-catalog-test-'));
  afterAll(() => {
    rmSync(tempDir, { recursive: true, force: true });
  });

  function writeTemp(name: string, content: string): string {
    const filePath = path.join(tempDir, name);
    writeFileSync(filePath, content, 'utf8');
    return filePath;
  }

  it('接受真实入库快照', () => {
    const result = checkCatalogConsistency({ catalogPath: DEFAULT_CATALOG_PATH });
    expect(result.errors).toEqual([]);
    expect(result.ok).toBe(true);
    expect(result.stats.total).toBe(188);
    expect(result.stats.byGrade).toEqual({ GENERATABLE: 84, BUSINESS: 78, DESIGN_ONLY: 2, WHITEBOARD_ONLY: 24 });
  });

  it('接受正确临时快照', () => {
    const goodPath = writeTemp('good.json', serializeCatalog(buildStudioCatalog()));
    const result = checkCatalogConsistency({ catalogPath: goodPath });
    expect(result.errors).toEqual([]);
    expect(result.ok).toBe(true);
  });

  it('拒绝篡改快照并给出差异摘要', () => {
    const tampered = clonedCatalog();
    const rect = tampered.components.find(component => component.type === 'rect') as Record<string, unknown>;
    rect.displayName = '被篡改的矩形';
    const tamperedPath = writeTemp('tampered.json', serializeCatalog(tampered));
    const result = checkCatalogConsistency({ catalogPath: tamperedPath });
    expect(result.ok).toBe(false);
    expect(result.diff).not.toBeNull();
    expect(result.diff!.changedComponents.map(item => item.type)).toContain('rect');
    expect(result.diff!.changedComponents[0].fields).toContain('displayName');
    expect(result.errors.some(error => error.includes('不一致'))).toBe(true);
  });

  it('拒绝缺失快照 / 非法 JSON / 重复 type 快照', () => {
    const missing = checkCatalogConsistency({ catalogPath: path.join(tempDir, 'not-exist.json') });
    expect(missing.ok).toBe(false);
    expect(missing.errors.some(error => error.includes('快照缺失'))).toBe(true);

    const badJsonPath = writeTemp('bad.json', '{ not valid json');
    const badJson = checkCatalogConsistency({ catalogPath: badJsonPath });
    expect(badJson.ok).toBe(false);
    expect(badJson.errors.some(error => error.includes('合法 JSON'))).toBe(true);

    const duplicate = clonedCatalog();
    duplicate.components.push(JSON.parse(JSON.stringify(duplicate.components[0])) as Record<string, unknown>);
    const duplicatePath = writeTemp('duplicate.json', serializeCatalog(duplicate));
    const duplicateResult = checkCatalogConsistency({ catalogPath: duplicatePath });
    expect(duplicateResult.ok).toBe(false);
    expect(duplicateResult.errors.some(error => error.includes('重复 type'))).toBe(true);
  });

  it('STUDIO_CATALOG_PATH 可覆盖默认路径', () => {
    const overridePath = path.join(tempDir, 'env-override.json');
    expect(resolveCatalogPath({ STUDIO_CATALOG_PATH: overridePath })).toBe(path.resolve(overridePath));
    expect(resolveCatalogPath({})).toBe(DEFAULT_CATALOG_PATH);
  });
});
