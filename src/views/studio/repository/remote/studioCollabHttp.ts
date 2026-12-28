/**
 * 素材与评论的 HTTP 客户端（文档 08 §7.4.1 G2 / G3 / G4）。
 * 20260919-chenweihua
 */

import { request } from '@/service/request';
import { asCreatedId } from './asCreatedId';
import { studioWriteHeaders } from './studioWriteHeaders';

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

function asId(value: unknown): string {
  return value === undefined || value === null ? '' : String(value);
}

function normalizeList<T>(raw: unknown, map: (item: unknown) => T): T[] {
  return Array.isArray(raw) ? raw.map(map) : [];
}

/** 后端素材登记行 */
export interface StudioAssetRecord {
  id: string;
  projectId: string;
  assetName: string;
  assetType: string;
  fileUrl: string;
  fileSize: number | null;
  mimeType: string | null;
  width: number | null;
  height: number | null;
}

function toNum(value: unknown): number | null {
  if (value === undefined || value === null || value === '') return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

function normalizeAsset(raw: unknown): StudioAssetRecord {
  const row = raw as Record<string, unknown>;
  return {
    id: asId(row.id),
    projectId: asId(row.projectId),
    assetName: String(row.assetName ?? ''),
    assetType: String(row.assetType ?? 'image'),
    fileUrl: String(row.fileUrl ?? ''),
    fileSize: toNum(row.fileSize),
    mimeType: row.mimeType == null ? null : String(row.mimeType),
    width: toNum(row.width),
    height: toNum(row.height)
  };
}

export const studioAssetHttp = {
  async list(projectId: string, assetType?: string): Promise<StudioAssetRecord[]> {
    const raw = await unwrap<unknown>(
      request({
        url: `${BASE}/asset/list/${encodeURIComponent(projectId)}`,
        method: 'get',
        params: assetType ? { assetType } : undefined
      })
    );
    return normalizeList(raw, normalizeAsset);
  },

  async create(data: {
    projectId: string;
    assetName: string;
    fileUrl: string;
    assetType?: string;
    fileSize?: number;
    mimeType?: string;
    width?: number;
    height?: number;
  }): Promise<string> {
    const id = await unwrap<unknown>(
      request({ url: `${BASE}/asset`, method: 'post', headers: studioWriteHeaders(), data })
    );
    return asCreatedId(id);
  },

  async remove(ids: string[]): Promise<void> {
    await invoke(
      request({
        url: `${BASE}/asset/${ids.map(encodeURIComponent).join(',')}`,
        method: 'delete',
        headers: studioWriteHeaders()
      })
    );
  }
};

export const studioCommentHttp = {
  async remove(ids: string[]): Promise<void> {
    await invoke(
      request({
        url: `${BASE}/comment/${ids.map(encodeURIComponent).join(',')}`,
        method: 'delete',
        headers: studioWriteHeaders()
      })
    );
  }
};
