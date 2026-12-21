/**
 * 依赖：@/service/api/asset（复用 api<T>() 包装，不新建请求实例）、@/types/api/asset。
 * 被依赖：@/service/api/asset（再导出）、资产模块 F0 各页。
 * 约束：端点逐字对照后端确认的契约；错误由请求层原样上抛，不用 skipGlobalError 吞掉。
 */
// 20261220：F0 接口单独成文件守住 asset.ts 行数上限；调用方统一从 asset.ts 导入。
import type {
  AbnormalToWoDTO,
  ApiKeyQuery,
  ApiKeySaveDTO,
  ApiKeySaveVO,
  ApiKeyVO,
  BillVO,
  ComplianceQuery,
  ComplianceSaveDTO,
  ComplianceVO,
  DepPostDTO,
  DepPostVO,
  DepPreviewItemVO,
  DiffConfirmDTO,
  DueAlertVO,
  InspectionPlanSaveDTO,
  InspectionPlanVO,
  InspectionRecordDTO,
  InspectionTaskQuery,
  InspectionTaskVO,
  InventoryListsVO,
  InventoryTaskQuery,
  InventoryTaskVO,
  KnowledgeFromWoDTO,
  KnowledgeQuery,
  KnowledgeSaveDTO,
  KnowledgeVO,
  OpenApiLogQuery,
  OpenApiLogVO,
  PageResult,
  PurchaseOrderSaveDTO,
  PurchaseOrderVO,
  PurchaseQuery,
  SelfAssetVO,
  SelfConfirmDTO,
  SelfServiceTaskSaveDTO,
  SelfTaskVO,
  VerifyLogVO,
  VoucherQuery,
  VoucherVO,
  WebhookSaveDTO,
  WebhookVO
} from '@/types/api/asset';
// 20261220-chenweihua：点检记录出参只在 F0 内部使用，直接从源文件导入，避免改动并行会话归属的 barrel。
import type { InspectionRecordVO } from '@/types/api/asset-f0';
import { api } from './asset';

/* ------------------------------ F0-1 开放集成 ------------------------------ */

export function getApiKeyPage(params: ApiKeyQuery): Promise<PageResult<ApiKeyVO>> {
  return api({ url: '/asset/open/api-key/page', method: 'get', params });
}

export function addApiKey(data: ApiKeySaveDTO): Promise<ApiKeySaveVO> {
  return api({ url: '/asset/open/api-key', method: 'post', data });
}

export function setApiKeyStatus(id: string, data: { status: string }): Promise<ApiKeyVO> {
  return api({ url: `/asset/open/api-key/${id}/status`, method: 'put', data });
}

export function removeApiKey(id: string): Promise<void> {
  return api({ url: `/asset/open/api-key/${id}`, method: 'delete' });
}

export function getWebhookPage(params: ApiKeyQuery): Promise<PageResult<WebhookVO>> {
  return api({ url: '/asset/open/webhook/page', method: 'get', params });
}

export function addWebhook(data: WebhookSaveDTO): Promise<WebhookVO> {
  return api({ url: '/asset/open/webhook', method: 'post', data });
}

export function setWebhookStatus(id: string, data: { status: string }): Promise<WebhookVO> {
  return api({ url: `/asset/open/webhook/${id}/status`, method: 'put', data });
}

export function getOpenApiLogPage(params: OpenApiLogQuery): Promise<PageResult<OpenApiLogVO>> {
  return api({ url: '/asset/open/log/page', method: 'get', params });
}

export function getOpenConfigPage(params: ApiKeyQuery): Promise<PageResult<Record<string, unknown>>> {
  return api({ url: '/asset/open/config/page', method: 'get', params });
}

export function pushWebhook(id: string): Promise<void> {
  return api({ url: '/asset/open/webhook/push', method: 'post', data: { id } });
}

/* ------------------------------ F0-2 折旧计提 ------------------------------ */

export function getDepPeriodPage(params: VoucherQuery): Promise<PageResult<VoucherVO>> {
  return api({ url: '/asset/depreciation/period/page', method: 'get', params });
}

export function previewDepreciation(data: DepPostDTO): Promise<DepPreviewItemVO[]> {
  return api({ url: '/asset/depreciation/preview', method: 'post', data });
}

export function postDepreciation(data: DepPostDTO): Promise<DepPostVO> {
  return api({ url: '/asset/depreciation/post', method: 'post', data });
}

export function addDepPeriod(data: { period: string }): Promise<VoucherVO> {
  return api({ url: '/asset/depreciation/period', method: 'post', data });
}

export function closeDepPeriod(id: string): Promise<VoucherVO> {
  return api({ url: `/asset/depreciation/period/${id}/close`, method: 'put' });
}

export function getVoucherPage(params: VoucherQuery): Promise<PageResult<VoucherVO>> {
  return api({ url: '/asset/depreciation/voucher/page', method: 'get', params });
}

export function pushVoucher(data: VoucherQuery): Promise<void> {
  return api({ url: '/asset/depreciation/voucher/push', method: 'post', data });
}

/* ------------------------------ F0-3 员工自助 ------------------------------ */

export function getMyAssets(): Promise<SelfAssetVO[]> {
  return api({ url: '/asset/self/my-assets', method: 'get' });
}

export function getMyBills(): Promise<PageResult<BillVO>> {
  return api({ url: '/asset/self/my-bills', method: 'get' });
}

export function getMyTasks(): Promise<SelfTaskVO[]> {
  return api({ url: '/asset/self/my-tasks', method: 'get' });
}

export function confirmSelfTask(id: string, data: SelfConfirmDTO): Promise<SelfTaskVO> {
  return api({ url: `/asset/self/confirm/${id}`, method: 'post', data });
}

export function distributeSelfTask(data: SelfServiceTaskSaveDTO): Promise<SelfTaskVO> {
  return api({ url: '/asset/self/task', method: 'post', data });
}

/* ------------------------------ F0-4 点检核验 ------------------------------ */

export function getInspectionPlanPage(params: InspectionTaskQuery): Promise<PageResult<InspectionPlanVO>> {
  return api({ url: '/asset/inspection/plan/page', method: 'get', params });
}

export function addInspectionPlan(data: InspectionPlanSaveDTO): Promise<InspectionPlanVO> {
  return api({ url: '/asset/inspection/plan', method: 'post', data });
}

export function generateInspectionTasks(planId: string): Promise<unknown> {
  return api({ url: '/asset/inspection/plan/generate-tasks', method: 'post', data: { planId } });
}

export function getInspectionRecordPage(params: InspectionTaskQuery): Promise<PageResult<Record<string, unknown>>> {
  return api({ url: '/asset/inspection/record/page', method: 'get', params });
}

export function getInspectionTaskPage(params: InspectionTaskQuery): Promise<PageResult<InspectionTaskVO>> {
  return api({ url: '/asset/inspection/task/page', method: 'get', params });
}

export function saveInspectionRecord(data: InspectionRecordDTO): Promise<InspectionRecordVO> {
  return api({ url: '/asset/inspection/record', method: 'post', data });
}

export function abnormalToWorkOrder(data: AbnormalToWoDTO): Promise<InspectionRecordVO> {
  return api({ url: '/asset/inspection/abnormal-to-wo', method: 'post', data });
}

/* ------------------------------ F0-5 专项台账 ------------------------------ */

export function getCompliancePage(params: ComplianceQuery): Promise<PageResult<ComplianceVO>> {
  return api({ url: '/asset/compliance/page', method: 'get', params });
}

export function addCompliance(data: ComplianceSaveDTO): Promise<ComplianceVO> {
  return api({ url: '/asset/compliance', method: 'post', data });
}

export function updateCompliance(id: string, data: ComplianceSaveDTO): Promise<ComplianceVO> {
  return api({ url: `/asset/compliance/${id}`, method: 'put', data });
}

export function getVerifyLogs(id: string): Promise<VerifyLogVO[]> {
  return api({ url: `/asset/compliance/${id}/verify-logs`, method: 'get' });
}

export function uploadCertificate(id: string, data: { fileName: string; certNo: string }): Promise<ComplianceVO> {
  return api({ url: `/asset/compliance/${id}/certificate`, method: 'post', data });
}

export function getDueAlerts(): Promise<DueAlertVO[]> {
  return api({ url: '/asset/compliance/due-alerts', method: 'get' });
}

export function addVerifyLog(id: string, data: VerifyLogVO): Promise<VerifyLogVO> {
  return api({ url: `/asset/compliance/${id}/verify-log`, method: 'post', data });
}

/* ------------------------------ F0-6 购置验收 ------------------------------ */

export function getPurchasePage(params: PurchaseQuery): Promise<PageResult<PurchaseOrderVO>> {
  return api({ url: '/asset/purchase/page', method: 'get', params });
}

export function addPurchase(data: PurchaseOrderSaveDTO): Promise<PurchaseOrderVO> {
  return api({ url: '/asset/purchase', method: 'post', data });
}

export function getPurchase(id: string): Promise<PurchaseOrderVO> {
  return api({ url: `/asset/purchase/${id}`, method: 'get' });
}

export function acceptPurchase(id: string): Promise<PurchaseOrderVO> {
  return api({ url: `/asset/purchase/${id}/accept`, method: 'post' });
}

/* ------------------------------ F0-7 故障知识库 ------------------------------ */

export function getKnowledgePage(params: KnowledgeQuery): Promise<PageResult<KnowledgeVO>> {
  return api({ url: '/asset/knowledge/page', method: 'get', params });
}

export function getKnowledge(id: string): Promise<KnowledgeVO> {
  return api({ url: `/asset/knowledge/${id}`, method: 'get' });
}

export function knowledgeFromWorkOrder(data: KnowledgeFromWoDTO): Promise<KnowledgeVO> {
  return api({ url: '/asset/knowledge/from-work-order', method: 'post', data });
}

export function updateKnowledge(id: string, data: KnowledgeSaveDTO): Promise<KnowledgeVO> {
  return api({ url: `/asset/knowledge/${id}`, method: 'put', data });
}

export function recommendKnowledge(faultCode: string): Promise<KnowledgeVO[]> {
  return api({ url: '/asset/knowledge/recommend', method: 'get', params: { faultCode } });
}

export function referenceKnowledge(id: string, woNo: string): Promise<KnowledgeVO> {
  return api({ url: `/asset/knowledge/${id}/reference`, method: 'post', params: { woNo } });
}

/* ------------------------------ F0-8 盘点反写 ------------------------------ */

export function getInventoryTaskPage(params: InventoryTaskQuery): Promise<PageResult<InventoryTaskVO>> {
  return api({ url: '/asset/inventory/task/page', method: 'get', params });
}

export function getInventoryLists(id: string): Promise<InventoryListsVO> {
  return api({ url: `/asset/inventory/task/${id}/lists`, method: 'get' });
}

export function confirmInventoryDiff(data: DiffConfirmDTO): Promise<void> {
  return api({ url: '/asset/inventory/diff/confirm', method: 'post', data });
}

export function addInventoryTask(data: Record<string, unknown>): Promise<InventoryTaskVO> {
  return api({ url: '/asset/inventory/task', method: 'post', data });
}
