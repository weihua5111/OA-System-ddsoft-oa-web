/**
 * Studio 事件 / 变量 HTTP 客户端（文档 34 §11.4 / E10）
 *
 * 20260923-chenweihua
 */

import { request } from '@/service/request';

type FlatResult<T> = Promise<{ data: T | null; error: unknown }>;

const BASE = '/studio';
const WRITE_HEADERS = { repeatSubmit: false, 'Cache-Control': 'no-cache' } as const;

async function unwrap<T>(result: FlatResult<T>): Promise<T> {
  const { data, error } = await result;
  if (error) throw error;
  return data as T;
}

function asId(value: unknown): string {
  return value === undefined || value === null ? '' : String(value);
}

function toNum(value: unknown, fallback = 0): number {
  if (typeof value === 'number') return Number.isFinite(value) ? value : fallback;
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}

function normalizeList<T>(raw: unknown, map: (item: unknown) => T): T[] {
  return Array.isArray(raw) ? raw.map(map) : [];
}

/** 后端事件行 */
export interface StudioEventRecord {
  id: string;
  projectId: string;
  pageId: string;
  nodeId: string;
  scope: 'page' | 'component';
  trigger: string;
  triggerParam: string | null;
  actions: string | null;
  sortNo: number;
  enabled: string;
  revision: number;
  tempId?: string | null;
}

/** 后端变量行 */
export interface StudioVariableRecord {
  id: string;
  projectId: string;
  pageId: string | null;
  scope: 'global' | 'page';
  name: string;
  value: string | null;
  valueType: string;
  sortNo: number;
  revision: number;
  tempId?: string | null;
}

function normalizeEvent(raw: unknown): StudioEventRecord {
  const row = raw as Record<string, unknown>;
  const scope = row.scope === 'page' ? 'page' : 'component';
  return {
    id: asId(row.id),
    projectId: asId(row.projectId),
    pageId: asId(row.pageId),
    nodeId: asId(row.nodeId),
    scope,
    trigger: String(row.trigger ?? ''),
    triggerParam: row.triggerParam == null ? null : String(row.triggerParam),
    actions: row.actions == null ? null : String(row.actions),
    sortNo: toNum(row.sortNo),
    enabled: String(row.enabled ?? '1'),
    revision: toNum(row.revision),
    tempId: row.tempId == null || row.tempId === '' ? null : String(row.tempId)
  };
}

function normalizeVariable(raw: unknown): StudioVariableRecord {
  const row = raw as Record<string, unknown>;
  const scope = row.scope === 'page' ? 'page' : 'global';
  return {
    id: asId(row.id),
    projectId: asId(row.projectId),
    pageId: row.pageId == null || row.pageId === '' ? null : asId(row.pageId),
    scope,
    name: String(row.name ?? ''),
    value: row.value == null ? null : String(row.value),
    valueType: String(row.valueType ?? 'text'),
    sortNo: toNum(row.sortNo),
    revision: toNum(row.revision),
    tempId: row.tempId == null || row.tempId === '' ? null : String(row.tempId)
  };
}

export interface StudioEventUpsertPayload {
  id?: string;
  tempId?: string;
  nodeId?: string;
  scope: 'page' | 'component';
  trigger: string;
  triggerParam?: string | null;
  actions?: string | null;
  sortNo?: number;
  enabled?: string;
  revision?: number;
}

export interface StudioVariableUpsertPayload {
  id?: string;
  tempId?: string;
  scope: 'global' | 'page';
  name: string;
  value?: string | null;
  valueType: string;
  sortNo?: number;
  revision?: number;
}

export const studioEventHttp = {
  async listByPage(pageId: string): Promise<StudioEventRecord[]> {
    const raw = await unwrap<unknown>(
      request({
        url: `${BASE}/event/${encodeURIComponent(pageId)}`,
        method: 'get'
      })
    );
    return normalizeList(raw, normalizeEvent);
  },

  /**
   * 项目级批量：一次取回全项目事件（优化清单 A2）。
   *
   * 后端就绪前不要调用它 —— 唯一调用点在 repository/remote/studioDocumentLoad.ts 的
   * loadProjectSideTables()，那里由 DOCUMENT_LOAD_FLAGS.projectBatchSideTables 把关。
   * TODO(A2)：确认服务端路径与返回结构（含 pageId / scope / nodeId），不一致只改这一处。
   */
  async listByProject(projectId: string): Promise<StudioEventRecord[]> {
    const raw = await unwrap<unknown>(
      request({
        url: `${BASE}/event/project/${encodeURIComponent(projectId)}`,
        method: 'get'
      })
    );
    return normalizeList(raw, normalizeEvent);
  },

  async batchSave(data: {
    projectId: string;
    pageId: string;
    upserts: StudioEventUpsertPayload[];
    deleteIds: string[];
  }): Promise<StudioEventRecord[]> {
    const raw = await unwrap<unknown>(
      request({
        url: `${BASE}/event`,
        method: 'put',
        headers: WRITE_HEADERS,
        data
      })
    );
    return normalizeList(raw, normalizeEvent);
  }
};

export const studioVariableHttp = {
  async listGlobal(projectId: string): Promise<StudioVariableRecord[]> {
    const raw = await unwrap<unknown>(
      request({
        url: `${BASE}/variable/${encodeURIComponent(projectId)}`,
        method: 'get'
      })
    );
    return normalizeList(raw, normalizeVariable);
  },

  async listByPage(pageId: string): Promise<StudioVariableRecord[]> {
    const raw = await unwrap<unknown>(
      request({
        url: `${BASE}/variable/page/${encodeURIComponent(pageId)}`,
        method: 'get'
      })
    );
    return normalizeList(raw, normalizeVariable);
  },

  /**
   * 项目级批量：一次取回全项目变量（含 scope=global 的行，pageId 为空）。
   * 同 studioEventHttp.listByProject，只允许经 studioDocumentLoad 调用。TODO(A2)
   */
  async listByProject(projectId: string): Promise<StudioVariableRecord[]> {
    const raw = await unwrap<unknown>(
      request({
        url: `${BASE}/variable/project/${encodeURIComponent(projectId)}`,
        method: 'get'
      })
    );
    return normalizeList(raw, normalizeVariable);
  },

  async batchSave(data: {
    projectId: string;
    pageId?: string;
    upserts: StudioVariableUpsertPayload[];
    deleteIds: string[];
  }): Promise<StudioVariableRecord[]> {
    const raw = await unwrap<unknown>(
      request({
        url: `${BASE}/variable`,
        method: 'put',
        headers: WRITE_HEADERS,
        data
      })
    );
    return normalizeList(raw, normalizeVariable);
  }
};
