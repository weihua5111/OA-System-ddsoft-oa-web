/**
 * 依赖：@/service/request（统一请求层，不新建 axios 实例）、@/types/api/asset。
 * 被依赖：src/views/asset/demo/source.ts 与资产模块各页。
 * 约束：M1-openapi.yaml §paths 的 39 个端点逐条对齐；错误由请求层原样上抛，不用 skipGlobalError 吞掉。
 */
// 20261219-chenweihua：资产域接口集中在此，业务码检查与令牌刷新全部复用项目统一请求层。
import { request as flatRequest } from '@/service/request';
import type {
  AssetBatchUpdateDTO,
  AssetDetailVO,
  AssetEventQuery,
  AssetEventVO,
  AssetInfoEditDTO,
  AssetInfoQuery,
  AssetInfoVO,
  AssetOverviewVO,
  AttachmentSaveDTO,
  AttachmentVO,
  BatchResultVO,
  BillQuery,
  BillSaveDTO,
  BillVO,
  BomSaveDTO,
  BomVO,
  BrandSaveDTO,
  BrandVO,
  CategoryAttrSaveDTO,
  CategoryAttrVO,
  CategorySaveDTO,
  CategoryVO,
  CodePreviewVO,
  CodeRuleSaveDTO,
  CodeRuleVO,
  ExportQuery,
  ExportTaskVO,
  GroupPageQuery,
  GroupSaveDTO,
  GroupVO,
  LabelGenerateDTO,
  LabelVO,
  LocationSaveDTO,
  LocationVO,
  MaintPlanQuery,
  MaintPlanSaveDTO,
  MaintPlanVO,
  ModelSaveDTO,
  ModelVO,
  PageResult,
  SparePartQuery,
  SparePartSaveDTO,
  SparePartVO,
  SpareTxnVO,
  StatusDTO,
  StockInQuery,
  StockInSaveDTO,
  StockInVO,
  SupplierPageQuery,
  SupplierSaveDTO,
  SupplierVO
} from '@/types/api/asset';

/** 统一请求层成功/失败都 resolve 包装，失败必须显式抛出，否则页面会拿到 undefined 当成空数据 */
export async function api<T>(config: Parameters<typeof flatRequest>[0]): Promise<T> {
  const res = await flatRequest(config);
  if (res.error) throw res.error;
  return res.data as T;
}

/* ------------------------------ Category（8） ------------------------------ */

export function getCategoryTree(): Promise<CategoryVO[]> {
  return api<CategoryVO[]>({ url: '/asset/category/tree', method: 'get' });
}

export function addCategory(data: CategorySaveDTO): Promise<CategoryVO> {
  return api<CategoryVO>({ url: '/asset/category', method: 'post', data });
}

export function updateCategory(id: string, data: CategorySaveDTO): Promise<CategoryVO> {
  return api<CategoryVO>({ url: `/asset/category/${id}`, method: 'put', data });
}

export function setCategoryStatus(id: string, data: StatusDTO): Promise<CategoryVO> {
  return api<CategoryVO>({ url: `/asset/category/${id}/status`, method: 'put', data });
}

export function removeCategory(id: string): Promise<void> {
  return api<undefined>({ url: `/asset/category/${id}`, method: 'delete' });
}

export function getCategoryAttrs(id: string): Promise<CategoryAttrVO[]> {
  return api<CategoryAttrVO[]>({ url: `/asset/category/${id}/attrs`, method: 'get' });
}

export function addCategoryAttr(id: string, data: CategoryAttrSaveDTO): Promise<CategoryAttrVO> {
  return api<CategoryAttrVO>({ url: `/asset/category/${id}/attrs`, method: 'post', data });
}

export function updateCategoryAttr(attrId: string, data: CategoryAttrSaveDTO): Promise<CategoryAttrVO> {
  return api<CategoryAttrVO>({ url: `/asset/category/attr/${attrId}`, method: 'put', data });
}

/* ------------------------------ CodeRule（3） ------------------------------ */

export function getCodeRule(): Promise<CodeRuleVO> {
  return api<CodeRuleVO>({ url: '/asset/code-rule', method: 'get' });
}

export function saveCodeRule(data: CodeRuleSaveDTO): Promise<CodeRuleVO> {
  return api<CodeRuleVO>({ url: '/asset/code-rule', method: 'put', data });
}

export function previewCodeRule(): Promise<CodePreviewVO> {
  return api<CodePreviewVO>({ url: '/asset/code-rule/preview', method: 'get' });
}

/* ------------------------------ Location（5） ------------------------------ */

export function getLocationTree(): Promise<LocationVO[]> {
  return api<LocationVO[]>({ url: '/asset/location/tree', method: 'get' });
}

export function addLocation(data: LocationSaveDTO): Promise<LocationVO> {
  return api<LocationVO>({ url: '/asset/location', method: 'post', data });
}

export function updateLocation(id: string, data: LocationSaveDTO): Promise<LocationVO> {
  return api<LocationVO>({ url: `/asset/location/${id}`, method: 'put', data });
}

export function setLocationStatus(id: string, data: StatusDTO): Promise<LocationVO> {
  return api<LocationVO>({ url: `/asset/location/${id}/status`, method: 'put', data });
}

export function removeLocation(id: string): Promise<void> {
  return api<undefined>({ url: `/asset/location/${id}`, method: 'delete' });
}

/* ------------------------------ Supplier（4） ------------------------------ */

export function getSupplierPage(params: SupplierPageQuery): Promise<PageResult<SupplierVO>> {
  return api<PageResult<SupplierVO>>({ url: '/asset/supplier/page', method: 'get', params });
}

export function addSupplier(data: SupplierSaveDTO): Promise<SupplierVO> {
  return api<SupplierVO>({ url: '/asset/supplier', method: 'post', data });
}

export function updateSupplier(id: string, data: SupplierSaveDTO): Promise<SupplierVO> {
  return api<SupplierVO>({ url: `/asset/supplier/${id}`, method: 'put', data });
}

export function setSupplierStatus(id: string, data: StatusDTO): Promise<SupplierVO> {
  return api<SupplierVO>({ url: `/asset/supplier/${id}/status`, method: 'put', data });
}

/* ------------------------------ Brand / Model（4） ------------------------------ */

export function getBrandList(): Promise<BrandVO[]> {
  return api<BrandVO[]>({ url: '/asset/brand/list', method: 'get' });
}

export function addBrand(data: BrandSaveDTO): Promise<BrandVO> {
  return api<BrandVO>({ url: '/asset/brand', method: 'post', data });
}

export function getModelList(): Promise<ModelVO[]> {
  return api<ModelVO[]>({ url: '/asset/model/list', method: 'get' });
}

export function addModel(data: ModelSaveDTO): Promise<ModelVO> {
  return api<ModelVO>({ url: '/asset/model', method: 'post', data });
}

/* ------------------------------ AssetInfo（7） ------------------------------ */

export function getAssetInfoPage(params: AssetInfoQuery): Promise<PageResult<AssetInfoVO>> {
  return api<PageResult<AssetInfoVO>>({ url: '/asset/info/page', method: 'get', params });
}

export function getAssetInfo(id: string): Promise<AssetDetailVO> {
  return api<AssetDetailVO>({ url: `/asset/info/${id}`, method: 'get' });
}

export function getAssetOverview(id: string): Promise<AssetOverviewVO> {
  return api<AssetOverviewVO>({ url: `/asset/info/${id}/overview`, method: 'get' });
}

export function editAssetInfo(id: string, data: AssetInfoEditDTO): Promise<AssetDetailVO> {
  return api<AssetDetailVO>({ url: `/asset/info/${id}`, method: 'put', data });
}

export function batchUpdateAssetInfo(data: AssetBatchUpdateDTO): Promise<BatchResultVO> {
  return api<BatchResultVO>({ url: '/asset/info/batch-update', method: 'post', data });
}

export function getAssetEvents(id: string, params: AssetEventQuery): Promise<PageResult<AssetEventVO>> {
  return api<PageResult<AssetEventVO>>({ url: `/asset/info/${id}/events`, method: 'get', params });
}

export function exportAssetInfo(params: ExportQuery): Promise<ExportTaskVO> {
  return api<ExportTaskVO>({ url: '/asset/info/export', method: 'get', params });
}

/* ------------------------------ Attachment（3） ------------------------------ */

export function getAssetAttachments(id: string): Promise<AttachmentVO[]> {
  return api<AttachmentVO[]>({ url: `/asset/info/${id}/attachments`, method: 'get' });
}

export function uploadAssetAttachment(id: string, data: AttachmentSaveDTO): Promise<AttachmentVO> {
  return api<AttachmentVO>({ url: `/asset/info/${id}/attachments`, method: 'post', data });
}

export function removeAssetAttachment(id: string, fileId: string): Promise<void> {
  return api<undefined>({ url: `/asset/info/${id}/attachments/${fileId}`, method: 'delete' });
}

/* ------------------------------ Label（2） ------------------------------ */

export function getAssetLabels(id: string): Promise<LabelVO[]> {
  return api<LabelVO[]>({ url: `/asset/info/${id}/labels`, method: 'get' });
}

export function generateAssetLabel(id: string, data: LabelGenerateDTO): Promise<LabelVO> {
  return api<LabelVO>({ url: `/asset/info/${id}/labels`, method: 'post', data });
}

/* ------------------------------ Group（3） ------------------------------ */

export function getGroupPage(params: GroupPageQuery): Promise<PageResult<GroupVO>> {
  return api<PageResult<GroupVO>>({ url: '/asset/group/page', method: 'get', params });
}

export function addGroup(data: GroupSaveDTO): Promise<GroupVO> {
  return api<GroupVO>({ url: '/asset/group', method: 'post', data });
}

export function updateGroup(id: string, data: GroupSaveDTO): Promise<GroupVO> {
  return api<GroupVO>({ url: `/asset/group/${id}`, method: 'put', data });
}

/* ------------------------------ Bill（M2 · 8） ------------------------------ */

export function getBillPage(params: BillQuery): Promise<PageResult<BillVO>> {
  return api<PageResult<BillVO>>({ url: '/asset/bill/page', method: 'get', params });
}

export function getBill(id: string): Promise<BillVO> {
  return api<BillVO>({ url: `/asset/bill/${id}`, method: 'get' });
}

export function addBill(data: BillSaveDTO): Promise<BillVO> {
  return api<BillVO>({ url: '/asset/bill', method: 'post', data });
}

/** 状态机动作共用空 body 或 { reason }：把动作名拼进路径，避免为每个动作复制一份请求样板 */
function changeBillStatus(
  id: string,
  action: 'submit' | 'approve' | 'effect' | 'reverse' | 'cancel',
  data?: { reason?: string }
): Promise<BillVO> {
  return api<BillVO>({ url: `/asset/bill/${id}/${action}`, method: 'put', data });
}

export function submitBill(id: string, data?: { reason?: string }): Promise<BillVO> {
  return changeBillStatus(id, 'submit', data);
}

export function approveBill(id: string, data?: { reason?: string }): Promise<BillVO> {
  return changeBillStatus(id, 'approve', data);
}

export function effectBill(id: string, data?: { reason?: string }): Promise<BillVO> {
  return changeBillStatus(id, 'effect', data);
}

export function reverseBill(id: string, data?: { reason?: string }): Promise<BillVO> {
  return changeBillStatus(id, 'reverse', data);
}

export function cancelBill(id: string, data?: { reason?: string }): Promise<BillVO> {
  return changeBillStatus(id, 'cancel', data);
}

/* ------------------------------ MaintPlan（M2 · 5） ------------------------------ */

export function getMaintPlanPage(params: MaintPlanQuery): Promise<PageResult<MaintPlanVO>> {
  return api<PageResult<MaintPlanVO>>({ url: '/asset/maint-plan/page', method: 'get', params });
}

export function addMaintPlan(data: MaintPlanSaveDTO): Promise<MaintPlanVO> {
  return api<MaintPlanVO>({ url: '/asset/maint-plan', method: 'post', data });
}

export function updateMaintPlan(id: string, data: MaintPlanSaveDTO): Promise<MaintPlanVO> {
  return api<MaintPlanVO>({ url: `/asset/maint-plan/${id}`, method: 'put', data });
}

export function setMaintPlanStatus(id: string, data: StatusDTO): Promise<MaintPlanVO> {
  return api<MaintPlanVO>({ url: `/asset/maint-plan/${id}/status`, method: 'put', data });
}

export function triggerMaintPlan(id: string): Promise<unknown> {
  return api<unknown>({ url: `/asset/maint-plan/${id}/trigger`, method: 'post' });
}

/* ------------------------------ StockIn（M2 · 4） ------------------------------ */

export function getStockInPage(params: StockInQuery): Promise<PageResult<StockInVO>> {
  return api<PageResult<StockInVO>>({ url: '/asset/stock-in/page', method: 'get', params });
}

export function getStockIn(id: string): Promise<StockInVO> {
  return api<StockInVO>({ url: `/asset/stock-in/${id}`, method: 'get' });
}

export function addStockIn(data: StockInSaveDTO): Promise<StockInVO> {
  return api<StockInVO>({ url: '/asset/stock-in', method: 'post', data });
}

export function postStockIn(id: string): Promise<StockInVO> {
  return api<StockInVO>({ url: `/asset/stock-in/${id}/post`, method: 'put' });
}

/* ------------------------------ SparePart（M2 · 4） ------------------------------ */

export function getSparePartPage(params: SparePartQuery): Promise<PageResult<SparePartVO>> {
  return api<PageResult<SparePartVO>>({ url: '/asset/spare/page', method: 'get', params });
}

export function addSparePart(data: SparePartSaveDTO): Promise<SparePartVO> {
  return api<SparePartVO>({ url: '/asset/spare', method: 'post', data });
}

export function updateSparePart(id: string, data: SparePartSaveDTO): Promise<SparePartVO> {
  return api<SparePartVO>({ url: `/asset/spare/${id}`, method: 'put', data });
}

export function getSpareTxns(id: string): Promise<SpareTxnVO[]> {
  return api<SpareTxnVO[]>({ url: `/asset/spare/${id}/txns`, method: 'get' });
}

/* ------------------------------ BOM（M2 · 6） ------------------------------ */

export function getAssetBoms(assetId: string): Promise<BomVO[]> {
  return api<BomVO[]>({ url: `/asset/info/${assetId}/bom`, method: 'get' });
}

export function getBom(id: string): Promise<BomVO> {
  return api<BomVO>({ url: `/asset/bom/${id}`, method: 'get' });
}

export function addBom(assetId: string, data: BomSaveDTO): Promise<BomVO> {
  return api<BomVO>({ url: `/asset/info/${assetId}/bom`, method: 'post', data });
}

export function publishBom(id: string): Promise<BomVO> {
  return api<BomVO>({ url: `/asset/bom/${id}/publish`, method: 'post' });
}

export function updateBom(id: string, data: BomSaveDTO): Promise<BomVO> {
  return api<BomVO>({ url: `/asset/bom/${id}`, method: 'put', data });
}

export function removeBom(id: string): Promise<void> {
  return api<undefined>({ url: `/asset/bom/${id}`, method: 'delete' });
}

// F0/F1/DCIM 接口单独成文件守住行数上限；统一从 asset.ts 再导出，调用方仍只 import 一个模块。
export * from './asset-f0';
export * from './asset-f1';
export * from './asset-dcim';
