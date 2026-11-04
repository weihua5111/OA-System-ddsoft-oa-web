import { request } from '@/service/request';

/**
 * 20261003-chenweihua：Avue 表格绑定 / 字段来源解析 / 运行时数据 前端接口
 * <p>与后端 flowengine-avue 模块契约严格对齐。request 已解包 R.data，调用处按需解构 { data, error }。
 */

// ===================== 字段来源解析（配置期，只读） =====================

/** 表单 / 流程步骤表单 解析出的可用字段 */
export interface AvueFieldVO {
  /** avue column.prop */
  prop: string;
  /** avue column.label */
  label: string;
  /** avue column.type */
  columnType: string;
  /** 物理表真实列名（f_xxx） */
  physicalColumn: string;
  /** 物理列数据库类型 */
  dbType: string;
  required: boolean;
  /** form / flow_step / system */
  source: string;
  /** 步骤表单场景：字段可见性 */
  visible?: boolean;
  /** 步骤表单场景：字段可编辑性 */
  editable?: boolean;
}

/**
 * 解析字段候选
 * @param source form=常规表单 / flow_step=流程步骤表单
 */
export function fetchMetaFields(params: {
  source?: string;
  formKey?: string;
  formVersion?: number;
  flowId?: string;
  stepKey?: string;
  draft?: number;
}) {
  return request<AvueFieldVO[]>({
    url: '/avue/meta/fields',
    method: 'get',
    params
  });
}

/** 流程的步骤下拉，供绑定面板"流程 → 步骤"级联 */
export function fetchMetaSteps(flowId: string) {
  return request<Record<string, any>[]>({
    url: '/avue/meta/steps',
    method: 'get',
    params: { flowId }
  });
}

/** 实例列候选（流程状态 / 当前处理人等） */
export function fetchInstanceColumns() {
  return request<AvueFieldVO[]>({
    url: '/avue/meta/instance-columns',
    method: 'get'
  });
}

// ===================== 绑定读写 =====================

/** 绑定配置视图（与后端 AvueBindingVO 对应） */
export interface AvueBindingVO {
  configId?: string;
  /** none=自定义 / form=自定表单 / flow_step=流程表单 */
  bindType: string;
  /** 表单设计器的表单 ID（配置器顶部下拉的选择值，落库时换算成 formKey=fd_{formId}） */
  formId?: string;
  formKey?: string;
  formVersion?: number;
  flowId?: string;
  stepKey?: string;
  /** crud / freeflow / process */
  addBehavior: string;
  procKey?: string;
  instanceColumns?: string[];
  /** self / dept / all */
  rowScope?: string;
}

/** 读取绑定（未绑定返回 null） */
export function fetchGetBinding(configId: string) {
  return request<AvueBindingVO | null>({
    url: `/avue/binding/${configId}`,
    method: 'get'
  });
}

/** 保存绑定 */
export function fetchSaveBinding(configId: string, vo: AvueBindingVO) {
  // eslint-disable-next-line @typescript-eslint/no-invalid-void-type -- 全项目 API 既有惯例（app-admin.ts 等多处同款），void 表示无响应体
  return request<void>({
    url: `/avue/binding/${configId}`,
    method: 'put',
    data: { ...vo, configId }
  });
}

/** 旧系统跳转用：按表单反查表格配置 */
export function fetchBindingByForm(formId: string) {
  return request<{ configId: string | null }>({
    url: `/avue/binding/by-form/${formId}`,
    method: 'get'
  });
}

// ===================== 运行时数据 =====================

/** 分页查询表格数据，返回记录、总数、实例列映射；G4：配置了汇总列时附 summary（prop → 聚合值） */
export function fetchDataPage(configId: string, params: Record<string, any>) {
  return request<{
    records: Record<string, any>[];
    total: number;
    instanceColumns?: Record<string, any>;
    summary?: Record<string, number | string | null>;
  }>({
    url: `/avue/data/${configId}/page`,
    method: 'get',
    params
  });
}

/** 单条详情 */
export function fetchDataGet(configId: string, rowId: string) {
  return request<Record<string, any>>({
    url: `/avue/data/${configId}/${rowId}`,
    method: 'get'
  });
}

/** 新增（按绑定行为分发：crud/freeflow/process） */
export function fetchDataAdd(configId: string, data: Record<string, any>) {
  return request<Record<string, any>>({
    url: `/avue/data/${configId}`,
    method: 'post',
    data
  });
}

/** 编辑 */
export function fetchDataEdit(configId: string, rowId: string, data: Record<string, any>) {
  // eslint-disable-next-line @typescript-eslint/no-invalid-void-type -- 全项目 API 既有惯例，void 表示无响应体
  return request<void>({
    url: `/avue/data/${configId}/${rowId}`,
    method: 'put',
    data
  });
}

/** 批量删除（逗号分隔 id） */
export function fetchDataRemove(configId: string, rowIds: string[]) {
  return request<number>({
    url: `/avue/data/${configId}/${rowIds.join(',')}`,
    method: 'delete'
  });
}

/**
 * 列数据引用选项（下拉类列用）。返回 [{label, value}]。
 * @param params.rowValue 级联过滤值（父字段当前选中值，透传后端 filterFromRow 条件），省略时走固定过滤
 */
export function fetchDataRef(configId: string, field: string, params?: Record<string, any>) {
  return request<Record<string, any>[]>({
    url: `/avue/data/ref/${configId}/${field}`,
    method: 'get',
    params
  });
}

/** Excel 批量导入（仅 crud 直存行为放行，后端整批单事务）。返回 {total, success} */
export function fetchDataImport(configId: string, rows: Record<string, any>[]) {
  return request<{ total: number; success: number }>({
    url: `/avue/data/${configId}/import`,
    method: 'post',
    data: rows
  });
}
