/**
 * 事件/变量独立表 ↔ 内存模型桥接（文档 34 E10 / T20）
 *
 * 意图：读写 studio_event / studio_variable；老 content 内嵌首次打开惰性迁出。
 * 空表才回落到 content 内嵌，属一次性迁移而非降级。
 *
 * 20260923-chenweihua
 */

import type { ComponentSchema, StudioDocument, StudioEvent, StudioPage, VariableDef } from '../../types';
import type {
  StudioEventRecord,
  StudioEventUpsertPayload,
  StudioVariableRecord,
  StudioVariableUpsertPayload
} from '../../repository/remote/studioEventHttp';
import { studioEventHttp, studioVariableHttp } from '../../repository/remote/studioEventHttp';
import { loadProjectSideTables } from '../../repository/remote/studioDocumentLoad';

/** 雪花 ID：纯数字且够长，才当作已落库主键 */
export function isSnowflakeId(id: string | undefined | null): boolean {
  if (!id) return false;
  return /^\d{15,20}$/.test(id);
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

function stringifyActions(actions: StudioEvent['actions']): string {
  return JSON.stringify(actions ?? []);
}

function parseTriggerParam(raw: string | null | undefined): StudioEvent['triggerParam'] {
  if (raw == null || raw === '') return undefined;
  const asNum = Number(raw);
  if (Number.isFinite(asNum) && String(asNum) === raw.trim()) return asNum;
  return raw;
}

function stringifyTriggerParam(param: StudioEvent['triggerParam']): string | null {
  if (param === undefined || param === null) return null;
  return String(param);
}

function parseDefaultValue(value: string | null, valueType: string): VariableDef['defaultValue'] {
  if (valueType === 'number') {
    const n = Number(value);
    return Number.isFinite(n) ? n : 0;
  }
  if (valueType === 'boolean') return value === 'true' || value === '1';
  return value ?? '';
}

function stringifyDefaultValue(value: VariableDef['defaultValue']): string {
  if (typeof value === 'boolean') return value ? 'true' : 'false';
  return String(value ?? '');
}

export function recordToEvent(row: StudioEventRecord): StudioEvent {
  const ev: StudioEvent = {
    id: row.id,
    trigger: row.trigger as StudioEvent['trigger'],
    actions: parseActions(row.actions),
    enabled: row.enabled !== '0'
  };
  const param = parseTriggerParam(row.triggerParam);
  if (param !== undefined) ev.triggerParam = param;
  return ev;
}

export function recordToVariable(row: StudioVariableRecord): VariableDef {
  return {
    id: row.id,
    name: row.name,
    type: (row.valueType as VariableDef['type']) || 'text',
    scope: row.scope,
    defaultValue: parseDefaultValue(row.value, row.valueType)
  };
}

/**
 * 兼容历史/外部导入的嵌套节点 JSON：规范模型为 parentId 扁平结构，
 * children 仅可能出现在反序列化的旧内容里，故在本文件内做本地扩展。
 */
type ComponentSchemaTreeNode = ComponentSchema & { children?: ComponentSchemaTreeNode[] };

function asTreeNode(node: ComponentSchema): ComponentSchemaTreeNode {
  return node as ComponentSchemaTreeNode;
}

/** 收集页内全部事件（页面级 + 各节点） */
export function collectPageEvents(page: StudioPage): {
  pageEvents: StudioEvent[];
  nodeEvents: { nodeId: string; events: StudioEvent[] }[];
} {
  const pageEvents = page.events ? [...page.events] : [];
  const nodeEvents: { nodeId: string; events: StudioEvent[] }[] = [];
  const walk = (nodes: ComponentSchema[]) => {
    for (const node of nodes) {
      if (node.events?.length) {
        nodeEvents.push({ nodeId: node.id, events: [...node.events] });
      }
      const children = asTreeNode(node).children;
      if (children?.length) walk(children);
    }
  };
  walk(page.components);
  return { pageEvents, nodeEvents };
}

/** 把独立表行写回页面内存（覆盖 content 内嵌） */
export function applyEventRecordsToPage(page: StudioPage, rows: StudioEventRecord[]): void {
  const pageRows = rows.filter(r => r.scope === 'page' || !r.nodeId);
  const byNode = new Map<string, StudioEvent[]>();
  for (const row of rows) {
    if (row.scope === 'page' || !row.nodeId) continue;
    const list = byNode.get(row.nodeId) ?? [];
    list.push(recordToEvent(row));
    byNode.set(row.nodeId, list);
  }
  if (pageRows.length > 0) page.events = pageRows.map(recordToEvent);
  else delete page.events;

  const walk = (nodes: ComponentSchema[]) => {
    for (const node of nodes) {
      const list = byNode.get(node.id);
      if (list?.length) node.events = list;
      else delete node.events;
      const children = asTreeNode(node).children;
      if (children?.length) walk(children);
    }
  };
  walk(page.components);
}

/** 保存后用 tempId→雪花 替换内存 id */
export function remapEventIds(page: StudioPage, mapping: Map<string, string>): void {
  if (mapping.size === 0) return;
  const remapList = (events: StudioEvent[] | undefined): StudioEvent[] | undefined => {
    if (!events) return events;
    return events.map(ev => {
      const next = mapping.get(ev.id);
      return next ? { ...ev, id: next } : ev;
    });
  };
  if (page.events) page.events = remapList(page.events)!;
  const walk = (nodes: ComponentSchema[]) => {
    for (const node of nodes) {
      if (node.events) node.events = remapList(node.events)!;
      const children = asTreeNode(node).children;
      if (children?.length) walk(children);
    }
  };
  walk(page.components);
}

export function remapVariableIds(
  vars: VariableDef[] | undefined,
  mapping: Map<string, string>
): VariableDef[] | undefined {
  if (!vars || mapping.size === 0) return vars;
  return vars.map(v => {
    const next = mapping.get(v.id);
    return next ? { ...v, id: next } : v;
  });
}

/**
 * 会话级修订号与已持久化 ID，供增量 deleteIds。
 * 不进 Pinia：仅 HTTP 会话生命周期使用。
 *
 * @param options.readonly 只读会话（预览）。只读下 hydrate 只做「读得到就用」，
 *  绝不把 content 内嵌的事件/变量迁出写库 —— 预览页可能被分享给外部人员，
 *  让浏览者的一次打开触发写库既越权又不可审计。20261006-chenweihua
 */
export function createEventPersistSession(options?: { readonly?: boolean }) {
  /** 只读会话禁止任何写库；编辑器会话行为完全不变 */
  const canMigrate = options?.readonly !== true;
  const eventRevision = new Map<string, number>();
  const variableRevision = new Map<string, number>();
  /** pageId → 已落库事件 id */
  const persistedEventsByPage = new Map<string, Set<string>>();
  const persistedVarsByPage = new Map<string, Set<string>>();
  let persistedGlobalVars = new Set<string>();
  /** 已迁出独立表的页：serialize 时可省略 events/variables */
  const externalizedPages = new Set<string>();
  let globalExternalized = false;
  /** 已落库行指纹：未变则不 PUT，保证「改 1 条只写 1 行」 */
  const eventFingerprint = new Map<string, string>();
  const variableFingerprint = new Map<string, string>();

  function eventFp(scope: string, nodeId: string, ev: StudioEvent, sortNo: number): string {
    return JSON.stringify({
      scope,
      nodeId,
      trigger: ev.trigger,
      triggerParam: ev.triggerParam ?? null,
      actions: ev.actions ?? [],
      enabled: ev.enabled !== false,
      sortNo
    });
  }

  function variableFp(v: VariableDef, sortNo: number): string {
    return JSON.stringify({
      scope: v.scope,
      name: v.name,
      type: v.type,
      defaultValue: v.defaultValue,
      sortNo
    });
  }

  function rememberEvents(pageId: string, rows: StudioEventRecord[]) {
    const ids = new Set<string>();
    for (const row of rows) {
      ids.add(row.id);
      eventRevision.set(row.id, row.revision);
      const ev = recordToEvent(row);
      eventFingerprint.set(row.id, eventFp(row.scope, row.nodeId || '', ev, row.sortNo));
    }
    persistedEventsByPage.set(pageId, ids);
    if (rows.length > 0) externalizedPages.add(pageId);
  }

  /**
   * flush 后增量记记忆：用 PUT 返回行更新 revision/指纹，再按页面现有事件收齐 id 集。
   * 避免保存后再 GET 一整页。20260923-chenweihua（审计 C2）
   */
  function rememberEventsAfterFlush(pageId: string, page: StudioPage, saved: StudioEventRecord[], deleteIds: string[]) {
    for (const id of deleteIds) {
      eventRevision.delete(id);
      eventFingerprint.delete(id);
    }
    for (const row of saved) {
      eventRevision.set(row.id, row.revision);
      const ev = recordToEvent(row);
      eventFingerprint.set(row.id, eventFp(row.scope, row.nodeId || '', ev, row.sortNo));
    }
    const { pageEvents, nodeEvents } = collectPageEvents(page);
    const ids = new Set<string>();
    for (const ev of pageEvents) {
      if (isSnowflakeId(ev.id)) ids.add(ev.id);
    }
    for (const group of nodeEvents) {
      for (const ev of group.events) {
        if (isSnowflakeId(ev.id)) ids.add(ev.id);
      }
    }
    persistedEventsByPage.set(pageId, ids);
    externalizedPages.add(pageId);
  }

  function rememberVariables(scopeKey: string, rows: StudioVariableRecord[], isGlobal: boolean) {
    const ids = new Set<string>();
    for (const row of rows) {
      ids.add(row.id);
      variableRevision.set(row.id, row.revision);
      variableFingerprint.set(row.id, variableFp(recordToVariable(row), row.sortNo));
    }
    if (isGlobal) {
      persistedGlobalVars = ids;
      if (rows.length > 0) globalExternalized = true;
    } else {
      persistedVarsByPage.set(scopeKey, ids);
      if (rows.length > 0) externalizedPages.add(scopeKey);
    }
  }

  /** 变量 flush 后增量记忆，去掉多余 GET。20260923-chenweihua */
  function rememberVariablesAfterFlush(
    scopeKey: string,
    vars: VariableDef[] | undefined,
    scope: 'global' | 'page',
    saved: StudioVariableRecord[],
    deleteIds: string[],
    isGlobal: boolean
  ) {
    for (const id of deleteIds) {
      variableRevision.delete(id);
      variableFingerprint.delete(id);
    }
    for (const row of saved) {
      variableRevision.set(row.id, row.revision);
      variableFingerprint.set(row.id, variableFp(recordToVariable(row), row.sortNo));
    }
    const list = (vars ?? []).filter(v => v.scope === scope);
    const ids = new Set<string>();
    list.forEach(v => {
      if (isSnowflakeId(v.id)) ids.add(v.id);
    });
    if (isGlobal) {
      persistedGlobalVars = ids;
      globalExternalized = true;
    } else {
      persistedVarsByPage.set(scopeKey, ids);
      externalizedPages.add(scopeKey);
    }
  }

  function buildEventUpserts(
    projectId: string,
    pageId: string,
    page: StudioPage
  ): { upserts: StudioEventUpsertPayload[]; deleteIds: string[]; localIds: string[] } {
    const { pageEvents, nodeEvents } = collectPageEvents(page);
    const upserts: StudioEventUpsertPayload[] = [];
    const localIds: string[] = [];
    let sortNo = 0;

    const push = (scope: 'page' | 'component', nodeId: string, ev: StudioEvent) => {
      localIds.push(ev.id);
      const snowflake = isSnowflakeId(ev.id);
      const fp = eventFp(scope, nodeId, ev, sortNo);
      if (snowflake && eventFingerprint.get(ev.id) === fp) {
        sortNo += 1;
        return;
      }
      upserts.push({
        id: snowflake ? ev.id : undefined,
        tempId: snowflake ? undefined : ev.id,
        nodeId: scope === 'page' ? '' : nodeId,
        scope,
        trigger: ev.trigger,
        triggerParam: stringifyTriggerParam(ev.triggerParam),
        actions: stringifyActions(ev.actions),
        sortNo,
        enabled: ev.enabled === false ? '0' : '1',
        revision: snowflake ? (eventRevision.get(ev.id) ?? 0) : undefined
      });
      sortNo += 1;
    };

    for (const ev of pageEvents) push('page', '', ev);
    for (const group of nodeEvents) {
      for (const ev of group.events) push('component', group.nodeId, ev);
    }

    const prev = persistedEventsByPage.get(pageId) ?? new Set<string>();
    const current = new Set(localIds.filter(isSnowflakeId));
    const deleteIds: string[] = [];
    prev.forEach(id => {
      if (!current.has(id)) deleteIds.push(id);
    });
    void projectId;
    return { upserts, deleteIds, localIds };
  }

  function buildVariableUpserts(
    vars: VariableDef[] | undefined,
    scope: 'global' | 'page',
    prevIds: Set<string>
  ): { upserts: StudioVariableUpsertPayload[]; deleteIds: string[] } {
    const list = (vars ?? []).filter(v => v.scope === scope);
    const upserts: StudioVariableUpsertPayload[] = [];
    const current = new Set<string>();
    list.forEach((v, index) => {
      const snowflake = isSnowflakeId(v.id);
      if (snowflake) current.add(v.id);
      const fp = variableFp(v, index);
      if (snowflake && variableFingerprint.get(v.id) === fp) {
        return;
      }
      upserts.push({
        id: snowflake ? v.id : undefined,
        tempId: snowflake ? undefined : v.id,
        scope,
        name: v.name,
        value: stringifyDefaultValue(v.defaultValue),
        valueType: v.type,
        sortNo: index,
        revision: snowflake ? (variableRevision.get(v.id) ?? 0) : undefined
      });
    });
    const deleteIds: string[] = [];
    prevIds.forEach(id => {
      if (!current.has(id)) deleteIds.push(id);
    });
    return { upserts, deleteIds };
  }

  function applyUpsertResult(rows: StudioEventRecord[], page: StudioPage): void {
    const mapping = new Map<string, string>();
    for (const row of rows) {
      eventRevision.set(row.id, row.revision);
      if (row.tempId) mapping.set(row.tempId, row.id);
    }
    remapEventIds(page, mapping);
  }

  function applyVariableUpsertResult(
    rows: StudioVariableRecord[],
    target: { list: VariableDef[] | undefined; assign: (next: VariableDef[] | undefined) => void }
  ): void {
    const mapping = new Map<string, string>();
    for (const row of rows) {
      variableRevision.set(row.id, row.revision);
      if (row.tempId) mapping.set(row.tempId, row.id);
    }
    target.assign(remapVariableIds(target.list, mapping));
  }

  /**
   * 首屏走项目级批量接口（优化清单 A2）。20261214-chenweihua
   *
   * 只有 studioDocumentLoad 的开关打开、且批量接口确实拿到数据时才走这里；否则返回 null，
   * hydrateDocument 原样回落到按页路径 —— 也就是说未就绪时行为与改造前完全一致。
   *
   * 事件/变量行齐全的页直接落内存；批量结果里没有该页行的，仍交给按页路径处理
   * （那里才有「content 内嵌事件惰性迁出」的写逻辑，批量接口只读不写）。
   * @returns null = 批量不可用，调用方回落按页水合；boolean = 已处理完，值表示是否发生过迁出
   */
  async function hydrateFromProjectBatch(doc: StudioDocument): Promise<boolean | null> {
    const batch = await loadProjectSideTables(doc.id);
    if (!batch) return null;
    let migrated = false;
    const pagesMissingEvents: StudioPage[] = [];
    const pagesMissingVariables: StudioPage[] = [];
    for (const page of doc.pages) {
      const eventRows = batch.eventsByPage.get(page.id) ?? [];
      if (eventRows.length > 0) {
        applyEventRecordsToPage(page, eventRows);
        rememberEvents(page.id, eventRows);
        externalizedPages.add(page.id);
      } else {
        const { pageEvents, nodeEvents } = collectPageEvents(page);
        if (pageEvents.length > 0 || nodeEvents.length > 0) {
          // 批量里没有行但 content 里内嵌了事件/节点事件：留给按页路径迁移
          pagesMissingEvents.push(page);
        } else {
          rememberEvents(page.id, []);
        }
      }
      const varRows = batch.variablesByPage.get(page.id) ?? [];
      if (varRows.length > 0) {
        page.variables = varRows.map(recordToVariable);
        rememberVariables(page.id, varRows, false);
        externalizedPages.add(page.id);
      } else if (page.variables?.length) {
        pagesMissingVariables.push(page);
      } else {
        rememberVariables(page.id, [], false);
      }
    }
    if (batch.globalVariables.length > 0) {
      doc.variables = batch.globalVariables.map(recordToVariable);
      rememberVariables(doc.id, batch.globalVariables, true);
    }
    // 缺行的页退回按页水合（会顺带完成迁移）。用递归而不是 for-await：项目 ESLint 禁 no-await-in-loop
    const hydrateMissing = async (
      list: StudioPage[],
      run: (page: StudioPage) => Promise<boolean>,
      index: number
    ): Promise<boolean> => {
      if (index >= list.length) return false;
      const hit = await run(list[index]);
      return (await hydrateMissing(list, run, index + 1)) || hit;
    };
    migrated = (await hydrateMissing(pagesMissingEvents, page => hydratePageEvents(page, doc.id), 0)) || migrated;
    migrated = (await hydrateMissing(pagesMissingVariables, page => hydratePageVariables(page, doc.id), 0)) || migrated;
    return migrated;
  }

  /**
   * 单页事件水合（独立表 → page；空则 content 内嵌迁出）。
   * 供 hydrateDocument 与 ensurePageHydrated 复用。
   * 20260929-chenweihua
   */
  async function hydratePageEvents(page: StudioPage, projectId: string): Promise<boolean> {
    let migratedPage = false;
    const eventRows = await studioEventHttp.listByPage(page.id);
    if (eventRows.length > 0) {
      applyEventRecordsToPage(page, eventRows);
      rememberEvents(page.id, eventRows);
      externalizedPages.add(page.id);
    } else if (canMigrate) {
      const { pageEvents, nodeEvents } = collectPageEvents(page);
      const hasEmbedded = pageEvents.length > 0 || nodeEvents.length > 0;
      if (hasEmbedded) {
        const { upserts } = buildEventUpserts(projectId, page.id, page);
        const saved = await studioEventHttp.batchSave({
          projectId,
          pageId: page.id,
          upserts,
          deleteIds: []
        });
        applyUpsertResult(saved, page);
        // 迁出全是 insert：返回行即全集，无需再 GET。20260923-chenweihua
        applyEventRecordsToPage(page, saved);
        rememberEvents(page.id, saved);
        externalizedPages.add(page.id);
        migratedPage = true;
      } else {
        rememberEvents(page.id, []);
      }
    } else {
      // 只读会话：独立表查不到就算了，content 里内嵌的事件照常渲染
      rememberEvents(page.id, []);
    }

    return migratedPage;
  }

  /**
   * 拉取单页变量；只读会话同样只读不写
   * @returns 是否发生过迁出（供 notice）
   */
  async function hydratePageVariables(page: StudioPage, projectId: string): Promise<boolean> {
    let migratedPage = false;
    const varRows = await studioVariableHttp.listByPage(page.id);
    if (varRows.length > 0) {
      page.variables = varRows.map(recordToVariable);
      rememberVariables(page.id, varRows, false);
      externalizedPages.add(page.id);
    } else if (page.variables?.length && canMigrate) {
      const { upserts } = buildVariableUpserts(page.variables, 'page', new Set());
      if (upserts.length > 0) {
        const saved = await studioVariableHttp.batchSave({
          projectId,
          pageId: page.id,
          upserts,
          deleteIds: []
        });
        applyVariableUpsertResult(saved, {
          list: page.variables,
          assign: next => {
            if (next?.length) page.variables = next;
            else delete page.variables;
          }
        });
        rememberVariables(page.id, saved, false);
        externalizedPages.add(page.id);
        migratedPage = true;
      }
    } else {
      rememberVariables(page.id, [], false);
    }
    return migratedPage;
  }

  /**
   * 水合单页的事件与变量
   *
   * 可迁移会话保持「先事件后变量」的原顺序：事件迁出失败时就不该继续搬变量，
   * 半迁移只会让下次打开更难判断。只读会话两条都是纯 GET、写的是 page 上的不同字段
   * （events / variables），互不依赖，并行把 2 个 RTT 压成 1 个 —— 预览首屏的主要耗时之一。
   */
  /**
   * 同一页的在途水合。20261214-chenweihua（优化清单 A3 / P0-7）
   *
   * 实测首屏里同一 pageId 的 `event` 与 `variable/page` 各重复发过一次：hydrateDocument（首页）
   * 与 ensurePageHydrated / discardPageChanges 的回填互不知情，各自发起一遍 GET。
   * 这里按 pageId 复用同一个 Promise —— 重复调用拿到的是同一份结果，请求数归零。
   * 注意只覆盖「读」：flushPage 是写通道，绝不能被去重吃掉。
   */
  const pageHydrateFlight = new Map<string, Promise<boolean>>();

  async function hydratePage(page: StudioPage, projectId: string): Promise<boolean> {
    const flying = pageHydrateFlight.get(page.id);
    if (flying) return flying;
    const task = (async () => {
      if (canMigrate) {
        const eventMigrated = await hydratePageEvents(page, projectId);
        const variableMigrated = await hydratePageVariables(page, projectId);
        return eventMigrated || variableMigrated;
      }
      const [eventMigrated, variableMigrated] = await Promise.all([
        hydratePageEvents(page, projectId),
        hydratePageVariables(page, projectId)
      ]);
      return eventMigrated || variableMigrated;
    })();
    pageHydrateFlight.set(page.id, task);
    try {
      return await task;
    } finally {
      pageHydrateFlight.delete(page.id);
    }
  }

  /**
   * 拉取项目级全局变量
   * @returns 是否发生过迁出（供 notice）
   */
  async function hydrateGlobalVariables(doc: StudioDocument): Promise<boolean> {
    const projectId = doc.id;
    let migrated = false;
    const globalRows = await studioVariableHttp.listGlobal(projectId);
    if (globalRows.length > 0) {
      doc.variables = globalRows.map(recordToVariable);
      rememberVariables(projectId, globalRows, true);
    } else if (doc.variables?.length && canMigrate) {
      const { upserts } = buildVariableUpserts(doc.variables, 'global', new Set());
      if (upserts.length > 0) {
        const saved = await studioVariableHttp.batchSave({ projectId, upserts, deleteIds: [] });
        applyVariableUpsertResult(saved, {
          list: doc.variables,
          assign: next => {
            if (next?.length) doc.variables = next;
            else delete doc.variables;
          }
        });
        rememberVariables(projectId, saved, true);
        migrated = true;
      }
    } else {
      rememberVariables(projectId, [], true);
    }
    return migrated;
  }

  /**
   * 载入后：全局变量 + 仅当前页事件/变量水合；其余页切到时再水合。
   * @returns 是否发生过迁出（供 notice）
   * 20260929-chenweihua（Q1 画布加载性能优化）：
   * 原实现对所有页壳串行/并行请求独立表，20+ 页 = 40+ 个网络请求，loading
   * 骨架屏等全部完成后才消失。改为只水合 currentPage（首页），首屏只发 2 个
   * 页面级请求（事件+变量），其余页切到时由 ensurePageHydrated 按需补充。
   *
   * 20261027：全局变量（项目级）与页面级水合写的是不同实体，彼此不依赖，
   * 并行拉取 —— 原来「全局 → 页面事件 → 页面变量」是 3 个串行 RTT，
   * 预览首屏实测约 600ms 全耗在这条链上。
   */
  async function hydrateDocument(doc: StudioDocument): Promise<boolean> {
    const projectId = doc.id;
    // A2 开关打开时先试项目级批量（一次请求覆盖全项目页）；返回 null 说明批量不可用，
    // 原样回落下面的按页路径。20261214-chenweihua
    const batchMigrated = await hydrateFromProjectBatch(doc);
    if (batchMigrated !== null) return batchMigrated;
    // 只水合当前页（首页），其余页切到时由 ensurePageHydrated 触发 hydratePage
    const currentPage = doc.pages.find(p => p.id === doc.currentPageId);
    const [globalMigrated, pageMigrated] = await Promise.all([
      hydrateGlobalVariables(doc),
      currentPage ? hydratePage(currentPage, projectId) : Promise.resolve(false)
    ]);
    return globalMigrated || pageMigrated;
  }

  /** 保存单页事件 + 页面变量 */
  async function flushPage(projectId: string, page: StudioPage): Promise<void> {
    const eventBatch = buildEventUpserts(projectId, page.id, page);
    if (eventBatch.upserts.length > 0 || eventBatch.deleteIds.length > 0) {
      const saved = await studioEventHttp.batchSave({
        projectId,
        pageId: page.id,
        upserts: eventBatch.upserts,
        deleteIds: eventBatch.deleteIds
      });
      applyUpsertResult(saved, page);
      rememberEventsAfterFlush(page.id, page, saved, eventBatch.deleteIds);
    }

    const prevVars = persistedVarsByPage.get(page.id) ?? new Set<string>();
    const varBatch = buildVariableUpserts(page.variables, 'page', prevVars);
    if (varBatch.upserts.length > 0 || varBatch.deleteIds.length > 0) {
      const saved = await studioVariableHttp.batchSave({
        projectId,
        pageId: page.id,
        upserts: varBatch.upserts,
        deleteIds: varBatch.deleteIds
      });
      applyVariableUpsertResult(saved, {
        list: page.variables,
        assign: next => {
          if (next?.length) page.variables = next;
          else delete page.variables;
        }
      });
      rememberVariablesAfterFlush(page.id, page.variables, 'page', saved, varBatch.deleteIds, false);
    }
  }

  /** 保存全局变量 */
  async function flushGlobals(projectId: string, vars: VariableDef[] | undefined): Promise<VariableDef[] | undefined> {
    const varBatch = buildVariableUpserts(vars, 'global', persistedGlobalVars);
    if (varBatch.upserts.length === 0 && varBatch.deleteIds.length === 0) {
      return vars;
    }
    const saved = await studioVariableHttp.batchSave({
      projectId,
      upserts: varBatch.upserts,
      deleteIds: varBatch.deleteIds
    });
    let next = vars;
    applyVariableUpsertResult(saved, {
      list: vars,
      assign: v => {
        next = v;
      }
    });
    rememberVariablesAfterFlush(projectId, next, 'global', saved, varBatch.deleteIds, true);
    return next?.length ? next : undefined;
  }

  function shouldOmitPageRuntime(pageId: string): boolean {
    return externalizedPages.has(pageId);
  }

  function shouldOmitGlobalRuntime(): boolean {
    return globalExternalized;
  }

  function reset() {
    eventRevision.clear();
    variableRevision.clear();
    persistedEventsByPage.clear();
    persistedVarsByPage.clear();
    persistedGlobalVars = new Set();
    externalizedPages.clear();
    globalExternalized = false;
    eventFingerprint.clear();
    variableFingerprint.clear();
    pageHydrateFlight.clear();
  }

  return {
    hydrateDocument,
    hydratePage,
    flushPage,
    flushGlobals,
    shouldOmitPageRuntime,
    shouldOmitGlobalRuntime,
    reset
  };
}

export type EventPersistSession = ReturnType<typeof createEventPersistSession>;
