import { request } from '@/service/request';
import { dedupeInFlight } from '@/utils/request-dedupe';

/** 获取部门列表 */
export function fetchGetDeptList(params?: Api.System.DeptSearchParams) {
  return request<Api.System.Dept[]>({
    url: '/system/dept/list',
    method: 'get',
    params
  });
}

/**
 * 获取全量部门列表（不应用 @DataPermission 数据权限过滤）。
 * 专门给「上级部门」下拉使用 —— 避免数据权限导致看不到可选父部门。
 * 替代原先的 fetchGetDeptList()，后者会按用户权限过滤。
 */
export function fetchGetDeptListAll() {
  return request<Api.System.Dept[]>({
    url: '/system/dept/listAll',
    method: 'get'
  });
}

/**
 * 根据部门ID获取单个部门详情（不应用 @DataPermission 数据权限过滤）。
 * 用于编辑弹窗：从后端拉取最新数据，避免因 Redis 缓存或脏数据导致回填错误。
 */
export function fetchGetDept(deptId: CommonType.IdType) {
  return request<Api.System.Dept>({
    url: `/system/dept/${deptId}`,
    method: 'get'
  });
}
/** 获取排除部门列表 */
export function fetchGetExcludeDeptList(deptId?: CommonType.IdType) {
  return request<Api.System.Dept[]>({
    url: `/system/dept/list/exclude/${deptId}`,
    method: 'get'
  });
}

/** 新增部门 */
export function fetchCreateDept(data: Api.System.DeptOperateParams) {
  return request<boolean>({
    url: '/system/dept',
    method: 'post',
    data
  });
}

/** 修改部门 */
export function fetchUpdateDept(data: Api.System.DeptOperateParams) {
  return request<boolean>({
    url: '/system/dept',
    method: 'put',
    data
  });
}

/** 批量删除部门 */
export function fetchBatchDeleteDept(deptIds: CommonType.IdType[]) {
  return request<boolean>({
    url: `/system/dept/${deptIds.join(',')}`,
    method: 'delete'
  });
}

/** 批量导入部门 */
export function fetchImportDept(formData: FormData) {
  return request<{ code: number; msg: string }>({
    url: '/system/dept/importData',
    method: 'post',
    data: formData
  });
}

/** 下载部门导入模板 */
export function fetchDownloadDeptTemplate() {
  return request<Blob, 'blob'>({
    url: '/system/dept/template',
    method: 'get',
    responseType: 'blob'
  });
}

/** 获取部门选择框列表 */
export function fetchGetDeptSelect() {
  return request<Api.System.Dept[]>({
    url: '/system/dept/optionselect',
    method: 'get'
  });
}

/** 获取部门树列表 */
export function fetchGetDeptTree(params?: { parentId?: number | null }) {
  // 如果 parentId 为 null 或 undefined，不传递该参数
  const requestParams = params?.parentId != null ? params : undefined;
  // 同一父节点可能被多个选择器同时展开；仅合并进行中的请求，参数不同则不共用
  return dedupeInFlight(`dept-tree:${params?.parentId ?? 'root'}`, () =>
    request<Api.Common.CommonTreeRecord>({
      url: '/system/dept/lazyTree',
      method: 'get',
      params: requestParams
    })
  );
}
