import { request } from '@/service/request';
import type {
  AvueConfigOption,
  FormDesignOption,
  FormFieldOption,
  SuperFormConfig,
  SuperFormPageResult,
  SuperFormQuery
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
