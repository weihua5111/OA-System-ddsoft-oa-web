/**
 * 组件 / 组件集 / Token 的 HTTP 客户端（文档 08 §7.2 / M10 三期）。
 * 编辑器主路径仍走项目 libraryJson；本模块供独立库面板与日后团队库。
 * 20260919-chenweihua
 *
 *  现状（20261006-chenweihua 审计）：本模块零调用点 ——
 * 组件库 / 组件集 / Token 实际只经 `studio_project.library_json` 读写
 * （见 stores/document.ts 的 librarySnapshot / exportLibraryJson）。
 * 后端 `studio_component`、`studio_token_collection` 两张表与对应 Controller 也因此在空转。
 *
 * 因此：不要在没有统一写入方之前接入本模块。一旦 libraryJson 与这两张表同时被写，
 * 同一份组件库会有两个真相源，且彼此不会自动收敛 —— 这正是「改了组件库刷新后不见了」
 * 这类问题的温床。要接入请先把 libraryJson 的这几个字段下线，或改成从表派生。
 */

import { request } from '@/service/request';
import type { Flag } from '../types';
import { asCreatedId } from './asCreatedId';
import { studioWriteHeaders } from './studioWriteHeaders';

/** 扁平请求结果：拦截器已把 R<T> 解包 */
type FlatResult<T> = Promise<{ data: T | null; error: unknown }>;

const BASE = '/studio';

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
      request({ url: `${BASE}/component`, method: 'post', headers: studioWriteHeaders(), data })
    );
    return asCreatedId(id);
  },

  async update(data: Partial<StudioComponentRecord> & { id: string }): Promise<void> {
    await invoke(request({ url: `${BASE}/component`, method: 'put', headers: studioWriteHeaders(), data }));
  },

  async remove(ids: string[]): Promise<void> {
    await invoke(
      request({
        url: `${BASE}/component/${ids.map(encodeURIComponent).join(',')}`,
        method: 'delete',
        headers: studioWriteHeaders()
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
      request({ url: `${BASE}/component/set`, method: 'post', headers: studioWriteHeaders(), data })
    );
    return asCreatedId(id);
  },

  async updateSet(data: Partial<StudioComponentSetRecord> & { id: string }): Promise<void> {
    await invoke(request({ url: `${BASE}/component/set`, method: 'put', headers: studioWriteHeaders(), data }));
  },

  async removeSets(ids: string[]): Promise<void> {
    await invoke(
      request({
        url: `${BASE}/component/set/${ids.map(encodeURIComponent).join(',')}`,
        method: 'delete',
        headers: studioWriteHeaders()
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
    const id = await unwrap<unknown>(
      request({ url: `${BASE}/token`, method: 'post', headers: studioWriteHeaders(), data })
    );
    return asCreatedId(id);
  },

  async update(data: Partial<StudioTokenCollectionRecord> & { id: string }): Promise<void> {
    await invoke(request({ url: `${BASE}/token`, method: 'put', headers: studioWriteHeaders(), data }));
  },

  async remove(ids: string[]): Promise<void> {
    await invoke(
      request({
        url: `${BASE}/token/${ids.map(encodeURIComponent).join(',')}`,
        method: 'delete',
        headers: studioWriteHeaders()
      })
    );
  }
};
