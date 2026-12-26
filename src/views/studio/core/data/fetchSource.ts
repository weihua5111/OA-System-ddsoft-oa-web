/**
 * 预览侧数据源请求 / URL 校验（P2-T33-01）。
 * 仅允许 http(s)；编辑器不得调用。
 * 20260923-chenweihua
 */

import type { DataSource } from '../../types/datasource';
import { evalDataExpression } from './expression';

export function isSafeHttpUrl(url: string): boolean {
  try {
    const u = new URL(url);
    return u.protocol === 'http:' || u.protocol === 'https:';
  } catch {
    return false;
  }
}

/**
 * 拉取数据源。static 直接返回；http 发真实请求（仅预览）。
 * transform 对响应根求值。20260923-chenweihua
 */
export async function fetchDataSource(source: DataSource): Promise<unknown> {
  if (source.type === 'static') {
    return source.staticData !== undefined ? source.staticData : source.mock;
  }
  const url = (source.url ?? '').trim();
  if (!url || !isSafeHttpUrl(url)) {
    throw new Error('数据源 URL 非法（仅允许 http/https）');
  }
  // 数据源联合类型未列 HEAD，但后端/历史配置可能传入；放宽为 string 以保留 HEAD 分支的运行时处理
  const method: string = source.method ?? 'GET';
  const init: RequestInit = {
    method,
    headers: source.headers ? { ...source.headers } : undefined
  };
  if (method !== 'GET' && method !== 'HEAD' && source.body !== undefined) {
    init.body = typeof source.body === 'string' ? source.body : JSON.stringify(source.body);
    if (!init.headers) init.headers = {};
    const h = init.headers as Record<string, string>;
    if (!h['Content-Type'] && !h['content-type']) h['Content-Type'] = 'application/json';
  }
  const res = await fetch(url, init);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const ct = res.headers.get('content-type') ?? '';
  const payload = ct.includes('json') ? await res.json() : await res.text();
  if (!source.transform?.trim()) return payload;
  const r = evalDataExpression(source.transform, { data: payload, res: payload });
  return r.ok ? r.value : payload;
}
