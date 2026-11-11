/**
 * 20261111-chenweihua：oa-office quire 表单模式接口封装。
 *
 * <p>统一前缀 `/fe/file/office/quire`，9 个接口与方案 §5 一一对应。返回值统一是
 * `R<T>` 里的 data 主体；请求层失败时抛错，由调用方决定提示口径。</p>
 *
 * <p>mock 开关：`VITE_USE_OAQ_MOCK=true` 时走 mock.ts 里的 §5.10 样例数据，
 * 让前端在 B 线接口就绪前也能联调字段列表与绑定流程；缺省关闭。</p>
 */
import { request } from '@/service/request';
import type {
  OaQuireComponentsResult,
  OaQuireFieldPermissionQuery,
  OaQuireFieldPermissionsResult,
  OaQuireMeta,
  OaQuirePublishResult,
  OaQuireSaveFieldPermissionsBody,
  OaQuireSaveValuesBody,
  OaQuireSaveValuesResult,
  OaQuireUnlockResult,
  OaQuireValuesQuery,
  OaQuireValuesResult
} from '@/types/api/office-quire';
import { MOCK_COMPONENTS, MOCK_META } from './mock';

/** mock 只在显式配置为 true 时启用，避免误把演示数据带进联调环境 */
const USE_MOCK = String(import.meta.env.VITE_USE_OAQ_MOCK ?? '') === 'true';

/** 统一前缀，fileId 是 fe_file_manager 主键 */
function baseUrl(fileId: string | number): string {
  return `/fe/file/office/quire/${encodeURIComponent(String(fileId))}`;
}

/**
 * 拆 R<T> 信封并抛错。
 *
 * <p>请求层把 HTTP/网络错误放进 error，业务码仍可能出现在 data.code 里；
 * 这里统一收敛成一条 Error，调用方只需 try/catch 一次。</p>
 */
async function unwrap<T>(promise: Promise<{ data: T | null; error: any }>): Promise<T> {
  const { data, error } = await promise;
  if (error) {
    throw error instanceof Error ? error : new Error(String(error?.message || '请求失败'));
  }
  if (data && typeof data === 'object' && 'code' in (data as any) && Number((data as any).code) !== 200) {
    throw new Error(String((data as any).msg || '请求失败'));
  }
  return data as T;
}

/** §5.1 文档元信息 */
export function getOaQuireMeta(fileId: string | number): Promise<OaQuireMeta> {
  if (USE_MOCK) return Promise.resolve({ ...MOCK_META });
  return unwrap(request.get<OaQuireMeta>(`${baseUrl(fileId)}/meta`));
}

/**
 * §5.2 文档内的内容控件列表。
 *
 * <p>skipGlobalError：设计器里读组件失败会由调用方给出更具体的中文提示
 * （比如"该文档不含表单组件"），不需要请求层再弹一次通用红 toast。</p>
 */
export function getOaQuireComponents(fileId: string | number): Promise<OaQuireComponentsResult> {
  if (USE_MOCK) {
    return Promise.resolve({
      fileId: MOCK_META.fileId,
      versionNum: MOCK_META.versionNum,
      components: MOCK_COMPONENTS.map(c => ({ ...c, config: { ...c.config } }))
    });
  }
  return unwrap(request.get<OaQuireComponentsResult>(`${baseUrl(fileId)}/components`, { skipGlobalError: true }));
}

/** §5.3 发布 schema（后端解析文档并建表 / 加列） */
export function publishOaQuireSchema(fileId: string | number): Promise<OaQuirePublishResult> {
  if (USE_MOCK) {
    return Promise.resolve({
      tableName: `fe_frm_oaq_${MOCK_META.fileId}_v1`,
      viewName: `v_oaq_${MOCK_META.fileId}`,
      columnCount: MOCK_COMPONENTS.length,
      addedColumns: MOCK_COMPONENTS.map(c => `f_${c.componentId}`),
      skipped: false
    });
  }
  return unwrap(request.post<OaQuirePublishResult>(`${baseUrl(fileId)}/schema/publish`, null));
}

/** §5.4 查询某流程步骤上的字段权限；无配置记录时 fields 为 [] */
export function getOaQuireFieldPermissions(
  fileId: string | number,
  params: OaQuireFieldPermissionQuery
): Promise<OaQuireFieldPermissionsResult> {
  if (USE_MOCK) {
    return Promise.resolve({
      fileId: MOCK_META.fileId,
      stepId: String(params.stepId || ''),
      mode: 'fill',
      fields: []
    });
  }
  return unwrap(
    request.get<OaQuireFieldPermissionsResult>(`${baseUrl(fileId)}/field-permissions`, {
      params,
      skipGlobalError: true
    })
  );
}

/** §5.5 保存某流程步骤上的字段权限 */
export function saveOaQuireFieldPermissions(
  fileId: string | number,
  body: OaQuireSaveFieldPermissionsBody
): Promise<{ saved: number }> {
  if (USE_MOCK) return Promise.resolve({ saved: body?.fields?.length ?? 0 });
  return unwrap(request.post<{ saved: number }>(`${baseUrl(fileId)}/field-permissions`, body));
}

/** §5.6 保存表单值（iframe 内的桥接层调用，此处保留给 P1 的批量场景） */
export function saveOaQuireValues(
  fileId: string | number,
  body: OaQuireSaveValuesBody
): Promise<OaQuireSaveValuesResult> {
  if (USE_MOCK) return Promise.resolve({ saved: true, rowCount: body?.values?.length ?? 0, rejected: [] });
  return unwrap(request.post<OaQuireSaveValuesResult>(`${baseUrl(fileId)}/values`, body));
}

/** §5.7 查询某实例某步骤已填写的表单值 */
export function getOaQuireValues(fileId: string | number, params: OaQuireValuesQuery): Promise<OaQuireValuesResult> {
  if (USE_MOCK) {
    return Promise.resolve({
      rows: MOCK_COMPONENTS.map(c => ({
        componentId: c.componentId,
        componentLabel: c.label,
        componentValue: c.value
      }))
    });
  }
  return unwrap(request.get<OaQuireValuesResult>(`${baseUrl(fileId)}/values`, { params, skipGlobalError: true }));
}

/** §5.8 设置编辑密码（6~64 位） */
export function setOaQuirePassword(fileId: string | number, password: string): Promise<{ ok: boolean }> {
  if (USE_MOCK) return Promise.resolve({ ok: true });
  return unwrap(request.post<{ ok: boolean }>(`${baseUrl(fileId)}/password`, { password }));
}

/** §5.9 用密码换编辑令牌（X-Edit-Token） */
export function unlockOaQuire(fileId: string | number, password: string): Promise<OaQuireUnlockResult> {
  if (USE_MOCK) return Promise.resolve({ editToken: 'mock-edit-token', expiresIn: 1800 });
  return unwrap(request.post<OaQuireUnlockResult>(`${baseUrl(fileId)}/unlock`, { password }));
}
