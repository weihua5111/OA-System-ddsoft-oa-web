import { request } from '@/service/request';
import type {
  AvueConfigOption,
  FormDesignOption,
  FormFieldOption,
  SuperFormConfig,
  SuperFormInstanceDetail,
  SuperFormInstanceListMeta,
  SuperFormInstanceQuery,
  SuperFormInstanceSavePayload,
  SuperFormPageResult,
  SuperFormQuery,
  SuperFormRecordPageResult,
  SuperFormTableColumn,
  SuperFormTablePageResult
} from '@/types/api/super-form';

/**
 * 超级表单配置 API —— 对应后端 /superform/config/*
 * <p>request 已解包 R.data，调用处按需解构 { data, error }，与 avue/config.ts 同款风格。
 */

/** 分页查询超级表单配置列表 */
export function fetchSuperFormPage(params: SuperFormQuery) {
  return request<SuperFormPageResult>({
    url: '/superform/config/list',
    method: 'get',
    params
  });
}

/**
 * 分页查询超级表单配置（实例页用）
 * <p>与 fetchSuperFormPage 同一接口，单独命名是为了让实例页的意图自明。
 */
export function fetchSuperFormConfigPage(params: SuperFormQuery) {
  return request<SuperFormPageResult>({
    url: '/superform/config/list',
    method: 'get',
    params
  });
}

/** 根据 ID 查询配置详情 */
export function fetchSuperFormDetail(id: string | number) {
  return request<SuperFormConfig>({
    url: `/superform/config/${id}`,
    method: 'get'
  });
}

/** 新增配置（后端返回 String ID） */
export function fetchCreateSuperForm(data: Partial<SuperFormConfig>) {
  return request<string>({
    url: '/superform/config',
    method: 'post',
    data
  });
}

/** 修改配置 */
export function fetchUpdateSuperForm(data: Partial<SuperFormConfig>) {
  return request<boolean>({
    url: '/superform/config',
    method: 'put',
    data
  });
}

/** 批量删除配置（逗号分隔 id） */
export function fetchDeleteSuperForm(ids: (string | number)[]) {
  const idStr = ids.join(',');
  return request<boolean>({
    url: `/superform/config/${idStr}`,
    method: 'delete',
    headers: { 'Cache-Control': 'no-cache' }
  });
}

/**
 * 主表表单下拉数据源：formDesign 表单列表
 * 后端 GET /admin/formDesign/findFormList 返回 FormDesignVO[]（经 request 解包为数组）。
 */
export function fetchFormDesignOptions() {
  return request<FormDesignOption[]>({
    url: '/admin/formDesign/findFormList',
    method: 'get'
  });
}

/**
 * 主表表单字段下拉数据源：选中主表表单后按 formId 拉取字段
 * 后端 GET /admin/formDesign/getFormFields?formId= 返回 FormFieldVO[]。
 */
export function fetchFormFields(formId: number | string) {
  return request<FormFieldOption[]>({
    url: '/admin/formDesign/getFormFields',
    method: 'get',
    params: { formId }
  });
}

/**
 * 选择表格下拉数据源：avue config 列表（取全部，不分页）
 * 后端 GET /avue/config/list 返回 TableDataInfo{ total, rows }，经解包后 data.rows 为数组。
 */
export function fetchAvueConfigOptions(pageSize = 999) {
  return request<{ total: number; rows: AvueConfigOption[] }>({
    url: '/avue/config/list',
    method: 'get',
    params: { pageNum: 1, pageSize }
  });
}

/* ===================== 超级表单实例 ===================== */

/**
 * 20261108-chenweihua：超级表单实例 API —— 对应后端 /superform/instance/*
 * <p>request 已解包 R.data，调用处按需解构 { data, error }。
 */

/** 分页查询实例列表 */
export function fetchSuperFormInstancePage(params: SuperFormInstanceQuery) {
  // 20261108-chenweihua：动态搜索条件以 search_<列名> 形式拼在查询参数里，
  // 列名由后端按配置白名单校验，前端不担心注入，但也只发后端给的 prop。
  const { search, ...rest } = params;
  const extra: Record<string, string> = {};
  Object.entries(search ?? {}).forEach(([key, value]) => {
    if (value !== undefined && value !== null && String(value).trim() !== '') {
      extra[`search_${key}`] = String(value).trim();
    }
  });
  return request<SuperFormPageResult>({
    url: '/superform/instance/list',
    method: 'get',
    params: { ...rest, ...extra }
  });
}

/**
 * 查询实例列表页的列与搜索项定义
 *
 * 20261108-chenweihua：列与搜索项由配置的【列表字段】【搜索字段】决定，
 * 前端据此动态渲染表格列与筛选项，不再写死。
 */
export function fetchSuperFormInstanceListMeta(configId: string) {
  return request<SuperFormInstanceListMeta>({
    url: '/superform/instance/list-meta',
    method: 'get',
    params: { configId }
  });
}

/**
 * 刷新物理表列名缓存
 *
 * 20261110-chenweihua：列名带 5 分钟缓存（省 pg_catalog 查询），
 * 表单里新增字段后点「刷新字段」就能立刻看到新列，不用干等缓存过期。
 */
export function refreshSuperFormInstanceColumns(configId: string) {
  return request<SuperFormInstanceListMeta>({
    url: '/superform/instance/refresh-columns',
    method: 'post',
    params: { configId }
  });
}

/** 查询实例详情（含配置、主表表单内容与数据、tab 定义） */
export function fetchSuperFormInstanceDetail(id: string) {
  return request<SuperFormInstanceDetail>({
    url: `/superform/instance/${id}`,
    method: 'get'
  });
}

/** 新建实例（后端返回 String ID） */
export function fetchCreateSuperFormInstance(data: SuperFormInstanceSavePayload) {
  return request<string>({
    url: '/superform/instance',
    method: 'post',
    data
  });
}

/** 修改实例 */
export function fetchUpdateSuperFormInstance(data: SuperFormInstanceSavePayload) {
  return request<boolean>({
    url: '/superform/instance',
    method: 'put',
    data
  });
}

/** 批量删除实例（逗号分隔 id） */
export function fetchDeleteSuperFormInstance(ids: (string | number)[]) {
  return request<boolean>({
    url: `/superform/instance/${ids.join(',')}`,
    method: 'delete'
  });
}

/* ===================== 超级表格 tab ===================== */

/** 超级表格的列定义 */
export function fetchSuperFormTableColumns(instanceId: string, configId: string) {
  return request<SuperFormTableColumn[]>({
    url: `/superform/instance/${instanceId}/table/${configId}/columns`,
    method: 'get'
  });
}

/**
 * 超级表格的行分页
 *
 * 20261108-chenweihua：filters 是「按列过滤」条件（列名 → 值），
 * 复用 avue 搜索栏时它会按 option 的列配置生成若干条件。
 * 这里展平成 `filter_<列名>` 查询参数，避免与 page / limit / keyword 撞名。
 */
export function fetchSuperFormTablePage(
  instanceId: string,
  configId: string,
  params: {
    page?: number;
    limit?: number;
    keyword?: string;
    sortField?: string;
    sortOrder?: string;
    filters?: Record<string, string | number | null | undefined>;
  }
) {
  const { filters, ...rest } = params;
  const query: Record<string, unknown> = { ...rest };
  if (filters) {
    for (const [prop, value] of Object.entries(filters)) {
      // 空值不进查询串：后端把 filter_xxx 当「无此条件」，传空串反而会被当成等值匹配空字符串
      if (value !== undefined && value !== null && value !== '') {
        query[`filter_${prop}`] = value;
      }
    }
  }
  return request<SuperFormTablePageResult>({
    url: `/superform/instance/${instanceId}/table/${configId}/page`,
    method: 'get',
    params: query
  });
}

/** 超级表格新增行 */
export function fetchCreateSuperFormTableRow(instanceId: string, configId: string, data: Record<string, unknown>) {
  return request<string>({
    url: `/superform/instance/${instanceId}/table/${configId}`,
    method: 'post',
    data
  });
}

/**
 * 超级表格修改行
 * <p>
 * 20261108-chenweihua：4 个位置参数超出项目的 max-params(3) 门禁。
 * 行 ID 与配置 ID 都是定位行所必需的，合成一个对象参数比加 eslint-disable 更诚实。
 */
export function fetchUpdateSuperFormTableRow(params: {
  instanceId: string;
  configId: string;
  rowId: string;
  data: Record<string, unknown>;
}) {
  const { instanceId, configId, rowId, data } = params;
  return request<boolean>({
    url: `/superform/instance/${instanceId}/table/${configId}/${rowId}`,
    method: 'put',
    data
  });
}

/** 超级表格批量删除行 */
export function fetchDeleteSuperFormTableRows(instanceId: string, configId: string, rowIds: (string | number)[]) {
  return request<number>({
    url: `/superform/instance/${instanceId}/table/${configId}/${rowIds.join(',')}`,
    method: 'delete'
  });
}

/* ===================== 业务 tab（任务/目标/日程/信息） ===================== */

/**
 * 业务 tab 列表分页（bizType：task/schedule/goal/info）
 *
 * 20261108-chenweihua：filters 是「按列过滤」条件（列名 → 值）。
 * 各 tab 复用各业务域原页面的查询条，条件字段不固定，所以统一展平成
 * `filter_<列名>` 查询参数：后端按列白名单翻译成 SQL，白名单外的 key 会被忽略，
 * 不会拼进 SQL。
 */
export function fetchSuperFormRecordPage(
  instanceId: string,
  params: {
    bizType: string;
    page?: number;
    limit?: number;
    keyword?: string;
    filters?: Record<string, string | number | boolean | null | undefined>;
  }
) {
  const { filters, ...rest } = params;
  const query: Record<string, unknown> = { ...rest };
  if (filters) {
    for (const [prop, value] of Object.entries(filters)) {
      // 空值不进查询串：后端把 filter_xxx 当「无此条件」，传空串反而会被当成等值匹配空字符串
      if (value !== undefined && value !== null && value !== '') {
        query[`filter_${prop}`] = value;
      }
    }
  }
  return request<SuperFormRecordPageResult>({
    url: `/superform/instance/${instanceId}/record/page`,
    method: 'get',
    params: query
  });
}

/** 业务 tab 新增记录 */
export function fetchCreateSuperFormRecord(instanceId: string, bizType: string, data: Record<string, unknown>) {
  return request<string>({
    url: `/superform/instance/${instanceId}/record`,
    method: 'post',
    data: { bizType, data }
  });
}

/** 业务 tab 批量解除记录关联 */
export function fetchDeleteSuperFormRecords(instanceId: string, bizType: string, bizIds: (string | number)[]) {
  return request<number>({
    url: `/superform/instance/${instanceId}/record/${bizType}/${bizIds.join(',')}`,
    method: 'delete'
  });
}

/**
 * 把一条已存在的业务记录挂到本实例下（不新建业务记录）。
 *
 * 20261108-chenweihua：实例 tab 的「新建」复用各业务域原页面的表单，
 * 只有原表单保存成功之后才知道业务记录 ID，所以只能事后补挂关联。
 */
export function fetchLinkSuperFormRecord(instanceId: string, bizType: string, bizId: string) {
  return request<string>({
    url: `/superform/instance/${instanceId}/record/link`,
    method: 'post',
    data: { bizType, bizId }
  });
}
