/**
 * STUDIO-AI-03-WP1 单测：UI Document v2 Schema 校验、v1 升级、保存兼容、往返与基线样本。
 *
 * 基线样本来源（只读拷贝，不读数据库）：
 *   D:\dev\ddsoft-oa-service\evidence\STUDIO-BE-05\r1_db_snapshot.json
 *   → rows.studio_page.content（页面 1 / 3 节点 shapeRect + shapeRect + text / style.fill Paint）
 *
 * 20261227-chenweihua
 */

import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import process from 'node:process';
import { describe, expect, it } from 'vitest';
import { toPageContent } from '../../../composables/documentMapper';
import {
  UI_DOCUMENT_SCHEMA_ENV,
  UI_DOCUMENT_VERSION,
  clearUiDocumentSchemaCache,
  compile,
  decompile,
  isUiDocumentSchemaLoadError,
  isUiDocumentValidationError,
  loadUiDocumentSchema,
  readDocument,
  resolveUiDocumentSchemaPath,
  toV1Compat,
  upgradeDocumentV1,
  validateJsonSchema,
  validateUiDocument,
  writeDocument,
  writeDocumentV2
} from '../index';
import type { JsonSchemaObject, UiDocumentReadResult, UiDocumentV2 } from '../index';

/** 真实基线 v1 页面内容（从后端证据文件逐字拷贝） */
const BASELINE_V1 = {
  nodes: [
    {
      id: 'n_g2hsj3k65',
      type: 'shapeRect',
      left: 244,
      top: 314,
      width: 140,
      height: 100,
      rotate: 0,
      name: '矩形',
      zIndex: 1,
      locked: false,
      hidden: false,
      groupId: null,
      parentId: null,
      style: {
        fill: { type: 'solid', color: '#dbeafe', opacity: 1 },
        stroke: { color: '#2563eb', width: 2 }
      },
      radius: 0,
      opacity: 1,
      props: {},
      transformOriginX: 1,
      transformOriginY: 1
    },
    {
      id: 'n_g2hsj3k69',
      type: 'shapeRect',
      left: 168,
      top: 218,
      width: 140,
      height: 100,
      rotate: 0,
      name: '矩形',
      zIndex: 2,
      locked: false,
      hidden: false,
      groupId: null,
      parentId: null,
      style: {
        fill: { type: 'solid', color: '#fde68a', opacity: 1 },
        stroke: { color: '#2563eb', width: 2 }
      },
      radius: 0,
      opacity: 1,
      props: {}
    },
    {
      id: 'tx_g2hsj3k6b',
      type: 'text',
      left: 61,
      top: 233,
      width: 200,
      height: 32,
      rotate: 0,
      name: '文本',
      zIndex: 3,
      locked: false,
      hidden: false,
      groupId: null,
      parentId: null,
      style: { color: '#111827', fontSize: 16, textAlign: 'center', vAlign: 'middle' },
      radius: 0,
      opacity: 1,
      props: { text: '文字内容' }
    }
  ],
  comments: [],
  view: { x: 0, y: 0, zoom: 1 },
  background: null,
  guides: []
};

/** 与真实落库一致的页面内容 JSON 字符串 */
const BASELINE_V1_JSON = JSON.stringify(BASELINE_V1);

type LooseRecord = Record<string, unknown>;
type LooseDoc = LooseRecord & {
  nodes: LooseRecord[];
  dataSources: unknown[];
  variables: unknown[];
  events: unknown[];
  theme: LooseRecord;
};

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

function mustOk(result: UiDocumentReadResult): UiDocumentV2 {
  if (!result.ok) {
    throw new Error(`期望读取成功，实际失败: ${JSON.stringify(result.errors)}`);
  }
  return result.document;
}

function baseV2(): LooseDoc {
  return clone(mustOk(compile(BASELINE_V1))) as unknown as LooseDoc;
}

describe('UI Document v2 Schema 文件与解释器', () => {
  it('Schema 文件位于后端 spec/studio，可解析且为 draft 2020-12、包含根域与 $defs', () => {
    const schema = loadUiDocumentSchema() as JsonSchemaObject & { $defs?: Record<string, unknown> };
    expect(schema.$schema).toBe('https://json-schema.org/draft/2020-12/schema');
    expect(schema.$id).toBe('https://ddsoft-oa.local/spec/studio/ui-document-v2.schema.json');
    expect(schema.title).toBe('StudioUiDocumentV2');
    expect(schema.required).toEqual(['version', 'nodes', 'dataSources', 'variables', 'events', 'theme']);
    expect(schema.properties?.version).toEqual({ const: '2.0', description: expect.any(String) });
    const defs = schema.$defs ?? {};
    expect(Object.keys(defs).length).toBeGreaterThanOrEqual(40);
    expect(Object.keys(defs)).toEqual(
      expect.arrayContaining([
        'node',
        'componentStyle',
        'paint',
        'canvasBackground',
        'studioEvent',
        'variableDef',
        'dataSource',
        'theme'
      ])
    );
    const resolved = resolveUiDocumentSchemaPath();
    expect(resolved.replace(/\\/g, '/')).toMatch(/ddsoft-oa-service\/spec\/studio\/ui-document-v2\.schema\.json$/);
  });

  it('轻量 JSON Schema 解释器覆盖常用关键字（type/required/properties/additionalProperties/items/enum/const/pattern/minimum/maximum/minLength/oneOf/anyOf/$ref/$defs）', () => {
    const mini: JsonSchemaObject = {
      $defs: {
        item: {
          type: 'object',
          required: ['id'],
          properties: {
            id: { type: 'string', pattern: '^[a-z]+$' },
            n: { type: 'number', minimum: 1, maximum: 10 }
          },
          additionalProperties: false
        }
      },
      type: 'object',
      required: ['kind', 'items'],
      properties: {
        kind: { enum: ['a', 'b'] },
        mode: { const: 'x' },
        label: { type: 'string', minLength: 2 },
        items: {
          type: 'array',
          maxItems: 2,
          uniqueItems: true,
          items: { $ref: '#/$defs/item' }
        },
        either: { anyOf: [{ type: 'string' }, { type: 'number' }] },
        pick: { oneOf: [{ type: 'string' }, { type: 'number' }] }
      },
      additionalProperties: false
    };
    const valid = {
      kind: 'a',
      mode: 'x',
      label: 'ok',
      items: [{ id: 'abc', n: 3 }],
      either: 1,
      pick: 's'
    };
    expect(validateJsonSchema(valid, mini)).toEqual([]);

    const issues = validateJsonSchema(
      {
        kind: 'c',
        mode: 'y',
        label: 'z',
        items: [
          { id: 'ABC', n: 99 },
          { id: 'abc', extra: true },
          { id: 'abc', extra: true }
        ],
        either: true,
        pick: null,
        unknown: 1
      },
      mini
    );
    const byPath = new Map(issues.map(issue => [`${issue.path}|${issue.keyword}`, issue]));
    expect(byPath.has('$.kind|enum')).toBe(true);
    expect(byPath.has('$.mode|const')).toBe(true);
    expect(byPath.has('$.label|minLength')).toBe(true);
    expect(byPath.has('$.items|maxItems')).toBe(true);
    expect(byPath.has('$.items[0].id|pattern')).toBe(true);
    expect(byPath.has('$.items[0].n|maximum')).toBe(true);
    expect(byPath.has('$.items[1].extra|additionalProperties')).toBe(true);
    expect(byPath.has('$.items[1].id|required')).toBe(false);
    expect(byPath.has('$.items[2]|uniqueItems')).toBe(true);
    expect(byPath.has('$.either|anyOf')).toBe(true);
    expect(byPath.has('$.pick|oneOf')).toBe(true);
    expect(byPath.has('$.unknown|additionalProperties')).toBe(true);

    const missing = validateJsonSchema({ kind: 'a' }, mini);
    expect(missing.some(issue => issue.path === '$.items' && issue.keyword === 'required')).toBe(true);
    const wrongArrayItem = validateJsonSchema({ kind: 'b', items: ['x'] }, mini);
    expect(wrongArrayItem.some(issue => issue.path === '$.items[0]' && issue.keyword === 'type')).toBe(true);
  });

  it('Schema 路径支持环境变量 STUDIO_UI_DOC_V2_SCHEMA_PATH 覆盖，缺失/非法 JSON 给出清晰错误', () => {
    const missingPath = path.join(os.tmpdir(), 'studio-ai-03-not-exist', 'ui-document-v2.schema.json');
    const previous = process.env[UI_DOCUMENT_SCHEMA_ENV];
    try {
      process.env[UI_DOCUMENT_SCHEMA_ENV] = missingPath;
      expect(resolveUiDocumentSchemaPath()).toBe(path.resolve(process.cwd(), missingPath));
      let thrown: unknown;
      try {
        loadUiDocumentSchema();
      } catch (error) {
        thrown = error;
      }
      expect(isUiDocumentSchemaLoadError(thrown)).toBe(true);
      if (isUiDocumentSchemaLoadError(thrown)) {
        expect(thrown.schemaPath).toBe(path.resolve(process.cwd(), missingPath));
        expect(thrown.message).toContain(UI_DOCUMENT_SCHEMA_ENV);
      }
    } finally {
      if (previous === undefined) Reflect.deleteProperty(process.env, UI_DOCUMENT_SCHEMA_ENV);
      else process.env[UI_DOCUMENT_SCHEMA_ENV] = previous;
    }

    const tempDir = mkdtempSync(path.join(os.tmpdir(), 'studio-ai-03-schema-'));
    try {
      const brokenSchemaPath = path.join(tempDir, 'broken.schema.json');
      writeFileSync(brokenSchemaPath, '{ not-json', 'utf8');
      let broken: unknown;
      try {
        loadUiDocumentSchema({ schemaPath: brokenSchemaPath });
      } catch (error) {
        broken = error;
      }
      expect(isUiDocumentSchemaLoadError(broken)).toBe(true);
      if (isUiDocumentSchemaLoadError(broken)) expect(broken.detail.length).toBeGreaterThan(0);

      const altSchemaPath = path.join(tempDir, 'alt.schema.json');
      writeFileSync(
        altSchemaPath,
        JSON.stringify({ type: 'object', required: ['custom'], properties: { custom: { type: 'string' } } }),
        'utf8'
      );
      const doc = baseV2();
      process.env[UI_DOCUMENT_SCHEMA_ENV] = altSchemaPath;
      clearUiDocumentSchemaCache();
      // 用自定义 schema 校验 v2 文档：缺少 custom 必然失败，证明环境变量覆盖生效
      const result = validateUiDocument(doc, { catalogPolicy: 'off' });
      expect(result.ok).toBe(false);
      expect(result.errors.some(error => error.path === '$.custom' && error.keyword === 'required')).toBe(true);
    } finally {
      if (previous === undefined) Reflect.deleteProperty(process.env, UI_DOCUMENT_SCHEMA_ENV);
      else process.env[UI_DOCUMENT_SCHEMA_ENV] = previous;
      clearUiDocumentSchemaCache();
      rmSync(tempDir, { recursive: true, force: true });
    }
  });
});

describe('v1 自动升级与合法 v2 幂等', () => {
  it('真实基线 v1 JSON 字符串读取：升级为 v2、补默认域、nodes 与核心字段语义不变', () => {
    const result = readDocument(BASELINE_V1_JSON, { catalogPolicy: 'off' });
    expect(result.ok).toBe(true);
    expect(result.upgradedFrom).toBe('v1');
    const doc = mustOk(result);
    expect(doc.version).toBe(UI_DOCUMENT_VERSION);
    expect(doc.nodes).toEqual(BASELINE_V1.nodes);
    expect(doc.comments).toEqual([]);
    expect(doc.view).toEqual({ x: 0, y: 0, zoom: 1 });
    expect(doc.background).toBeNull();
    expect(doc.guides).toEqual([]);
    expect(doc.dataSources).toEqual([]);
    expect(doc.variables).toEqual([]);
    expect(doc.events).toEqual([]);
    expect(doc.theme).toEqual({
      mode: 'light',
      colorScheme: 'light',
      tokenCollectionIds: [],
      textStyleIds: [],
      tokens: {}
    });
    expect(validateUiDocument(doc, { catalogPolicy: 'off' }).ok).toBe(true);
  });

  it('缺省默认 catalogPolicy 下基线页面读取通过（Catalog 对齐为软提示，不阻断存量页面）', () => {
    const result = readDocument(BASELINE_V1_JSON);
    expect(result.ok).toBe(true);
    expect(result.errors).toEqual([]);
    expect(result.document?.nodes).toHaveLength(3);
  });

  it('已是合法 v2 的文档幂等通过（重复 upgrade 输出深度相等且不改原对象）', () => {
    const doc = mustOk(compile(BASELINE_V1, { catalogPolicy: 'off' }));
    const snapshot = clone(doc);
    const again = upgradeDocumentV1(doc, { catalogPolicy: 'off' });
    expect(again.ok).toBe(true);
    expect(again.upgradedFrom).toBe('v2');
    expect(again.document).toEqual(snapshot);
    expect(again.document).not.toBe(doc);
    expect(doc).toEqual(snapshot);
    // 不修改入参：返回的是深拷贝
    if (again.document) (again.document.nodes[0] as unknown as LooseRecord).left = 999;
    expect(doc.nodes[0].left).toBe(244);
  });

  it('非对象 / 非法 JSON / 不支持的版本返回结构化错误（code + path + message）', () => {
    const nonObject = readDocument('[]', { catalogPolicy: 'off' });
    expect(nonObject.ok).toBe(false);
    expect(nonObject.errors[0]).toMatchObject({ code: 'INVALID_DOCUMENT', path: '$', severity: 'error' });

    const brokenJson = readDocument('{"nodes":[', { catalogPolicy: 'off' });
    expect(brokenJson.ok).toBe(false);
    expect(brokenJson.errors[0]).toMatchObject({ code: 'INVALID_JSON', path: '$', severity: 'error' });

    const nullDoc = upgradeDocumentV1(null, { catalogPolicy: 'off' });
    expect(nullDoc.ok).toBe(false);
    expect(nullDoc.errors[0]).toMatchObject({ code: 'INVALID_DOCUMENT', path: '$' });

    const badVersion = upgradeDocumentV1({ version: '3.0', nodes: [] }, { catalogPolicy: 'off' });
    expect(badVersion.ok).toBe(false);
    expect(badVersion.errors[0]).toMatchObject({ code: 'UNSUPPORTED_VERSION', path: '$.version', severity: 'error' });
  });

  it('非法 v1 被拒：缺 nodes / 节点缺必填字段 / 非法几何类型均带路径', () => {
    const noNodes = upgradeDocumentV1({ comments: [] }, { catalogPolicy: 'off' });
    expect(noNodes.ok).toBe(false);
    expect(noNodes.errors.some(error => error.path === '$.nodes')).toBe(true);

    const doc = baseV2();
    delete doc.nodes[0].width;
    const missingField = validateUiDocument(doc, { catalogPolicy: 'off' });
    expect(missingField.ok).toBe(false);
    expect(missingField.errors.some(error => error.path === '$.nodes[0].width' && error.keyword === 'required')).toBe(
      true
    );

    const badType = baseV2();
    badType.nodes[0].left = '10';
    const wrongFieldType = validateUiDocument(badType, { catalogPolicy: 'off' });
    expect(wrongFieldType.ok).toBe(false);
    expect(wrongFieldType.errors.some(error => error.path === '$.nodes[0].left' && error.keyword === 'type')).toBe(
      true
    );

    const invalidV1 = clone(BASELINE_V1) as unknown as LooseDoc;
    invalidV1.nodes[1].opacity = 2;
    const fromV1 = upgradeDocumentV1(invalidV1, { catalogPolicy: 'off' });
    expect(fromV1.ok).toBe(false);
    expect(fromV1.errors.some(error => error.path === '$.nodes[1].opacity' && error.keyword === 'maximum')).toBe(true);
  });

  it('节点 type 规则：形态非法被 Schema 拒绝；Catalog 未登记类型在 tolerant 为 warning、strict 为 error', () => {
    const malformed = baseV2();
    malformed.nodes[0].type = 'Bad Type!';
    const rejected = validateUiDocument(malformed, { catalogPolicy: 'off' });
    expect(rejected.ok).toBe(false);
    expect(rejected.errors.some(error => error.path === '$.nodes[0].type' && error.keyword === 'pattern')).toBe(true);

    const futureType = baseV2();
    futureType.nodes[0].type = 'chartFutureX';
    const tolerant = validateUiDocument(futureType, {
      catalogTypes: new Set(['shapeRect', 'text']),
      catalogPolicy: 'tolerant'
    });
    expect(tolerant.ok).toBe(true);
    expect(tolerant.errors).toEqual([]);
    expect(
      tolerant.warnings.some(
        warning => warning.code === 'CATALOG_TYPE_NOT_LISTED' && warning.path === '$.nodes[0].type'
      )
    ).toBe(true);

    const strict = validateUiDocument(futureType, {
      catalogTypes: new Set(['shapeRect', 'text']),
      catalogPolicy: 'strict'
    });
    expect(strict.ok).toBe(false);
    expect(
      strict.errors.some(error => error.code === 'CATALOG_TYPE_NOT_LISTED' && error.path === '$.nodes[0].type')
    ).toBe(true);
  });

  it('节点 style.fill Paint 联合类型与圆角/透明度约束生效', () => {
    const doc = baseV2();
    doc.nodes[0].style = { fill: { type: 'solid' } };
    const missingColor = validateUiDocument(doc, { catalogPolicy: 'off' });
    expect(missingColor.ok).toBe(false);
    expect(missingColor.errors.some(error => error.path === '$.nodes[0].style.fill' && error.keyword === 'oneOf')).toBe(
      true
    );

    const radiusDoc = baseV2();
    radiusDoc.nodes[0].radius = [1, 2, 3];
    const badRadius = validateUiDocument(radiusDoc, { catalogPolicy: 'off' });
    expect(badRadius.ok).toBe(false);
    expect(badRadius.errors.some(error => error.path === '$.nodes[0].radius' && error.keyword === 'oneOf')).toBe(true);

    const okRadius = baseV2();
    okRadius.nodes[0].radius = [1, 2, 3, 4];
    expect(validateUiDocument(okRadius, { catalogPolicy: 'off' }).ok).toBe(true);
  });
});

describe('引用一致性与域校验', () => {
  it('节点 id 唯一 / parentId 悬空 / 自引用 / 成环均被拒并返回路径', () => {
    const duplicate = baseV2();
    duplicate.nodes[1].id = duplicate.nodes[0].id;
    const dupResult = validateUiDocument(duplicate, { catalogPolicy: 'off' });
    expect(dupResult.ok).toBe(false);
    expect(dupResult.errors.some(error => error.code === 'DUPLICATE_NODE_ID' && error.path === '$.nodes[1].id')).toBe(
      true
    );

    const dangling = baseV2();
    dangling.nodes[0].parentId = 'not-exist-node';
    const danglingResult = validateUiDocument(dangling, { catalogPolicy: 'off' });
    expect(danglingResult.ok).toBe(false);
    expect(
      danglingResult.errors.some(error => error.code === 'DANGLING_PARENT_ID' && error.path === '$.nodes[0].parentId')
    ).toBe(true);

    const self = baseV2();
    self.nodes[0].parentId = self.nodes[0].id;
    const selfResult = validateUiDocument(self, { catalogPolicy: 'off' });
    expect(selfResult.ok).toBe(false);
    expect(
      selfResult.errors.some(error => error.code === 'SELF_PARENT_ID' && error.path === '$.nodes[0].parentId')
    ).toBe(true);

    const cycle = baseV2();
    cycle.nodes[0].parentId = cycle.nodes[1].id;
    cycle.nodes[1].parentId = cycle.nodes[0].id;
    const cycleResult = validateUiDocument(cycle, { catalogPolicy: 'off' });
    expect(cycleResult.ok).toBe(false);
    expect(
      cycleResult.errors.some(error => error.code === 'PARENT_CYCLE' && error.path === '$.nodes[0].parentId')
    ).toBe(true);
  });

  it('合法父子层级（frame 含子节点）通过', () => {
    const parent = baseV2();
    const child = clone(parent.nodes[0]) as LooseRecord;
    child.id = 'child-1';
    child.type = 'text';
    child.parentId = parent.nodes[0].id;
    child.style = { color: '#111827' };
    child.props = { text: '子节点' };
    parent.nodes.push(child);
    expect(validateUiDocument(parent, { catalogPolicy: 'off' }).ok).toBe(true);
  });

  it('非法 dataSources（缺 id / 非法 type / 非 http(s) url / 重复 id）被拒', () => {
    const missingId = baseV2();
    missingId.dataSources = [{ name: 'ds', type: 'static' }];
    const missingResult = validateUiDocument(missingId, { catalogPolicy: 'off' });
    expect(missingResult.ok).toBe(false);
    expect(
      missingResult.errors.some(error => error.path === '$.dataSources[0].id' && error.keyword === 'required')
    ).toBe(true);

    const badType = baseV2();
    badType.dataSources = [{ id: 'ds1', name: 'ds', type: 'graphql' }];
    const badTypeResult = validateUiDocument(badType, { catalogPolicy: 'off' });
    expect(badTypeResult.ok).toBe(false);
    expect(badTypeResult.errors.some(error => error.path === '$.dataSources[0].type' && error.keyword === 'enum')).toBe(
      true
    );

    const badUrl = baseV2();
    badUrl.dataSources = [{ id: 'ds1', name: 'ds', type: 'http', url: 'ftp://example.com/data' }];
    const badUrlResult = validateUiDocument(badUrl, { catalogPolicy: 'off' });
    expect(badUrlResult.ok).toBe(false);
    expect(
      badUrlResult.errors.some(error => error.path === '$.dataSources[0].url' && error.keyword === 'pattern')
    ).toBe(true);

    const duplicate = baseV2();
    duplicate.dataSources = [
      { id: 'ds1', name: 'a', type: 'static', staticData: { rows: [] } },
      { id: 'ds1', name: 'b', type: 'http', url: 'https://example.com/api', method: 'GET' }
    ];
    const duplicateResult = validateUiDocument(duplicate, { catalogPolicy: 'off' });
    expect(duplicateResult.ok).toBe(false);
    expect(
      duplicateResult.errors.some(
        error => error.code === 'DUPLICATE_DATASOURCE_ID' && error.path === '$.dataSources[1].id'
      )
    ).toBe(true);
  });

  it('非法 variables（重复 id / 同作用域重名 / defaultValue 与 type 不匹配）被拒', () => {
    const duplicate = baseV2();
    duplicate.variables = [
      { id: 'v1', name: 'a', type: 'text', scope: 'page', defaultValue: 'x' },
      { id: 'v1', name: 'b', type: 'text', scope: 'page', defaultValue: 'y' }
    ];
    const duplicateResult = validateUiDocument(duplicate, { catalogPolicy: 'off' });
    expect(duplicateResult.ok).toBe(false);
    expect(
      duplicateResult.errors.some(error => error.code === 'DUPLICATE_VARIABLE_ID' && error.path === '$.variables[1].id')
    ).toBe(true);

    const duplicateName = baseV2();
    duplicateName.variables = [
      { id: 'v1', name: 'count', type: 'number', scope: 'page', defaultValue: 1 },
      { id: 'v2', name: 'count', type: 'number', scope: 'page', defaultValue: 2 }
    ];
    const nameResult = validateUiDocument(duplicateName, { catalogPolicy: 'off' });
    expect(nameResult.ok).toBe(false);
    expect(
      nameResult.errors.some(error => error.code === 'DUPLICATE_VARIABLE_NAME' && error.path === '$.variables[1].name')
    ).toBe(true);

    const mismatch = baseV2();
    mismatch.variables = [{ id: 'v1', name: 'count', type: 'number', scope: 'page', defaultValue: 'abc' }];
    const mismatchResult = validateUiDocument(mismatch, { catalogPolicy: 'off' });
    expect(mismatchResult.ok).toBe(false);
    expect(
      mismatchResult.errors.some(
        error => error.code === 'VARIABLE_DEFAULT_TYPE_MISMATCH' && error.path === '$.variables[0].defaultValue'
      )
    ).toBe(true);
  });

  it('非法 events（未知 trigger / 动作类型非法 / 重复 id）被拒', () => {
    const badTrigger = baseV2();
    badTrigger.events = [{ id: 'ev1', trigger: 'neverHappens', actions: [] }];
    const triggerResult = validateUiDocument(badTrigger, { catalogPolicy: 'off' });
    expect(triggerResult.ok).toBe(false);
    expect(triggerResult.errors.some(error => error.path === '$.events[0].trigger' && error.keyword === 'enum')).toBe(
      true
    );

    const badAction = baseV2();
    badAction.events = [{ id: 'ev1', trigger: 'pageLoad', actions: [{ type: 'hangUp', targetId: 'x' }] }];
    const actionResult = validateUiDocument(badAction, { catalogPolicy: 'off' });
    expect(actionResult.ok).toBe(false);
    expect(
      actionResult.errors.some(error => error.path === '$.events[0].actions[0].type' && error.keyword === 'enum')
    ).toBe(true);

    const duplicate = baseV2();
    duplicate.events = [
      { id: 'ev1', trigger: 'pageLoad', actions: [] },
      { id: 'ev1', trigger: 'pageShow', actions: [] }
    ];
    const duplicateResult = validateUiDocument(duplicate, { catalogPolicy: 'off' });
    expect(duplicateResult.ok).toBe(false);
    expect(
      duplicateResult.errors.some(error => error.code === 'DUPLICATE_EVENT_ID' && error.path === '$.events[1].id')
    ).toBe(true);
  });

  it('非法 theme 被 Schema 拒绝（mode 空串 / colorScheme 非法 / id 重复 / tokens 值非字符串）', () => {
    const emptyMode = baseV2();
    emptyMode.theme = { mode: '' };
    const modeResult = validateUiDocument(emptyMode, { catalogPolicy: 'off' });
    expect(modeResult.ok).toBe(false);
    expect(modeResult.errors.some(error => error.path === '$.theme.mode' && error.keyword === 'minLength')).toBe(true);

    const badScheme = baseV2();
    badScheme.theme = { mode: 'light', colorScheme: 'blue' };
    const schemeResult = validateUiDocument(badScheme, { catalogPolicy: 'off' });
    expect(schemeResult.ok).toBe(false);
    expect(schemeResult.errors.some(error => error.path === '$.theme.colorScheme' && error.keyword === 'enum')).toBe(
      true
    );

    const duplicateIds = baseV2();
    duplicateIds.theme = { mode: 'light', tokenCollectionIds: ['c1', 'c1'] };
    const duplicateResult = validateUiDocument(duplicateIds, { catalogPolicy: 'off' });
    expect(duplicateResult.ok).toBe(false);
    expect(
      duplicateResult.errors.some(
        error => error.path === '$.theme.tokenCollectionIds[1]' && error.keyword === 'uniqueItems'
      )
    ).toBe(true);

    const badTokens = baseV2();
    badTokens.theme = { mode: 'light', tokens: { 'color.bg': 1 } };
    const tokenResult = validateUiDocument(badTokens, { catalogPolicy: 'off' });
    expect(tokenResult.ok).toBe(false);
    expect(
      tokenResult.errors.some(error => error.path === '$.theme.tokens["color.bg"]' && error.keyword === 'type')
    ).toBe(true);
  });
});

describe('保存兼容与 compile↔decompile 往返', () => {
  it('基线 v1：decompile(compile(v1)) 深度等价（100%）', () => {
    const doc = mustOk(compile(BASELINE_V1, { catalogPolicy: 'off' }));
    const back = decompile(doc);
    expect(back).toEqual(BASELINE_V1);
    expect(toV1Compat(doc)).toEqual(BASELINE_V1);
  });

  it('v2→v1→v2：decompile 后再 compile 与原 v2 文档深度等价（100%）', () => {
    const doc = mustOk(compile(BASELINE_V1, { catalogPolicy: 'off' }));
    const v1 = decompile(doc);
    const recompiled = mustOk(compile(v1, { catalogPolicy: 'off' }));
    expect(recompiled).toEqual(doc);
    expect(decompile(recompiled)).toEqual(BASELINE_V1);
  });

  it('带 comments/view/background/guides/events/variables/预览设置等既有 v1 可选字段时往返不丢语义', () => {
    const richV1 = clone(BASELINE_V1) as unknown as LooseRecord & { nodes: LooseRecord[] };
    richV1.comments = [
      {
        id: 'cm_1',
        x: 10,
        y: 20,
        pageId: 'p1',
        authorId: null,
        authorName: '我',
        authorColor: '#4c6fff',
        content: '看这里',
        resolved: false,
        parentId: null,
        createdAt: 1766800000000
      }
    ];
    richV1.view = { x: 12, y: -8, zoom: 1.25 };
    richV1.background = { type: 'solid', color: '#ffffff' };
    richV1.guides = [{ id: 'gd_1', axis: 'x', position: 100, locked: true, color: '#ff0000' }];
    richV1.preview = {
      contentMode: 'page',
      layout: 'fixedSize',
      width: { value: 1280, unit: 'px' },
      height: { value: 720, unit: 'px' }
    };
    richV1.workspaceBackground = '#f5f5f5';
    richV1.breakpoints = [{ id: 'bp_mobile', name: 'Mobile', minWidth: 0, width: 375 }];
    richV1.activeBreakpointId = 'bp_mobile';
    richV1.events = [
      {
        id: 'ev_page_load',
        trigger: 'pageLoad',
        actions: [{ id: 'a1', type: 'toast', params: { text: '欢迎' }, delayMs: 100 }],
        enabled: true
      }
    ];
    richV1.variables = [
      { id: 'v_count', name: 'count', type: 'number', scope: 'page', defaultValue: 1 },
      { id: 'v_flag', name: 'flag', type: 'boolean', scope: 'global', defaultValue: false }
    ];
    const firstNode = richV1.nodes[0];
    firstNode.events = [
      {
        id: 'ev_node_click',
        trigger: 'click',
        actions: [{ type: 'showHide', targetId: 'n_g2hsj3k69', mode: 'toggle' }]
      }
    ];
    firstNode.link = {
      url: 'https://example.com',
      openType: 'blank',
      windowSizeType: 'custom',
      windowWidth: 800,
      windowHeight: 600,
      widthUnit: 'px',
      heightUnit: 'px'
    };
    richV1.nodes.push({
      id: 'fr_parent',
      type: 'frame',
      left: 0,
      top: 0,
      width: 400,
      height: 300,
      rotate: 0,
      name: '容器',
      zIndex: 0,
      locked: false,
      hidden: false,
      groupId: null,
      parentId: null,
      style: {
        fill: {
          type: 'linear',
          angle: 90,
          stops: [
            { pos: 0, color: '#fff' },
            { pos: 1, color: '#000', opacity: 0.5 }
          ]
        }
      },
      radius: [4, 4, 4, 4],
      opacity: 1,
      props: {},
      autoLayout: {
        mode: 'vertical',
        gap: 8,
        gapCross: 8,
        pad: { top: 8, right: 8, bottom: 8, left: 8 },
        primary: 'start',
        cross: 'stretch',
        wrapAlign: 'start',
        ignoreAbsolute: true
      },
      sizeH: 'fill',
      sizeV: 'hug',
      constraints: { horizontal: 'leftRight', vertical: 'top' }
    });

    const doc = mustOk(compile(richV1, { catalogPolicy: 'off' }));
    const back = decompile(doc);
    expect(back).toEqual(richV1);
    const again = mustOk(compile(back, { catalogPolicy: 'off' }));
    expect(again).toEqual(doc);
  });

  it('保存兼容：writeDocument 输出可被旧读取链路 documentMapper.toPageContent 消费', () => {
    const doc = mustOk(compile(BASELINE_V1, { catalogPolicy: 'off' }));
    const legacyJson = writeDocument(doc, { catalogPolicy: 'off' });
    const parsed = toPageContent(legacyJson);
    expect(parsed.nodes).toEqual(BASELINE_V1.nodes);
    expect(parsed.comments).toEqual([]);
    expect(parsed.view).toEqual({ x: 0, y: 0, zoom: 1 });
    expect(parsed.background).toBeNull();
    expect(parsed.guides).toEqual([]);

    const v1Compat = toV1Compat(doc);
    expect(v1Compat).not.toHaveProperty('version');
    expect(v1Compat).not.toHaveProperty('dataSources');
    expect(v1Compat).not.toHaveProperty('theme');
    expect(v1Compat).not.toHaveProperty('meta');
  });

  it('preserveV2Fields=true：v2 额外域写入 v1 兼容输出后 readDocument 可无损还原；旧读取链路仍正常', () => {
    const doc = mustOk(compile(BASELINE_V1, { catalogPolicy: 'off' }));
    doc.dataSources = [
      { id: 'ds_orders', name: '订单', type: 'http', url: 'https://example.com/orders', method: 'GET' }
    ];
    doc.theme = {
      mode: 'dark',
      colorScheme: 'dark',
      tokenCollectionIds: ['col_1'],
      textStyleIds: ['ts_1'],
      tokens: { 'color.bg': 'color/surface' }
    };
    doc.meta = { source: 'generation', name: '白板页' };

    const preserved = decompile(doc, { preserveV2Fields: true });
    expect(preserved).not.toHaveProperty('version');
    expect(preserved.dataSources).toEqual(doc.dataSources);
    expect(preserved.theme).toEqual(doc.theme);
    expect(preserved.meta).toEqual(doc.meta);

    const restored = readDocument(preserved, { catalogPolicy: 'off' });
    expect(restored.ok).toBe(true);
    expect(restored.upgradedFrom).toBe('v1');
    expect(restored.document).toEqual(doc);

    const legacy = toPageContent(JSON.stringify(preserved));
    expect(legacy.nodes).toEqual(BASELINE_V1.nodes);
    expect(legacy.view).toEqual({ x: 0, y: 0, zoom: 1 });
  });

  it('writeDocument 写前校验：非法文档抛 UiDocumentValidationError（含 issues）；writeDocumentV2 输出合法 v2 JSON', () => {
    const doc = mustOk(compile(BASELINE_V1, { catalogPolicy: 'off' }));
    const v2Json = writeDocumentV2(doc, { catalogPolicy: 'off' });
    const roundTripped = readDocument(v2Json, { catalogPolicy: 'off' });
    expect(roundTripped.ok).toBe(true);
    expect(roundTripped.upgradedFrom).toBe('v2');
    expect(roundTripped.document).toEqual(doc);

    const broken = baseV2();
    broken.nodes[0].type = '';
    let thrown: unknown;
    try {
      writeDocument(broken as unknown as UiDocumentV2, { catalogPolicy: 'off' });
    } catch (error) {
      thrown = error;
    }
    expect(isUiDocumentValidationError(thrown)).toBe(true);
    if (isUiDocumentValidationError(thrown)) {
      expect(thrown.issues.some(issue => issue.path === '$.nodes[0].type')).toBe(true);
    }

    const skipValidate = writeDocument(broken as unknown as UiDocumentV2, { catalogPolicy: 'off', validate: false });
    expect(JSON.parse(skipValidate).nodes[0].type).toBe('');
  });
});

/** R1 归一化测试用的最小合法节点（缺 groupId，可被 clone 后按需覆盖） */
function r1Node(overrides: LooseRecord = {}): LooseRecord {
  return {
    id: 'n_r1_1',
    type: 'shapeRect',
    left: 0,
    top: 0,
    width: 100,
    height: 80,
    rotate: 0,
    name: '矩形',
    zIndex: 0,
    locked: false,
    hidden: false,
    parentId: null,
    style: { fill: { type: 'solid', color: '#ffffff' } },
    radius: 0,
    opacity: 1,
    props: {},
    ...overrides
  };
}

describe('STUDIO-AI-03-R1 v1 历史形态归一化（v2 不归一化）', () => {
  it('v1 节点缺 groupId → 补 null（含 children 递归），已有值不动且不修改入参', () => {
    const raw: LooseRecord = {
      nodes: [
        r1Node({
          id: 'n_r1_1',
          children: [r1Node({ id: 'n_r1_2' }), r1Node({ id: 'n_r1_3', parentId: 'n_r1_1', groupId: 'g_keep' })]
        })
      ]
    };
    const snapshot = clone(raw);
    const result = readDocument(raw, { catalogPolicy: 'off' });
    expect(result.ok).toBe(true);
    expect(result.upgradedFrom).toBe('v1');
    const doc = mustOk(result) as unknown as LooseDoc;
    expect(doc.nodes[0]).toHaveProperty('groupId', null);
    const children = doc.nodes[0].children as LooseRecord[];
    expect(children[0]).toHaveProperty('groupId', null);
    expect(children[1]).toHaveProperty('groupId', 'g_keep');
    expect(raw).toEqual(snapshot);
  });

  it('v1 根 background 字符串→solid 对象、guides {}→[]；null/非字符串/非空对象按规则处理', () => {
    const raw: LooseRecord = {
      nodes: [r1Node({ groupId: null })],
      background: '#f9fafb',
      guides: {}
    };
    const snapshot = clone(raw);
    const doc = mustOk(readDocument(raw, { catalogPolicy: 'off' })) as unknown as LooseDoc;
    expect(doc.background).toEqual({ type: 'solid', color: '#f9fafb' });
    expect(doc.guides).toEqual([]);
    expect(raw).toEqual(snapshot);

    const nullBackground = mustOk(
      readDocument({ nodes: [r1Node({ groupId: null })], background: null }, { catalogPolicy: 'off' })
    ) as unknown as LooseDoc;
    expect(nullBackground.background).toBeNull();

    const arrayGuides = mustOk(
      readDocument(
        {
          nodes: [r1Node({ groupId: null })],
          guides: [{ id: 'gd_r1', axis: 'x', position: 10 }]
        },
        { catalogPolicy: 'off' }
      )
    ) as unknown as LooseDoc;
    expect(arrayGuides.guides).toEqual([{ id: 'gd_r1', axis: 'x', position: 10 }]);

    const badBackground = readDocument(
      { nodes: [r1Node({ groupId: null })], background: 123 },
      { catalogPolicy: 'off' }
    );
    expect(badBackground.ok).toBe(false);
    expect(badBackground.errors.some(error => error.path === '$.background' && error.keyword === 'anyOf')).toBe(true);

    const badGuides = readDocument(
      { nodes: [r1Node({ groupId: null })], guides: { 'guide-x': 1 } },
      { catalogPolicy: 'off' }
    );
    expect(badGuides.ok).toBe(false);
    expect(badGuides.errors.some(error => error.path === '$.guides' && error.keyword === 'type')).toBe(true);
  });

  it('v1 根 preview 缺 contentMode 补 page、layout center→centered；activeBreakpointId null 删除键', () => {
    const raw: LooseRecord = {
      nodes: [r1Node({ groupId: null })],
      preview: { layout: 'center' },
      activeBreakpointId: null
    };
    const snapshot = clone(raw);
    const doc = mustOk(readDocument(raw, { catalogPolicy: 'off' })) as unknown as LooseDoc;
    expect(doc.preview).toEqual({ contentMode: 'page', layout: 'centered' });
    expect(doc).not.toHaveProperty('activeBreakpointId');
    expect(raw).toEqual(snapshot);

    const keepRaw: LooseRecord = {
      nodes: [r1Node({ groupId: null })],
      preview: { contentMode: 'canvas', layout: 'fixedSize', width: { value: 800, unit: 'px' } },
      activeBreakpointId: 'bp_mobile'
    };
    const keepDoc = mustOk(readDocument(keepRaw, { catalogPolicy: 'off' })) as unknown as LooseDoc;
    expect(keepDoc.preview).toEqual({
      contentMode: 'canvas',
      layout: 'fixedSize',
      width: { value: 800, unit: 'px' }
    });
    expect(keepDoc.activeBreakpointId).toBe('bp_mobile');

    // 未知 preview 字段不删除，原样保留给 Schema 报错
    const unknownPreview = readDocument(
      {
        nodes: [r1Node({ groupId: null })],
        preview: { contentMode: 'page', layout: 'centered', legacyFlag: true }
      },
      { catalogPolicy: 'off' }
    );
    expect(unknownPreview.ok).toBe(false);
    expect(
      unknownPreview.errors.some(
        error => error.path === '$.preview.legacyFlag' && error.keyword === 'additionalProperties'
      )
    ).toBe(true);
  });

  it('version === 1（数字）走 v1 升级；其它非法版本仍 UNSUPPORTED_VERSION；v2 文档不做任何归一化', () => {
    const raw: LooseRecord = { version: 1, marker: 'legacy', nodes: [r1Node({})] };
    const snapshot = clone(raw);
    const result = readDocument(raw, { catalogPolicy: 'off' });
    expect(result.ok).toBe(true);
    expect(result.upgradedFrom).toBe('v1');
    const doc = mustOk(result) as unknown as LooseDoc;
    expect(doc.version).toBe('2.0');
    expect(doc).not.toHaveProperty('marker');
    expect(doc.nodes[0]).toHaveProperty('groupId', null);
    expect(raw).toEqual(snapshot);

    const recompiled = mustOk(
      compile(decompile(doc as unknown as UiDocumentV2), { catalogPolicy: 'off' })
    ) as unknown as LooseDoc;
    expect(recompiled).toEqual(doc);

    for (const badVersion of ['3.0', null, 2]) {
      const bad = upgradeDocumentV1({ version: badVersion, nodes: [] }, { catalogPolicy: 'off' });
      expect(bad.ok).toBe(false);
      expect(bad.errors[0]).toMatchObject({ code: 'UNSUPPORTED_VERSION', path: '$.version', severity: 'error' });
    }

    // v2 文档节点缺 groupId：不归一化，仍报 required
    const v2 = baseV2();
    delete v2.nodes[0].groupId;
    const rejected = readDocument(v2, { catalogPolicy: 'off' });
    expect(rejected.ok).toBe(false);
    expect(rejected.upgradedFrom).toBe('v2');
    expect(rejected.errors.some(error => error.path === '$.nodes[0].groupId' && error.keyword === 'required')).toBe(
      true
    );

    // v2 文档携带全部历史形态：均不归一化，严格 Schema 逐项报错
    const v2Legacy = baseV2();
    delete v2Legacy.nodes[0].groupId;
    v2Legacy.background = '#f9fafb';
    v2Legacy.guides = {};
    v2Legacy.preview = { layout: 'center' };
    v2Legacy.activeBreakpointId = null;
    const legacySummary = validateUiDocument(v2Legacy, { catalogPolicy: 'off' });
    expect(legacySummary.ok).toBe(false);
    for (const issuePath of [
      '$.nodes[0].groupId',
      '$.background',
      '$.guides',
      '$.preview.contentMode',
      '$.preview.layout',
      '$.activeBreakpointId'
    ]) {
      expect(legacySummary.errors.some(error => error.path === issuePath && error.code === 'SCHEMA_VIOLATION')).toBe(
        true
      );
    }
  });

  it('v1 组合历史形态（模拟存量活跃页）一次归一化通过、可往返且不修改入参', () => {
    const raw: LooseRecord = {
      nodes: [r1Node({ id: 'n_r1_1' }), r1Node({ id: 'n_r1_2' })],
      comments: [],
      view: { x: 0, y: 0, zoom: 1 },
      background: '#f9fafb',
      guides: {},
      preview: { layout: 'center' },
      workspaceBackground: '#f5f5f5',
      breakpoints: [{ id: 'bp_r1', name: 'Desktop', minWidth: 0, width: 1280 }],
      activeBreakpointId: null
    };
    const snapshot = clone(raw);
    const result = readDocument(raw, { catalogPolicy: 'off' });
    expect(result.ok).toBe(true);
    expect(result.upgradedFrom).toBe('v1');
    const doc = mustOk(result) as unknown as LooseDoc;
    expect(doc.background).toEqual({ type: 'solid', color: '#f9fafb' });
    expect(doc.guides).toEqual([]);
    expect(doc.preview).toEqual({ contentMode: 'page', layout: 'centered' });
    expect(doc).not.toHaveProperty('activeBreakpointId');
    expect(doc.workspaceBackground).toBe('#f5f5f5');
    expect(doc.breakpoints).toEqual([{ id: 'bp_r1', name: 'Desktop', minWidth: 0, width: 1280 }]);
    expect(doc.nodes.every(node => node.groupId === null)).toBe(true);
    expect(raw).toEqual(snapshot);
  });

  it('v1 根 breakpoints 空数组 [] 归一化为省略，保证 v2→v1→v2 往返等价', () => {
    const raw: LooseRecord = { nodes: [r1Node({ groupId: null })], breakpoints: [] };
    const result = readDocument(raw, { catalogPolicy: 'off' });
    expect(result.ok).toBe(true);
    const doc = mustOk(result) as unknown as LooseDoc;
    expect(doc).not.toHaveProperty('breakpoints');
    const back = decompile(doc as unknown as UiDocumentV2);
    expect(back).not.toHaveProperty('breakpoints');
    const again = mustOk(compile(back, { catalogPolicy: 'off' })) as unknown as LooseDoc;
    expect(again).toEqual(doc);
  });
});
