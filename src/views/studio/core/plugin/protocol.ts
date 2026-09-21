/**
 * 插件清单与 RPC 消息校验（文档 07 §5 / M11）。
 * 纯函数，不碰 DOM。20260919-chenweihua
 */

export const PLUGIN_API_VERSION = '1';
export const PLUGIN_MAX_CALLS = 10000;
export const PLUGIN_MAX_BYTES = 4 * 1024 * 1024;
export const PLUGIN_MAX_PAGE_NODES = 5000;

export type PluginPermission = 'read' | 'write';

export interface PluginManifest {
  id: string;
  name: string;
  version: string;
  apiVersion: string;
  main: string;
  ui?: string;
  permissions: PluginPermission[];
  network: string[];
}

export type PluginRequest = { kind: 'req'; id: number; method: string; params: unknown };
export type PluginResponse =
  { kind: 'res'; id: number; ok: true; result: unknown } | { kind: 'res'; id: number; ok: false; error: string };
export type PluginCrash = { kind: 'crash'; message: string };

const READ_METHODS = new Set(['getSelection', 'getNodeById', 'getPageNodes', 'getDocumentMeta']);
const WRITE_METHODS = new Set(['createNode', 'updateNode', 'deleteNode', 'setSelection']);
const OPEN_METHODS = new Set(['notify', 'commit']);

const ID_RE = /^[a-z0-9-]+(\.[a-z0-9-]+)+$/;
const VER_RE = /^\d+\.\d+\.\d+$/;
const FILE_RE = /^[a-zA-Z0-9._-]+$/;

export function methodPermission(method: string): PluginPermission | 'open' | null {
  if (READ_METHODS.has(method)) return 'read';
  if (WRITE_METHODS.has(method)) return 'write';
  if (OPEN_METHODS.has(method)) return 'open';
  return null;
}

export function payloadBytes(value: unknown): number {
  try {
    return new TextEncoder().encode(JSON.stringify(value)).length;
  } catch {
    return Number.POSITIVE_INFINITY;
  }
}

export function payloadTooLarge(value: unknown, max = PLUGIN_MAX_BYTES): boolean {
  return payloadBytes(value) > max;
}

/** 校验失败返回原因，成功返回清单。网络白名单本期不开放。 */
export function parseManifest(raw: unknown): { ok: true; manifest: PluginManifest } | { ok: false; error: string } {
  if (!raw || typeof raw !== 'object') return { ok: false, error: '清单不是对象' };
  const row = raw as Record<string, unknown>;
  const id = typeof row.id === 'string' ? row.id.trim() : '';
  if (!ID_RE.test(id)) return { ok: false, error: '插件 id 必须是反向域名' };
  const name = typeof row.name === 'string' ? row.name.trim() : '';
  if (!name || name.length > 80) return { ok: false, error: '插件名称无效' };
  const version = typeof row.version === 'string' ? row.version.trim() : '';
  if (!VER_RE.test(version)) return { ok: false, error: '版本号必须是 x.y.z' };
  if (row.apiVersion !== PLUGIN_API_VERSION) return { ok: false, error: `API 版本必须是 ${PLUGIN_API_VERSION}` };
  const main = typeof row.main === 'string' ? row.main.trim() : '';
  if (!FILE_RE.test(main)) return { ok: false, error: 'main 只能是当前目录文件名' };
  let ui: string | undefined;
  if (row.ui !== undefined && row.ui !== null && row.ui !== '') {
    if (typeof row.ui !== 'string' || !FILE_RE.test(row.ui)) return { ok: false, error: 'ui 只能是当前目录文件名' };
    ui = row.ui;
  }
  if (!Array.isArray(row.permissions)) return { ok: false, error: 'permissions 必须是数组' };
  const permissions: PluginPermission[] = [];
  for (const item of row.permissions) {
    if (item !== 'read' && item !== 'write') return { ok: false, error: '权限只能是 read / write' };
    if (!permissions.includes(item)) permissions.push(item);
  }
  if (!Array.isArray(row.network)) return { ok: false, error: 'network 必须是数组' };
  if (row.network.length > 0) return { ok: false, error: '本期不开放网络权限' };
  return {
    ok: true,
    manifest: { id, name, version, apiVersion: PLUGIN_API_VERSION, main, ui, permissions, network: [] }
  };
}

export function parseRequest(raw: unknown): PluginRequest | null {
  if (!raw || typeof raw !== 'object') return null;
  const row = raw as Record<string, unknown>;
  if (row.kind !== 'req') return null;
  if (typeof row.id !== 'number' || !Number.isInteger(row.id) || row.id <= 0) return null;
  if (typeof row.method !== 'string' || row.method.length === 0 || row.method.length > 64) return null;
  if (row.method.startsWith('__')) return null;
  return { kind: 'req', id: row.id, method: row.method, params: row.params };
}

export function parseCrash(raw: unknown): PluginCrash | null {
  if (!raw || typeof raw !== 'object') return null;
  const row = raw as Record<string, unknown>;
  if (row.kind !== 'crash') return null;
  const message = typeof row.message === 'string' ? row.message.slice(0, 200) : '插件异常';
  return { kind: 'crash', message };
}
