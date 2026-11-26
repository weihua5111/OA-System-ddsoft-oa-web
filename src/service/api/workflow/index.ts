import { request } from '@/service/request';
import { uploadFile } from '@/service/api/system/personal-setting';
import type {
  FlowDefinition,
  FlowDefinitionDetail,
  FlowDefinitionQuery,
  FlowDefinitionListResp,
  FlowCategory,
  FlowCategoryQuery,
  FlowInstance,
  FlowInstanceQuery,
  FlowTask,
  FlowTaskQuery,
  FlowTaskListResp,
  FlowTaskCount,
  FlowProfile,
  FlowOpinion,
  FlowOpinionQuery,
  FlowAttachment,
  FlowStatistics,
  CategoryStatistics,
  HistogramData,
  PieChartData,
  FlowAuthority,
  FlowAuthorityQuery,
  LedgerConfig,
  LedgerDataQuery,
  LedgerDataResp,
  FlowDefinitionListResp as DefListResp,
  FlowStamp,
  FlowStampUsage,
  FlowStampUseReq,
  FlowStampUploadReq,
  StampType,
  StampStatus,
  QuickOpinion,
  FlowRelatedData,
  StepDefinition,
  StepDefinitionQuery,
  WorkNameVariable,
  WorkNameTemplate,
  WorkNameExpressionConfig,
  ExternalApplyResp,
  ExternalStartDTO,
  ExternalQueryResp,
  ExternalSubmitResp,
  FormField,
  CcTaskQuery,
  CcTaskRecord,
  TodoWorkCard,
  DoingWorkCard,
  ReadWorkCard,
  PanelPieItem,
  PanelBarItem,
  PanelStatistics,
  StartProcessResp,
  TimelineItem,
  FlowInstLog,
  // 20260723-表单物理业务表
  SaveFormDataReq,
  SaveFormDataResp,
  LoadFormDataResp,
  PhysicalTableInfo,
  TableDataQueryReq,
  TableDataRow,
  PhysicalTableOverviewRow,
  MigrationStatus,
  MigrateResp,
  ModelBusinessFormPayload
} from './types';

// Re-export types for convenience
export type { FlowDefinitionDetail, ModelBusinessFormPayload };

// ============================================================
// 流程分类 API
// ============================================================

/** 获取流程分类树 */
export function fetchCategoryTree() {
  return request<FlowCategory[]>({
    url: '/workflow/category/tree',
    method: 'get'
  });
}

/** 获取流程分类列表 */
export function fetchCategoryList(params?: FlowCategoryQuery) {
  return request<FlowCategory[]>({
    url: '/workflow/category/list',
    method: 'get',
    params
  });
}

/** 保存流程分类 */
export function fetchSaveCategory(data: Partial<FlowCategory>) {
  return request<string | number>({
    url: '/workflow/category',
    method: 'post',
    data
  });
}

/** 删除流程分类 */
export function fetchDeleteCategory(id: string) {
  return request<void>({
    url: `/workflow/category/${id}`,
    method: 'delete'
  });
}

/** 获取实例分类树（含待办数量） */
export function fetchCategoryInstTree() {
  return request<FlowCategory[]>({
    url: '/workflow/category/instTree',
    method: 'get'
  });
}

/** 获取申请分类树 */
export function fetchCategoryApplyTree(params?: { me?: string }) {
  return request<FlowCategory[]>({
    url: '/workflow/category/applyTree',
    method: 'get',
    params
  });
}

/** 获取所有流程分类树 */
export function fetchCategoryAllFlowTree(params?: { me?: string; isDeleted?: number }) {
  return request<FlowCategory[]>({
    url: '/workflow/category/allTree',
    method: 'get',
    params
  });
}

/** 获取部署流程分类树 */
export function fetchCategoryDeployTree(params?: { me?: string }) {
  return request<FlowCategory[]>({
    url: '/workflow/category/deployTree',
    method: 'get',
    params
  });
}

/** 获取分类实例树（流程监控用） */
export function fetchCategoryMonitorTree(params?: { me?: string }) {
  return request<FlowCategory[]>({
    url: '/workflow/category/monitorTree',
    method: 'get',
    params
  });
}

// ============================================================
// 流程定义 API
// ============================================================

/** 流程定义查询参数（扩展） */
export interface FlowDefinitionLoadQuery {
  /** 分类ID */
  cateId?: string;
  /** 查询类型: query-查询列表 */
  kind?: string;
  /** 页码 */
  page?: number;
  /** 每页数量 */
  size?: number;
  /** 关键字 */
  keyword?: string;
}

/** 获取流程定义列表 */
export function fetchDefinitionList(params?: FlowDefinitionQuery) {
  return request<DefListResp>({
    url: '/workflow/definition/list',
    method: 'get',
    params
  });
}

/**
 * 20260801-bug-fix：草稿/未发布流程定义单源列表（只读 fe_wf_model）
 *
 * 与 fetchDefinitionList 双源不同，本接口只返回草稿/未发布的 model，
 * 用于把"草稿"和"已部署"分开展示。同 modelKey 不会出现两次。
 */
export function fetchDraftDefinitionList(params?: FlowDefinitionQuery) {
  return request<DefListResp>({
    url: '/workflow/definition/drafts',
    method: 'get',
    params
  });
}

/**
 * 20260801-bug-fix：已部署流程定义单源列表（只读 Flowable.act_re_procdef）
 *
 * 与 fetchDraftDefinitionList 对偶。本接口只返回已部署的流程定义（version > 0），
 * 用于发起页"可发起流程"、应用中心"已发布"标签。
 */
export function fetchPublishedDefinitionList(params?: FlowDefinitionQuery) {
  return request<DefListResp>({
    url: '/workflow/definition/published',
    method: 'get',
    params
  });
}

/**
 * 20260801-bug-fix：取 Flowable 真实已部署的最新版本号
 * <p>
 * 直查 Flowable.latestVersion()，与 fe_wf_model.proc_version / fe_wf_proc_info.version 不一致时
 * 以本接口为准，用于显示"当前已部署版本"。
 */
export function fetchLatestDeployedVersion(modelKey: string) {
  return request<{
    key: string;
    version: number;
    deploymentId: string | null;
  }>({
    url: `/workflow/definition/key/${encodeURIComponent(modelKey)}/latest-deploy-version`,
    method: 'get'
  });
}

/** 加载流程列表（用于发起页面） */
export function fetchLoadProcs(
  params: FlowDefinitionQuery & { cateId?: string; page?: number; size?: number; kind?: string; deptId?: string }
) {
  return request<
    | {
        list?: FlowDefinition[];
        total?: number;
        pageNum?: number;
        pageSize?: number;
      }
    | FlowDefinition[]
  >({
    url: '/workflow/definition/list',
    method: 'get',
    params: {
      categoryId: params.cateId,
      pageNum: params.page || 1,
      pageSize: params.size || 100,
      keyword: params.keyword,
      // 后端 getDefinitionList 的参数名就是 kind（query/recent/favorite），
      // 早期写成 key 导致三个页签请求条件相同、点哪个数据都一样
      kind: params.kind,
      // 后端 ProcessController.getProcList 通过 dept 参数进行部门筛选
      dept: params.deptId
    }
  });
}

/** 获取流程定义详情 */
export function fetchDefinitionDetail(procId: string) {
  return request<FlowDefinition>({
    url: `/workflow/definition/${procId}`,
    method: 'get'
  });
}

/** 获取流程定义列表（旧接口兼容）? */
export function fetchModelList(params?: FlowDefinitionQuery) {
  return request<DefListResp>({
    url: '/workflow/model/list',
    method: 'get',
    params
  });
}

/** 获取所有流程列表 */
export function fetchAllProcessList(params?: FlowDefinitionQuery) {
  return request<DefListResp>({
    url: '/workflow/model/list',
    method: 'get',
    params
  });
}

/** 获取单个流程 */
export function fetchOneProcess(id: string) {
  return request<FlowDefinition>({
    url: `/workflow/model/detail/${id}`,
    method: 'get'
  });
}

/** 获取流程步骤 */
export function fetchModelSteps(modelId: string) {
  return request<StepDefinition[]>({
    url: '/workflow/step/definition/list',
    method: 'get',
    params: { definitionId: modelId }
  });
}

/** 获取步骤设置 */
export function fetchStepSetting(params: {
  starter?: string;
  procid?: string;
  instId?: string;
  taskId?: string;
  stepId?: string;
}) {
  return request<StepSettingDTO>({
    url: `/workflow/step/definition/${params.stepId || ''}`,
    method: 'get',
    params
  });
}

/**
 * 20260720-新增：获取步骤表单拼接配置（对齐旧前端 jiusys getFlowPJ）。
 * 返回 { splicingList: [...] }。
 *
 * 20261016-chenweihua：入参由 modelId/procId 改为 instId。
 * 原先传的是路由里的 modelKey，而 fe_wf_step_setting_legacy.model_id 存的是
 * fe_wf_model.id 的数字雪花 ID，后端永远查不到行（拼接恒空）；
 * 且原 SQL 没有 proc_version 谓词，排序排的是已废弃且为 NULL 的 version 列。
 * 改为传 instId 后由后端按「实例 → (modelId, procVersion) → 该版本该步骤」解析。
 */
export function fetchStepSplicing(params: { instId: string; stepId?: string }) {
  return request<{ splicingList: any[] }>({
    url: '/workflow/step/splicing',
    method: 'get',
    params: {
      instId: params.instId,
      stepId: params.stepId
    }
  });
}

// 步骤设置 DTO
export interface StepSettingDTO {
  id?: string;
  definitionId?: string;
  name?: string;
  type?: string;
  assigneeType?: string;
  assigneeId?: string;
  assigneeName?: string;
  signRule?: string;
  signRuleValue?: number;
  opinionRequired?: boolean;
  attachmentRequired?: boolean;
  allowAddSign?: boolean;
  allowRemoveSign?: boolean;
  formId?: string;
  formName?: string;
  sort?: number;
}

// 操作日志 DTO
export interface OperateLogDTO {
  instId?: string;
  stepId?: string;
  taskId?: string;
  operateType?: string;
  content?: string;
  userId?: string;
  userName?: string;
  /** 审批意见（JSON 序列化后的字符串） */
  opinion?: string;
  /** 审批结果（1=同意 / 2=不同意） */
  approvalResult?: string;
  /** IP 地址 */
  ipAddress?: string;
  /**
   * 操作变更详情（JSON 序列化）
   * 结构示例：
   * {
   *   "formFields": [
   *     { "field": "fieldA", "label": "申请人", "before": "张三", "after": "李四", "type": "text" },
   *     { "field": "fieldB", "label": "金额", "before": "", "after": "1000", "type": "number" }
   *   ],
   *   "attachments": [
   *     { "name": "合同.pdf", "before": null, "after": "http://..." }
   *   ],
   *   "opinion": { "before": "", "after": "同意此申请" },
   *   "participants": { "before": "user1", "after": "user1,user2" }
   * }
   */
  extraData?: string;
}

// 启动设置 DTO
export interface BootSettingsDTO {
  flowId?: string;
  bootCreateStatus?: number;
  bootCreateValue?: string;
  traditionCreateStatus?: number;
  traditionCreateValue?: string;
  [key: string]: unknown;
}

// 报表数据请求
export interface ReportValueReq {
  definitionId?: string;
  categoryId?: string;
  startDate?: string;
  endDate?: string;
  [key: string]: unknown;
}

// 导出流程数据请求
export interface ExportFlowDataReq {
  definitionId?: string;
  categoryId?: string;
  startDate?: string;
  endDate?: string;
  [key: string]: unknown;
}

/** 保存步骤设置 */
export function fetchSaveStepSetting(data: StepSettingDTO) {
  return request<string | number>({
    url: '/workflow/step/definition/save',
    method: 'post',
    data
  });
}

/** 保存流程模型
 *
 * 20261015-类型加固：业务弹窗传 ModelBusinessFormPayload（全量、可空字段显式 null），
 * 引导等旧调用方传 Partial<FlowDefinition>，两者都收，避免再退回 any。
 */
export function fetchSaveModel(data: ModelBusinessFormPayload | Partial<FlowDefinition>) {
  return request<string | number>({
    url: '/workflow/model/create',
    method: 'post',
    data
  });
}

/** 更新流程模型
 *
 * 20261015-语义说明：后端 ModelApplicationService.updateModel 对业务表单字段是
 * 「全量覆盖」，null 会真的写库（支持清空）；modelEditorJson/formJson/formType
 * 仍是「传了才改」，避免业务弹窗把 BPMN XML 冲掉。
 */
export function fetchUpdateModel(id: string | number, data: ModelBusinessFormPayload | Partial<FlowDefinition>) {
  return request<void>({
    url: `/workflow/model/update/${id}`,
    method: 'put',
    data
  });
}

/** 部署流程（真正部署到 Flowable 引擎）
 *
 * 调 POST /flow/model/{id}/deploy（FlowModelController#deploy），把指定 id 的流程模型
 * 真正部署到 Flowable 引擎，生成 act_re_procdef 记录。
 *
 * 历史坑：之前调 /workflow/model/publish/{id}（ModelController#publishModel），
 * 那个接口只是更新 fe_wf_model.status='published'，并不调用 Flowable 引擎，
 * 导致前端显示部署成功但 act_re_procdef 表里没有新记录，发起流程失败。
 */
export function fetchDeployModel(modelId: string) {
  return request<string | number>({
    url: `/flow/model/${modelId}/deploy`,
    method: 'post'
  });
}

/** 取消发布流程模型（草稿化） */
export function fetchUndeployModel(modelId: string) {
  return request<void>({
    url: `/workflow/definition/undeploy/${modelId}`,
    method: 'post'
  });
}

/**
 * 获取模型详情 —— 调用 model.ts 的新接口 /flow/model/{id}
 * 原因：index.ts 旧版 fetchModelDetail 调 /workflow/model/detail/{id}，
 * 后端 ModelController 要求 Long，同样会因 String id 报错。
 */
// （旧版 fetchModelDetail 已删除，统一从 ./model 导出，避免重复）

/**
 * 删除流程模型（逻辑删除）
 *
 * POST /workflow/model/delete
 * 后端将 del_flag 设为 1，模型进入回收站状态
 *
 * @param modelId 模型ID
 */
export function fetchDeleteModel(modelId: string | number) {
  return request<void>({
    url: '/workflow/model/delete',
    method: 'post',
    params: { modelId: String(modelId) }
  });
}

/**
 * 恢复已删除的流程模型
 *
 * GET /workflow/model/restore
 * 后端将 del_flag 设回 0，恢复模型正常使用
 *
 * @param modelId 模型ID
 */
export function fetchRestoreModel(modelId: string | number) {
  return request<void>({
    url: '/workflow/model/restore',
    method: 'get',
    params: { modelId: String(modelId) }
  });
}

/**
 * 彻底删除模型（物理删除，列表立即消失）
 *
 * POST /workflow/model/authenticDelModelInfo
 * 接口行为：物理删除 fe_wf_model WHERE id=#{modelId}
 *
 * @param modelId 模型ID
 */
export function fetchPurgeModel(modelId: string | number) {
  return request<void>({
    url: '/workflow/model/authenticDelModelInfo',
    method: 'post',
    params: { modelId: String(modelId) }
  });
}

/**
 * 更新模型外部使用权限
 *
 * POST /workflow/model/{id}/external-use?externalUse=0|1
 * 设置模型是否允许外部系统调用
 *
 * 20261102-修复（审计项②）：原 url 写成 `/workflow/model/updateModelExternalUse`
 * 并以 `modelId` 传参，后端**不存在**该映射（ModelController 只有
 * `@PostMapping("/{id}/external-use")` + `@RequestParam Integer externalUse`），
 * 所以这个开关点了必定 404。现在改成路径参数 + 与后端同名的 `externalUse` 查询参数。
 * 注意：id 走 PathVariable，必须 encodeURIComponent，避免含特殊字符时把路径切碎。
 *
 * @param id 模型ID（后端 resolve() 兼容 Long / procdefId / deploymentId）
 * @param externalUse 0=不允许, 1=允许
 */
export function fetchUpdateExternalUse(id: string, externalUse: number) {
  return request<void>({
    url: `/workflow/model/${encodeURIComponent(String(id))}/external-use`,
    method: 'post',
    params: { externalUse }
  });
}

/** 获取流程步骤列表 */
export function fetchProcStepList(params: {
  modelId: string;
  starter?: string;
  procid?: string;
  instId?: string;
  taskId?: string;
}) {
  return request<StepDefinition[]>({
    url: '/workflow/step/definition/list',
    method: 'get',
    params
  });
}

/** 获取流程步骤和表单 */
export function fetchProcStepAndFormList(modelId: string) {
  return request<StepDefinition[]>({
    url: '/model/getProcStepAndFormList',
    method: 'get',
    params: { modelId }
  });
}

/** 获取步骤默认表单 */
export function fetchStepDefaultForm(params: { modelId?: string; stepId?: string; procId?: string; instId?: string }) {
  return request<Record<string, unknown>>({
    url: '/workflow/step/definition/default-form',
    method: 'get',
    params
  });
}

/** 获取表单字段列表 */
export function fetchFormFieldList(formId: string) {
  return request<Array<{ fieldId: string; fieldName: string; fieldLabel: string }>>({
    url: `/workflow/form/${formId}/fields`,
    method: 'get'
  });
}

/** 获取流程步骤对应的表单列表 */
export function fetchStepFormList(modelId: string, stepId?: string) {
  return request<Array<{ formId: string; formName: string }>>({
    url: '/workflow/step/form/list',
    method: 'get',
    params: { modelId, stepId }
  });
}

/** 获取模型详情 —— 重定向到 model.ts 新接口，详见上面的注释 */
// （旧版 fetchModelDetail 已删除，统一从 ./model 导出，避免重复）

/** 获取OA步骤 */
export function fetchOaSteps(modelId: string) {
  return request<StepDefinition[]>({
    url: '/model/getoasteps',
    method: 'get',
    params: { procId: modelId }
  });
}

/** 保存OA步骤 */
export function fetchSaveOaStep(data: StepSettingDTO) {
  return request<string | number>({
    url: '/model/saveoastep',
    method: 'post',
    data
  });
}

/** 获取OA视图步骤 */
export function fetchOavSteps(modelId: string) {
  return request<StepDefinition[]>({
    url: '/model/getoavsteps',
    method: 'get',
    params: { procId: modelId }
  });
}

/** 保存OA视图步骤 */
export function fetchSaveOavStep(data: StepSettingDTO) {
  return request<string | number>({
    url: '/model/saveoavstep',
    method: 'post',
    data
  });
}

/** 删除OA视图步骤 */
export function fetchDeleteOavStep(id: string) {
  return request<string | number>({
    url: `/model/deloavstep/${id}`,
    method: 'post'
  });
}

/** 获取步骤设置
 * 20260805-P0-fix：必须传 procVersion，按 (modelId, procVersion, stepId) 三元组读取，
 * 否则会跨版本读到错误版本的配置（旧的实现是 findLatest，会取任意最新版本）。
 * @param procVersion 业务版本号（必填）
 * @param tab Tab名称（可选），用于懒加载。空则返回完整配置
 *  前端 ProcessDefSet 名与后端别名均可：
 *  basic|opinion|visibility|timelimit |
 *  button|buttonConfiguration | user|participant |
 *  form | automation|processRouters | attach|stepAppendFun |
 *  collaboration|sign | storage|fileSave | data|dataOperation |
 *  ledger|ledgerConfig | operation|operationConfig |
 *  kanban|kanbanConfig | splicing|splicingSet
 */
export function fetchGetStepSetting(modelId: string, procVersion: number, stepId: string, tab?: string) {
  if (procVersion == null || procVersion < 1) {
    throw new Error('[fetchGetStepSetting] procVersion 必填且 >= 1（按三元组读取）');
  }
  const params: Record<string, string | number> = { modelId, procVersion, stepId };
  if (tab) params.tab = tab;
  return request<any>({
    url: '/workflow/step/setting/get',
    method: 'get',
    params
  });
}

/**
 * 批量加载所有步骤的完整配置。
 *
 * 【优化说明】替代多次单步骤单 Tab 懒加载请求，一次返回所有步骤的完整配置数据。
 *
 * 请求体：
 * {
 *   modelId: string;
 *   stepIds: string[];
 * }
 *
 * 响应 data:
 * {
 *   items: StepSettingVO[];     // 每个步骤的完整配置（含所有 Tab 字段）
 *   emptyStepIds: string[];    // 无配置数据的步骤 ID 列表
 *   latestUpdatedAt: number;   // 整版本最大 updateTime（毫秒），与 /last-updated 同口径
 * }
 *
 * @see POST /workflow/step/setting/batch-get
 */
export function fetchBatchGetStepSettings(modelId: string, stepIds: string[], procVersion?: number) {
  return request<{
    items: any[];
    emptyStepIds: string[];
    /**
     * 该 model+版本 下所有配置的最大 updateTime（毫秒）。
     * 2026-10-05-chenweihua：语义已与 /last-updated?procVersion 完全对齐（整版本聚合），
     * 可直接用作变更检测基准；跨版本/子集口径的歧义已消除。
     */
    latestUpdatedAt?: number;
  }>({
    url: '/workflow/step/setting/batch-get',
    method: 'post',
    data: { modelId, stepIds, procVersion }
  });
}

/**
 * 获取指定 modelId 下所有步骤配置的最新更新时间（毫秒级时间戳）
 * <p>用于跨设备/多端缓存失效检测：前端轮询此值，发现变化则重新加载。
 *
 * <p>2026-10-05-chenweihua：新增可选 procVersion。原实现只按 modelId 取"跨版本最大 update_time"，
 * 导致编辑 v9 会让正在查看 v8 的页面误判为"有远程更新"并触发一次无意义的静默刷新。
 * 传入 procVersion 后时间戳按版本隔离，变更检测才与"按流程按版本存取"的语义一致。
 * 不传时后端保持原跨版本行为（向后兼容）。
 *
 * @param modelId 模型ID
 * @param procVersion 流程版本号（可选；建议传，做到按版本精确检测）
 * @returns {Promise<{modelId: string, lastUpdated: number}>} lastUpdated 是毫秒时间戳（13位），无数据时为 0
 */
export function fetchStepSettingLastUpdated(modelId: string, procVersion?: number) {
  return request<{
    modelId: string;
    lastUpdated: number;
  }>({
    url: '/workflow/step/setting/last-updated',
    method: 'get',
    params: { modelId, procVersion }
  });
}

/** 获取流程版本列表（用于步骤配置页面）- 按modelKey */
export function fetchProcessVersions(modelKey: string) {
  return request<
    Array<{
      procId: string;
      version: number;
      status: number;
      procName: string;
      createTime: string;
      updateTime: string;
    }>
  >({
    url: `/workflow/definition/key/${encodeURIComponent(modelKey)}/versions`,
    method: 'get'
  });
}

/** 获取流程版本列表（用于步骤配置页面）- 按modelId，20260805修复 */
export function fetchProcessVersionsByModelId(modelId: string) {
  return request<
    Array<{
      procId: string;
      version: number;
      status: number;
      procName: string;
      createTime: string;
      updateTime: string;
    }>
  >({
    url: `/workflow/definition/model/${encodeURIComponent(modelId)}/versions`,
    method: 'get'
  });
}

/** 批量保存步骤设置（包含配置） */
export function fetchSaveStepSettingBatch(data: {
  modelId: string;
  flowId?: string;
  procId?: string;
  procVersion?: number;
  steps: Array<{
    stepId: string;
    stepName: string;
    opinionConfig?: any;
    basicOptions?: any;
    visibilityConfig?: any;
    timeLimitConfig?: any;
    publicAttAuthority?: any;
    stepIconConfig?: any;
    efficiencyConfig?: any;
    buttonConfig?: any;
  }>;
  /** 乐观锁 etag；首次保存传 '*' */
  etag?: string;
}) {
  return request<any>({
    url: '/workflow/step/setting/save',
    method: 'post',
    data,
    headers: {
      // 20260805-fix：后端强制要求 If-Match 头（乐观锁），首次保存传 * 绕过检查
      'If-Match': data.etag ?? '*'
    }
  });
}

// ============================================================
// 流程实例 API
// ============================================================

// ============================================================
// 流程发起 API
// ============================================================

/** 启动流程请求参数 */
export interface StartProcessParams {
  /** 流程定义ID */
  procId: string;
  /** 流程定义Key（可选，优先使用） */
  procKey?: string;
  /** 业务标题 */
  title?: string;
  /** 紧急程度 */
  urgency?: string;
  /** 表单数据 */
  formData?: Record<string, any>;
  /** 流程变量 */
  variables?: Record<string, any>;
  /** 第一个处理人ID */
  firstAssigneeId?: string;
}

// StartProcessResp 已从 types.ts 导入，此处使用导入的定义

/**
 * 启动流程
 * @description 发起一个新的流程实例 */
export function fetchStartProcess(data: StartProcessParams) {
  return request<StartProcessResp>({
    url: '/workflow/process/instance/start',
    method: 'post',
    data,
    timeout: 60000
  });
}

/**
 * 获取流程发起表单
 * @description 根据流程Key获取发起流程所需的表单配置 */
export function fetchProcessStartForm(procKey: string) {
  return request<string>({
    url: `/workflow/process/instance/start/form/${procKey}`,
    method: 'get'
  });
}

/**
 * 获取流程定义详情
 * @description 根据流程Key获取流程定义详细信息
 */
export function fetchProcessDefinition(procKey: string) {
  return request<FlowDefinitionDetail>({
    url: `/workflow/process/instance/definition/${procKey}`,
    method: 'get'
  });
}

/**
 * 保存流程表单数据
 * @description 保存流程发起时的表单数据
 */
export function fetchSaveProcessFormData(instId: string, formData: Record<string, any>) {
  return request<void>({
    url: '/workflow/process/instance/start/form/save',
    method: 'post',
    params: { instId },
    data: formData
  });
}

/** 获取流程实例 */
export function fetchProcessInstance(instId: string) {
  return request<FlowInstance>({
    url: `/workflow/process/instance/${instId}`,
    method: 'get'
  });
}

/** 获取我的流程 */
export function fetchMyProcess(params?: { userId?: string; status?: string; page?: number; size?: number }) {
  return request<FlowTaskListResp>({
    url: '/workflow/process/instance/my',
    method: 'get',
    params
  });
}

/** 获取我发起任务 */
export function fetchMyApplyTasks(params?: {
  userId?: string;
  keyword?: string;
  sn?: string;
  categoryId?: string;
  page?: number;
  pageNum?: number;
  size?: number;
  pageSize?: number;
}) {
  return request<
    FlowTaskListResp | { list?: FlowTask[]; total?: number; totalCount?: number; pageNum?: number; pageSize?: number }
  >({
    url: '/workflow/task/my-apply',
    method: 'get',
    params
  });
}

/** 获取流程情况（旧接口 锣/workflow/process/instance/profile） */
export function fetchInstProfile(params: {
  procId?: string;
  instId?: string;
  stepId?: string;
  open?: string;
  taskId?: string;
  view?: string;
  power?: string;
  // 20260728-新增：用户手动切换的步骤 ID（详情页步骤条点击切换时传入）。
  // 不传时走后端默认聚合逻辑；传入时优先按该 step 的 stepSetting 取 formConfig/funList/flag 等。
  activeStepId?: string;
}) {
  return request<FlowProfile>({
    url: '/workflow/process/instance/profile',
    method: 'get',
    params
  });
}

/** 获取流程实例列表 */
export function fetchInstList(params?: FlowInstanceQuery) {
  return request<FlowTaskListResp>({
    url: '/workflow/process/instance/page',
    method: 'post',
    data: params
  });
}

/** 获取流程实例列表 */
export function fetchAllInstList(params?: {
  me?: string;
  deptId?: string;
  status?: string;
  page?: number;
  size?: number;
}) {
  return request<FlowTaskListResp>({
    url: '/workflow/process/instance/list',
    method: 'get',
    params
  });
}

/** 获取我的实例列表 */
export function fetchMyInstList(params?: FlowInstanceQuery) {
  return request<FlowTaskListResp>({
    url: '/workflow/process/instance/my',
    method: 'get',
    params
  });
}

/** 挂起流程实例 */
export function fetchSuspendProcess(instId: string) {
  return request<void>({
    url: `/workflow/process/instance/${instId}/suspend`,
    method: 'put'
  });
}

/** 激活流程实例 */
export function fetchActivateProcess(instId: string) {
  return request<void>({
    url: `/workflow/process/instance/${instId}/activate`,
    method: 'put'
  });
}

/** 终止流程实例 */
export function fetchStopProcess(data: { instId: string; stepId?: string }) {
  return request<string | number>({
    url: `/workflow/process/instance/${data.instId}/terminate`,
    method: 'post',
    data
  });
}

/** 删除流程实例 */
export function fetchDeleteProcess(data: { instId?: string; procId?: string }) {
  return request<string | number>({
    url: `/workflow/process/instance/${data.instId || ''}`,
    method: 'delete'
  });
}

/** 恢复流程实例 */
export function fetchRestoreProcess(data: { instId?: string; procId?: string }) {
  return request<string | number>({
    url: `/workflow/process/instance/${data.instId || ''}/restore`,
    method: 'post'
  });
}

/** 编辑删除流程 */
export function fetchLogicDelete(data: { instId?: string; procId?: string }) {
  return request<string | number>({
    url: `/workflow/process/instance/${data.instId || ''}/logic`,
    method: 'delete'
  });
}

/** 获取流程数据 */
export function fetchFlowData(params?: { me?: string; procId?: string; instId?: string }) {
  return request<Record<string, unknown>>({
    url: `/workflow/process/instance/${params?.instId || ''}/data`,
    method: 'get',
    params
  });
}

/** 更新紧急程度 */
export function fetchChangeUrgency(data: { instId: string; urgency: string }) {
  return request<string | number>({
    url: `/workflow/process/instance/${data.instId}/urgency`,
    method: 'put',
    params: { urgency: data.urgency }
  });
}

/** 更新工作名称 */
export function fetchUpdateWorkName(data: { instId: string; workName: string }) {
  return request<string | number>({
    url: `/workflow/process/instance/${data.instId}/workName`,
    method: 'put',
    params: { workName: data.workName }
  });
}

/** 收藏流程 */
export function fetchFavoriteProcess(procInstId: string) {
  return request<string | number>({
    url: `/workflow/process/instance/${procInstId}/favorite`,
    method: 'post'
  });
}

/** 取消收藏 */
export function fetchCancelFavoriteProcess(procInstId: string) {
  return request<string | number>({
    url: `/workflow/process/instance/${procInstId}/favorite`,
    method: 'delete'
  });
}

/** 取消收藏（别名，兼容收藏列表页面） */
export function fetchCancelFavorite(params: { instanceId: string }) {
  return request<string | number>({
    url: `/workflow/process/instance/${params.instanceId}/favorite`,
    method: 'delete'
  });
}

/**
 * 按流程定义Key收藏
 * @description 对应后端 FavoriteProcessController，按 procKey 收藏流程定义（适用于流程发起页）
 */
export function fetchFavoriteByProcKey(procKey: string) {
  return request<void>({
    url: '/workflow/favorite/',
    method: 'post',
    params: { procKey }
  });
}

/**
 * 按流程定义Key取消收藏
 * @description 对应后端 FavoriteProcessController，DELETE /workflow/favorite/{procKey}
 */
export function fetchCancelFavoriteByProcKey(procKey: string) {
  return request<void>({
    url: `/workflow/favorite/${procKey}`,
    method: 'delete'
  });
}

/** 获取收藏数量 */
export function fetchFavoriteCount() {
  return request<number>({
    url: '/workflow/badge/getTotalBadge',
    method: 'get'
  });
}

/** 获取收藏列表 */
export function fetchFavoriteList(params: { pageNum?: number; pageSize?: number; keyword?: string }) {
  return request<{
    data: {
      list: FlowInstance[];
      total: number;
      pageNum: number;
      pageSize: number;
    };
  }>({
    url: '/workflow/badge/list',
    method: 'get',
    params: {
      pageNum: params.pageNum || 1,
      pageSize: params.pageSize || 20,
      keyword: params.keyword || undefined
    }
  });
}

/** 获取Flowable信息
 * 20260722-修复：路径从 /process/getFlowableInfo 改为 /workflow/process/getFlowableInfo，
 * 对齐 RuoYi V5 后端 WorkflowProcessLegacyCompatController 的实际端点。
 */
export function fetchFlowableInfo(params: { modelId?: string; data?: string }) {
  return request<Record<string, unknown>>({
    url: '/workflow/process/getFlowableInfo',
    method: 'get',
    params
  });
}

// ============================================================
// 流程任务 API
// ============================================================

/** 获取待办任务 */
export function fetchTodoTasks(params?: {
  userId?: string;
  procId?: string;
  stepId?: string;
  name?: string;
  sn?: string;
  fromdate?: string;
  todate?: string;
  keyword?: string;
  categoryId?: string;
  page?: number;
  pageNum?: number;
  size?: number;
  pageSize?: number;
}) {
  return request<
    FlowTask[] | { list?: FlowTask[]; total?: number; totalCount?: number; pageNum?: number; pageSize?: number }
  >({
    url: '/workflow/task/todo',
    method: 'get',
    params
  });
}

/** 获取已办任务 */
export function fetchDoneTasks(params?: {
  userId?: string;
  page?: number;
  size?: number;
  name?: string;
  sn?: string;
  fromdate?: string;
  todate?: string;
}) {
  return request<FlowTaskListResp>({
    url: '/workflow/task/done',
    method: 'get',
    params
  });
}

/** 获取已办任务数量 */
export function fetchDoneTasksCount(userId?: string) {
  return request<number>({
    url: '/workflow/task/done/count',
    method: 'get',
    params: { userId }
  });
}

/**
 * 20260801-性能优化：approval 页批量统计5路数量（待办/已办/我的申请/抄送/我的抄送）。
 * <p>与 line 2010 的 {@link fetchTaskCounts}（用于 monitor 流程统计）语义完全不同，所以用独立函数名避免命名冲突。
 * <p>用法：approval 页 updateCounts() 在无 formId 时直接调本接口，1 次请求替代 6 次全量列表拉取。
 * <p>对应后端端点：{@code GET /workflow/task/counts}
 */
export function fetchApprovalCounts(userId?: string) {
  return request<{
    todoCount: number;
    doneCount: number;
    myApplyCount: number;
    ccCount: number;
    myCcCount: number;
    // 20260804-新增：每个 tab 对应的"运行中"实例数，用于 tab 右上角角标
    myApplyRunningCount: number;
    doneRunningCount: number;
    ccRunningCount: number;
    myCcRunningCount: number;
    allRunningCount: number;
  }>({
    url: '/workflow/task/counts',
    method: 'get',
    params: { userId }
  });
}

/** 获取任务详情 */
export function fetchTaskDetail(taskId: string) {
  return request<FlowTask>({
    url: `/workflow/task/${taskId}`,
    method: 'get'
  });
}

/** 完成任务 */
export function fetchCompleteTask(data: {
  taskId: string;
  opinion?: string;
  approvalResult?: string;
  nextStepId?: string;
  targetUserId?: string;
  targetUserIds?: string[];
  variables?: Record<string, any>;
  formData?: Record<string, any>;
}) {
  return request<void>({
    url: '/workflow/task/complete',
    method: 'post',
    data
  });
}

/** 驳回任务 */
export function fetchRejectTask(data: { taskId: string; opinion?: string }) {
  return request<void>({
    url: '/workflow/task/reject',
    method: 'post',
    data
  });
}

/** 驳回到指定步骤 */
export function fetchRejectToStep(data: { taskId: string; targetStepId: string; opinion?: string }) {
  return request<void>({
    url: '/workflow/task/reject/to-step',
    method: 'post',
    data
  });
}

/** 获取可驳回的步骤 */
export function fetchRejectableSteps(taskId: string) {
  return request<StepDefinition[]>({
    url: `/workflow/task/${taskId}/rejectable-steps`,
    method: 'get'
  });
}

/** 撤回流程 */
export function fetchWithdrawProcess(data: { instId: string; opinion?: string }) {
  return request<void>({
    url: '/workflow/task/withdraw',
    method: 'post',
    data
  });
}

/** 委托任务 */
export function fetchDelegateTask(data: { taskId: string; targetUserId: string }) {
  return request<void>({
    url: '/workflow/task/delegate',
    method: 'post',
    data
  });
}

/** 转派任务 */
export function fetchTransferTask(data: { taskId: string; targetUserId: string }) {
  return request<void>({
    url: '/workflow/task/transfer',
    method: 'post',
    data
  });
}

/** 加签 */
export function fetchAddSign(data: { instId: string; stepId: string; targetUserId: string; signType?: string }) {
  return request<string>({
    url: '/workflow/task/add-sign',
    method: 'post',
    data
  });
}

/** 减签 */
export function fetchRemoveSign(data: { taskId: string; targetUserId: string; opinion?: string }) {
  return request<string>({
    url: '/workflow/task/remove-sign',
    method: 'post',
    data
  });
}

/** 获取下一步骤 */
export function fetchNextSteps(taskId: string) {
  return request<StepDefinition[]>({
    url: `/workflow/task/${taskId}/next-steps`,
    method: 'get'
  });
}

/** 20260731-新增：获取"退回上一步"的来源步骤（单条） */
export function fetchPreviousSourceStep(taskId: string) {
  return request<{ stepId?: string; stepName?: string; assignee?: string }>({
    url: `/workflow/task/${taskId}/previous-source-step`,
    method: 'get'
  });
}

/** 20260731-新增：获取"自由提交"候选步骤 = 流程所有 UserTask */
export function fetchAllSubmitSteps(taskId: string) {
  return request<StepDefinition[]>({
    url: `/workflow/task/${taskId}/all-submit-steps`,
    method: 'get'
  });
}

/** 提交任务 */
export function fetchSubmitTask(data: {
  taskId?: string;
  opinion?: string;
  approvalResult?: string;
  nextStepId?: string;
  /** 主办人 userId（逗号分隔）。对应后端 TaskActionDTO.sponsor。 */
  sponsor?: string;
  /** 经办人 userId 列表（逗号分隔）。对应后端 TaskActionDTO.participants。 */
  participants?: string;
  /** 20261121-chenweihua：最终抄送人（逗号分隔；空串=不抄送；不传=用步骤预设）。对应后端 TaskActionDTO.ccUserIds。 */
  ccUserIds?: string;
  /** 兼容字段：sponsor + participants 合并。 */
  targetUserId?: string;
  variables?: Record<string, any>;
  formData?: Record<string, any>;
}) {
  // 20261121-chenweihua：D3 会签 —— 后端返回提示文案（如"会签意见已记录，待主办人提交"），
  // 正常推进时为 null；前端优先展示该文案，让用户知道本次是"记录意见"还是"推进流程"。
  return request<string | null>({
    url: '/workflow/task/complete',
    method: 'post',
    data
  });
}

/** 退回上一步 */
/** 退回上一步
 * 20260722-修复：路径从 /process/backPrevStep 改为 /workflow/process/backPrevStepLegacy，
 * 对齐 RuoYi V5 后端 WorkflowOperationCompatController 的实际端点。
 * 用于 ProcessTable / ProcessMyApply / ProcessBtn 等"撤回"场景。
 */
export function fetchBackPrevStep(data: {
  taskId?: string;
  instId?: string;
  stepId?: string;
  opinion?: string;
  me?: string;
}) {
  return request<void>({
    url: '/workflow/process/backPrevStepLegacy',
    method: 'post',
    params: data
  });
}

/** 会签提交 */
export function fetchStepSignSubmit(data: {
  instId?: string;
  stepId?: string;
  targetUserId?: string;
  signType?: string;
}) {
  return request<string | number>({
    url: '/workflow/task/add-sign/typed',
    method: 'post',
    data
  });
}

/** 获取会签用户 */
export function fetchSignUsers(params: { instId: string; stepId: string }) {
  return request<string[]>({
    url: '/workflow/task/sign/users',
    method: 'get',
    params
  });
}

/** 获取会签进度 */
export function fetchSignProgress(params: { instId: string; stepId: string }) {
  return request<Record<string, unknown>>({
    url: '/workflow/task/sign/progress',
    method: 'get',
    params
  });
}

/** 加签指定类型 */
export function fetchAddSignTyped(data: { instId: string; stepId: string; targetUserId: string; signType?: string }) {
  return request<string>({
    url: '/workflow/task/add-sign/typed',
    method: 'post',
    data
  });
}

/** 减签指定类型 */
export function fetchRemoveSignTyped(data: { taskId: string; targetUserId: string; opinion?: string }) {
  return request<string>({
    url: '/workflow/task/remove-sign/typed',
    method: 'post',
    data
  });
}

/** 获取任务列表 */
export function fetchTaskList() {
  return request<FlowTask[]>({
    url: '/workflow/task/todo',
    method: 'get'
  });
}

/** 获取待办任务列表 */
export function fetchTasks() {
  return request<FlowTask[]>({
    url: '/workflow/task/todo',
    method: 'get'
  });
}

/** 添加临时处理人 */
export function fetchAddTempSignUser(data: {
  instId?: string;
  stepId?: string;
  userId?: string;
  taskId?: string;
  targetUserId?: string;
  opinion?: string;
}) {
  return request<string | number>({
    url: '/workflow/task/add-temp-sign',
    method: 'post',
    data
  });
}

/** 转发任务 */
export function fetchForwardTask(data: { taskId: string; targetUserId: string; opinion?: string }) {
  return request<void>({
    url: '/workflow/task/forward',
    method: 'post',
    data
  });
}

/** 获取实例任务列表 */
export function fetchTasksByInstance(instId: string) {
  return request<FlowTask[]>({
    url: `/workflow/task/instance/${instId}`,
    method: 'get'
  });
}

// ============================================================
// 流程操作 API
// ============================================================

/** 退回流程 */
export function fetchBackProcess(data: { instId: string; taskId?: string; opinion?: string }) {
  return request<void>({
    url: '/workflow/operation/back',
    method: 'post',
    data
  });
}

/** 催办流程 */
export function fetchUrgeProcess(data: { instId: string; message?: string }) {
  return request<void>({
    url: '/workflow/operation/urge',
    method: 'post',
    data
  });
}

/** 催办流程（旧接口） */
export function fetchWorkFlowInstUrge(data: { instId: string; stepId?: string }) {
  return request<string | number>({
    url: '/workflow/operation/urge',
    method: 'post',
    data
  });
}

/** 订阅流程动态 */
export function fetchSubscribeProcess(instId: string) {
  return request<void>({
    url: '/workflow/process/flowSubscribe',
    method: 'post',
    params: { instId }
  });
}

/** 取消订阅流程动态 */
export function fetchCancelSubscribeProcess(instId: string) {
  return request<void>({
    url: '/workflow/process/cancelSubscribe',
    method: 'post',
    params: { instId }
  });
}

/** 抄送流程 */
export function fetchCCProcess(data: { instId: string; targetUserId: string; reason?: string }) {
  /**
   * 20260722-修复：路径从 /workflow/operation/cc 改为 /workflow/operation/compat/cc，
   * 对齐 RuoYi V5 后端 WorkflowOperationCompatController 的实际端点。
   * 用于流程详情页的"抄送"按钮，将流程抄送给指定用户。
   */
  return request<void>({
    url: '/workflow/operation/compat/cc',
    method: 'post',
    data
  });
}

/** 获取我的抄送 */
export function fetchMyCC(params?: CcTaskQuery) {
  return request<CcTaskRecord[]>({
    url: '/workflow/operation/cc/my',
    method: 'get',
    params
  });
}

/** 获取未读抄送 */
export function fetchUnreadCC(userId?: string) {
  return request<CcTaskRecord[]>({
    url: '/workflow/operation/cc/unread',
    method: 'get',
    params: { userId }
  });
}

/** 标记抄送已阅 */
export function fetchMarkCCRead(ccId: string) {
  return request<void>({
    url: `/workflow/operation/cc/read/${ccId}`,
    method: 'post'
  });
}

/** 转派实例用户（旧接口） */
export function fetchTransferInstUser(data: { instId: string; stepId?: string; targetUserId: string }) {
  return request<string | number>({
    url: '/workflow/task/transfer',
    method: 'post',
    data
  });
}

/**
 * 20261126-chenweihua：监控转交——把实例当前步骤的全部待办办理人整体改派为「主办+经办」。
 * 对应后端 ProcessMonitorController /workflow/monitor/transfer（管理员权限）。
 */
export function fetchMonitorTransfer(data: {
  instId?: string;
  stepId?: string;
  hostUserId: string;
  handlerUserIds: string[];
}) {
  return request<void>({
    url: '/workflow/monitor/transfer',
    method: 'post',
    data
  });
}

/** 委托实例用户（旧接口） */
export function fetchEntrustInstUser(data: { instId: string; stepId?: string; targetUserId: string }) {
  return request<string | number>({
    url: '/workflow/task/delegate',
    method: 'post',
    data
  });
}

/** 挂起流程（旧接口） */
export function fetchProcessInstHoldUp(data: { instId: string; stepId?: string }) {
  return request<string | number>({
    url: `/workflow/process/instance/${data.instId}/suspend`,
    method: 'put'
  });
}

/** 获取流程监控实例列表 */
export function fetchMonitorInstList(params?: {
  categoryId?: string;
  name?: string;
  sn?: string;
  status?: string;
  fromdate?: string;
  todate?: string;
  page?: number;
  size?: number;
  pageNo?: number;
  pageSize?: number;
}) {
  return request<FlowTaskListResp>({
    url: '/workflow/monitor/page',
    method: 'get',
    params
  });
}

/** 监控页终止流程实例 */
export function fetchStopProcessInst(data: { instId?: string; stepId?: string; reason?: string; operatorId?: string }) {
  /**
   * 20260722-修复：路径从 /workflow/monitor/stop 改为 /workflow/process/instance/stop，
   * 对齐 RuoYi V5 后端 WorkflowOperationCompatController 的实际端点。
   * 用于流程详情页的"结束流程"按钮。
   */
  return request<string | number>({
    url: '/workflow/process/instance/stop',
    method: 'post',
    data
  });
}

/** 监控页删除流程实例 */
export function fetchDeleteProcessInst(data: { instId?: string; procId?: string }) {
  return fetchDeleteProcess(data);
}

/** 监控页恢复流程实例 */
export function fetchRestoreProcessInst(data: { instId?: string; procId?: string }) {
  return fetchRestoreProcess(data);
}

/** 监控页彻底删除流程实例 */
export function fetchDeleteLogic(data: { instId?: string; procId?: string }) {
  return fetchLogicDelete(data);
}

/** 20260718-新增：监控页恢复已终止流程 */
export function fetchRestartProcessInst(data: { instId?: string; operatorId?: string }) {
  return request<string | number>({
    url: '/workflow/monitor/restart',
    method: 'post',
    data
  });
}

/** 获取流程监控操作日志 */
export function fetchGetFlowLogList(params?: {
  instId?: string;
  stepId?: string;
  userName?: string;
  content?: string;
  startDate?: string;
  endDate?: string;
  pageNo?: number;
  pageSize?: number;
}) {
  return request<{ data?: OperateLogDTO[]; list?: OperateLogDTO[]; totalCount?: number; total?: number }>({
    url: '/workflow/monitor/log',
    method: 'get',
    params
  });
}

/** 删除定时提交
 * 20260722-修复：路径从 /process/deleteInstTimingSubmit 改为 /workflow/process/deleteInstTimingSubmit，
 * 对齐 RuoYi V5 后端 ProcessInstanceController 的实际端点。
 */
export function fetchDeleteInstTimingSubmit(taskId: string) {
  return request<string | number>({
    url: '/workflow/process/deleteInstTimingSubmit',
    method: 'post',
    params: { taskId }
  });
}

/** 联动按钮
 * 20260722-修复：路径从 /process/linkButton 改为 /workflow/process/linkButton，
 * 对齐 RuoYi V5 后端 WorkflowProcessLegacyCompatController 的实际端点。
 */
export function fetchLinkButton(params: { instId: string; stepId: string; buttonKey: string }) {
  return request<Record<string, unknown>>({
    url: '/workflow/process/linkButton',
    method: 'get',
    params
  });
}

/** 获取流程应用首页统计
 * 20260722-修复：路径从 /process/getFlowableInfo 改为 /workflow/process/getFlowableInfo，
 * 对齐 RuoYi V5 后端 WorkflowProcessLegacyCompatController 的实际端点。
 */
export function fetchGetFlowableInfo(params: { modelId?: string; data?: string }) {
  return request<{
    modelId?: string;
    nowMoth?: number;
    nowMothJB?: number;
    nowMothYD?: number;
    nowMothTH?: number;
    monthStart?: string;
    monthEnd?: string;
  }>({
    url: '/workflow/process/getFlowableInfo',
    method: 'get',
    params
  });
}

/** 订阅事件 */
export function fetchFlowSubscribe(params: { instId: string; type?: string }) {
  return request<string | number>({
    url: `/workflow/process/instance/${params?.instId || ''}/subscribe`,
    method: 'post',
    data: {
      instId: params?.instId,
      subscribeType: params?.type
    }
  });
}

/** 取消流程实例 */
export function fetchCancelProcess(instId: string, reason?: string) {
  return request<void>({
    url: `/workflow/process/${instId}/cancel`,
    method: 'post',
    data: { reason }
  });
}

/** 删除流程（旧接口） */
export function fetchDelete(data: { instId?: string; procId?: string }) {
  return request<string | number>({
    url: `/workflow/process/instance/${data.instId || ''}`,
    method: 'delete'
  });
}

// ============================================================
// 流程意见 API
// ============================================================

/**
 * 获取意见列表。
 * 修复 20260716：原 url 写为 /workflow/step/opinions，但当前后端 InstStepFrontendController
 * 的 RequestMapping 是 /inststep（注意：没有 /workflow 前缀），完整路径应为 /inststep/opinions。
 * 修改后与实际后端 InstStepFrontendController.getOpinions 对齐。
 */
export function fetchOpinionList(params: { instanceId: string; stepId?: string }) {
  return request<FlowOpinion[]>({
    url: '/inststep/opinions',
    method: 'get',
    params: { instId: params.instanceId, stepId: params.stepId }
  });
}

/**
 * 添加意见（与后端 StepFrontendController.addopinion 对齐，全部用 instId）。
 * 20260720-新增 attachments 字段支持意见附件：
 * - attachments 是 JSON 字符串（含 url/name 元素）
 * - 后端落库到 OpinionPO.attachments 列（fe_wf_opinion 表 attachments）
 * - 前端 detail.vue 把 opiattaches 序列化为该字符串传入
 * - 走 /workflow/step/addopinion/json 路径，attachments 作为请求体字段
 */
export function fetchAddOpinion(data: {
  instanceId: string;
  stepId?: string;
  content?: string;
  opinionType?: string;
  attachments?: string;
  /**
   * 20260720-新增：审批结果（1=同意 / 2=不同意，可选多选）。
   * 数组或字符串均可，内部标准化为 CSV 字符串。
   */
  approvalResult?: (string | number)[] | string | number;
}) {
  // 20260720-新增：标准化审批结果为 CSV 字符串
  let approvalCsv: string | undefined;
  if (data.approvalResult !== undefined && data.approvalResult !== null) {
    if (Array.isArray(data.approvalResult)) {
      approvalCsv = data.approvalResult
        .map(v => String(v))
        .filter(v => v !== '')
        .join(',');
    } else {
      approvalCsv = String(data.approvalResult);
    }
    if (!approvalCsv) approvalCsv = undefined;
  }

  // 含附件走 JSON 接口，避免 query 过长丢失
  if (data.attachments && data.attachments !== '[]') {
    return request<string | number>({
      url: '/workflow/step/addopinion/json',
      method: 'post',
      data: {
        instId: data.instanceId,
        stepId: data.stepId,
        content: data.content,
        opinionType: data.opinionType,
        attachments: data.attachments,
        approvalResult: approvalCsv
      }
    });
  }
  return request<string | number>({
    url: '/workflow/step/addopinion',
    method: 'post',
    params: {
      instId: data.instanceId,
      stepId: data.stepId,
      content: data.content,
      opinionType: data.opinionType,
      approvalResult: approvalCsv
    }
  });
}

/** 更新意见（与后端 StepFrontendController.updateeOpinion 对齐） */
export function fetchUpdateOpinion(data: { opinionId: string; content: string }) {
  return request<string | number>({
    url: '/workflow/step/updateeOpinion',
    method: 'post',
    params: { opinionId: data.opinionId, content: data.content }
  });
}

/** 删除意见（与后端 StepFrontendController.deleteOpinion 对齐） */
export function fetchDeleteOpinion(data: { opinionId: string }) {
  return request<string | number>({
    url: '/workflow/step/deleteOpinion',
    method: 'get',
    params: { opinionId: data.opinionId }
  });
}

/** 添加意见评分 */
export function fetchAddOpinionScore(data: { opinionId: string; score: number }) {
  return request<string | number>({
    url: '/workflow/comment/opinion-score',
    method: 'post',
    params: { opinionId: data.opinionId, score: data.score }
  });
}

// ============================================================
// 流程附件 API
// ============================================================

/** 获取附件列表（与后端 InstStepFrontendController.getAttachments 对齐，路径为 /workflow/inststep/list） */
export function fetchAttachmentList(params: { instanceId: string; stepId?: string }) {
  return request<FlowAttachment[]>({
    url: '/workflow/inststep/list',
    method: 'get',
    params: { instId: params.instanceId, stepId: params.stepId }
  });
}

/**
 * 保存公共附件元数据（流程实例/步骤附件）。
 * 流程：前端先把文件传到 /flowengine/file/upload?module=workflow（统一上传接口）拿到 url，
 * 再调本接口把元数据 + url 写入流程附件表。
 * 后端实现：InstStepFrontendController.addattach（POST /workflow/inststep/addattach）
 */
export function fetchUploadAttachment(data: {
  instId: string;
  stepId?: string;
  fileName: string;
  fileUrl: string;
  fileSize?: number;
}) {
  return request<FlowAttachment>({
    url: '/workflow/inststep/addattach',
    method: 'post',
    params: {
      instId: data.instId,
      stepId: data.stepId,
      fileName: data.fileName,
      fileUrl: data.fileUrl,
      fileSize: data.fileSize
    }
  });
}

/** 删除附件 */
export function fetchDeleteAttachment(fileId: string) {
  return request<void>({
    url: `/workflow/attachment/${fileId}`,
    method: 'delete'
  });
}

/** 按路径删除附件 */
export function fetchDeleteAttachmentByPath(data: { instId: string; filePath: string }) {
  return request<string | number>({
    url: '/workflow/attachment/delete-by-path',
    method: 'post',
    data
  });
}

// ============================================================
// 流程权限 API
// ============================================================

/** 获取流程权限列表 */
export function fetchAuthorityList(params: { definitionId: string; authorityType?: string }) {
  return request<FlowAuthority[]>({
    url: '/workflow/authority/list',
    method: 'get',
    params
  });
}

/** 保存流程权限 */
export function fetchSaveAuthority(data: { definitionId: string; authorities: Partial<FlowAuthority>[] }) {
  return request<string | number>({
    url: '/workflow/authority/save',
    method: 'post',
    data
  });
}

/** 删除权限 */
export function fetchDeleteAuthority(authorityId: string) {
  return request<void>({
    url: `/workflow/authority/${authorityId}`,
    method: 'delete'
  });
}

/** 批量删除权限 */
export function fetchBatchDeleteAuthority(ids: string[]) {
  return request<void>({
    url: '/workflow/authority/batch-delete',
    method: 'post',
    data: ids
  });
}

/** 检查发起权限 */
export function fetchCheckStartAuthority(definitionId: string) {
  return request<boolean>({
    url: '/workflow/authority/check-start',
    method: 'get',
    params: { flowId: definitionId }
  });
}

/** 检查办理权限 */
export function fetchCheckHandleAuthority(stepId: string) {
  return request<boolean>({
    url: '/workflow/authority/check-handle',
    method: 'get',
    params: { stepId }
  });
}

// ============================================================
// 流程台账 API
// ============================================================

/** 获取台账配置 */
export function fetchLedgerConfig(flowId: string) {
  return request<LedgerConfig>({
    url: '/workflow/ledger/config',
    method: 'get',
    params: { flowId }
  });
}

/** 保存台账配置 */
export function fetchSaveLedgerConfig(data: Partial<LedgerConfig>) {
  return request<string | number>({
    url: '/workflow/ledger/config/save',
    method: 'post',
    data
  });
}

/** 查询台账数据 */
export function fetchLedgerData(params: LedgerDataQuery) {
  return request<LedgerDataResp>({
    url: '/workflow/ledger/data/list',
    method: 'post',
    data: params
  });
}

/** 导出台账 */
export function fetchExportLedger(params: { ledgerUrl: string; userId?: string; exportAll?: boolean }) {
  return request<Blob>({
    url: '/workflow/ledger/data/export',
    method: 'get',
    params,
    responseType: 'blob'
  });
}

/** 检查台账权限 */
export function fetchCheckLedgerPermission(ledgerUrl: string) {
  return request<boolean>({
    url: '/workflow/ledger/data/checkPermission',
    method: 'get',
    params: { ledgerUrl }
  });
}

/** 获取台账属性（旧接口） */
export function fetchLedgerProperties(flowId: string) {
  return request<Record<string, unknown>[]>({
    url: '/workflow/ledger/config',
    method: 'get',
    params: { flowId }
  });
}

/** 获取台账表单字段（旧接口） */
export function fetchLedgerFormFields(params: { flowId: string; formId?: string }) {
  return request<Record<string, unknown>[]>({
    url: '/workflow/ledger/data/list',
    method: 'get',
    params
  });
}

/** 刷新台账URL - 对应后端 /model/ledger/config/refreshUrl */
export function fetchRefreshLedgerUrl(flowId: string) {
  return request<string | number>({
    url: '/model/ledger/config/refreshUrl',
    method: 'post',
    params: { flowId }
  });
}

// ============================================================
// 流程统计 API
// ============================================================

/** 获取任务统计 */
export function fetchTaskCounts(params?: { procId?: string }) {
  return request<FlowTaskCount>({
    url: '/workflow/monitor/statistics/counts',
    method: 'get',
    params
  });
}

/** 获取实例列表统计 */
export function fetchInstListCounts(data: Record<string, any>) {
  return request<FlowTaskCount>({
    url: '/workflow/monitor/statistics/instCounts',
    method: 'post',
    data
  });
}

/** 获取分类统计 */
export function fetchCategoryStatistics(params?: { me?: string }) {
  return request<CategoryStatistics[]>({
    url: '/workflow/monitor/statistics/histogram',
    method: 'get',
    params
  });
}

/** 获取饼图数据 */
export function fetchPieChartData(params?: { me?: string }) {
  return request<PieChartData[]>({
    url: '/workflow/monitor/statistics/pie',
    method: 'get',
    params
  });
}

/** 获取柱状图数据 */
export function fetchHistogramData(params?: { me?: string }) {
  return request<HistogramData[]>({
    url: '/workflow/monitor/statistics/histogram',
    method: 'get',
    params
  });
}

/** 获取流程时间线 */
export function fetchProcessTimeline(instId: string) {
  return request<TimelineItem[]>({
    url: `/workflow/process/instance/${instId}/timeline`,
    method: 'get'
  });
}

// ============================================================
// 流程图 API
// ============================================================

/** 获取流程模型图 */
export function fetchModelImage(id: string) {
  return request<Blob>({
    url: '/workflow/model/image/modelImage',
    method: 'get',
    params: { id },
    responseType: 'blob'
  });
}

/** 获取流程实例图（带高亮） */
export function fetchInstImage(params: { id: string; stepId?: string }) {
  return request<Blob>({
    url: '/workflow/model/image/instImage',
    method: 'get',
    params,
    responseType: 'blob'
  });
}

// ============================================================
// 外部使用 API
// ============================================================

/**
 * 获取外部申请信息（流程申请步骤 + 首步表单）
 *
 * 20261102-修复（审计项③）：原 url `/workflow/external/use/apply` 后端不存在。
 * 真实映射在 ExternalUseController：
 *   `@RequestMapping({"/workflow/external", "/workflow/workflow/external"})` + `@GetMapping("/apply")`
 *   → GET /workflow/external/apply?procId=xxx ，返回 R<ExternalApplyDTO>。
 * （`/flow/external/use/apply` 是另一套 legacy 控制器，返回 code:"0" 外壳，
 *   与本项目的 VITE_SERVICE_SUCCESS_CODE=200 不兼容，故不走 legacy。）
 */
export function fetchExternalApply(procId: string) {
  return request<ExternalApplyResp>({
    url: '/workflow/external/apply',
    method: 'get',
    params: { procId }
  });
}

/**
 * 生成「外部使用地址」
 *
 * 20261102-新增（审计项③）：后端提供专门生成外部访问链接的接口
 *   GET /workflow/external/link?procId=xxx[&loginName=yyy]
 * 返回 `{ procId, url, linkUrl, openUrl, enabled, success }`，其中 url 是
 * **不含 origin 的站内路径**（`/workflow/workflow/external/start?procId=...`）。
 * 调用方需要自行用 `window.location.origin` 拼成可直接发送给外部系统的完整地址。
 *
 * 之前前端是把 `fetchExternalApply` 的返回值读 `applyUrl` 字段——后端
 * ExternalApplyDTO 里根本没有 applyUrl，所以拿到的一直是空串。
 *
 * ✅ 20261102-闭环（原「遗留缺口」）：该 url 现在真的能打开并能匿名发起。
 * 前端已注册常量路由 `/workflow/workflow/external/start`
 * （router/routes/builtin.ts 的 WORKFLOW_EXTERNAL_ANON_START_ROUTE，
 * 视图 external/anon-start.vue，layout.blank 无系统框架），并在路由守卫
 * isPublicFreeAccessPath 里**按这一条精确 path**免登录放行（不放前缀，
 * 避免 /workflow/workflow/external 外部任务首页被顺带变成免登录）。
 * 后端侧对应 ExternalUseController 的两个 @SaIgnore 匿名端点（见下方
 * fetchAnonExternalApply / fetchAnonExternalStart），准入条件是该流程
 * fe_wf_model.external_use = 1，未开启时返回业务失败、页面显示「链接无效」。
 * 因此本函数的返回值可以作为「可直接对外发布」的新建流程链接使用。
 */
export function fetchExternalLink(procId: string, loginName?: string) {
  return request<{
    procId: string;
    url: string;
    linkUrl: string;
    openUrl: string;
    enabled: boolean;
    success: boolean;
  }>({
    url: '/workflow/external/link',
    method: 'get',
    params: { procId, loginName }
  });
}

/**
 * 20261102-新增：外部匿名发起页所需的接口（免登录）。
 *
 * 对应后端 ExternalUseController 上两个 `@SaIgnore` 端点：
 *   GET  /workflow/external/anon/apply?procId=xxx
 *   POST /workflow/external/anon/start
 * 免登录靠 sa-token 的注解短路（SaIgnoreHandler → SaRouter.stop() →
 * StopMatchException 在 SaInterceptor 的 authFunction 之前被捕获），
 * 而不是往 application.yml security.excludes 加前缀——加前缀会让整条
 * 全局拦截器对这些路径不执行，其它 /workflow/** 的登录校验一起失效。
 *
 * 准入条件全部在服务层校验（deny-by-default）：流程存在 +
 * fe_wf_model.external_use = 1，否则返回业务失败（code != 200），
 * 前端据此渲染「链接无效」而不是 500。
 */

/** 匿名申请步骤响应（后端 ExternalApplyDTO 的字段子集，只取发起页要用的） */
export interface AnonExternalApplyResp {
  /** 流程ID（Flowable 定义 id） */
  procId?: string;
  /** 流程名称 */
  procName?: string;
  /** 第一个步骤ID */
  firstStepId?: string;
  /** 第一个步骤名称 */
  firstStepName?: string;
}

/** 匿名发起入参：只允许固定三键，后端会整体丢弃 variables/loginName/businessKey */
export interface AnonExternalStartReq {
  /** 流程ID（可传 Flowable procdef id，也可传流程定义列表里的模型 id） */
  procId: string;
  /** 申请标题（后端必填，截断到 200 字） */
  title: string;
  /** 申请人姓名（选填，截断到 64 字） */
  applicantName?: string;
  /** 联系电话（选填，截断到 32 字） */
  applicantPhone?: string;
}

/** 匿名读取申请步骤（访客打开新建流程 URL 时调用） */
export function fetchAnonExternalApply(procId: string) {
  return request<AnonExternalApplyResp>({
    url: '/workflow/external/anon/apply',
    method: 'get',
    params: { procId }
  });
}

/** 匿名发起流程，返回 `{ instId, procId, success, message, processInstanceId }` */
export function fetchAnonExternalStart(data: AnonExternalStartReq) {
  return request<{
    instId?: string;
    procId?: string;
    success?: boolean;
    message?: string;
    processInstanceId?: string;
  }>({
    url: '/workflow/external/anon/start',
    method: 'post',
    data
  });
}

/**
 * 外部业务查询（通过流水号查询）
 *
 * ⚠️ 20261102-遗留缺口（本批不修，与 fetchExternalStart 同一批处理）：
 * 这里的 url `/workflow/external/use/business/query` 后端**不存在**（会 404）。
 * ExternalUseController 上的真实映射是 `GET /workflow/external/query`，
 * 且参数是 `apiKey` + `instId`，不是单个 `sn`。
 * 之所以本批没有直接改正：
 *   1. 唯一调用方是 `external/QueryPage.vue`，而该组件**没有任何路由注册**，
 *      属于进不去的死页面——改签名等于连带改动一份不可达代码，风险收益不划算；
 *   2. 另一套 legacy 控制器 `GET /flow/external/use/business/query` 路径能对上，
 *      但它返回 `code:"0"` 外壳，与本项目 `.env` 的
 *      `VITE_SERVICE_SUCCESS_CODE=200` 不兼容，走 legacy 会被请求层判成业务失败。
 * 真要启用外部查询时，正确做法是：改成 `(apiKey, instId)` +
 * `url: '/workflow/external/query'`，并给 QueryPage.vue 补路由与 apiKey 录入。
 */
export function fetchExternalQuery(sn: string) {
  return request<ExternalQueryResp>({
    url: '/workflow/external/use/business/query',
    method: 'get',
    params: { sn }
  });
}

/**
 * 外部启动流程
 *
 * ⚠️ 20261102-遗留缺口（本批不修，与 fetchExternalQuery 同一批处理）：
 * 本函数与后端对不上的有**两处**，不只是 url：
 *   1. url `/workflow/external/use/start` 不存在。后端是
 *      `POST /workflow/external/submit`（`@RequestBody ExternalStartDTO`）；
 *      另有 `POST /workflow/external/start`，但那个走的是**查询参数**
 *      （procId/loginName/apiKey/timestamp/nonce/signature），不是 JSON 体。
 *   2. 载荷字段名与 ExternalStartDTO 不一致：`definitionId` 应为 `procId`，
 *      `starterId`/`starterName` 应为 `loginName`，`formData` 后端要的是
 *      **JSON 字符串**而不是对象；DTO 还另有 businessData / businessType /
 *      variables / apiKey 等字段没有传。
 * 不直接改的原因与 fetchExternalQuery 相同：唯一调用方 `external/ApplyForm.vue`
 * 没有路由注册（不可达死页面），改签名会连带改一份进不去的代码；
 * 且它属于上面「外部使用地址」缺口的一部分，应当连同外部页、免登录口径、
 * apiKey 签名一起做，而不是单点改 url。
 */
export function fetchExternalStart(data: {
  definitionId: string;
  businessKey?: string;
  title?: string;
  formData?: Record<string, any>;
  starterId?: string;
  starterName?: string;
}) {
  return request<ExternalSubmitResp>({
    url: '/workflow/external/use/start',
    method: 'post',
    data
  });
}

// ============================================================
// 相关数据 API
// ============================================================

/**
 * 获取相关数据。
 * 修复 20260716：原 url 写为 /workflow/inststep/getInstRelatedData，但当前后端
 * InstStepFrontendController 的 RequestMapping 是 /inststep（没有 /workflow 前缀），
 * 完整路径应为 /inststep/getInstRelatedData。
 * 参数名用 instanceId（与 fetchRelatedDataList 保持一致）。
 */
export function fetchRelatedData(params: { instanceId: string; stepId?: string }) {
  return request<FlowRelatedData[]>({
    url: '/inststep/getInstRelatedData',
    method: 'get',
    params: { instId: params.instanceId, stepId: params.stepId }
  });
}

/**
 * 保存相关数据（与后端 InstStepFrontendController.saveInstRelatedData 对齐）。
 * 参数：instId/stepId 作为 query，dataList 作为 body（List<Map>）。
 */
export function fetchSaveRelatedData(data: {
  instanceId: string;
  stepId?: string;
  dataList: Record<string, unknown>[];
}) {
  return request<string | number>({
    url: '/workflow/inststep/saveInstRelatedData',
    method: 'post',
    params: {
      instId: data.instanceId,
      stepId: data.stepId
    },
    data: data.dataList
  });
}

/**
 * 删除相关数据（与后端 InstStepFrontendController.deleteInstRelatedDataById 对齐）。
 */
export function fetchDeleteRelatedData(id: string) {
  return request<void>({
    url: '/workflow/inststep/deleteInstRelatedDataById',
    method: 'post',
    params: { id }
  });
}

// ============================================================
// 流程日志 API
// ============================================================

/** 获取流程日志列表
 * 20260722-修复：路径从 /process/getFlowLogList 改为 /workflow/process/getFlowLogList，
 * 对齐 RuoYi V5 后端 ProcessInstanceController 的实际端点。
 */
export function fetchFlowLogList(params: { instId?: string; stepId?: string }) {
  return request<FlowInstLog[]>({
    url: '/workflow/process/getFlowLogList',
    method: 'get',
    params
  });
}

/** 获取操作日志列表 */
/**
 * 获取实例操作日志列表。
 * 20260722-修复：路径从 /process/getInstOperateLogList 改为 /workflow/process/getInstOperateLogList，
 * 对齐 RuoYi V5 后端 ProcessInstanceController 的实际端点。
 */
export function fetchInstOperateLogList(params: { instId: string; stepId?: string }) {
  return request<OperateLogItem[]>({
    url: '/workflow/process/getInstOperateLogList',
    method: 'get',
    params
  });
}

/** 添加操作日志 */
/**
 * 新增实例操作日志。
 * 20260722-修复：路径从 /process/addInstOperateLog 改为 /workflow/process/addInstOperateLog，
 * 对齐 RuoYi V5 后端 ProcessInstanceController 的实际端点。
 * 用于 detail.vue 暂存操作时记录操作日志。
 */
export function fetchAddInstOperateLog(data: OperateLogDTO) {
  return request<string | number>({
    url: '/workflow/process/addInstOperateLog',
    method: 'post',
    data
  });
}

/**
 * 20260729-新增：记录按钮点击日志（流程图、日志按钮）
 * 用于 detail.vue 打开流程图(ProcessImage)或日志抽屉(ProcessInstOperateLog)时记录日志。
 */
export function fetchLogButtonClick(data: {
  instId?: string;
  stepId?: string;
  buttonType?: 'PROC_IMAGE' | 'VIEW_LOG';
  content?: string;
}) {
  return request<string | number>({
    url: '/workflow/process/logButtonClick',
    method: 'post',
    data
  });
}

// ============================================================
// 流程步骤信息 API
// ============================================================

/** 获取步骤处理信息
 * 20260722-修复：路径从 /process/getInstStepDealInfo 改为 /workflow/process/getInstStepDealInfo，
 * 对齐 RuoYi V5 后端 ProcessInstanceController 的实际端点。
 */
export function fetchInstStepDealInfo(params: { instId: string; stepId: string }) {
  return request<Record<string, unknown>>({
    url: '/workflow/process/getInstStepDealInfo',
    method: 'get',
    params
  });
}

/** 获取步骤办理统计数量
 * 20260722-修复：路径从 /process/countInstStepDealNum 改为 /workflow/process/countInstStepDealNum，
 * 对齐 RuoYi V5 后端 ProcessInstanceController 的实际端点。
 */
export function fetchCountInstStepDealNum(params: { instId: string; stepId: string; type?: number }) {
  return request<{
    dealNum: number;
    doNum: number;
    noReadNum: number;
    readNum: number;
    timedOutNum: number;
    noStartNum: number;
    advanceRead: number;
  }>({
    url: '/workflow/process/countInstStepDealNum',
    method: 'get',
    params
  });
}

/** 获取步骤处理结果
 * 20260722-修复：路径从 /process/getInstStepDealResult 改为 /workflow/process/getInstStepDealResult，
 * 对齐 RuoYi V5 后端 ProcessInstanceController 的实际端点。
 */
export function fetchInstStepDealResult(instId: string) {
  return request<Record<string, unknown>>({
    url: '/workflow/process/getInstStepDealResult',
    method: 'get',
    params: { instId }
  });
}

/** 获取类型处理列表
 * 20260722-修复：路径从 /process/getInstTypeDealList 改为 /workflow/process/getInstTypeDealList，
 * 对齐 RuoYi V5 后端 ProcessInstanceController 的实际端点。
 * 20260723-修复：参数签名改为对象，支持 instId + type + stepId 三参数。
 */
export function fetchInstTypeDealList(params: { instId: string; type?: number; stepId?: string }) {
  return request<Record<string, unknown>>({
    // 后端返回 {data: [...], total, hostList, agentList} 结构，由 axios transform 解包一次，
    // 前端再通过 res.data.data 取列表（双重 data 是后端约定的稳定结构，详见 ProcessInfoApplicationService.getInstTypeDealList）。
    url: '/workflow/process/getInstTypeDealList',
    method: 'get',
    params
  });
}

/**
 * 20261111-chenweihua：标记当前用户首次打开该步骤详情（写 fe_wf_step_sign_user.read_time）。
 * 幂等：后端只在 read_time 为空时写入，重复调用不会刷新时间。
 */
export function markStepRead(params: { instId: string; stepId: string }) {
  return request<boolean>({
    url: '/workflow/process/markStepRead',
    method: 'post',
    params
  });
}

/** 统计个人实例百分比
 * 20260722-修复：路径从 /process/countOneselfInstPercentage 改为 /workflow/process/countOneselfInstPercentage，
 * 对齐 RuoYi V5 后端 ProcessMonitorController 的实际端点。
 */
export function fetchOneselfInstPercentage() {
  return request<Record<string, unknown>>({
    url: '/workflow/process/countOneselfInstPercentage',
    method: 'get'
  });
}

// ============================================================
// 启动设置 API
// ============================================================

/** 获取启动设置 */
export function fetchBootSettings(flowId: string) {
  return request<BootSettingsDTO>({
    // 启动设置由兼容控制器承接，路径必须携带真实ID，不能使用未展开模板字符串。
    url: `/workflow/boot/settings/${flowId}`,
    method: 'get'
  });
}

/** 保存启动设置 */
export function fetchSaveBootSettings(data: BootSettingsDTO) {
  return request<string | number>({
    url: '/workflow/boot/settings/',
    method: 'post',
    data
  });
}

// ============================================================
// 流程订阅 API
// ============================================================

/** 获取关联标题 */
export function fetchTitle(params: { stepId?: string; procId?: string; instId?: string }) {
  return request<Record<string, unknown>>({
    url: `/workflow/process/instance/${params.instId || ''}/title`,
    method: 'get',
    params
  });
}

/** 获取关联流程列表 */
export function fetchInstInfoList(instId: string) {
  return request<FlowInstance[]>({
    url: `/workflow/process/instance/${instId}/related`,
    method: 'get'
  });
}

/** 获取A流程信息 */
export function fetchAflowInfo(instId: string) {
  return request<FlowInstance>({
    url: `/workflow/process/instance/${instId}`,
    method: 'get'
  });
}

// ============================================================
// 报表数据 API
// ============================================================

/** 获取报表值 */
export function fetchReportValue(data: ReportValueReq) {
  return request<Record<string, unknown>>({
    url: '/workflow/monitor/statistics/report',
    method: 'post',
    data
  });
}

/** 导出流程数据 */
export function fetchExportFlowData(data: ExportFlowDataReq) {
  return request<Blob>({
    url: '/workflow/monitor/statistics/export',
    method: 'post',
    data,
    responseType: 'blob'
  });
}

// ============================================================
// 应用标记 API (工作流相关)
// ============================================================

/** 获取用户在指定流程的待办标记数量 */
export function fetchWorkflowBadgeByProcId(procId: string) {
  return request<number>({
    url: '/workflow/badge/getByProcId',
    method: 'get',
    params: { procId }
  });
}

/** 批量获取用户在多个流程的待办标记数量 */
export function fetchWorkflowBadgeBatch(procIds: string) {
  return request<Record<string, number>>({
    url: '/workflow/badge/getBatchByProcIds',
    method: 'get',
    params: { procIds }
  });
}

/** 获取用户在所有流程的总待办标记数量 */
export function fetchWorkflowBadgeTotal() {
  return request<number>({
    url: '/workflow/badge/getTotalBadge',
    method: 'get'
  });
}

// ============================================================
// 印章 API
// ============================================================

/** 获取印章列表 */
export function fetchStampList(params?: { userId?: string; deptId?: string; type?: StampType; status?: StampStatus }) {
  return request<FlowStamp[]>({
    url: '/workflow/stamp/list',
    method: 'get',
    params
  });
}

/** 获取印章详情 */
export function fetchStampDetail(stampId: string) {
  return request<FlowStamp>({
    url: `/workflow/stamp/${stampId}`,
    method: 'get'
  });
}

/** 上传印章（20261123-chenweihua：文件本体走统一入口，这里只做业务登记） */
export async function fetchUploadStamp(data: FlowStampUploadReq) {
  const info: any = await uploadFile(data.file as File, 'workflow');
  return request<FlowStamp>({
    url: '/workflow/stamp/upload',
    method: 'post',
    params: {
      fileHref: info?.fileHref,
      stampName: data.name,
      stampType: data.type,
      userId: undefined
    }
  });
}

/** 更新印章 */
export function fetchUpdateStamp(data: Partial<FlowStamp> & { id: string }) {
  return request<string | number>({
    url: '/workflow/stamp/update',
    method: 'put',
    data
  });
}

/** 删除印章 */
export function fetchDeleteStamp(stampId: string) {
  return request<void>({
    url: `/workflow/stamp/${stampId}`,
    method: 'delete'
  });
}

/** 设置默认印章 */
export function fetchSetDefaultStamp(stampId: string) {
  return request<string | number>({
    url: '/workflow/stamp/setDefault',
    method: 'put',
    params: { stampId }
  });
}

/** 使用印章 */
export function fetchUseStamp(data: FlowStampUseReq) {
  return request<string | number>({
    url: '/workflow/stamp/use',
    method: 'post',
    data
  });
}

/** 获取印章使用记录 */
export function fetchStampUsageList(params: { instanceId: string; stepId?: string }) {
  return request<FlowStampUsage[]>({
    url: '/workflow/stamp/usage/list',
    method: 'get',
    params
  });
}

/** 删除印章使用记录 */
export function fetchDeleteStampUsage(usageId: string) {
  return request<void>({
    url: `/workflow/stamp/usage/${usageId}`,
    method: 'delete'
  });
}

/** 获取实例印章列表 */
export function fetchInstStampList(instId: string) {
  return request<FlowStampUsage[]>({
    url: `/workflow/stamp/instance/${instId}`,
    method: 'get'
  });
}

/** 获取步骤印章列表 */
export function fetchStepStampList(instId: string, stepId: string) {
  return request<FlowStampUsage[]>({
    url: '/workflow/stamp/step',
    method: 'get',
    params: { instId, stepId }
  });
}

// ============================================================
// 快捷意见 API
// ============================================================

/** 获取快捷意见列表 */
export function fetchQuickOpinionList(params?: { instId?: string; stepId?: string }) {
  return request<QuickOpinion[]>({
    url: '/workflow/opinion/quick/list',
    method: 'get',
    params
  });
}

/** 保存快捷意见 */
export function fetchSaveQuickOpinion(data: { instId?: string; stepId?: string; opinions: QuickOpinion[] }) {
  return request<string | number>({
    url: '/workflow/opinion/quick/save',
    method: 'post',
    data
  });
}

/** 重置快捷意见 */
export function fetchResetQuickOpinion(params?: { instId?: string; stepId?: string }) {
  return request<string | number>({
    url: '/workflow/opinion/quick/reset',
    method: 'post',
    params
  });
}

// ============================================================
// 相关数据 API
// ============================================================

/** 获取相关数据列表 */
export function fetchRelatedDataList(params: { instanceId: string; stepId?: string }) {
  return request<FlowRelatedData[]>({
    url: '/inststep/getInstRelatedDataList',
    method: 'get',
    params: { instId: params.instanceId, stepId: params.stepId }
  });
}

/** 添加相关数据 */
export function fetchAddRelatedData(data: Partial<FlowRelatedData>) {
  return request<string | number>({
    url: '/workflow/related/add',
    method: 'post',
    data
  });
}

/** 更新相关数据 */
export function fetchUpdateRelatedData(data: Partial<FlowRelatedData> & { id: string }) {
  return request<string | number>({
    url: '/workflow/related/update',
    method: 'put',
    data
  });
}

// 删除相关数据的 fetchDeleteRelatedData 已在文件靠前位置定义（与 InstStepFrontendController 对齐）。

// ============================================================
// 步骤定义 API
// ============================================================

/** 获取步骤定义列表 */
export function fetchStepDefinitionList(params: StepDefinitionQuery) {
  return request<StepDefinition[]>({
    url: '/workflow/step/definition/list',
    method: 'get',
    params
  });
}

/** 获取步骤定义详情 */
export function fetchStepDefinitionDetail(stepId: string) {
  return request<StepDefinition>({
    url: `/workflow/step/definition/${stepId}`,
    method: 'get'
  });
}

/** 保存步骤定义 */
export function fetchSaveStepDefinition(data: Partial<StepDefinition> & { definitionId: string }) {
  return request<string | number>({
    url: '/workflow/step/definition/save',
    method: 'post',
    data
  });
}

/** 批量保存步骤定义 */
export function fetchBatchSaveStepDefinition(data: { definitionId: string; steps: Partial<StepDefinition>[] }) {
  return request<string | number>({
    url: '/workflow/step/definition/batch-save',
    method: 'post',
    data
  });
}

/** 删除步骤定义 */
export function fetchDeleteStepDefinition(stepId: string) {
  return request<void>({
    url: `/workflow/step/definition/${stepId}`,
    method: 'delete'
  });
}

/** 更新步骤排序 */
export function fetchUpdateStepSort(data: { definitionId: string; stepIds: string[] }) {
  return request<string | number>({
    url: '/workflow/step/definition/sort',
    method: 'put',
    data
  });
}

// ============================================================
// 工作名称表达式 API
// ============================================================

/** 获取工作名称表达式 */
export function fetchWorkNameExpression(definitionId: string) {
  return request<WorkNameExpressionConfig>({
    url: '/workflow/expression/workname',
    method: 'get',
    params: { definitionId }
  });
}

/** 保存工作名称表达式 */
export function fetchSaveWorkNameExpression(data: { modelId: string; expression: string }) {
  return request<string | number>({
    url: '/workflow/expression/workname/save',
    method: 'post',
    data
  });
}

/** 获取表达式变量列表 */
export function fetchExpressionVariables(params?: { definitionId?: string }) {
  return request<WorkNameVariable[]>({
    url: '/workflow/expression/variables',
    method: 'get',
    params
  });
}

/** 获取表达式模板列表 */
export function fetchExpressionTemplates() {
  return request<WorkNameTemplate[]>({
    url: '/workflow/expression/templates',
    method: 'get'
  });
}

/** 预览表达式结果 */
export function fetchPreviewExpression(data: { expression: string; formData?: Record<string, any> }) {
  return request<string>({
    url: '/workflow/expression/preview',
    method: 'post',
    data
  });
}

// ============================================================
// 附件 API（扩展）
// ============================================================

/** 批量删除附件 */
export function fetchBatchDeleteAttachment(ids: string[]) {
  return request<void>({
    url: '/workflow/attachment/batch-delete',
    method: 'post',
    data: ids
  });
}

/** 获取附件下载链接 */
export function fetchAttachmentDownloadUrl(fileId: string) {
  return request<string>({
    url: `/workflow/attachment/${fileId}/download-url`,
    method: 'get'
  });
}

/** 检查附件权限 */
export function fetchCheckAttachmentPermission(fileId: string) {
  return request<boolean>({
    url: `/workflow/attachment/${fileId}/permission`,
    method: 'get'
  });
}

// ============================================================
// 流程定义收藏 API
// ============================================================

/** 收藏流程定义 */
export function fetchFavoriteProcessDefinition(procKey: string) {
  return request<string | number>({
    url: '/workflow/badge/list',
    method: 'post',
    params: { procKey }
  });
}

/** 取消收藏流程定义 */
export function fetchCancelFavoriteProcessDefinition(procKey: string) {
  return request<string | number>({
    url: `/workflow/badge/delete/${procKey}`,
    method: 'delete'
  });
}

/** 检查流程定义是否已收藏 */
export function fetchIsFavoriteProcessDefinition(procKey: string) {
  return request<boolean>({
    url: '/workflow/badge/check',
    method: 'get',
    params: { procKey }
  });
}

/** 获取流程定义收藏数量 */
export function fetchFavoriteProcessDefinitionCount() {
  return request<number>({
    url: '/workflow/badge/total',
    method: 'get'
  });
}

/** 获取收藏的流程定义列表 */
export function fetchFavoriteProcessDefinitionList(params: { pageNum?: number; pageSize?: number; keyword?: string }) {
  return request<{
    data: {
      list: FlowDefinition[];
      total: number;
      pageNum: number;
      pageSize: number;
    };
  }>({
    url: '/workflow/badge/list',
    method: 'get',
    params: {
      pageNum: params.pageNum || 1,
      pageSize: params.pageSize || 20,
      keyword: params.keyword || undefined
    }
  });
}

// ============================================================
// 流程监控 API
// ============================================================

/** 获取流程实例列表（监控用） */
export function fetchMonitorInstListV2(params: {
  categoryId?: string;
  name?: string;
  sn?: string;
  status?: string;
  fromdate?: string;
  todate?: string;
  page?: number;
  size?: number;
}) {
  return request<{
    data: FlowInstance[];
    totalCount: number;
    pageNo: number;
    pageSize: number;
  }>({
    url: '/workflow/monitor/page',
    method: 'get',
    params
  });
}

/** 获取流程实例数量 */
export function fetchInstCounts(params?: { categoryId?: string; procId?: string }) {
  return request<{
    doNum: number;
    dealNum: number;
    ccMyNum: number;
    myCcNum: number;
  }>({
    url: '/workflow/monitor/statistics/counts',
    method: 'get',
    params
  });
}

// ============================================================
// 流程发起 API (旧接口兼容)
// ============================================================

/** 获取流程发起记录列表（旧接口） */
export function fetchGetMyInstList(params?: {
  name?: string;
  sn?: string;
  fromdate?: string;
  todate?: string;
  cateId?: string;
  page?: number;
  size?: number;
}) {
  return request<{
    data: FlowInstance[];
    totalCount: number;
    pageNo: number;
    pageSize: number;
  }>({
    url: '/workflow/process/instance/my',
    method: 'get',
    params
  });
}

// ============================================================
// 旧版 BPMN 模型 API（/workflow/bpmn/model/*）已删除
// ============================================================
// 历史上挂载在 /workflow/bpmn/model/* 路径下，但后端并无对应实现。
// 真实接口已统一在 service/api/workflow/model.ts：
//   - fetchModelXml           -> GET  /flow/model/{id}/xml
//   - fetchSaveModelBpmnXml   -> PUT  /flow/model/{id}/xml
//   - fetchDeployModel        -> POST /flow/model/{id}/deploy
//   - fetchModelVersions      -> GET  /flow/model/{id}/versions
//   - fetchModelVersionXml    -> GET  /flow/model/{id}/versions/{version}/xml
//   - fetchModelSaveAs        -> POST /flow/model/{id}/save-as
// 旧文件中的 fetchModelBpmnXml / fetchDeployProc 等已统一从 model.ts 引用。

// ============================================================
// 流程书签 API
// ============================================================

/** 书签记录 */
export interface BookmarkRecord {
  /** 书签ID */
  id: string;
  /** 实例ID */
  instId: string;
  /** 用户ID */
  userId?: string;
  /** 书签名称 */
  bookmarkName: string;
  /** 书签URL */
  bookmarkUrl?: string;
  /** 创建时间 */
  createTime?: string;
  /** 流程ID */
  procId?: string;
  /** 流程名称 */
  procName?: string;
  /** 步骤ID */
  stepId?: string;
  /** 步骤名称 */
  stepName?: string;
  /** 表单ID */
  formId?: string;
  /** 表单版本 */
  frmver?: string;
  /** 任务ID */
  taskId?: string;
  /** 流水号 */
  sn?: string;
  /** 标题/名称 */
  name?: string;
  /** 发起人 */
  starter?: string;
}

/** 添加书签DTO */
export interface AddBookmarkDTO {
  /** 实例ID */
  instId: string;
  /** 书签名称 */
  bookmarkName: string;
  /** 流程ID */
  procId?: string;
  /** 步骤ID */
  stepId?: string;
}

/** 获取书签列表 */
export function fetchBookmarkList(instId: string) {
  return request<BookmarkRecord[]>({
    url: '/workflow/related/bookmark/list',
    method: 'get',
    params: { instId }
  });
}

/** 获取当前用户所有书签列表 */
export function fetchAllBookmarkList(params?: { keyword?: string; pageNum?: number; pageSize?: number }) {
  return request<{
    data: BookmarkRecord[];
    total: number;
    pageNum: number;
    pageSize: number;
  }>({
    url: '/workflow/related/bookmark/all',
    method: 'get',
    params
  });
}

/** 添加书签 */
export function fetchAddBookmark(data: AddBookmarkDTO) {
  return request<string | number>({
    url: '/workflow/related/bookmark/add',
    method: 'post',
    data
  });
}

/** 删除书签 */
export function fetchDeleteBookmark(id: string) {
  return request<string | number>({
    url: `/workflow/related/bookmark/${id}`,
    method: 'delete'
  });
}

// ============================================================
// 流程引导配置 API
// ============================================================

/** 引导步骤配置项 */
export interface GuideConfigStep {
  /** 步骤ID */
  id?: string;
  /** 流程定义ID */
  definitionId?: string;
  /** 步骤名称 */
  title: string;
  /** 步骤描述 */
  description: string;
  /** 步骤图标 */
  icon?: string;
  /** 是否启用 */
  enabled: boolean;
  /** 排序 */
  sort: number;
  /** 创建时间 */
  createTime?: string;
  /** 更新时间 */
  updateTime?: string;
}

// ============================================================
// 流程引导配置 API - 与j前端 trunk 100%对齐
// ============================================================

/**
 * 旧版引导配置数据结构 - 与 trunk/src/api/flow.js 中 saveBootSettings 参数一致
 */
export interface BootSettingsParams {
  /** 流程定义ID */
  flowId: string;
  /** 引导新建状态: 0-关闭, 1-开启 */
  bootCreateStatus: string | number;
  /** 传统新建状态: 0-关闭, 1-开启 */
  traditionCreateStatus: string | number;
  /** 引导新建文案 */
  bootCreateValue?: string;
  /** 传统新建文案 */
  traditionCreateValue?: string;
  /** 样式选择: 1/2/3 */
  css?: string;
  /** Tab样式: 1-横, 2-竖 */
  tabCss?: string;
  /** 标题 */
  title?: string;
  /** 内容 */
  content?: string;
  /** 背景图片 */
  backgroundPicture?: string;
  /** 头部设置(JSON字符串) */
  headSetting?: string;
  /** Tab设置(JSON字符串) */
  tabSetting?: string;
  /** 右区设置(JSON字符串) */
  rightSetting?: string;
  /** 配置ID(更新时必填) */
  id?: string;
}

/**
 * 旧版引导配置返回数据结构
 */
export interface BootSettingsVO {
  id?: string;
  flowId: string;
  bootCreateStatus: string | number;
  traditionCreateStatus: string | number;
  bootCreateValue?: string;
  traditionCreateValue?: string;
  css?: string;
  tabCss?: string;
  title?: string;
  content?: string;
  backgroundPicture?: string;
  headSetting?: string;
  tabSetting?: string;
  rightSetting?: string;
}

/**
 * 获取引导配置 - 与j前端 trunk 100%对齐
 * GET /workflow/process/bootsettings/findByFlowId?flowId=xxx
 */
export function fetchGuideConfigList(flowId: string) {
  return request<BootSettingsVO>({
    url: '/workflow/process/bootsettings/findByFlowId',
    method: 'get',
    params: { flowId }
  });
}

/**
 * 保存引导配置 - 与j前端 trunk 100%对齐
 * POST /workflow/process/bootsettings/saveBootsettings
 */
export function fetchSaveGuideConfig(data: BootSettingsParams) {
  return request<string | number>({
    url: '/workflow/process/bootsettings/saveBootsettings',
    method: 'post',
    data
  });
}

/**
 * 批量保存引导步骤 - 与j前端 trunk 100%对齐（兼容接口）
 * POST /workflow/process/bootsettings/batchSave
 */
export function fetchBatchSaveGuideSteps(data: BootSettingsParams) {
  return request<string | number>({
    url: '/workflow/process/bootsettings/batchSave',
    method: 'post',
    data
  });
}

/**
 * 删除引导步骤 - 与j前端 trunk 100%对齐
 * DELETE /workflow/process/bootsettings/{id}
 */
export function fetchDeleteGuideStep(id: string) {
  return request<string | number>({
    url: `/workflow/process/bootsettings/${id}`,
    method: 'delete'
  });
}

/**
 * 获取流程发起数量统计（最近 全部 收藏）
 */
export function fetchGetListNum() {
  return request<{
    recent?: number;
    query?: number;
    favorite?: number;
  }>({
    // 统计接口由流程实例控制器承接，真实路径为 /workflow/process/instance/listNum。
    url: '/workflow/process/instance/listNum',
    method: 'get'
  });
}

// ============================================================
// 流程监控统计 API
// ============================================================

/** 饼图数据 */
export interface MonitorPieData {
  /** 名称 */
  name: string;
  /** 数值 */
  value: number;
  /** 比率 */
  percent?: number;
}

/** 柱状图数据 */
export interface MonitorBarData {
  /** 日期/分类名 */
  label: string;
  /** 申请数量 */
  apply: number;
  /** 完成数量 */
  completed: number;
  /** 进行中数量 */
  running: number;
}

/** 流程监控统计 */
export interface MonitorStatistics {
  /** 待办数量 */
  todoCount: number;
  /** 已办数量 */
  doneCount: number;
  /** 发起数量 */
  startCount: number;
  /** 完成数量 */
  completedCount: number;
  /** 按时完成率 */
  onTimeRate: number;
  /** 今日发起 */
  todayStart: number;
  /** 今日完成 */
  todayCompleted: number;
}

/** 获取流程监控统计数据 */
export function fetchMonitorStatistics(params?: {
  definitionId?: string;
  categoryId?: string;
  startDate?: string;
  endDate?: string;
}) {
  return request<MonitorStatistics>({
    url: '/workflow/monitor/statistics',
    method: 'get',
    params
  });
}

/** 获取流程监控饼图数据（按状态分布） */
export function fetchMonitorStatusPie(params?: { definitionId?: string; categoryId?: string }) {
  return request<MonitorPieData[]>({
    url: '/workflow/monitor/status/pie',
    method: 'get',
    params
  });
}

/** 获取流程监控饼图数据（按分类分布） */
export function fetchMonitorCategoryPie(params?: { definitionId?: string }) {
  return request<MonitorPieData[]>({
    url: '/workflow/monitor/category/pie',
    method: 'get',
    params
  });
}

/** 获取流程监控柱状图数据（按日统计） */
export function fetchMonitorDailyBar(params?: { definitionId?: string; categoryId?: string; days?: number }) {
  return request<MonitorBarData[]>({
    url: '/workflow/monitor/daily/bar',
    method: 'get',
    params
  });
}

/** 获取流程监控柱状图数据（按分类统计） */
export function fetchMonitorCategoryBar(params?: { definitionId?: string; top?: number }) {
  return request<MonitorBarData[]>({
    url: '/workflow/monitor/category/bar',
    method: 'get',
    params
  });
}

// ============================================================
// 流程分类管理 API
// ============================================================

/** 获取流程分类列表（用于分组管理） */
export function fetchProcateList(params?: { name?: string; parentId?: string; pageNum?: number; pageSize?: number }) {
  return request<{ list: FlowCategory[]; total: number }>({
    url: '/workflow/procate/list',
    method: 'get',
    params
  });
}

/** 保存流程分类 */
export function fetchSaveProcate(data: Partial<FlowCategory>) {
  return request<string | number>({
    url: '/workflow/procate',
    method: 'post',
    data
  });
}

/** 删除流程分类 */
export function fetchDeleteProcate(id: string) {
  return request<void>({
    url: `/workflow/procate/${id}`,
    method: 'delete'
  });
}

// ============================================================
// 流程步骤配置 API（operationConfig 相关）
// ============================================================

/** 步骤操作配置 */
export interface StepOperationConfig {
  /** 步骤ID */
  stepId: string;
  /** 红灯预警配置 */
  lightWarningConfig?: LightWarningItem[];
  /** 选人步骤配置 */
  selectStepConfig?: SelectStepItem[];
  /** 看板配置 */
  kanbanConfig?: KanbanConfig;
  /** 拼接业务配置 */
  splicingConfig?: SplicingItem[];
  /** 按钮配置 */
  buttonConfig?: ButtonConfigItem[];
  /** 条件配置 */
  conditionConfig?: ConditionItem[];
}

/** 红灯预警项 */
export interface LightWarningItem {
  /** 比较类型 */
  compareType?: string;
  /** 数据来源 */
  dataSource?: 'form' | 'sql';
  /** 流程ID */
  process?: string;
  /** 步骤ID */
  stepId?: string;
  /** 表单ID */
  formId?: string;
  /** 字段ID */
  formFieldId?: string;
  /** 数据库连接配置 */
  databaseConnectionConfig?: Record<string, any>;
  /** 统计类型 */
  statisticsType?: string;
  /** 比较值 */
  compareValue?: string;
}

/** 选人步骤项 */
export interface SelectStepItem {
  /** 步骤ID */
  stepId: string;
  /** 表单ID */
  formId?: string;
  /** 字段ID */
  formFieldId?: string;
}

/** 看板配置 */
export interface KanbanConfig {
  /** 是否启用 */
  enabled: boolean;
  /** tab步骤栏配置 */
  tabConfig?: KanbanStepItem[];
  /** 列表步骤栏配置 */
  listConfig?: KanbanStepItem[];
  /** 步骤样式 */
  stepStyle?: string;
  /** 不显示原tab */
  hideOriginalTab?: boolean;
}

/** 看板步骤项 */
export interface KanbanStepItem {
  /** 步骤ID */
  stepId: string;
  /** 步骤名称 */
  label: string;
  /** 是否启用 */
  value: boolean;
}

/** 拼接业务项 */
export interface SplicingItem {
  /** 步骤ID */
  stepId: string;
  /** 表单ID */
  formId?: string;
  /** 字段ID */
  formFieldId?: string;
}

/** 按钮配置项 */
export interface ButtonConfigItem {
  /** 是否显示 */
  detailShow?: boolean;
  /** 按钮文案 */
  button?: string;
  /** 事件类型 */
  event?: string;
  /** 启动业务值 */
  value?: string;
  /** 启动业务名称 */
  flowName?: string;
  /** 新建实例数据 */
  example?: string;
}

/** 条件配置项 */
export interface ConditionItem {
  /** 步骤ID */
  stepId: string;
  /** 表单ID */
  formId?: string;
  /** 字段ID */
  formFieldId?: string;
  /** 运算符 */
  operator?: string;
  /** 值类型 */
  valType?: string;
  /** 值 */
  value?: string;
}

/** 获取步骤操作配置 */
export function fetchStepOperationConfig(params: { definitionId: string; stepId?: string }) {
  return request<StepOperationConfig>({
    url: '/workflow/step/operation/config',
    method: 'get',
    params
  });
}

/** 保存步骤操作配置 */
export function fetchSaveStepOperationConfig(data: {
  definitionId: string;
  stepId?: string;
  config: Partial<StepOperationConfig>;
}) {
  return request<string | number>({
    url: '/workflow/step/operation/config',
    method: 'post',
    data
  });
}

// ============================================================
// 流程按钮配置 API
// ============================================================

/** 流程按钮配置 */
export interface FlowButtonConfig {
  /** 是否启用流程应用按钮 */
  startFlowAppButton?: boolean;
  /** 是否在待办中隐藏 */
  hideInTodo?: boolean;
  /** 常规按钮列表 */
  normalButtons?: NormalButton[];
  /** 自定义按钮列表 */
  customButtons?: CustomButton[];
  /** 顶部位置 */
  headPosition?: 'center' | 'left';
  /** 上下间距 */
  upAndDownSpacing?: string;
  /** 圆角 */
  originalAngle?: string;
}

/** 常规按钮 */
export interface NormalButton {
  /** 按钮key */
  key: string;
  /** 是否启用 */
  value: boolean;
  /** 按钮文案 */
  label: string;
  /** placeholder */
  placeholder?: string;
}

/** 自定义按钮 */
export interface CustomButton {
  /** 按钮文案 */
  label: string;
  /** 按钮key */
  key?: string;
  /** 是否启用 */
  value: boolean;
  /** 场景 */
  scene?: '0' | '1' | '2';
  /** 类型 */
  type?: '0' | '1';
  /** 应用名称 */
  appName?: string;
  /** URL */
  url?: string;
  /** 是否默认 */
  default?: boolean;
}

/** 获取流程按钮配置 */
export function fetchFlowButtonConfig(definitionId: string) {
  return request<FlowButtonConfig>({
    url: `/workflow/definition/button/config/${definitionId}`,
    method: 'get'
  });
}

/** 保存流程按钮配置 */
export function fetchSaveFlowButtonConfig(data: { definitionId: string; config: FlowButtonConfig }) {
  return request<string | number>({
    url: '/workflow/definition/button/config',
    method: 'post',
    data
  });
}

// ============================================================
// 流程条件表达式 API
// ============================================================

/** 条件表达式配置 */
export interface ConditionExpression {
  /** 步骤ID */
  stepId: string;
  /** 条件列表 */
  conditions: ConditionItem[];
}

/** 获取流程条件表达式 */
export function fetchFlowConditionExpression(definitionId: string) {
  return request<ConditionExpression[]>({
    url: `/workflow/definition/condition/${definitionId}`,
    method: 'get'
  });
}

/** 保存流程条件表达式 */
export function fetchSaveFlowConditionExpression(data: { definitionId: string; expressions: ConditionExpression[] }) {
  return request<string | number>({
    url: '/workflow/definition/condition',
    method: 'post',
    data
  });
}

// ============================================================
// 流程应用主页 API
// ============================================================

/** 流程应用统计 */
export interface ProcessAppStatistics {
  /** 总流程数 */
  totalProcesses: number;
  /** 待办数量 */
  todoCount: number;
  /** 发起数量 */
  startCount: number;
  /** 完成数量 */
  completedCount: number;
  /** 逾期数量 */
  overdueCount: number;
}

/** 获取流程应用统计数据 */
export function fetchProcessAppStatistics() {
  return request<ProcessAppStatistics>({
    url: '/workflow/app/statistics',
    method: 'get'
  });
}

// ============================================================
// 流程数据操作 API
// ============================================================

/** 数据操作配置项 */
export interface DataOperationItem {
  /** 动作类型 */
  action: number;
  /** 按钮配置 */
  button?: string;
  /** 条件列表 */
  conditionList: DataConditionItem[];
}

/** 数据条件项 */
export interface DataConditionItem {
  /** 是否需要条件 */
  isNeed?: boolean;
  /** 步骤ID */
  stepId?: string;
  /** 表单ID */
  formId?: string;
  /** 字段ID */
  formFieldId?: string;
  /** 运算符 */
  operator?: string;
  /** 值类型 */
  valType?: string;
  /** 值 */
  value?: string;
}

/** 获取流程数据操作配置 */
export function fetchDataOperationConfig(definitionId: string) {
  return request<DataOperationItem[]>({
    url: `/workflow/definition/data/operation/${definitionId}`,
    method: 'get'
  });
}

/** 保存流程数据操作配置 */
export function fetchSaveDataOperationConfig(data: { definitionId: string; operations: DataOperationItem[] }) {
  return request<string | number>({
    url: '/workflow/definition/data/operation',
    method: 'post',
    data
  });
}

// ============================================================
// 流程编号配置 API
// ============================================================

/** 编号配置 */
export interface SerialNumberConfig {
  /** 自动编号计数器起始值 */
  autoBeginNumber?: number;
  /** 自动编号显示长度 */
  autoNumberLength?: number;
  /** 自动编号表达式 */
  workNameExpression?: string;
  /** 手动编号格式 */
  manualFormat?: string;
}

/** 获取流程编号配置 */
export function fetchSerialNumberConfig(definitionId: string) {
  return request<SerialNumberConfig>({
    url: `/workflow/definition/serial/number/${definitionId}`,
    method: 'get'
  });
}

/** 保存流程编号配置 */
export function fetchSaveSerialNumberConfig(data: { definitionId: string; config: SerialNumberConfig }) {
  return request<string | number>({
    url: '/workflow/definition/serial/number',
    method: 'post',
    data
  });
}

// ============================================================
// 表单字段属性链接 API
// ============================================================

/** 表单字段属性链接 */
export interface FormFieldAttriLink {
  /** 源字段ID */
  sourceFieldId: string;
  /** 目标字段ID */
  targetFieldId: string;
  /** 属性映射 */
  attributeMapping?: Record<string, string>;
}

/** 获取表单字段属性链接配置 */
export function fetchFormFieldAttriLink(definitionId: string) {
  return request<FormFieldAttriLink[]>({
    url: `/workflow/definition/form/field/link/${definitionId}`,
    method: 'get'
  });
}

/** 保存表单字段属性链接配置 */
export function fetchSaveFormFieldAttriLink(data: { definitionId: string; links: FormFieldAttriLink[] }) {
  return request<string | number>({
    url: '/workflow/definition/form/field/link',
    method: 'post',
    data
  });
}

// ============================================================
// 脚本与消息测试 API
// ============================================================

/** 测试脚本执行 */
export function fetchTestScript(data: { scriptType: string; scriptContent: string; inputs?: Record<string, any> }) {
  return request<{ success: boolean; output?: any; error?: string }>({
    url: '/workflow/script/test',
    method: 'post',
    data
  });
}

/** 测试消息发送 */
export function fetchTestMessage(data: {
  types: string[];
  receiverType: string;
  receiverIds?: number[];
  template?: {
    sms?: string;
    email?: { title: string; content: string };
    internal?: string;
    wechat?: string;
    dingtalk?: string;
  };
}) {
  return request<{ success: boolean; message?: string }>({
    url: '/workflow/message/test',
    method: 'post',
    data
  });
}

// ============================================================
// 流程面板 API
// ============================================================

// PanelStatistics 已从 types.ts 导入，此处使用导入的定义

/** 获取面板统计数据 */
export function fetchPanelStatistics() {
  return request<PanelStatistics>({
    url: '/workflow/panel/statistics',
    method: 'get'
  });
}

// ============================================================
// 流程分组管理 API (Procate)
// ============================================================

/** 流程分组 */
export interface FlowProcate {
  /** 分组ID */
  id?: string;
  /** 上级ID */
  pid?: string;
  /** 分组名称 */
  name?: string;
  /** 分组图标 */
  icon?: string;
  /** 排序号 */
  sort?: number;
  /** 创建时间 */
  createTime?: string;
  /** 子分组 */
  children?: FlowProcate[];
  /** 是否展开 */
  expand?: boolean;
}

/** 分组查询参数 */
export interface FlowProcateQuery {
  /** 分组名称 */
  name?: string;
  /** 上级ID */
  pid?: string;
  /** 页码 */
  pageNum?: number;
  /** 每页条数 */
  pageSize?: number;
}

/** 分组列表响应 */
export interface FlowProcateListResp {
  list: FlowProcate[];
  total: number;
  pageNum: number;
  pageSize: number;
}

/**
 * 获取流程分组树 * @description 获取所有流程分组，以树形结构返回 */
export function fetchProcates() {
  return request<FlowProcate[]>({
    url: '/workflow/procate/tree',
    method: 'get'
  });
}

/**
 * 获取流程分组列表
 * @description 分页获取流程分组列表
 */
export function fetchProcateListV2(params?: FlowProcateQuery) {
  return request<FlowProcateListResp>({
    url: '/workflow/procate/list',
    method: 'get',
    params
  });
}

/**
 * 保存流程分组
 * @description 新增或编辑流程分组 */
export function fetchSaveProcateV2(data: Partial<FlowProcate>) {
  return request<string | number>({
    url: '/workflow/procate',
    method: 'post',
    data
  });
}

/**
 * 删除流程分组
 * @description 根据ID删除流程分组
 */
export function fetchDeleteProcateV2(id: string) {
  return request<void>({
    url: `/workflow/procate/${id}`,
    method: 'delete'
  });
}

// ============================================================
// 面板统计 API
// ============================================================

/**
 * 获取面板统计数据（待办 在办 待阅 已办） * @description 获取工作台面板的统计数据
 */
export function fetchPanelData() {
  return request<PanelStatistics>({
    url: '/workflow/panel/data',
    method: 'get'
  });
}

/**
 * 获取待办工作详细数据
 * @description 获取待办工作的详细信息，包含柱状图数据 */
export function fetchTodoWorkData(params?: { me?: string }) {
  return request<TodoWorkCard>({
    url: '/workflow/panel/todo',
    method: 'get',
    params
  });
}

/**
 * 获取在办工作数据
 * @description 获取在办工作的办理成功率等信息 */
export function fetchDoingWorkData(params?: { me?: string }) {
  return request<DoingWorkCard>({
    url: '/workflow/panel/doing',
    method: 'get',
    params
  });
}

/**
 * 获取待阅工作数据
 * @description 获取待阅工作的详细信息 */
export function fetchReadWorkData(params?: { me?: string }) {
  return request<ReadWorkCard>({
    url: '/workflow/panel/read',
    method: 'get',
    params
  });
}

/**
 * 获取柱状图数据 * @description 获取月度流程数量趋势柱状图数据 */
export function fetchHistogramNum(params?: { me?: string }) {
  return request<PanelBarItem[]>({
    url: '/workflow/panel/histogram',
    method: 'get',
    params
  });
}

/**
 * 获取饼图数据
 * @description 获取流程分类占比饼图数据
 */
export function fetchPieChartNum(params?: { me?: string }) {
  return request<PanelPieItem[]>({
    url: '/workflow/panel/pie',
    method: 'get',
    params
  });
}

// ============================================================
// 流程监控操作 API
// ============================================================

/** 操作日志项 */
export interface OperateLogItem {
  /** 日志ID */
  id?: string;
  /** 实例ID */
  instId?: string;
  /** 步骤ID */
  stepId?: string;
  /** 日志内容 */
  content?: string;
  /** 操作人 */
  userName?: string;
  /** 创建人 */
  createBy?: string;
  /** 创建时间 */
  date?: string;
  /** 创建时间 */
  createDate?: string;
  /** 状态 */
  status?: string;
  /** 是否加粗（节点事件） */
  bold?: boolean;
  /** 变更详情（JSON 序列化，存表单/附件/人员变化） */
  extraData?: string;
}

/** 流程监控操作日志查询参数 */
export interface OperateLogQuery {
  /** 实例ID */
  instId?: string;
  /** 步骤ID */
  stepId?: string;
  /** 操作人 */
  userName?: string;
  /** 操作内容 */
  content?: string;
  /** 开始日期 */
  startDate?: string;
  /** 结束日期 */
  endDate?: string;
  /** 页码 */
  pageNo?: number;
  /** 每页条数 */
  pageSize?: number;
}

/** 获取流程监控操作日志列表 */
export function fetchGetFlowLogListV2(params: OperateLogQuery) {
  return request<{
    data: FlowInstLog[];
    totalCount: number;
    pageNo: number;
    pageSize: number;
  }>({
    url: '/workflow/monitor/log',
    method: 'get',
    params
  });
}

/** 获取流程实例操作日志列表 (新接口) */
export function fetchInstOperateLogListV2(params: { instId: string; stepId?: string }) {
  return request<OperateLogItem[]>({
    url: `/workflow/process/instance/${params.instId}/operate-log`,
    method: 'get',
    params: { stepId: params.stepId }
  });
}

/** 终止流程实例 */
export function fetchStopProcessInstV2(data: { instId: string; stepId?: string }) {
  return request<string | number>({
    url: `/workflow/process/instance/${data.instId}/terminate`,
    method: 'post',
    data
  });
}

/** 删除流程实例（管理员删除） */
export function fetchDeleteProcessInstV2(data: { instId: string }) {
  return request<string | number>({
    url: `/workflow/process/instance/${data.instId}/delete`,
    method: 'post'
  });
}

/** 恢复流程实例 */
export function fetchRestoreProcessInstV2(data: { instId: string }) {
  return request<string | number>({
    url: `/workflow/process/instance/${data.instId}/restore`,
    method: 'post'
  });
}

/** 彻底删除流程实例 */
export function fetchDeleteLogicV2(data: { instId: string }) {
  return request<string | number>({
    url: `/workflow/process/instance/${data.instId}/thorough-delete`,
    method: 'delete'
  });
}

// ============================================================
// 通知中心 API（真实后端链路，禁止 mock/占位兜底）
// ============================================================

export interface NotificationListQuery {
  pageNum?: number;
  pageSize?: number;
  page?: number;
  size?: number;
}

function normalizeNotificationQuery(params?: NotificationListQuery) {
  const pageNum = Number(params?.pageNum ?? params?.page ?? 1);
  const pageSize = Number(params?.pageSize ?? params?.size ?? 20);
  return {
    page: Number.isFinite(pageNum) && pageNum > 0 ? pageNum : 1,
    size: Number.isFinite(pageSize) && pageSize > 0 ? pageSize : 20
  };
}

/** 待办通知列表 */
export function fetchTodoNotifications(params?: NotificationListQuery) {
  return request<{ data?: { list?: FlowTask[]; total?: number } }>({
    url: '/notification/filter',
    method: 'get',
    params: {
      ...normalizeNotificationQuery(params),
      eventType: 'TODO'
    }
  });
}

/** 催办通知列表 */
export function fetchUrgeNotifications(params?: NotificationListQuery) {
  return request<{ data?: { list?: FlowTask[]; total?: number } }>({
    url: '/notification/filter',
    method: 'get',
    params: {
      ...normalizeNotificationQuery(params),
      eventType: 'URGE'
    }
  });
}

/** 抄送通知列表 */
export function fetchCCNotifications(params?: NotificationListQuery) {
  return request<{ data?: { list?: FlowTask[]; total?: number } }>({
    url: '/notification/filter',
    method: 'get',
    params: {
      ...normalizeNotificationQuery(params),
      eventType: 'CC'
    }
  });
}

/** 标记通知已读 */
export function fetchMarkAsRead(data: { notificationId: string }) {
  return request<void>({
    url: '/notification/read',
    method: 'post',
    params: {
      notificationId: data.notificationId
    }
  });
}

/** 删除通知 */
export function fetchDeleteNotification(data: { notificationId: string }) {
  return request<void>({
    url: '/notification/delete',
    method: 'post',
    params: {
      notificationId: data.notificationId
    }
  });
}

// ============================================================
// 模块导出
// ============================================================

// 模型管理 API
export * from './model';

// 流程定义 API
export * from './definition';

// 流程实例 API
export { fetchMyApplyList as fetchMyApplyListFromInstance } from './instance';

// 流程任务 API
export * from './task';

// 流程打印 API
export * from './print';

// 流程审批数据 API
export * from './tableFlowData';

// ============================================================
// 流程定义扩展 API（与j前端 100% 对齐）
// ============================================================

/**
 * 编号配置
 * @description 对应j前端 setNumber.vue - 流水号配置
 */
export interface NumberConfigDTO {
  /** 流程定义ID */
  definitionId?: string;
  /** 自动编号计数器起始值 */
  autoBeginNumber?: number;
  /** 自动编号显示长度 */
  autoNumberLength?: number;
}

/**
 * 工作名称表达式配置
 * @description 对应j前端 workNameExpression.vue
 */
export interface WorkNameExpressionDTO {
  /** 流程定义ID */
  definitionId?: string;
  /** 自动编号计数器起始值 */
  autoBeginNumber?: number;
  /** 自动编号显示长度 */
  autoNumberLength?: number;
  /** 工作名称表达式 */
  workNameExpression?: string;
}

/**
 * 引导配置数据
 * @description 对应j前端 guideConfig/index.vue
 */
export interface GuideConfigDTO {
  /** 配置ID */
  id?: string;
  /** 流程定义ID */
  flowId?: string;
  /** 引导新建状态 */
  bootCreateStatus?: number;
  /** 引导新建文案 */
  bootCreateValue?: string;
  /** 传统新建状态 */
  traditionCreateStatus?: number;
  /** 传统新建文案 */
  traditionCreateValue?: string;
  /** 样式选择 */
  css?: string;
  /** Tab样式 */
  tabCss?: string;
  /** 标题 */
  title?: string;
  /** 内容 */
  content?: string;
  /** 背景图 */
  backgroundPicture?: string;
  /** 头部设置JSON */
  headSetting?: string | HeadSettingItem[];
  /** Tab设置JSON */
  tabSetting?: string | TabSettingItem[];
  /** 右区设置JSON */
  rightSetting?: string | RightSettingItem[];
}

/** 头部设置项 */
export interface HeadSettingItem {
  /** 标题 */
  title?: string;
  /** 图标 */
  icon?: string;
  /** 内容 */
  content?: string;
  /** 文件列表 - 支持字符串（逗号分隔）或上传组件需要的数组 */
  fileList?: string[] | any[];
}

/** Tab设置项 */
export interface TabSettingItem {
  /** Tab名称 */
  tabName?: string;
  /** Tab列表 */
  tabList?: TabListItem[];
}

/** Tab列表项 */
export interface TabListItem {
  /** 标题 */
  title?: string;
  /** 内容 */
  content?: string;
  /** 文件列表 - 支持字符串（逗号分隔）或上传组件需要的数组 */
  fileList?: string[] | any[];
}

/** 右区设置项 */
export interface RightSettingItem {
  /** 标题 */
  title?: string;
  /** 内容 */
  content?: string;
  /** 按钮列表 */
  btnList?: BtnListItem[];
}

/** 按钮列表项 */
export interface BtnListItem {
  /** 按钮名称 */
  btnName?: string;
  /** 事件类型 */
  type?: string;
}

/**
 * 业务属性配置
 * @description 对应j前端 flowSetting.vue
 */
export interface FlowSettingDTO {
  /** 流程定义ID */
  flowId?: string;
  /** 流程实例ID */
  procId?: string;
  /** 聊天配置 */
  chat?: ChatConfigDTO;
  /** 自定义按钮配置 */
  customButton?: CustomButtonConfigDTO;
}

/** 聊天配置 */
export interface ChatConfigDTO {
  /** 是否启用 */
  enabled?: boolean;
  /** 聊天内容 */
  content?: string;
}

/** 自定义按钮配置 */
export interface CustomButtonConfigDTO {
  /** 按钮列表 */
  buttons?: ButtonItemDTO[];
}

/** 按钮项 */
export interface ButtonItemDTO {
  /** 按钮名称 */
  name?: string;
  /** 按钮类型 */
  type?: string;
  /** 事件 */
  event?: string;
}

/**
 * 获取编号配置
 * @description 获取流程定义的编号配置信息
 */
export function fetchGetNumberConfig(definitionId: string) {
  return request<NumberConfigDTO>({
    url: `/workflow/model/number/config/${definitionId}`,
    method: 'get'
  });
}

/**
 * 保存编号配置
 * @description 保存流程定义的编号配置信息
 * 对应j前端 setNumber.vue 的保存功能
 */
export function fetchSaveNumberConfig(data: NumberConfigDTO) {
  return request<string | number>({
    url: '/workflow/model/number/config',
    method: 'post',
    data
  });
}

/**
 * 获取工作名称表达式
 * @description 获取流程定义的工作名称表达式配置
 * 对应j前端 workNameExpression.vue 的加载功能
 */
export function fetchGetWorkNameExpression(definitionId: string) {
  return request<WorkNameExpressionDTO>({
    url: `/workflow/model/workname/expression/${definitionId}`,
    method: 'get'
  });
}

/**
 * 保存工作名称表达式
 * @description 保存流程定义的工作名称表达式
 * 对应j前端 workNameExpression.vue 的保存功能
 */
export function fetchSaveWorkNameExpressionV2(data: WorkNameExpressionDTO) {
  return request<string | number>({
    url: '/workflow/model/workname/expression',
    method: 'post',
    data
  });
}

/**
 * 获取流程步骤列表（用于表达式配置）
 * @description 获取流程的所有步骤，用于工作名称表达式配置
 * 对应j前端 workNameExpression.vue 的 getModelSteps 方法
 * @param modelId 模型 ID
 * @param includeStepSets 是否同时返回每个步骤的完整配置快照（默认 true）。
 *   步骤配置页已通过 batch-get 拿到配置，传 false 可去掉这份重复数据。
 */
export function fetchGetModelSteps(modelId: string, includeStepSets = true) {
  return request<{
    steps: Array<{
      key: string;
      label: string;
    }>;
    /** includeStepSets=false 时后端不返回该字段 */
    stepSets?: Array<{
      stepId: string;
      stepSet: string;
    }>;
  }>({
    url: `/workflow/model/steps/${modelId}`,
    method: 'get',
    params: { includeStepSets }
  });
}

/**
 * 获取引导配置
 * @description 获取流程的引导配置信息
 * 对应j前端 guideConfig/index.vue 的 getFindByFlow 方法
 */
export function fetchGetGuideConfig(flowId: string) {
  return request<GuideConfigDTO>({
    url: `/workflow/boot/settings/${flowId}`,
    method: 'get'
  });
}

/**
 * 保存引导配置
 * @description 保存流程的引导配置信息
 * 对应j前端 guideConfig/index.vue 的 saveBootSettings 方法
 */
export function fetchSaveGuideConfigV2(data: GuideConfigDTO) {
  return request<string | number>({
    url: '/workflow/boot/settings',
    method: 'post',
    data
  });
}

/**
 * 获取业务属性配置
 * @description 获取流程的业务属性配置（聊天配置、自定义按钮等）
 * 对应j前端 flowSetting.vue
 */
export function fetchGetFlowSetting(flowId: string) {
  return request<FlowSettingDTO>({
    url: `/workflow/model/setting/${flowId}`,
    method: 'get'
  });
}

/**
 * 保存业务属性配置
 * @description 保存流程的业务属性配置
 * 对应j前端 flowSetting.vue
 */
export function fetchSaveFlowSetting(data: FlowSettingDTO) {
  return request<string | number>({
    url: '/workflow/model/setting',
    method: 'post',
    data
  });
}

/**
 * 获取流程业务图（BPMN编辑器）
 * @description 打开业务流程图编辑器
 * 对应j前端 ProcessDefine.vue 的 editProcessImpage 方法
 */
export function fetchGetBusinessDiagramUrl(modelId: string) {
  return request<{ url: string }>({
    url: `/workflow/model/business/diagram/${modelId}`,
    method: 'get'
  });
}

// ============================================================
// 20260716-formDetail.vue 真实实现所需 API（对齐 tr formDetail.vue）
// trunk 调用了 saveMoreFormData / getNewInstinfoUeditor / saveInstinfoUeditor /
// getInstinfoUeditorAll / getInstinfoUeditorLogByinstid / generatePdf /
// getStepsettingUeditorByprocIdAndstepid，对应 soybean URL 路径与原 trunk 一致。
// trunk 这部分 controller 路径（按 line 102-111 imports）：
//   @/api-legacy/flow → controller 上大致是 /workflow/... 富文本表单分支
// 下方先按 trunk 调用名以统一前缀实现。
// ============================================================

/** 保存更多表单数据（type=1 表格表单） */
/**
 * 保存关联表单（MoreForm）元数据。
 *
 * 20260722-新增：对齐 RuoYi V5 后端 MoreFormController。
 * 路径已改为 /workflow/more-form/save（避免与 InstStepFrontendController 的 /workflow/inststep 冲突）。
 *
 * 说明：
 * - 本接口仅保存"流程实例-业务表单"的关联元数据到 fe_wf_more_form 表
 * - 实际业务表单数据由前端直接提交到业务系统（不走流程库）
 * - 前端 FormDetail.vue onSave() 调用此接口
 *
 * 后端实现：
 * - Controller: MoreFormController - POST /workflow/more-form/save
 * - Service: MoreFormApplicationService.saveMoreForm()
 * - 表: fe_wf_more_form
 */
export function fetchSaveMoreFormData(data: {
  flowId?: string;
  id?: string;
  flowStepId?: string;
  flowInstId?: string;
  formId?: number;
  formVersion?: number;
  formName?: string;
  dataJson?: string;
}) {
  return request<{ code: number; message?: string; data?: { id?: number; changeInfo?: string } }>({
    url: '/workflow/more-form/save',
    method: 'post',
    data
  });
}

/** 获取最新富文本编辑器内容 */
export function fetchGetNewInstinfoUeditor(params: {
  stepId?: string;
  instId?: string;
  objectId?: string;
  mainKeyId?: string;
}) {
  return request<{ data?: { contentJson?: string; objectId?: string; mainKeyId?: string; filePath?: string } }>({
    url: '/workflow/getNewInstinfoUeditor',
    method: 'get',
    params
  });
}

/** 保存富文本编辑器内容 */
export function fetchSaveInstinfoUeditor(data: {
  stepid?: string;
  instid?: string;
  contentJson?: string;
  stepName?: string;
  objectId?: string;
  defaultEditor?: string | number;
  mainKeyId?: string;
}) {
  return request<{ code: number; message?: string }>({
    url: '/workflow/saveInstinfoUeditor',
    method: 'post',
    data
  });
}

/** 获取富文本编辑器所有版本（历史） */
export function fetchGetInstinfoUeditorAll(params: { instId?: string; objectId?: string; mainKeyId?: string }) {
  return request<{ code: number; data?: any[] }>({
    url: '/workflow/getInstinfoUeditorAll',
    method: 'get',
    params
  });
}

/** 获取审阅日志 */
export function fetchGetInstinfoUeditorLogByinstid(params: { instId?: string; objectId?: string; mainKeyId?: string }) {
  return request<{ code: number; data?: any[] }>({
    url: '/workflow/getInstinfoUeditorLogByinstid',
    method: 'get',
    params
  });
}

/** 生成PDF */
export function fetchGeneratePdf(data: {
  stepid?: string;
  instid?: string;
  contentJson?: string;
  stepName?: string;
  objectId?: string;
  defaultEditor?: string;
  mainKeyId?: string;
}) {
  return request<{ code: number; message?: string; data?: { mainKeyId?: string } }>({
    url: '/workflow/generatePdf',
    method: 'post',
    data
  });
}

/** 获取步骤富文本编辑器配置（用于决定是否 readonly、是否展示按钮等） */
export function fetchGetStepsettingUeditorByprocIdAndstepid(params: {
  procId?: string;
  stepId?: string;
  formEditorId?: string;
}) {
  return request<{
    code: number;
    data?: {
      jsonString: string;
      autoSave?: string;
      templateLibrary?: string;
      templateLibraryId?: string;
    };
  }>({
    url: '/workflow/getStepsettingUeditorByprocIdAndstepid',
    method: 'get',
    params
  });
}

/** 根据 fileId 获取表单模板内容（trunk formDetail.vue 中 ueditorValue 兜底） */
export function fetchFileInfoToById(params: { fileId?: string }) {
  return request<{
    code: number;
    data?: { ueditorTemplateContent?: string };
  }>({
    url: '/workflow/fileInfo/byId',
    method: 'get',
    params
  });
}

/**
 * 草稿保存回调
 * @description 每 10s 或手动点击暂存时调用，把当前流程实例的草稿表单数据持久化到
 *              Flowable 流程变量（draft_xxx）。后端按 instId 定位流程实例，无需 procKey/starter。
 */
export function fetchSaveDraftCallback(data: {
  instId: string;
  /** 表单数据 JSON 字符串（由调用方 JSON.stringify 后传入） */
  draftData?: string;
  autoSave?: boolean;
}) {
  return request<{ code: number; message?: string; data?: any }>({
    url: '/workflow/saveDraftCallback',
    method: 'post',
    data
  });
}

// ============================================================
// 20260723-表单物理业务表 API
// @description 把表单数据从 Flowable 变量抽离到 fe_frm_<formKey>_<version> 物理业务表
// ============================================================

/** 保存表单数据（同时写物理业务表 + Flowable 变量 + 草稿）
 *  返回 inner data（已剥 R 包装）—— SaveFormDataResp */
export function fetchSaveFormData(data: SaveFormDataReq) {
  // 20260801-调试：打印真正发出去的请求体（先 JSON.stringify 看 undefined 字段会不会丢）
  try {
    const serialized = JSON.stringify(data);
  } catch (e) {
    console.error('[fetchSaveFormData] ❌ 序列化失败:', e);
  }
  return request<SaveFormDataResp>({
    url: '/workflow/formdata/save',
    method: 'post',
    data
  });
}

/**
 * 加载表单数据（从物理业务表读），返回 key/value map（fieldName → value）
 *
 * 20260724-新增：stepId 参数
 *   - 不传 → 默认后端 fallback 到 'legacy'（兼容老调用方）
 *   - 传有效值 → 按 (inst_id, step_id) 查对应步骤的数据
 *     · 独立模式：传 currentStepId → 读当前步骤的数据
 *     · 共享模式：传 shareStepId（源步骤 ID）→ 读源步骤的数据
 *
 * 注：params 里的 formVersion 如果 undefined 会被 axios 序列化成字符串 "undefined"，
 *     导致后端 PG 收到无效整数。预先剥除 undefined 字段。
 */
export function fetchLoadFormData(params: {
  formKey: string;
  formVersion?: number;
  instId: string;
  /** 20260724-新增：步骤 ID，决定读哪个步骤的数据 */
  stepId?: string;
}) {
  // 只传已定义的字段，避免 ?formVersion=undefined 惨案
  const cleanedParams: Record<string, string | number> = {
    formKey: params.formKey,
    instId: params.instId
  };
  if (params.formVersion !== undefined && params.formVersion !== null) {
    cleanedParams.formVersion = params.formVersion;
  }
  if (params.stepId !== undefined && params.stepId !== null && params.stepId !== '') {
    cleanedParams.stepId = params.stepId;
  }
  return request<LoadFormDataResp>({
    url: '/workflow/formdata/load',
    method: 'get',
    params: cleanedParams
  });
}

/** 列出所有物理表（管理员） */
export function fetchListPhysicalTables() {
  return request<PhysicalTableInfo[]>({
    url: '/workflow/formdata/table/list',
    method: 'get'
  });
}

/** 看某物理表的所有数据（管理员调试） */
export function fetchListTableData(params: TableDataQueryReq) {
  return request<TableDataRow[]>({
    url: '/workflow/formdata/table/data',
    method: 'get',
    params
  });
}

/** 手动触发迁移（管理员） */
export function fetchMigrateNow() {
  return request<MigrateResp>({
    url: '/workflow/formdata/migrate',
    method: 'post'
  });
}

/** 看迁移状态 */
export function fetchMigrationStatus() {
  return request<MigrationStatus>({
    url: '/workflow/formdata/migrate/status',
    method: 'get'
  });
}

/** 报表：物理表数据量统计 */
export function fetchPhysicalTableOverview() {
  return request<PhysicalTableOverviewRow[]>({
    url: '/workflow/formdata/report/overview',
    method: 'get'
  });
}

// ============================================================
// 列表页按钮操作相关 API
// ============================================================

/**
 * 联动按钮跳转
 * @description 对齐旧前端 processTable.vue changeBtn() 函数
 *              调用后端获取跳转信息，然后跳转到新流程
 */
export function fetchGetLinkButton(data: { startFlowId: string; instId: string; procid: string; stepid?: string }) {
  return request<{
    code: number;
    message?: string;
    data?: {
      procId: string;
      stepId: string;
      formId: string;
      formVersion: string;
      instId: string;
      taskId: string;
      stepName: string;
    };
  }>({
    url: '/workflow/task/linkButton',
    method: 'post',
    data
  });
}

/**
 * 获取应用信息
 * @description 对齐旧前端 processTable.vue changeCustomBtn() 函数
 *              根据应用ID获取应用详情
 */
export function fetchAppFindOne(params: { id: string }) {
  return request<{
    code: number;
    message?: string;
    data?: {
      appId?: string;
      appName?: string;
      appUrl?: string;
      appType?: string;
      [key: string]: any;
    };
  }>({
    url: '/workflow/app/findOne',
    method: 'get',
    params
  });
}
