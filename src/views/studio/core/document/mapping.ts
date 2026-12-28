/**
 * STUDIO-AI-03-WP1：v2 顶层域 ↔ 既有存储实体映射（不新造平行存储）。
 *
 * 映射口径（与既有代码保持一致，只读参考）：
 *   - variables ↔ studio_variable 行（StudioVariableRecord）：
 *       字段对齐 `core/event/persistBridge.ts` 的 recordToVariable / stringifyDefaultValue；
 *       scope=global 的 pageId 为 null；local 不落库，映射时降级为 page（与表注释一致）；
 *   - events ↔ studio_event 行（StudioEventRecord）：
 *       字段对齐 persistBridge.recordToEvent / parseActions / parseTriggerParam；
 *       页面事件 scope='page' 且 nodeId=''；节点事件 scope='component' 且 nodeId=节点 id；
 *   - dataSources ↔ libraryJson.dataSources（DataSource[]，同构直存）；
 *   - theme ↔ 既有 libraryJson.tokens（TokenCollection[]）与 libraryJson.textStyles（TextStyleDef[]）
 *       的 id 引用，解析函数见 theme.ts。
 *
 * 20261227-chenweihua
 */

import type { StudioEventRecord, StudioVariableRecord } from '../../repository/remote/studioEventHttp';
import type { ComponentLibrary } from '../../types/component';
import type { DataSource } from '../../types/datasource';
import type { StudioEvent, VariableDef, VariableScope, VariableType } from '../../types/event';
import type { UiDocumentLibraryContext, UiDocumentV2 } from './types';

export interface StudioRecordContext {
  projectId?: string;
  pageId?: string | null;
  id?: string;
  sortNo?: number;
  revision?: number;
}

export interface StudioEventRecordContext extends StudioRecordContext {
  nodeId?: string | null;
  scope?: 'page' | 'component';
}

const VARIABLE_TYPES: readonly VariableType[] = ['text', 'number', 'boolean', 'color'];

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function isVariableType(value: unknown): value is VariableType {
  return typeof value === 'string' && (VARIABLE_TYPES as readonly string[]).includes(value);
}

/** VariableDef.defaultValue → studio_variable.value 文本（布尔写 'true'/'false'，与 persistBridge 一致） */
export function stringifyVariableValue(value: VariableDef['defaultValue']): string {
  if (typeof value === 'boolean') return value ? 'true' : 'false';
  return value === undefined || value === null ? '' : String(value);
}

/** studio_variable.value 文本 → VariableDef.defaultValue（与 persistBridge.parseDefaultValue 一致） */
export function parseVariableValue(raw: string | null | undefined, valueType: string): VariableDef['defaultValue'] {
  if (valueType === 'number') {
    const n = Number(raw);
    return Number.isFinite(n) ? n : 0;
  }
  if (valueType === 'boolean') return raw === 'true' || raw === '1';
  return raw ?? '';
}

/** v2 VariableDef → studio_variable 行（StudioVariableRecord 形状） */
export function variableDefToStudioRecord(v: VariableDef, ctx: StudioRecordContext = {}): StudioVariableRecord {
  const scope: 'global' | 'page' = v.scope === 'global' ? 'global' : 'page';
  return {
    id: ctx.id ?? v.id,
    projectId: ctx.projectId ?? '',
    pageId: scope === 'global' ? null : (ctx.pageId ?? null),
    scope,
    name: v.name,
    value: stringifyVariableValue(v.defaultValue),
    valueType: v.type,
    sortNo: ctx.sortNo ?? 0,
    revision: ctx.revision ?? 0
  };
}

/** studio_variable 行 → v2 VariableDef（与 persistBridge.recordToVariable 等价，非法 type 回落 text） */
export function studioRecordToVariableDef(row: StudioVariableRecord): VariableDef {
  const type: VariableType = isVariableType(row.valueType) ? row.valueType : 'text';
  const scope: VariableScope = row.scope === 'global' ? 'global' : 'page';
  return {
    id: row.id,
    name: row.name,
    type,
    scope,
    defaultValue: parseVariableValue(row.value, type)
  };
}

function parseActions(raw: string | null | undefined): StudioEvent['actions'] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? (parsed as StudioEvent['actions']) : [];
  } catch {
    return [];
  }
}

function parseTriggerParam(raw: string | null | undefined): StudioEvent['triggerParam'] {
  if (raw == null || raw === '') return undefined;
  const asNum = Number(raw);
  if (Number.isFinite(asNum) && String(asNum) === raw.trim()) return asNum;
  return raw;
}

/** v2 StudioEvent → studio_event 行（StudioEventRecord 形状；actions 序列化为 JSON 文本） */
export function studioEventToRecord(ev: StudioEvent, ctx: StudioEventRecordContext = {}): StudioEventRecord {
  const scope: 'page' | 'component' = ctx.scope ?? (ctx.nodeId ? 'component' : 'page');
  return {
    id: ctx.id ?? ev.id,
    projectId: ctx.projectId ?? '',
    pageId: ctx.pageId ?? '',
    nodeId: scope === 'page' ? '' : (ctx.nodeId ?? ''),
    scope,
    trigger: ev.trigger,
    triggerParam: ev.triggerParam === undefined || ev.triggerParam === null ? null : String(ev.triggerParam),
    actions: JSON.stringify(ev.actions ?? []),
    sortNo: ctx.sortNo ?? 0,
    enabled: ev.enabled === false ? '0' : '1',
    revision: ctx.revision ?? 0
  };
}

/** studio_event 行 → v2 StudioEvent（与 persistBridge.recordToEvent 等价） */
export function studioRecordToEvent(row: StudioEventRecord): StudioEvent {
  const event: StudioEvent = {
    id: row.id,
    trigger: row.trigger as StudioEvent['trigger'],
    actions: parseActions(row.actions),
    enabled: row.enabled !== '0'
  };
  const param = parseTriggerParam(row.triggerParam);
  if (param !== undefined) event.triggerParam = param;
  return event;
}

/** 文档内全部变量（含 global/page/local）→ studio_variable 行列表 */
export function documentVariablesToStudioRecords(
  doc: Pick<UiDocumentV2, 'variables'>,
  ctx: { projectId?: string; pageId?: string | null } = {}
): StudioVariableRecord[] {
  const variables = Array.isArray(doc.variables) ? doc.variables : [];
  return variables.map((variable, index) =>
    variableDefToStudioRecord(variable, {
      projectId: ctx.projectId,
      pageId: ctx.pageId ?? null,
      sortNo: index
    })
  );
}

/**
 * 文档内全部事件（页面级 + 各节点 events，含历史嵌套 children）→ studio_event 行列表。
 * 页面事件 nodeId='' / scope='page'；节点事件 nodeId=节点 id / scope='component'。
 */
export function documentEventsToStudioRecords(
  doc: Pick<UiDocumentV2, 'events' | 'nodes'>,
  ctx: { projectId?: string; pageId?: string } = {}
): StudioEventRecord[] {
  const rows: StudioEventRecord[] = [];
  const projectId = ctx.projectId ?? '';
  const pageId = ctx.pageId ?? '';
  const pageEvents = Array.isArray(doc.events) ? doc.events : [];
  pageEvents.forEach((event, index) => {
    rows.push(studioEventToRecord(event, { projectId, pageId, scope: 'page', sortNo: index }));
  });
  const walk = (rawNodes: unknown): void => {
    if (!Array.isArray(rawNodes)) return;
    for (const raw of rawNodes) {
      if (!isPlainRecord(raw)) continue;
      const nodeId = typeof raw.id === 'string' ? raw.id : '';
      if (Array.isArray(raw.events)) {
        raw.events.forEach((event, index) => {
          if (!isPlainRecord(event)) return;
          rows.push(
            studioEventToRecord(event as unknown as StudioEvent, {
              projectId,
              pageId,
              nodeId,
              scope: 'component',
              sortNo: index
            })
          );
        });
      }
      if (Array.isArray(raw.children)) walk(raw.children);
    }
  };
  walk(doc.nodes);
  return rows;
}

/** libraryJson（对象或 JSON 字符串）→ DataSource[]；缺失/损坏返回 [] */
export function extractDataSourcesFromLibraryJson(raw: unknown): DataSource[] {
  if (raw === null || raw === undefined) return [];
  let parsed: unknown = raw;
  if (typeof raw === 'string') {
    if (!raw.trim()) return [];
    try {
      parsed = JSON.parse(raw);
    } catch {
      return [];
    }
  }
  if (!isPlainRecord(parsed) || !Array.isArray(parsed.dataSources)) return [];
  return parsed.dataSources.slice() as DataSource[];
}

/**
 * 把 v2 dataSources 写回 libraryJson 对象（不原地改入参）：
 * 非空时写入 dataSources；空数组时移除该键（与既有「有才写」约定一致）。
 * 入参可为 libraryJson 对象或 JSON 字符串。
 */
export function attachDataSourcesToLibraryJson(
  library: unknown,
  dataSources: readonly DataSource[]
): Record<string, unknown> {
  let base: Record<string, unknown> = {};
  if (typeof library === 'string' && library.trim()) {
    try {
      const parsed = JSON.parse(library) as unknown;
      if (isPlainRecord(parsed)) base = { ...parsed };
    } catch {
      base = {};
    }
  } else if (isPlainRecord(library)) {
    base = { ...library };
  }
  if (dataSources.length > 0) base.dataSources = [...dataSources];
  else delete base.dataSources;
  return base;
}

/** 既有 ComponentLibrary（libraryJson 解析结果）→ 校验器可用的 library 上下文 */
export function libraryContextFromComponentLibrary(
  library: ComponentLibrary | null | undefined
): UiDocumentLibraryContext {
  return {
    tokenCollections: Array.isArray(library?.tokens) ? library.tokens : [],
    textStyles: Array.isArray(library?.textStyles) ? library.textStyles : []
  };
}
