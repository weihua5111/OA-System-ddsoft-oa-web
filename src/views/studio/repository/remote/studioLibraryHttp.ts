/**
 * 组件 / 组件集 / Token 的 HTTP 客户端（文档 08 §7.2 / M10 三期）。
 * 编辑器主路径仍走项目 libraryJson；本模块供独立库面板与日后团队库。
 * 20260919-chenweihua
 */

import { request } from '@/service/request';
import { asCreatedId } from './asCreatedId';
import type { Flag } from '../types';

/** 扁平请求结果：拦截器已把 R<T> 解包 */
type FlatResult<T> = Promise<{ data: T | null; error: unknown }>;

const BASE = '/studio';
const WRITE_HEADERS = { repeatSubmit: false, 'Cache-Control': 'no-cache' } as const;

async function unwrap<T>(result: FlatResult<T>): Promise<T> {
  const { data, error } = await result;
  if (error) throw error;
  return data as T;
}

async function invoke(result: FlatResult<unknown>): Promise<void> {
  const { error } = await result;
  if (error) throw error;
}

/** 后端组件定义行 */
export interface StudioComponentRecord {
  id: string;
  projectId: string;
  setId: string | null;
  componentName: string;
  mainNodeId: string;
  variantValues: string | null;
  propDefs: string | null;
  description: string | null;
}

/** 后端组件集行 */
export interface StudioComponentSetRecord {
  id: string;
  projectId: string;
  setName: string;
  variantAxes: string;
  layout: string | null;
}

/** 后端变量集合行 */
export interface StudioTokenCollectionRecord {
  id: string;
  projectId: string;
  collectionName: string;
  modes: string;
  tokens: string;
  isReadonly: Flag;
}

function asId(value: unknown): string {
  return value === undefined || value === null ? '' : String(value);
}

function normalizeComponent(raw: unknown): StudioComponentRecord {
  const row = raw as Record<string, unknown>;
  return {
    id: asId(row.id),
    projectId: asId(row.projectId),
    setId: row.setId === undefined || row.setId === null || row.setId === '' ? null : String(row.setId),
    componentName: String(row.componentName ?? ''),
    mainNodeId: String(row.mainNodeId ?? ''),
    variantValues: (row.variantValues as string | null) ?? null,
    propDefs: (row.propDefs as string | null) ?? null,
    description: (row.description as string | null) ?? null
  };
}

function normalizeSet(raw: unknown): StudioComponentSetRecord {
  const row = raw as Record<string, unknown>;
  return {
    id: asId(row.id),
    projectId: asId(row.projectId),
    setName: String(row.setName ?? ''),
    variantAxes: String(row.variantAxes ?? '{}'),
    layout: (row.layout as string | null) ?? null
  };
}

function normalizeToken(raw: unknown): StudioTokenCollectionRecord {
  const row = raw as Record<string, unknown>;
  return {
    id: asId(row.id),
    projectId: asId(row.projectId),
    collectionName: String(row.collectionName ?? ''),
    modes: String(row.modes ?? '[]'),
    tokens: String(row.tokens ?? '[]'),
    isReadonly: (row.isReadonly === '1' ? '1' : '0') as Flag
  };
}

function normalizeList<T>(raw: unknown, map: (item: unknown) => T): T[] {
  return Array.isArray(raw) ? raw.map(map) : [];
}

export const studioComponentHttp = {
  async list(projectId: string): Promise<StudioComponentRecord[]> {
    const raw = await unwrap<unknown>(
      request({ url: `${BASE}/component/list/${encodeURIComponent(projectId)}`, method: 'get' })
    );
    return normalizeList(raw, normalizeComponent);
  },

  async create(
    data: Partial<StudioComponentRecord> & { projectId: string; componentName: string; mainNodeId: string }
  ): Promise<string> {
    const id = await unwrap<unknown>(
      request({ url: `${BASE}/component`, method: 'post', headers: WRITE_HEADERS, data })
    );
    return asCreatedId(id);
  },

  async update(data: Partial<StudioComponentRecord> & { id: string }): Promise<void> {
    await invoke(request({ url: `${BASE}/component`, method: 'put', headers: WRITE_HEADERS, data }));
  },

  async remove(ids: string[]): Promise<void> {
    await invoke(
      request({
        url: `${BASE}/component/${ids.map(encodeURIComponent).join(',')}`,
        method: 'delete',
        headers: WRITE_HEADERS
      })
    );
  },

  async listSets(projectId: string): Promise<StudioComponentSetRecord[]> {
    const raw = await unwrap<unknown>(
      request({ url: `${BASE}/component/set/list/${encodeURIComponent(projectId)}`, method: 'get' })
    );
    return normalizeList(raw, normalizeSet);
  },

  async createSet(
    data: Partial<StudioComponentSetRecord> & { projectId: string; setName: string; variantAxes: string }
  ): Promise<string> {
    const id = await unwrap<unknown>(
      request({ url: `${BASE}/component/set`, method: 'post', headers: WRITE_HEADERS, data })
    );
    return asCreatedId(id);
  },

  async updateSet(data: Partial<StudioComponentSetRecord> & { id: string }): Promise<void> {
    await invoke(request({ url: `${BASE}/component/set`, method: 'put', headers: WRITE_HEADERS, data }));
  },

  async removeSets(ids: string[]): Promise<void> {
    await invoke(
      request({
        url: `${BASE}/component/set/${ids.map(encodeURIComponent).join(',')}`,
        method: 'delete',
        headers: WRITE_HEADERS
      })
    );
  }
};

export const studioTokenHttp = {
  async list(projectId: string): Promise<StudioTokenCollectionRecord[]> {
    const raw = await unwrap<unknown>(
      request({ url: `${BASE}/token/list/${encodeURIComponent(projectId)}`, method: 'get' })
    );
    return normalizeList(raw, normalizeToken);
  },

  async create(
    data: Partial<StudioTokenCollectionRecord> & {
      projectId: string;
      collectionName: string;
      modes: string;
      tokens: string;
    }
  ): Promise<string> {
    const id = await unwrap<unknown>(request({ url: `${BASE}/token`, method: 'post', headers: WRITE_HEADERS, data }));
    return asCreatedId(id);
  },

  async update(data: Partial<StudioTokenCollectionRecord> & { id: string }): Promise<void> {
    await invoke(request({ url: `${BASE}/token`, method: 'put', headers: WRITE_HEADERS, data }));
  },

  async remove(ids: string[]): Promise<void> {
    await invoke(
      request({
        url: `${BASE}/token/${ids.map(encodeURIComponent).join(',')}`,
        method: 'delete',
        headers: WRITE_HEADERS
      })
    );
  }
};
