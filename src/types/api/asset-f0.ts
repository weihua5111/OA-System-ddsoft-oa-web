/**
 * 依赖：无。
 * 被依赖：@/service/api/asset-f0（经 asset.ts 统一导出）、资产模块 F0 各页。
 * 约束：DTO/VO 逐字对照 F0 融合任务清单与后端端点契约；id 统一 string；不与演示层类型复用。
 */
// 20261220：F0 类型单独成文件以守住「单文件 ≤500 行」，调用方仍只从 asset.ts 导入。

/* ------------------------------ F0-1 开放集成 ------------------------------ */
// API Key 明文只在创建时返回一次，后续列表仅给前缀，故拆分 SaveVO 与列表 VO。
export interface ApiKeyVO {
  id: string;
  keyName?: string;
  appName?: string;
  keyPrefix?: string;
  scopes?: string;
  status?: string;
  createdAt?: string;
  lastUsedAt?: string;
  callCount?: number;
}
export interface ApiKeySaveVO extends ApiKeyVO {
  apiKey?: string;
}
export interface ApiKeySaveDTO {
  keyName: string;
  appName: string;
  scopes: string;
}
export interface WebhookVO {
  id: string;
  name?: string;
  url?: string;
  events?: string;
  status?: string;
  lastPushAt?: string;
  successRate?: number;
}
export interface WebhookSaveDTO {
  name: string;
  url: string;
  events: string;
}
export interface OpenApiLogVO {
  id: string;
  appName?: string;
  method?: string;
  path?: string;
  statusCode?: number;
  ip?: string;
  costMs?: number;
  time?: string;
}
export interface ApiKeyQuery {
  pageNum?: number;
  pageSize?: number;
  keyword?: string;
  status?: string;
}
export interface OpenApiLogQuery {
  pageNum?: number;
  pageSize?: number;
  appName?: string;
}

/* ------------------------------ F0-2 折旧计提 ------------------------------ */
// 尾差单独成字段：算法在最后一期补齐累计折旧，前端需显式展示以证明处理正确。
export interface DepPreviewItemVO {
  assetId?: string;
  assetNo?: string;
  assetName?: string;
  method?: string;
  originalValue?: string | null;
  periodAmount?: string | null;
  accumulatedBefore?: string | null;
  accumulatedAfter?: string | null;
  netValue?: string | null;
  tailAdjust?: string | null;
}
// 计提明细入参由资产卡片字段组装；金额字段用字符串，与后端 BigDecimal 契约一致。
export interface DepPreviewLineDTO {
  assetId: string;
  method: string;
  originalValue: string;
  salvageRate: string | number;
  usefulLife: string | number;
  usedMonths: string | number;
  periodUnits: string | number;
  totalUnits: string | number;
}
export interface DepPostDTO {
  period: string;
  lines: DepPreviewLineDTO[];
}
export interface DepPostVO {
  period?: string;
  count?: number;
  totalAmount?: string | null;
  voucherNos?: string[];
}
export interface VoucherVO {
  id: string;
  period?: string;
  voucherNo?: string;
  assetCount?: number;
  amount?: string | null;
  status?: string;
  targetSystem?: string;
  pushTime?: string;
}
export interface VoucherQuery {
  pageNum?: number;
  pageSize?: number;
  period?: string;
}

/* ------------------------------ F0-3 员工自助 ------------------------------ */
// 待确认任务与单据分开：确认动作只改任务状态，责任人变更由后端在同一事务内落单据。
export interface SelfTaskVO {
  id: string;
  type?: string;
  title?: string;
  assetNo?: string;
  assetName?: string;
  from?: string;
  deadline?: string;
  status?: string;
}
export interface SelfConfirmDTO {
  result: 'AGREE' | 'REJECT';
  reason?: string;
}
// 管理员分发盘点任务：assetIds 用 JSON 数组字符串，dueDate 为 YYYY-MM-DD，与后端 DTO 一致。
export interface SelfServiceTaskSaveDTO {
  taskType: string;
  title: string;
  assetIds: string;
  assigneeId?: string;
  assigneeName?: string;
  dueDate: string;
  remark?: string;
}
export interface SelfAssetVO {
  id: string;
  assetNo?: string;
  assetName?: string;
  locationPath?: string;
  status?: string;
  ownerName?: string;
  userName?: string;
}

/* ------------------------------ F0-4 点检核验 ------------------------------ */
export interface InspectionPlanVO {
  id: string;
  planNo?: string;
  name?: string;
  scopeText?: string;
  itemCount?: number;
  cycle?: string;
  assigneeName?: string;
  status?: string;
}
export interface InspectionPlanSaveDTO {
  name: string;
  scopeText: string;
  items: string;
  cycle: string;
  assigneeName?: string;
}
export interface InspectionTaskVO {
  id: string;
  taskNo?: string;
  plan?: string;
  scope?: string;
  assignee?: string;
  assetCount?: number;
  doneCount?: number;
  abnormalCount?: number;
  deadline?: string;
  status?: string;
}
export interface InspectionTaskQuery {
  pageNum?: number;
  pageSize?: number;
  keyword?: string;
  status?: string;
}
// 20261220-chenweihua：入参对齐后端 InspectionRecordSaveDTO —— readings/photoFileIds/经纬度在后端都是字符串列，
// 原先传对象/数组/数字会被 Jackson 拒绝；readings 传 JSON 文本，photoFileIds 传逗号分隔的附件 ID。
export interface InspectionRecordDTO {
  taskId: string;
  result: 'NORMAL' | 'ABNORMAL';
  abnormalDesc?: string;
  readings?: string;
  photoFileIds?: string;
  latitude?: string;
  longitude?: string;
  remark?: string;
}
// 20261220-chenweihua：异常转工单按后端 AbnormalToWoDTO(recordId, woNo, remark) 传，
// 原先传 taskId/assetNo/faultDesc 后端取不到点检记录，必报「点检记录不存在」。
export interface AbnormalToWoDTO {
  recordId: string;
  woNo?: string;
  remark?: string;
}
// 20261220-chenweihua：点检记录出参（后端 InspectionRecordVO），提交与转工单都返回它。
export interface InspectionRecordVO {
  id: string;
  taskId?: string;
  taskNo?: string;
  assetId?: string;
  operatorId?: string;
  operatorName?: string;
  recordTime?: string;
  latitude?: string;
  longitude?: string;
  photoFileIds?: string;
  readings?: string;
  result?: string;
  abnormalDesc?: string;
  workOrderNo?: string;
  remark?: string;
  revision?: number;
}

/* ------------------------------ F0-5 专项台账 ------------------------------ */
// type 区分计量/特种/安全附件三类，共用一套字段避免三张表结构重复。
export interface ComplianceVO {
  id: string;
  deviceNo?: string;
  deviceName?: string;
  type?: string;
  model?: string;
  serialNo?: string;
  location?: string;
  owner?: string;
  verifyCycleMonths?: number;
  lastVerify?: string;
  nextDue?: string;
  certNo?: string;
  agency?: string;
  status?: string;
}
export interface ComplianceSaveDTO {
  deviceNo: string;
  deviceName: string;
  type: string;
  model?: string;
  serialNo?: string;
  location?: string;
  owner?: string;
  verifyCycleMonths?: number;
  lastVerify?: string;
  certNo?: string;
  agency?: string;
}
export interface VerifyLogVO {
  id: string;
  deviceId?: string;
  verifyDate?: string;
  result?: string;
  certNo?: string;
  agency?: string;
  operator?: string;
}
export interface DueAlertVO {
  id: string;
  deviceId?: string;
  deviceName?: string;
  type?: string;
  nextDue?: string;
  daysLeft?: number;
  level?: string;
}
export interface ComplianceQuery {
  pageNum?: number;
  pageSize?: number;
  keyword?: string;
  type?: string;
  status?: string;
}

/* ------------------------------ F0-6 购置验收 ------------------------------ */
export interface PurchaseItemVO {
  id?: string;
  assetName?: string;
  category?: string;
  spec?: string;
  qty?: number;
  receivedQty?: number;
  unitPrice?: string | null;
}
export interface PurchaseOrderVO {
  id: string;
  orderNo?: string;
  supplier?: string;
  contractNo?: string;
  orderDate?: string;
  expectedDate?: string;
  totalQty?: number;
  totalAmount?: string | null;
  status?: string;
  acceptor?: string;
  acceptDate?: string;
  items?: PurchaseItemVO[];
}
export interface PurchaseItemSaveDTO {
  assetName: string;
  category?: string;
  spec?: string;
  qty: number;
  unitPrice?: number;
}
export interface PurchaseOrderSaveDTO {
  supplier: string;
  contractNo?: string;
  orderDate?: string;
  expectedDate?: string;
  items: PurchaseItemSaveDTO[];
}
export interface PurchaseQuery {
  pageNum?: number;
  pageSize?: number;
  keyword?: string;
  status?: string;
}

/* ------------------------------ F0-7 故障知识库 ------------------------------ */
export interface KnowledgeVO {
  id: string;
  title?: string;
  faultCode?: string;
  cause?: string;
  action?: string;
  spares?: string;
  avgHours?: number;
  uses?: number;
  rating?: number;
  status?: string;
  source?: string;
}
export interface KnowledgeSaveDTO {
  title: string;
  faultCode: string;
  cause: string;
  action: string;
  spares?: string;
  avgHours?: number;
  status?: string;
}
export interface KnowledgeFromWoDTO {
  workOrderId: string;
  title?: string;
  cause?: string;
  action?: string;
  spares?: string;
}
export interface KnowledgeQuery {
  pageNum?: number;
  pageSize?: number;
  keyword?: string;
  faultCode?: string;
  status?: string;
}

/* ------------------------------ F0-8 盘点反写 ------------------------------ */
export interface InventoryTaskVO {
  id: string;
  taskNo?: string;
  planNo?: string;
  name?: string;
  owner?: string;
  scope?: string;
  method?: string;
  assetCount?: number;
  doneCount?: number;
  diffCount?: number;
  status?: string;
  deadline?: string;
}
export interface InventoryTaskQuery {
  pageNum?: number;
  pageSize?: number;
  keyword?: string;
  status?: string;
}
export interface InventoryDiffRowVO {
  assetId?: string;
  assetNo?: string;
  assetName?: string;
  diffType?: string;
}
export interface InventoryLocationRowVO {
  assetId?: string;
  assetNo?: string;
  assetName?: string;
  planLocation?: string;
  actualLocation?: string;
}
export interface InventoryListsVO {
  completion?: { total?: number; checked?: number; ratio?: number };
  differences?: InventoryDiffRowVO[];
  locationAbnormal?: InventoryLocationRowVO[];
}
// writeback 决定确认后是否回写台账；目标字段/值由前端显式传，避免后端猜测意图。
export interface DiffConfirmDTO {
  resultId: string;
  conclusion: string;
  writeback: boolean;
  targetField?: string;
  targetValue?: string;
}
