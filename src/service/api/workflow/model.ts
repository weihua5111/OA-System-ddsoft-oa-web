/**
 * 流程模型管理 API
 *
 * ============================================================
 * 重要说明：系统存在两套后端，前端需要区分调用
 * ============================================================
 *
 * 【flowsvc 后端】(旧流程引擎，端口 8083)
 * - 用于流程定义列表、发布/取消发布、删除/恢复等核心操作
 * - 返回字段：catename, creatime, creatorName, deptName
 * - 对应接口前缀：/workflow/model/*
 *
 * 【RuoYi-Vue-Plus 后端】(新框架，端口 8080)
 * - 用于模型编辑、设计器保存等操作
 * - 返回字段：categoryName, createTime, createByName
 * - 对应接口前缀：/flow/model/*
 *
 * 流程定义页面（definition/index.vue）统一使用 flowsvc 后端接口
 */
import { request } from '@/service/request';
import type { PageResp } from './types';

// ============================================================
// 类型定义
// ============================================================

/** 模型查询参数 */
export interface ModelPageQuery {
  pageNum?: number;
  pageSize?: number;
  name?: string;
  key?: string;
  categoryId?: string;
}

/** 部署结果（POST /flow/model/{id}/deploy 返回） */
export interface DeployResult {
  /** 部署ID（Flowable deployment.id） */
  deploymentId: string;
  /** 新版本对应的模型ID（fe_wf_model.id），部署成功后前端需用此 ID 替换编辑器的 definitionId */
  newModelId: number;
  /** 部署前的版本号 */
  currentVersion: number;
  /** 部署后的版本号 */
  newVersion: number;
  /** 是否跳过部署（内容无变化） */
  skipped: boolean;
  /** 提示信息 */
  message: string;
}

/** 模型信息（与后端 FlowModelDTO 字段完全对齐） */
export interface FlowModel {
  // 核心字段
  id: string;
  name: string;
  key: string;
  description?: string;
  version: number;
  /** 业务版本号（fe_wf_model.proc_version），用于判断是否需要发布 */
  procVersion?: number;
  categoryId?: string;
  categoryName?: string;
  modelEditorJson?: string;
  xml?: string;
  svgXml?: string;
  status: string;
  deploymentId?: string;
  createBy?: string | number;
  createByName?: string;
  createTime?: string;
  updateTime?: string;
  /** BPMN XML 的标准化哈希，用于判断内容是否变化 */
  bpmnXmlHash?: string;
  /**
   * 20260730-best practice：乐观锁版本号。
   * 每次 updateBpmnXmlWithRev 自动 +1；前端保存 BPMN 时必须带回到后端。
   * 不为 null 时启用乐观锁；为 null/server 缺失时仍走兼容路径（但会触发后端警告）。
   */
  rev?: number | null;

  // 业务信息
  introduce?: string;
  cover?: string;
  preview?: string;
  createImage?: string;
  pricing?: number;
  pricingTime?: string;
  canTry?: number;
  externalUse?: number;

  // 分类标签
  marketGroup?: string;
  industry?: string;
  type?: string;

  // 市场配置
  shelvesMarket?: string;
  recommend?: string;
  boutique?: string;
  selectedMark?: string;
  useMost?: string;
  justIn?: string;

  // 管理部门
  dept?: string;
  deptName?: string;
}

// ============================================================
// 模型管理 API（对齐后端 FlowModelController，路径前缀 /flow/model）
// ============================================================

/**
 * 获取模型列表
 * @description 分页获取流程模型列表
 * <p>
 * 对应后端 {@code FlowModelController#list}（{@code GET /flow/model/list}）。
 * 后端参数：{@code name, categoryId, page, size}，本函数把前端 RuoYi-Vue-Plus 风格
 * 的 {@code pageNum/pageSize} 自动转成后端期望的 {@code page/size}，避免 404/参数不生效。
 */
export function fetchModelList(params?: ModelPageQuery) {
  return request<PageResp<FlowModel>>({
    url: '/flow/model/list',
    method: 'get',
    params: {
      name: params?.name,
      categoryId: params?.categoryId,
      // 兼容前端老入参 pageNum/pageSize
      page: params?.pageNum ?? 1,
      size: params?.pageSize ?? 10
    }
  });
}

/**
 * 获取模型详情（使用 RuoYi 后端）
 *
 * 对应后端 {@code FlowModelController#getById}（{@code GET /flow/model/{id}}）。
 * 用于模型编辑页面的数据回显
 */
export function fetchModelDetail(id: string | number) {
  return request<FlowModel>({
    url: `/flow/model/${id}`,
    method: 'get'
  });
}

/**
 * 获取模型 BPMN XML
 * <p>
 * 对应后端 {@code FlowModelController#getModelXml}（{@code GET /flow/model/{id}/xml}）。
 * 后端优先返回 fe_wf_model.bpmn_xml，降级返回 fe_wf_model.model_editor_json。
 */
export function fetchModelXml(id: string | number) {
  // request 是 @sa/axios 的 flat request，调用返回的是 { data, error, response } wrapper。
  // 后端 R.ok(xml) 返回 {code,msg,data}，拦截器 transform 已解一层到 data 字段；
  // 这里再解一层 .data 拿到真正的 xml 字符串（兼容后端返回 null 的情况）。
  return request<string | null>({
    url: `/flow/model/${id}/xml`,
    method: 'get'
  }).then(res => res?.data ?? null);
}

/**
 * 部署模型（真正部署到 Flowable 引擎）
 * <p>
 * 调 {@code FlowModelController#deploy} 接口（{@code POST /flow/model/{id}/deploy}），
 * 把指定 id 的流程模型真正部署到 Flowable 引擎，生成 act_re_procdef。
 * <p>
 * 历史坑：原本走 {@code POST /workflow/model/publish/{id}}（{@code ModelController#publishModel}），
 * 那个接口只是更新 fe_wf_model.status='published'，并不调用 Flowable 引擎，
 * 导致前端显示部署成功但 act_re_procdef 表里没有新记录，发起流程失败。
 *
 * @param id fe_wf_model 表主键（字符串或数字，前端来自路由参数 definitionId）
 * @returns 部署结果（含 deploymentId, currentVersion, newVersion, skipped, message）
 */
export function fetchDeployModel(id: string | number) {
  return request<DeployResult>({
    url: `/flow/model/${id}/deploy`,
    method: 'post'
  });
}

/**
 * 更新模型状态（草稿<->已发布）
 *
 * 功能说明:
 * - 用于切换流程模型的发布状态，而不创建新版本
 * - 这是"发布"功能的正确实现方式
 *
 * 调用接口: POST /workflow/model/updateStatus?modelId={id}&status=draft|published
 * 后端处理: 更新 fe_wf_model 表的 status 字段
 *
 * 注意：旧版实现走 NEW_FLOW_API.model.updateStatus（路径变为 /model/updateStatus），
 * 缺少 /workflow 前缀，后端 8080 报 NoResourceFoundException；
 * 也曾写成 PUT /flow/model/{id}/status?status=...（路径与方法都不对）。
 *
 * @param id 模型主键
 * @param status 目标状态：draft=草稿, published=已发布
 */
export function fetchUpdateModelStatus(id: string | number, status: 'draft' | 'published') {
  return request<void>({
    url: '/workflow/model/updateStatus',
    method: 'post',
    params: { modelId: String(id), status }
  });
}

/**
 * 删除模型（使用 flowsvc 后端）
 *
 * 注意：此函数已迁移到 index.ts 中定义，此处保留仅为兼容
 * @deprecated 请使用从 index.ts 导入的 fetchDeleteModel
 */
export function fetchDeleteModelOld(id: string | number) {
  return request<void>({
    url: `/flow/model/${id}`,
    method: 'delete'
  });
}

/**
 * 保存流程模型的 BPMN 2.0 XML
 * <p>
 * 调用后端 {@code FlowModelController#saveXml} 接口（路径 {@code PUT /flow/model/{id}/xml}），
 * 把 bpmn-editor 生成的 BPMN XML 写入 {@code fe_wf_model.bpmn_xml} 字段。
 * <p>
 * 用途：Flowable 8.0.0 已移除 BpmnJsonConverter（官方不再发布 flowable-json-converter），
 * 部署必须用 BPMN XML，因此前端在保存时必须同时把 XML 写入此接口，
 * 后端 {@code FlowModelApplicationService#deploy} 会优先读取 {@code bpmn_xml} 字段。
 * <p>
 * 请求体：{@code FlowModelXmlRequest} —— {@code { xml: "...", svgXml?: "...", rev?: number, updateBy?: string }}
 * 后端 {@code FlowModelApplicationService#saveXml} 会根据 xml 内容自动判断写哪个字段：
 * <ul>
 *   <li>BPMN XML → fe_wf_model.bpmn_xml</li>
 *   <li>Flowable 编辑器 JSON → fe_wf_model.model_editor_json</li>
 * </ul>
 * <p>
 * 20260730-best practice：rev 乐观锁
 *   - 必须传 rev：从 getModel() 返回的 rev 字段透传
 *   - 服务端 WHERE id=? AND rev=? 校验：0 rows → 抛 409 → 前端 catch 后提示用户刷新
 *   - 不传 rev → 服务端走兼容路径（旧逻辑），会有覆盖风险
 *
 * @param id fe_wf_model 表主键
 * @param bpmnXml 标准 BPMN 2.0 XML 字符串
 * @param rev 乐观锁版本号（推荐必传，从 getModel().rev 透传）
 * @param svgXml 可选，前端渲染的 SVG 同步写入 fe_wf_model.model_svg_xml
 * @param updateBy 可选，更新人 userId/username
 * @returns 保存成功返回后端的 R 包装对象
 */
export function fetchSaveModelBpmnXml(
  id: string | number,
  bpmnXml: string,
  rev?: number | null,
  svgXml?: string,
  updateBy?: string
) {
  return request<void>({
    url: `/flow/model/${id}/xml`,
    method: 'put',
    data: {
      xml: bpmnXml,
      svgXml: svgXml ?? undefined,
      rev: rev ?? undefined,
      updateBy: updateBy ?? undefined
    }
  });
}

/**
 * 保存流程步骤缓存
 * <p>
 * 对应后端 {@code FlowModelController#saveSteps}（{@code POST /flow/model/{id}/steps}）。
 * 前端 bpmn-editor 保存时同步调用，将提取的步骤列表写入 fe_wf_model.model_step_json。
 */
export function fetchSaveModelSteps(
  modelId: string | number,
  steps: Array<{ stepId: string; stepName: string; stepType: string; iconType: number }>
) {
  return request<void>({
    url: `/flow/model/${modelId}/steps`,
    method: 'post',
    data: { steps }
  });
}

/**
 * 获取流程步骤缓存
 * <p>
 * 对应后端 {@code FlowModelController#getSteps}（{@code GET /flow/model/{id}/steps}）。
 * ProcessDefSet 优先读取，避免解析 XML。返回 null 表示没有缓存，调用方应回退解析 XML。
 */
export function fetchModelSteps(modelId: string | number) {
  return request<Array<{ stepId: string; stepName: string; stepType: string; iconType: number }> | null>({
    url: `/flow/model/${modelId}/steps`,
    method: 'get'
  }).then(res => res?.data ?? null);
}

/**
 * 获取模型版本列表
 * <p>
 * 对应后端 {@code FlowModelController#getVersions}（{@code GET /flow/model/{id}/versions}）。
 */
export function fetchModelVersions(id: string | number) {
  return request<FlowModel[]>({
    url: `/flow/model/${id}/versions`,
    method: 'get'
  });
}

/**
 * 获取指定版本的模型 BPMN XML
 * <p>
 * 对应后端 {@code FlowModelController#getVersionXml}（{@code GET /flow/model/{id}/versions/{version}/xml}）。
 * 简化版：暂不支持历史版本，按 modelId 直接返回当前 bpmn_xml。
 */
export function fetchModelVersionXml(modelId: string | number, version: string | number) {
  return request<string>({
    url: `/flow/model/${modelId}/versions/${version}/xml`,
    method: 'get'
  });
}

/**
 * 另存为新版本
 * <p>
 * 对应后端 {@code FlowModelController#saveAs}（{@code POST /flow/model/{id}/save-as}）。
 */
export function fetchModelSaveAs(modelId: string | number, xml: string, name?: string) {
  return request<{ id?: string | number; version?: number }>({
    url: `/flow/model/${modelId}/save-as`,
    method: 'post',
    data: { xml, name }
  });
}

// ============================================================
// flowsvc 旧后端 API（流程定义列表使用此接口，返回字段名与 j前端一致）
// 注意：flowsvc 后端返回 catename, creatime, creatorName 等字段
// ============================================================

/**
 * 获取流程模型列表（flowsvc后端）
 *
 * @description 分页获取流程模型列表
 * <p>
 * 对应后端 flowsvc 的 {@code GET /workflow/model/list} 接口。
 * <p>
 * 重要：此接口返回的字段名与 RuoYi-Vue-Plus 后端不同：
 * - flowsvc: catename, creatime, creatorName, deptName
 * - RuoYi: categoryName, createTime, createByName
 *
 * 前端展示层统一使用 categoryName, createTime, creatorName
 * 通过字段映射转换
 *
 * @param params 查询参数，支持 pageNum/pageSize, name, categoryId
 */
export function fetchModelListForDefinition(params?: {
  pageNum?: number;
  pageSize?: number;
  name?: string;
  categoryId?: string;
}) {
  return request<{
    list: any[];
    total: number;
    pageNum: number;
    pageSize: number;
  }>({
    url: '/workflow/model/list',
    method: 'get',
    params: {
      page: params?.pageNum ?? 1,
      size: params?.pageSize ?? 20,
      name: params?.name,
      categoryId: params?.categoryId
    }
  });
}

/**
 * Flowable编辑器JSON数据类型
 */
export interface FlowableEditorJson {
  modelId?: string | number;
  name?: string;
  model?: FlowableModelData;
  bounds?: {
    lowerRight?: { x: number; y: number };
    upperLeft?: { x: number; y: number };
  };
  rootShape?: FlowableShapeData;
}

/**
 * Flowable模型数据
 */
export interface FlowableModelData {
  id?: string;
  type?: string;
  resource?: string;
  properties?: Record<string, any>;
  childShapes?: FlowableShapeData[];
  outboundFlows?: any[];
  bounds?: any;
}

/**
 * Flowable图形数据
 */
export interface FlowableShapeData {
  id?: string;
  type?: string;
  resource?: string;
  properties?: Record<string, any>;
  bounds?: {
    lowerRight?: { x: number; y: number };
    upperLeft?: { x: number; y: number };
  };
  outgoing?: any[];
  docker?: any[];
}

/**
 * 获取模型编辑器JSON（Flowable格式）
 * @description 获取模型的编辑器JSON数据，包含流程图JSON
 * 对应j前端: GET /flowable/rest/models/{modelId}/editor/json
 */
export function fetchModelEditorJson(modelId: string | number) {
  // 同 fetchModelXml：解包 .data 拿真正的对象，避免调用方拿到 wrapper
  return request<FlowableEditorJson>({
    url: `/flowable/rest/models/${modelId}/editor/json`,
    method: 'get'
  }).then(res => res?.data ?? null);
}

/**
 * 保存模型编辑器JSON（Flowable格式）
 * @description 保存模型的编辑器JSON数据
 * 对应j前端: PUT /flowable/rest/models/{modelId}/editor/json
 */
export function fetchSaveModelEditorJson(modelId: string | number, editorJson: FlowableEditorJson) {
  return request<void>({
    url: `/flowable/rest/models/${modelId}/editor/json`,
    method: 'put',
    data: editorJson
  });
}

/**
 * 记录一条流程模型操作日志（流程定义页按钮审计埋点）
 * <p>
 * 对应后端 {@code FlowModelController#addOpLog}（{@code POST /flow/model/op-log}）。
 * <p>
 * 只需要传业务标识（modelId / modelKey / modelName / operation / remark）：
 * 操作人、操作 IP、操作时间全部由服务端从登录态和请求上下文取值，前端传了也会被忽略，
 * 这样审计日志无法被冒名或篡改。
 * <p>
 * 使用方式：在业务操作**成功之后** fire-and-forget 调用，
 * 并挂 {@code .catch(() => {})} 吞掉异常 —— 埋点失败绝不能打扰用户正常操作。
 *
 * @param data 日志载荷，operation 为必填操作码（create/update/view/deploy/steps…）
 */
export function fetchRecordModelOpLog(data: {
  modelId?: string | number | null;
  modelKey?: string | null;
  modelName?: string | null;
  operation: string;
  remark?: string | null;
}) {
  return request<void>({
    url: '/flow/model/op-log',
    method: 'post',
    data
  });
}

/**
 * 获取流程定义级「应用配置」
 *
 * 2026-11-09 chenweihua：「应用看板」从步骤设置页移出后，配置改为整条流程一份，
 * 由流程定义列表「操作 → 更多 → 应用配置」打开弹窗读写，后端落在 fe_wf_model.kb_set。
 *
 * @param definitionId fe_wf_model 主键
 */
export function fetchGetAppConfig(definitionId: string | number) {
  return request<Record<string, any>>({
    url: `/workflow/model/app-config/${definitionId}`,
    method: 'get'
  });
}

/**
 * 保存流程定义级「应用配置」（整体覆盖）
 *
 * @param definitionId fe_wf_model 主键
 * @param data 看板配置对象（结构由 kanban.vue 维护）
 */
export function fetchSaveAppConfig(definitionId: string | number, data: Record<string, any>) {
  return request<void>({
    url: `/workflow/model/app-config/${definitionId}`,
    method: 'post',
    data
  });
}

// ============================================================
// 应用配置「预览业务表格」
// 2026-11-09 chenweihua：预览弹窗按应用配置动态渲染列/搜索/合计/动态数据，
// 数据由后端按「流程实例 + 表单物理表」聚合返回。
// ============================================================

/** 业务表格字段列配置（与应用配置 fieldList 行结构一致） */
export interface AppBusinessColumn {
  fieldId: string;
  fieldName?: string;
  customName?: string;
  show?: boolean;
  searchable?: boolean;
  computed?: boolean;
  computeType?: 'sum' | 'avg';
  dynamic?: boolean;
  dynamicName?: string;
  statType?: 'sum' | 'avg' | 'count';
}

/** 业务表格分页查询参数 */
export interface AppBusinessPageQuery {
  pageNum: number;
  pageSize: number;
  /** 标题关键字 */
  title?: string;
  /** 新建人（fe_wf_inst_info.starter 原始值） */
  starter?: string;
  /** 新建时间起 yyyy-MM-dd */
  startDateFrom?: string;
  /** 新建时间止 yyyy-MM-dd */
  startDateTo?: string;
  /** 业务分类 */
  businessType?: string;
  /** 当前步骤名称 */
  currentStepName?: string;
  /** 表单字段搜索：fieldId -> 关键字 */
  fieldFilters?: Record<string, string>;
  /** 表单标识（formId.formVersion） */
  formId?: string;
  formVersion?: number;
  /** 取数步骤 ID */
  stepId?: string;
  /** 步骤条筛选：空/null=全部，finish=已办结，其它=当前步骤 ID */
  stepKey?: string;
  /** 步骤条上展示的步骤 ID（只返回这些步骤的实例数，减少响应体） */
  stepKeys?: string[];
  /** 字段列配置 */
  columns?: AppBusinessColumn[];
}

/** 业务表格行 */
export interface AppBusinessRow {
  instId: string | number;
  title: string;
  starter: string;
  creatorName: string;
  deptName: string;
  startTime: string;
  businessType: string;
  status: number | string;
  statusText: string;
  currentStepName: string;
  /** 当前登录用户在该实例上的待办任务 ID（为空表示我不是待办人） */
  myTaskId?: string;
  /** 待办任务所在步骤 ID（办理时传给详情页） */
  myStepId?: string;
  formData: Record<string, any>;
}

/** 业务表格分页结果 */
export interface AppBusinessPageResult {
  rows: AppBusinessRow[];
  total: number;
  /** 计算列底部合计：fieldId -> 数值 */
  computedTotals: Record<string, number>;
  /** 动态数据卡片统计值：fieldId -> 数值 */
  dynamicValues: Record<string, number>;
  /** 步骤条实例数：步骤 ID -> 数量；null=全部，finish=已办结 */
  stepCounts?: Record<string, number>;
}

/** 业务表格筛选下拉选项 */
export interface AppBusinessFilterOptions {
  procKey: string;
  modelName: string;
  starters: Array<{ value: string; label: string }>;
  businessTypes: string[];
  stepNames: string[];
}

/**
 * 分页查询应用配置的业务表格数据
 *
 * @param definitionId fe_wf_model 主键
 * @param data 查询条件 + 当前配置的字段列
 */
export function fetchAppBusinessPage(definitionId: string | number, data: AppBusinessPageQuery) {
  return request<AppBusinessPageResult>({
    url: `/workflow/model/app-config/${definitionId}/business-page`,
    method: 'post',
    data
  });
}

/**
 * 查询业务表格筛选项（新建人/分类/步骤 + 流程定义 key）
 *
 * @param definitionId fe_wf_model 主键
 */
export function fetchAppBusinessFilters(definitionId: string | number) {
  return request<AppBusinessFilterOptions>({
    url: `/workflow/model/app-config/${definitionId}/business-filters`,
    method: 'get'
  });
}
