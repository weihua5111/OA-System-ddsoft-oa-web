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
 * 查物理表同步状态（前端轮询入口）
 *
 * @param formKey 表单 key，如 "fd_6"
 * @param version 表单版本，从 1 开始
 * @returns 状态详情；**无记录时后端返回 null**（不是错误，表示「尚未开始」）
 */
export function fetchTableSyncStatus(formKey: string, version: number) {
  return request<TableSyncStatusInfo | null>({
    url: `/formdata/table/status/${formKey}/${version}`,
    method: 'get'
  });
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
export function fetchTableSyncStatusByFormId(formId: number | string, version: number) {
  return request<TableSyncStatusInfo | null>({
    url: `/formdata/table/status/by-form-id/${formId}/${version}`,
    method: 'get'
  });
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
export function fetchTableSyncStatusBatch(formKeys: string[], version: number) {
  return request<Record<string, TableSyncStatusInfo>>({
    url: '/formdata/table/status/batch',
    method: 'get',
    params: {
      formKeys: formKeys.join(','),
      version
    }
  });
}
