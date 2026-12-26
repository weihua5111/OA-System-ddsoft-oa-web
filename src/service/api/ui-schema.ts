/**
 * 后端契约层 UI Schema 接口。20261224：真实签名来自后端 UiSchemaController（@RequestMapping("/ui-schema")）
 * 与 UiSchemaActionService；鉴权权限点为 system:config:list（读）/ system:config:edit（写）。
 * 所有写入型接口成功返回持久化视图 UiSchemaView。
 */
import { request } from '@/service/request';
import type {
  UiSchemaAcl,
  UiSchemaGenerateResult,
  UiSchemaNode,
  UiSchemaRevokeResult,
  UiSchemaShareResult,
  UiSchemaSharedResult,
  UiSchemaValidateResult,
  UiSchemaView
} from '@/types/api/ui-schema';

interface CallOptions {
  params?: Record<string, unknown>;
  data?: unknown;
  /** 跳过请求层全局错误 toast，由页面自己展示统一中文文案（避免同一失败弹两条提示） */
  skipGlobalError?: boolean;
}

async function call<T>(method: 'get' | 'post' | 'put', url: string, options: CallOptions = {}): Promise<T> {
  const res = await request<T>({
    url,
    method,
    params: options.params,
    data: options.data,
    skipGlobalError: options.skipGlobalError
  });
  if (res.error) {
    throw new Error(res.error.message || '请求失败');
  }
  return res.data as T;
}

const get = <T>(url: string, params?: Record<string, unknown>) => call<T>('get', url, { params });
const post = <T>(url: string, data?: unknown) => call<T>('post', url, { data });
const put = <T>(url: string, data?: unknown) => call<T>('put', url, { data });

/** POST /ui-schema/validate：请求体就是待校验的 schema 对象本身 */
export const validateUiSchema = (schema: Record<string, unknown>) =>
  post<UiSchemaValidateResult>('/ui-schema/validate', schema);

/** POST /ui-schema/generate：按意图生成受白名单约束的 UI Schema */
export const generateUiSchema = (data: { intent: string; taskType?: string }) =>
  post<UiSchemaGenerateResult>('/ui-schema/generate', data);

/** POST /ui-schema/views：保存视图（可选 publish=true 直接发布） */
export const saveUiSchemaView = (data: { name: string; schema: Record<string, unknown>; publish?: boolean }) =>
  post<UiSchemaView>('/ui-schema/views', data);

/** PUT /ui-schema/views/{id}：更新视图并递增版本（旧分享与固定引用失效） */
export const updateUiSchemaView = (id: string | number, data: { schema: Record<string, unknown>; publish?: boolean }) =>
  put<UiSchemaView>(`/ui-schema/views/${id}`, data);

/** POST /ui-schema/views/{id}/pin：固定已发布且未失效的视图 */
export const pinUiSchemaView = (id: string | number) => post<UiSchemaView>(`/ui-schema/views/${id}/pin`);

/** POST /ui-schema/views/{id}/share：创建安全分享链接，返回 shareToken / shareUrl */
export const shareUiSchemaView = (id: string | number, data: { acl?: UiSchemaAcl; expiresAt?: string | null } = {}) =>
  post<UiSchemaShareResult>(`/ui-schema/views/${id}/share`, data);

/** POST /ui-schema/views/{id}/revoke：撤销分享 */
export const revokeUiSchemaShare = (id: string | number) => post<UiSchemaRevokeResult>(`/ui-schema/views/${id}/revoke`);

/**
 * GET /ui-schema/shared/{token}：解析分享令牌（租户 + ACL + 过期校验在后端）。
 * 20261226：skipGlobalError —— 失败（如 UI_SHARE_NOT_FOUND）由页面 onResolveShared 统一用
 * errText 映射为中文只弹一条提示；否则请求层全局 toast（原始 [CODE]）与页面 toast（英文占位）
 * 会同时出现。
 */
export const fetchSharedUiSchema = (token: string) =>
  call<UiSchemaSharedResult>('get', `/ui-schema/shared/${encodeURIComponent(token)}`, { skipGlobalError: true });

/** GET /ui-schema/views：当前租户最近 100 条视图 */
export const fetchUiSchemaViews = () => get<UiSchemaView[]>('/ui-schema/views');

/** 供本地渲染器复用的节点类型出口 */
export type { UiSchemaNode };
