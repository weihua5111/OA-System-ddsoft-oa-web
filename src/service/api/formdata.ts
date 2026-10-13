/**
 * 20261013-chenweihua: 表单物理表数据 API
 *
 * 对接后端：flowengine-form-api/.../web/form/FormTableStatusController.java
 * 路径前缀：/formdata/table/status
 *
 * ⚠️ 铁律：本文件走统一 `request`，其 transform 已 `return response.data.data`
 *    （解包一层 R.data）。**调用点不要再写 res.data**，
 *    否则双重解包恒 undefined —— 表现是「接口 200、后端数据正确、
 *    页面空白、无任何报错」。
 */
import { request } from '@/service/request';
import type { TableSyncStatusInfo } from '@/types/api/formdata';

/**
 * 20261013-chenweihua: 把后端序列化成字符串的数字字段归一为 number
 *
 * 🔴 为什么不直接信任后端类型：实测 `GET /formdata/table/status/fd_6/1`
 *    返回的是 `{"totalFields":"7","addedFields":"0","totalColumns":"18"}`
 *    —— **全部是带引号的字符串**（项目全局 Jackson 数字转字符串配置）。
 *    TypeScript 的 `number` 声明不会做任何运行时转换，
 *    于是 `d.addedFields > 0` 变成 `"0" > 0`（恰好还能用），
 *    但 `d.addedFields + 1` 会得到 `"01"`，模板插值也会拼出「新增 2 列」之外的怪值。
 *    这类问题不报错、只在特定文案上体现，最难查。
 *
 *    归一只放在这一层（API 边界），组件与 composable 拿到的永远是 number。
 */
function normalizeSyncStatus(raw: TableSyncStatusInfo | null): TableSyncStatusInfo | null {
  if (!raw) return null;
  const num = (v: unknown): number | null => {
    if (v === null || v === undefined || v === '') return null;
    const n = Number(v);
    return Number.isNaN(n) ? null : n;
  };
  return {
    ...raw,
    formVersion: num(raw.formVersion) ?? raw.formVersion,
    totalFields: num(raw.totalFields),
    addedFields: num(raw.addedFields),
    retiredFields: num(raw.retiredFields),
    totalColumns: num(raw.totalColumns),
    recordCount: num(raw.recordCount)
  };
}

/**
 * 查物理表同步状态（前端轮询入口）
 *
 * @param formKey 表单 key，如 "fd_6"
 * @param version 表单版本，从 1 开始
 * @returns 状态详情；**无记录时后端返回 null**（不是错误，表示「尚未开始」）
 */
export async function fetchTableSyncStatus(formKey: string, version: number) {
  const res = await request<TableSyncStatusInfo | null>({
    url: `/formdata/table/status/${formKey}/${version}`,
    method: 'get'
  });
  return normalizeSyncStatus(res);
}

/**
 * 按 formId 查物理表同步状态
 *
 * 优先用这个而不是 fetchTableSyncStatus：设计器页面手里只有 formId（URL 参数），
 * 让他自己拼 `fd_${formId}` 是重复推导，容易出错。
 *
 * @param formId 表单 ID
 * @param version 表单版本
 */
export async function fetchTableSyncStatusByFormId(formId: number | string, version: number) {
  const res = await request<TableSyncStatusInfo | null>({
    url: `/formdata/table/status/by-form-id/${formId}/${version}`,
    method: 'get'
  });
  return normalizeSyncStatus(res);
}

/**
 * 批量查物理表同步状态（表单列表页用）
 *
 * 🔴 返回的是 **Map<formKey, 状态对象>**，不是数组 —— 后端按 key 组织便于
 *    前端直接 `map[formKey]` 查。没有记录的 formKey 不会出现在结果里。
 *
 * @param formKeys 表单 key 列表，后端上限 200 个
 * @param version 表单版本
 */
export async function fetchTableSyncStatusBatch(formKeys: string[], version: number) {
  const res = await request<Record<string, TableSyncStatusInfo>>({
    url: '/formdata/table/status/batch',
    method: 'get',
    params: {
      formKeys: formKeys.join(','),
      version
    }
  });
  if (!res) return {} as Record<string, TableSyncStatusInfo>;
  const out: Record<string, TableSyncStatusInfo> = {};
  Object.entries(res).forEach(([k, v]) => {
    const n = normalizeSyncStatus(v);
    if (n) out[k] = n;
  });
  return out;
}
