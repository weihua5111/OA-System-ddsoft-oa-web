/**
 * STUDIO-AI-03-WP1 单测：域映射（variables/events/dataSources/theme）、主题引用校验与软规则。
 *
 * 20261227-chenweihua
 */

import path from 'node:path';
import os from 'node:os';
import { describe, expect, it } from 'vitest';
import type { StudioEventRecord, StudioVariableRecord } from '../../../repository/remote/studioEventHttp';
import type { ComponentLibrary, DataSource, StudioEvent, VariableDef } from '../../../types';
import {
  attachDataSourcesToLibraryJson,
  compile,
  createDefaultTheme,
  documentEventsToStudioRecords,
  documentVariablesToStudioRecords,
  extractDataSourcesFromLibraryJson,
  libraryContextFromComponentLibrary,
  loadStudioCatalogIndex,
  normalizeTheme,
  resolveThemeTextStyles,
  resolveThemeTokenAlias,
  resolveThemeTokenCollections,
  studioEventToRecord,
  studioRecordToEvent,
  studioRecordToVariableDef,
  validateUiDocument,
  variableDefToStudioRecord
} from '../index';
import type { UiDocumentLibraryContext, UiDocumentV2 } from '../index';

type LooseRecord = Record<string, unknown>;
type LooseDoc = LooseRecord & {
  nodes: LooseRecord[];
  dataSources: unknown[];
  variables: unknown[];
  events: unknown[];
  theme: LooseRecord;
};

const MIN_V1 = {
  nodes: [
    {
      id: 'n1',
      type: 'shapeRect',
      left: 0,
      top: 0,
      width: 100,
      height: 80,
      rotate: 0,
      name: '矩形',
      zIndex: 1,
      locked: false,
      hidden: false,
      groupId: null,
      parentId: null,
      style: { fill: { type: 'solid', color: '#dbeafe', opacity: 1 } },
      radius: 0,
      opacity: 1,
      props: {}
    }
  ],
  comments: [],
  view: { x: 0, y: 0, zoom: 1 },
  background: null,
  guides: []
};

function makeDoc(): { doc: UiDocumentV2; loose: LooseDoc } {
  const result = compile(MIN_V1, { catalogPolicy: 'off' });
  if (!result.ok) throw new Error(`compile failed: ${JSON.stringify(result.errors)}`);
  const doc = result.document;
  return { doc, loose: doc as unknown as LooseDoc };
}

const LIBRARY: UiDocumentLibraryContext = {
  tokenCollections: [
    {
      id: 'col_1',
      name: '基础',
      modes: [{ id: 'light', name: 'Light' }],
      tokens: [
        {
          id: 'tok_bg',
          name: 'color/surface',
          type: 'color',
          values: { light: { kind: 'literal', value: '#ffffff' } }
        },
        { id: 'tok_text', name: 'color/text', type: 'color', values: { light: { kind: 'literal', value: '#111827' } } }
      ]
    },
    {
      id: 'col_2',
      name: '品牌',
      modes: [{ id: 'light', name: 'Light' }],
      tokens: [
        {
          id: 'tok_brand',
          name: 'color/brand',
          type: 'color',
          values: { light: { kind: 'literal', value: '#2563eb' } }
        }
      ]
    }
  ],
  textStyles: [
    {
      id: 'ts_1',
      name: '标题',
      style: { fontSize: 20, fontWeight: 600 },
      createdAt: 1,
      updatedAt: 2
    }
  ]
};

describe('theme 默认值、归一化与既有 tokenCollections / textStyles 引用解析', () => {
  it('默认 theme 与归一化只补缺失字段，不吞掉非法值', () => {
    expect(createDefaultTheme()).toEqual({
      mode: 'light',
      colorScheme: 'light',
      tokenCollectionIds: [],
      textStyleIds: [],
      tokens: {}
    });
    expect(normalizeTheme(undefined)).toEqual(createDefaultTheme());
    expect(normalizeTheme({ mode: 'dark' })).toEqual({
      mode: 'dark',
      colorScheme: 'dark',
      tokenCollectionIds: [],
      textStyleIds: [],
      tokens: {}
    });
    expect(
      normalizeTheme({ mode: 'brand', tokenCollectionIds: ['c1'], tokens: { 'color.bg': 'color/surface' } })
    ).toEqual({
      mode: 'brand',
      colorScheme: 'light',
      tokenCollectionIds: ['c1'],
      textStyleIds: [],
      tokens: { 'color.bg': 'color/surface' }
    });
    // 非法非对象原样返回，交给 Schema 报 $.theme 类型错误
    expect(normalizeTheme(null)).toBeNull();
    const { loose } = makeDoc();
    loose.theme = null as unknown as LooseRecord;
    const result = validateUiDocument(loose, { catalogPolicy: 'off' });
    expect(result.ok).toBe(false);
    expect(result.errors.some(error => error.path === '$.theme' && error.keyword === 'type')).toBe(true);
  });

  it('解析 theme 引用的既有集合成员与语义别名', () => {
    const theme = {
      mode: 'light',
      tokenCollectionIds: ['col_2', 'col_missing'],
      textStyleIds: ['ts_1', 'ts_missing'],
      tokens: { 'color.bg': 'color/surface' }
    };
    expect(resolveThemeTokenCollections(theme, LIBRARY).map(collection => collection.id)).toEqual(['col_2']);
    expect(resolveThemeTextStyles(theme, LIBRARY).map(style => style.id)).toEqual(['ts_1']);
    expect(resolveThemeTokenAlias(theme, 'color.bg')).toBe('color/surface');
    expect(resolveThemeTokenAlias(theme, 'color.unknown')).toBeUndefined();
    expect(resolveThemeTokenCollections(theme, null)).toEqual([]);
    expect(resolveThemeTextStyles(theme, {})).toEqual([]);
  });

  it('提供 library 上下文时校验 theme / tokenBindings 引用存在性；引用齐全通过', () => {
    const missing = makeDoc();
    missing.loose.theme = { mode: 'light', tokenCollectionIds: ['col_missing'], textStyleIds: ['ts_missing'] };
    missing.loose.nodes[0].tokenBindings = { fillTokenId: 'tok_missing', textTokenId: 'tok_text' };
    const result = validateUiDocument(missing.loose, { catalogPolicy: 'off', library: LIBRARY });
    expect(result.ok).toBe(false);
    expect(result.errors).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          code: 'THEME_TOKEN_COLLECTION_NOT_FOUND',
          path: '$.theme.tokenCollectionIds[0]',
          severity: 'error'
        }),
        expect.objectContaining({
          code: 'THEME_TEXT_STYLE_NOT_FOUND',
          path: '$.theme.textStyleIds[0]',
          severity: 'error'
        }),
        expect.objectContaining({
          code: 'TOKEN_BINDING_NOT_FOUND',
          path: '$.nodes[0].tokenBindings.fillTokenId',
          severity: 'error'
        })
      ])
    );

    const valid = makeDoc();
    valid.loose.theme = { mode: 'light', tokenCollectionIds: ['col_1', 'col_2'], textStyleIds: ['ts_1'] };
    valid.loose.nodes[0].tokenBindings = { fillTokenId: 'tok_bg', textTokenId: 'tok_text', radiusTokenId: 'tok_brand' };
    const validResult = validateUiDocument(valid.loose, { catalogPolicy: 'off', library: LIBRARY });
    expect(validResult.ok).toBe(true);
    expect(validResult.errors).toEqual([]);
  });
});

describe('variables ↔ studio_variable 映射', () => {
  it('VariableDef → studio_variable 行（global/page/local、布尔与数值文本化）', () => {
    const pageVar: VariableDef = { id: 'v1', name: 'count', type: 'number', scope: 'page', defaultValue: 12.5 };
    const globalVar: VariableDef = { id: 'v2', name: 'enabled', type: 'boolean', scope: 'global', defaultValue: true };
    const localVar: VariableDef = { id: 'v3', name: 'tmp', type: 'text', scope: 'local', defaultValue: 'hi' };
    const colorVar: VariableDef = { id: 'v4', name: 'brand', type: 'color', scope: 'page', defaultValue: '#2563eb' };

    const pageRow = variableDefToStudioRecord(pageVar, { projectId: 'p1', pageId: 'pg1', sortNo: 2, revision: 5 });
    const expectedPageRow: StudioVariableRecord = {
      id: 'v1',
      projectId: 'p1',
      pageId: 'pg1',
      scope: 'page',
      name: 'count',
      value: '12.5',
      valueType: 'number',
      sortNo: 2,
      revision: 5
    };
    expect(pageRow).toEqual(expectedPageRow);
    const globalRow = variableDefToStudioRecord(globalVar, { projectId: 'p1', pageId: 'pg1' });
    expect(globalRow.pageId).toBeNull();
    expect(globalRow.scope).toBe('global');
    expect(globalRow.value).toBe('true');
    expect(globalRow.valueType).toBe('boolean');

    const localRow = variableDefToStudioRecord(localVar, { projectId: 'p1', pageId: 'pg1' });
    expect(localRow.scope).toBe('page');
    expect(localRow.pageId).toBe('pg1');
    expect(localRow.value).toBe('hi');

    const colorRow = variableDefToStudioRecord(colorVar, { projectId: 'p1', pageId: 'pg1' });
    expect(colorRow.valueType).toBe('color');
    expect(colorRow.value).toBe('#2563eb');
  });

  it('studio_variable 行 → VariableDef（number/boolean/color 解析、非法 valueType 回落 text）', () => {
    const base: StudioVariableRecord = {
      id: 'v1',
      projectId: 'p1',
      pageId: 'pg1',
      scope: 'page',
      name: 'count',
      value: '3',
      valueType: 'number',
      sortNo: 0,
      revision: 0
    };
    expect(studioRecordToVariableDef(base)).toEqual({
      id: 'v1',
      name: 'count',
      type: 'number',
      scope: 'page',
      defaultValue: 3
    });
    expect(
      studioRecordToVariableDef({ ...base, valueType: 'boolean', value: '1', scope: 'global', pageId: null })
    ).toEqual({
      id: 'v1',
      name: 'count',
      type: 'boolean',
      scope: 'global',
      defaultValue: true
    });
    expect(studioRecordToVariableDef({ ...base, valueType: 'boolean', value: 'false' }).defaultValue).toBe(false);
    expect(studioRecordToVariableDef({ ...base, valueType: 'color', value: '#fff' }).defaultValue).toBe('#fff');
    expect(studioRecordToVariableDef({ ...base, valueType: 'weird', value: 'raw' })).toEqual({
      id: 'v1',
      name: 'count',
      type: 'text',
      scope: 'page',
      defaultValue: 'raw'
    });
    expect(studioRecordToVariableDef({ ...base, valueType: 'number', value: 'NaN-ish' }).defaultValue).toBe(0);
  });

  it('文档 variables → studio_variable 行列表（sortNo 按顺序、global pageId 为空）', () => {
    const rows = documentVariablesToStudioRecords(
      {
        variables: [
          { id: 'v1', name: 'a', type: 'text', scope: 'page', defaultValue: 'x' },
          { id: 'v2', name: 'b', type: 'number', scope: 'global', defaultValue: 2 }
        ]
      },
      { projectId: 'p1', pageId: 'pg1' }
    );
    expect(rows.map(row => [row.id, row.scope, row.pageId, row.sortNo])).toEqual([
      ['v1', 'page', 'pg1', 0],
      ['v2', 'global', null, 1]
    ]);
  });
});

describe('events ↔ studio_event 映射', () => {
  const pageEvent: StudioEvent = {
    id: 'ev1',
    trigger: 'pageLoad',
    actions: [{ id: 'a1', type: 'setVariable', variable: { id: 'v1', value: 2 } }],
    enabled: true
  };
  const nodeEvent: StudioEvent = {
    id: 'ev2',
    trigger: 'delay',
    triggerParam: 300,
    actions: [{ id: 'a2', type: 'toast', params: { text: 'hi' } }],
    enabled: false
  };

  it('StudioEvent → studio_event 行（页面/组件 scope、nodeId、actions 文本、enabled）并可逆', () => {
    const pageRow = studioEventToRecord(pageEvent, { projectId: 'p1', pageId: 'pg1', sortNo: 1, revision: 2 });
    const expectedPageRow: StudioEventRecord = {
      id: 'ev1',
      projectId: 'p1',
      pageId: 'pg1',
      nodeId: '',
      scope: 'page',
      trigger: 'pageLoad',
      triggerParam: null,
      actions: JSON.stringify(pageEvent.actions),
      sortNo: 1,
      enabled: '1',
      revision: 2
    };
    expect(pageRow).toEqual(expectedPageRow);
    expect(studioRecordToEvent(pageRow)).toEqual(pageEvent);

    const nodeRow = studioEventToRecord(nodeEvent, { projectId: 'p1', pageId: 'pg1', nodeId: 'n1', sortNo: 0 });
    expect(nodeRow.scope).toBe('component');
    expect(nodeRow.nodeId).toBe('n1');
    expect(nodeRow.triggerParam).toBe('300');
    expect(nodeRow.enabled).toBe('0');
    expect(studioRecordToEvent(nodeRow)).toEqual(nodeEvent);

    // 坏 actions 文本回落空数组
    expect(studioRecordToEvent({ ...pageRow, actions: '{broken' }).actions).toEqual([]);
  });

  it('文档事件（页面事件 + 节点事件 + 嵌套 children）→ studio_event 行列表', () => {
    const { doc, loose } = makeDoc();
    loose.events = [pageEvent];
    loose.nodes[0].events = [nodeEvent, { id: 'ev3', trigger: 'click', actions: [] }];
    loose.nodes[0].children = [
      {
        ...(loose.nodes[0] as LooseRecord),
        id: 'n_child',
        parentId: 'n1',
        events: [{ id: 'ev4', trigger: 'hoverEnter', actions: [], enabled: true }],
        children: []
      }
    ];
    const rows = documentEventsToStudioRecords(doc, { projectId: 'p1', pageId: 'pg1' });
    expect(rows.map(row => [row.id, row.scope, row.nodeId, row.sortNo])).toEqual([
      ['ev1', 'page', '', 0],
      ['ev2', 'component', 'n1', 0],
      ['ev3', 'component', 'n1', 1],
      ['ev4', 'component', 'n_child', 0]
    ]);
  });

  it('事件动作引用未知变量：默认 warning，strictReferences 升级为 error；引用存在则无问题', () => {
    const { loose } = makeDoc();
    loose.variables = [{ id: 'v1', name: 'count', type: 'number', scope: 'page', defaultValue: 0 }];
    loose.events = [
      {
        id: 'ev1',
        trigger: 'pageLoad',
        actions: [
          {
            id: 'cond',
            type: 'conditional',
            conditions: [
              {
                op: 'and',
                clauses: [{ expression: 'count > 0' }],
                actions: [{ type: 'setVariable', variable: { id: 'v_missing', value: 1 } }]
              }
            ]
          }
        ]
      }
    ];
    const tolerant = validateUiDocument(loose, { catalogPolicy: 'off' });
    expect(tolerant.ok).toBe(true);
    const warning = tolerant.warnings.find(item => item.code === 'UNKNOWN_VARIABLE_REF');
    expect(warning).toMatchObject({
      path: '$.events[0].actions[0].conditions[0].actions[0].variable.id',
      severity: 'warning'
    });

    const strict = validateUiDocument(loose, { catalogPolicy: 'off', strictReferences: true });
    expect(strict.ok).toBe(false);
    expect(strict.errors.some(item => item.code === 'UNKNOWN_VARIABLE_REF' && item.severity === 'error')).toBe(true);

    (loose.events[0] as LooseRecord & { actions: LooseRecord[] }).actions[0] = {
      type: 'setVariable',
      variable: { id: 'v1', value: 2 }
    };
    const ok = validateUiDocument(loose, { catalogPolicy: 'off', strictReferences: true });
    expect(ok.ok).toBe(true);
    expect(ok.issues.filter(item => item.code === 'UNKNOWN_VARIABLE_REF')).toEqual([]);
  });

  it('连线端点悬空引用：默认 warning，strictReferences 升级为 error；指向存在节点通过', () => {
    const { loose } = makeDoc();
    loose.nodes[0].from = { id: 'missing_node', port: 'right' };
    loose.nodes[0].to = { id: 'n1', port: 'left' };
    const tolerant = validateUiDocument(loose, { catalogPolicy: 'off' });
    expect(tolerant.ok).toBe(true);
    expect(tolerant.warnings).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ code: 'DANGLING_NODE_REFERENCE', path: '$.nodes[0].from.id', severity: 'warning' })
      ])
    );

    const strict = validateUiDocument(loose, { catalogPolicy: 'off', strictReferences: true });
    expect(strict.ok).toBe(false);
    expect(
      strict.errors.some(item => item.code === 'DANGLING_NODE_REFERENCE' && item.path === '$.nodes[0].from.id')
    ).toBe(true);

    loose.nodes[0].from = { id: 'n1' };
    const fixed = validateUiDocument(loose, { catalogPolicy: 'off', strictReferences: true });
    expect(fixed.ok).toBe(true);
  });
});

describe('dataSources ↔ libraryJson.dataSources 映射', () => {
  const dataSources: DataSource[] = [
    { id: 'ds_static', name: '静态', type: 'static', staticData: [{ id: 1 }], mock: { rows: [] } },
    {
      id: 'ds_http',
      name: '远程',
      type: 'http',
      url: 'https://example.com/api',
      method: 'POST',
      headers: { 'X-A': '1' },
      auto: true
    }
  ];

  it('libraryJson（对象或 JSON 字符串）提取 dataSources；缺失/损坏返回空数组', () => {
    expect(extractDataSourcesFromLibraryJson({ tokens: [], dataSources })).toEqual(dataSources);
    expect(extractDataSourcesFromLibraryJson(JSON.stringify({ tokens: [], dataSources }))).toEqual(dataSources);
    expect(extractDataSourcesFromLibraryJson('{}')).toEqual([]);
    expect(extractDataSourcesFromLibraryJson('{bad json')).toEqual([]);
    expect(extractDataSourcesFromLibraryJson({ dataSources: 'not-array' })).toEqual([]);
    expect(extractDataSourcesFromLibraryJson(null)).toEqual([]);
  });

  it('回写 libraryJson：保留其它键、不原地改入参、空数组移除 dataSources 键', () => {
    const original = { tokens: [{ id: 'col_1' }], defs: [], sets: [] };
    const withDs = attachDataSourcesToLibraryJson(original, dataSources);
    expect(withDs).toEqual({ ...original, dataSources });
    expect(original).not.toHaveProperty('dataSources');
    expect(withDs).not.toBe(original);

    const cleared = attachDataSourcesToLibraryJson(withDs, []);
    expect(cleared).toEqual(original);
    expect(cleared).not.toHaveProperty('dataSources');

    const fromString = attachDataSourcesToLibraryJson(JSON.stringify(original), dataSources);
    expect(fromString.dataSources).toEqual(dataSources);

    expect(attachDataSourcesToLibraryJson('{broken', dataSources).dataSources).toEqual(dataSources);
  });

  it('ComponentLibrary → 校验器 library 上下文（tokens→tokenCollections、textStyles 原样）', () => {
    const library: ComponentLibrary = {
      defs: [],
      sets: [],
      tokens: LIBRARY.tokenCollections ?? [],
      textStyles: LIBRARY.textStyles ?? []
    };
    expect(libraryContextFromComponentLibrary(library)).toEqual(LIBRARY);
    expect(libraryContextFromComponentLibrary(null)).toEqual({ tokenCollections: [], textStyles: [] });
  });
});

describe('Catalog 对齐软校验与快照读取', () => {
  it('props 未知键 / 类型不符为 warning（不阻断）；Catalog 快照不可用时 tolerant=warning、strict=error', () => {
    const { loose } = makeDoc();
    loose.nodes[0].type = 'text';
    loose.nodes[0].props = { text: 123, extraKey: 'x' };
    const injected = validateUiDocument(loose, {
      catalogPolicy: 'tolerant',
      catalogTypes: new Set(['text']),
      catalogProps: new Map([['text', new Map([['text', 'string']])]])
    });
    expect(injected.ok).toBe(true);
    expect(injected.warnings).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          code: 'CATALOG_PROP_TYPE_MISMATCH',
          path: '$.nodes[0].props.text',
          severity: 'warning'
        }),
        expect.objectContaining({
          code: 'CATALOG_PROP_UNKNOWN',
          path: '$.nodes[0].props.extraKey',
          severity: 'warning'
        })
      ])
    );

    const missingCatalogPath = path.join(os.tmpdir(), 'studio-ai-03-no-catalog', 'catalog.json');
    const tolerant = validateUiDocument(makeDoc().loose, {
      catalogPath: missingCatalogPath,
      catalogPolicy: 'tolerant'
    });
    expect(tolerant.ok).toBe(true);
    expect(tolerant.warnings.some(item => item.code === 'CATALOG_UNAVAILABLE' && item.path === '$')).toBe(true);

    const strict = validateUiDocument(makeDoc().loose, { catalogPath: missingCatalogPath, catalogPolicy: 'strict' });
    expect(strict.ok).toBe(false);
    expect(strict.errors.some(item => item.code === 'CATALOG_UNAVAILABLE' && item.path === '$')).toBe(true);

    const off = validateUiDocument(makeDoc().loose, { catalogPath: missingCatalogPath, catalogPolicy: 'off' });
    expect(off.ok).toBe(true);
    expect(off.warnings).toEqual([]);
  });

  it('真实 Catalog 快照可读且包含基线类型 shapeRect / text', () => {
    const index = loadStudioCatalogIndex();
    expect(index.types.has('shapeRect')).toBe(true);
    expect(index.types.has('text')).toBe(true);
    expect(index.types.size).toBeGreaterThanOrEqual(146);
    expect(index.propsByType.get('text')?.has('text')).toBe(true);
  });
});
