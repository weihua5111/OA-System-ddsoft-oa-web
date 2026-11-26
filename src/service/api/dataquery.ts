/**
 * 数据查询系统 API。
 * 20261116-chenweihua：管理端走 /data-query/manage（需登录 + 权限点）；
 * 公开端 /data-query/open/** 是 @SaIgnore 匿名接口，由短码 + 启停 + 截止 + 次数 + 限流守卫。
 */
import { request } from '@/service/request';
import { assertUploadableFile } from '@/utils/upload-guard';
import type {
  DataQueryDetail,
  DataQueryListItem,
  DataQueryLogItem,
  DataQueryOpenConfig,
  DataQueryPreview,
  DataQueryQueryResult,
  DataQuerySaveConfig
} from '@/types/api/dataquery';

const BASE_URL = '/data-query';

/** 解包扁平请求结果：error 原样抛出，data 为 null 视为异常 */
async function unwrap<T>(promise: Promise<any>): Promise<T> {
  const { data, error } = await promise;
  if (error) throw error;
  return data as T;
}

export function fetchDataQueryList(params: { pageNum: number; pageSize: number; keyword?: string }) {
  return unwrap<{ rows: DataQueryListItem[]; total: number }>(
    request({ url: `${BASE_URL}/manage/list`, method: 'get', params })
  );
}

export function fetchDataQueryDetail(id: string) {
  return unwrap<DataQueryDetail>(request({ url: `${BASE_URL}/manage/${id}`, method: 'get' }));
}

/** 表格预解析（不落库）：返回可选列 / 数据行数 / 前 3 行样例 */
export function fetchDataQueryPreview(file: File, headerRow: number, startRow: number) {
  // 20261126-chenweihua：上传前拦截可执行/脚本类文件
  assertUploadableFile(file);
  const formData = new FormData();
  formData.append('file', file);
  return unwrap<DataQueryPreview>(
    request({
      url: `${BASE_URL}/manage/preview`,
      method: 'post',
      data: formData,
      params: { headerRow, startRow },
      headers: { 'Content-Type': 'multipart/form-data' }
    })
  );
}

/** 按已留存的原表格预解析：编辑页改表头行/开始行时使用（不重新上传文件） */
export function fetchDataQuerySourcePreview(id: string, headerRow: number, startRow: number) {
  return unwrap<DataQueryPreview>(
    request({
      url: `${BASE_URL}/manage/${id}/preview`,
      method: 'get',
      params: { headerRow, startRow }
    })
  );
}

/** 下载上传过的原始电子表格（blob，带鉴权头） */
export async function downloadDataQuerySource(id: string): Promise<Blob> {
  const { data, error } = await request<Blob, 'blob'>({
    url: `${BASE_URL}/manage/${id}/download`,
    method: 'get',
    responseType: 'blob'
  });
  if (error) throw error;
  return data as Blob;
}

export function saveDataQuery(file: File, config: DataQuerySaveConfig) {
  // 20261126-chenweihua：上传前拦截可执行/脚本类文件
  assertUploadableFile(file);
  const formData = new FormData();
  formData.append('file', file);
  formData.append('config', new Blob([JSON.stringify(config)], { type: 'application/json' }));
  return unwrap<string>(
    request({
      url: `${BASE_URL}/manage/save`,
      method: 'post',
      data: formData,
      headers: { 'Content-Type': 'multipart/form-data' }
    })
  );
}

/** 编辑：file 为空表示沿用原有表格数据（只改配置） */
export function updateDataQuery(file: File | null, config: DataQuerySaveConfig) {
  const formData = new FormData();
  if (file) {
    // 20261126-chenweihua：换表重传时同样拦截可执行文件（file 为空表示沿用原表，不检查）
    assertUploadableFile(file);
    formData.append('file', file);
  }
  formData.append('config', new Blob([JSON.stringify(config)], { type: 'application/json' }));
  return unwrap<undefined>(
    request({
      url: `${BASE_URL}/manage/update`,
      method: 'post',
      data: formData,
      headers: { 'Content-Type': 'multipart/form-data' }
    })
  );
}

export function changeDataQueryStatus(id: string, status: string) {
  return unwrap<undefined>(request({ url: `${BASE_URL}/manage/status`, method: 'post', data: { id, status } }));
}

export function deleteDataQuery(id: string) {
  return unwrap<undefined>(request({ url: `${BASE_URL}/manage/delete`, method: 'post', data: { id } }));
}

export function fetchDataQueryLogs(params: { id: string; pageNum: number; pageSize: number }) {
  return unwrap<{ rows: DataQueryLogItem[]; total: number }>(
    request({ url: `${BASE_URL}/manage/logs`, method: 'get', params })
  );
}

/** 公开链接（相对路径），前端拼 origin 后新窗口打开 */
export async function fetchDataQueryOpenLink(id: string) {
  const path = await unwrap<string>(request({ url: `${BASE_URL}/manage/open-link/${id}`, method: 'get' }));
  // 后端一旦把值写进 msg 而不是 data（R.ok(String) 重载踩过的坑），这里必须显式拦住，
  // 否则会拼出 `${origin}null` 并在新窗口打开一个 404。
  if (!path) throw new Error('未获取到查询链接，请刷新后重试');
  return path;
}

export function fetchDataQueryOpenConfig(code: string) {
  return unwrap<DataQueryOpenConfig>(request({ url: `${BASE_URL}/open/${code}`, method: 'get' }));
}

export function submitDataQuery(code: string, conditions: Array<{ idx: number; value: string }>) {
  return unwrap<DataQueryQueryResult>(
    request({ url: `${BASE_URL}/open/${code}/query`, method: 'post', data: { conditions } })
  );
}
