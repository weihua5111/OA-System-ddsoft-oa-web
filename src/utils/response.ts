/**
 * 20260809-统一响应解包工具
 *
 * 后端升级为 R<T> 包装后，请求拦截器（src/service/request/index.ts）会按以下规则自动解包：
 *   1. 服务端返回 { code, msg, data: { total, data: [...] } } (R 分页)
 *      → transform 返回 { total, data: [...] } (内层 data)
 *   2. 服务端返回 { code, msg, data: { ... } } (R 普通)
 *      → transform 返回内层 data
 *   3. 服务端返回 { code, msg, data: null } (R 写操作无返回体)
 *      → transform 返回整个 R 对象（含 code/msg）
 *   4. 服务端返回 { code, msg, rows: [...] } (R 列表)
 *      → transform 返回整个 R 对象
 *
 * 旧前端代码常见错误模式：
 *   if (response.code === '0' && response.success) { ... }
 *   ↑ 错误：拦截器已解包，response.code 可能是 undefined；response.data 已经是内层
 *
 * 正确模式：使用本工具
 *   if (isOk(response)) { ... }
 *   const list = extractList(response);  // 总是返回数组
 *   const total = extractTotal(response);  // 兜底为 list.length
 *   const payload = extractPayload(response);  // 拿到内层 data
 */

/**
 * 判断后端响应是否成功
 * 兼容所有形态：拦截器解包前后、未解包、code 缺失
 * 成功码：0 / '0' / 200 / '200'，或 code 缺失（默认成功）
 */
export function isOk(response: any): boolean {
  if (response == null) return false;
  // 明显失败
  if (response.code === undefined || response.code === null) {
    // 拦截器已解包成纯数据，认为是成功
    return true;
  }
  const code = String(response.code);
  return code === '0' || code === '200';
}

/**
 * 提取后端实际数据载荷（拦截器解包后的内层 data）
 *
 * 后端响应可能形态：
 *   { total: 10, data: [...] }                            → 提取 { total, data }
 *   { ... }                                               → 提取自身
 *   { code, msg, data: { ... } }                          → 提取 data
 *   { code, msg, data: null }                             → 提取自身
 *   { code, msg, rows: [...] }                            → 提取自身
 *   [...]                                                 → 提取自身
 */
export function extractPayload(response: any): any {
  if (response == null) return null;
  // 数组本身就是数据
  if (Array.isArray(response)) return response;
  // 拦截器已解包成 { total, data, rows, list, ... } 结构
  if (response.data !== undefined && response.code === undefined) {
    return response;
  }
  // 拦截器未解包：R<T> 形态
  if (response.code !== undefined && response.data !== undefined) {
    return response.data;
  }
  // 兜底
  return response;
}

/**
 * 提取列表数据（兼容多种字段名）
 *
 *  - response.data.data / response.data.rows / response.data.list
 *  - response.data（数组）
 *  - response（数组）
 */
export function extractList(response: any): any[] {
  const payload = extractPayload(response);
  if (Array.isArray(payload)) return payload;
  if (Array.isArray(payload?.data)) return payload.data;
  if (Array.isArray(payload?.rows)) return payload.rows;
  if (Array.isArray(payload?.list)) return payload.list;
  if (Array.isArray(payload?.records)) return payload.records;
  if (Array.isArray(payload?.items)) return payload.items;
  return [];
}

/**
 * 提取 total 字段
 */
export function extractTotal(response: any): number {
  const payload = extractPayload(response);
  return Number(
    payload?.total ?? payload?.totalCount ?? response?.totalCount ?? extractList(response).length
  ) || 0;
}

/**
 * 提取单个对象（取内层 data）
 */
export function extractItem<T = any>(response: any): T | null {
  const payload = extractPayload(response);
  if (payload == null) return null;
  if (Array.isArray(payload)) return (payload[0] ?? null) as T | null;
  return payload as T;
}

/**
 * 一次性提取所有（最常用）
 */
export function unwrapResponse<T = any>(response: any): {
  ok: boolean;
  payload: T | null;
  list: any[];
  total: number;
  raw: any;
} {
  return {
    ok: isOk(response),
    payload: extractPayload(response) as T | null,
    list: extractList(response),
    total: extractTotal(response),
    raw: response
  };
}
