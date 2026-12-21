/**
 * 20261220-chenweihua：资产详情域 DTO/VO（独立成文件，避免与并行修改中的 asset.ts 冲突）。
 * 依赖：无。被依赖：@/service/api/asset-detail、views/asset 详情页组件。
 * 约束：字段按详情契约声明为可选，缺失一律按「—」展示；金额无权限时后端返回 null。
 */

export interface AssetPageResult<T> {
  rows: T[];
  total: number;
  pageNum?: number;
  pageSize?: number;
}

export interface AssetCardVO {
  id: string;
  assetNo?: string;
  assetName?: string;
  categoryId?: string;
  categoryName?: string;
  categoryPath?: string;
  deptId?: string;
  deptName?: string;
  locationId?: string;
  locationPath?: string;
  ownerUserId?: string;
  ownerName?: string;
  userId?: string;
  userName?: string;
  keeperUserId?: string;
  keeperName?: string;
  status?: string;
  useStatus?: string;
  criticality?: string;
  externalSystem?: string;
  externalNo?: string;
  serialNo?: string;
  rfidNo?: string;
  barcode?: string;
  brandId?: string;
  brandName?: string;
  model?: string;
  unit?: string;
  quantity?: string | number;
  isFixedAsset?: string | boolean;
  isItAsset?: string | boolean;
  extJson?: string;
  costCenter?: string;
  originalValue?: string | null;
  netValue?: string | null;
  accumulatedDepreciation?: string | null;
  impairment?: string | null;
  currency?: string;
  usefulLife?: string | number | null;
  salvageRate?: string | number | null;
  salvageValue?: string | null;
  depreciationMethod?: string;
  depreciationStartPeriod?: string;
  isDepreciatedFull?: string | boolean;
  valueConfirmed?: string | boolean;
  purchaseDate?: string;
  enableDate?: string;
  supplierId?: string;
  supplierName?: string;
  purchaseContractNo?: string;
  purchaseOrderNo?: string;
  invoiceNo?: string;
  acceptBillNo?: string;
  warrantyStart?: string;
  warrantyEnd?: string;
  warrantyTerms?: string;
  maintCycle?: string | number | null;
  maintContractId?: string;
  lastMaintDate?: string;
  nextMaintDate?: string;
  lastInspectDate?: string;
  meterValue?: string | number | null;
  meterUnit?: string;
  mainImageFileId?: string;
  idleDays?: string | number | null;
  repairCount?: string | number | null;
  repairCost?: string | null;
  downtimeHours?: string | number | null;
  remark?: string;
  revision?: number;
  createBy?: string;
  createTime?: string;
  updateBy?: string;
  updateTime?: string;
  [key: string]: unknown;
}

export interface AssetEventVO {
  id: string;
  assetId?: string;
  eventTime?: string;
  eventType?: string;
  billId?: string;
  fromValue?: string;
  toValue?: string;
  operator?: string;
  operatorName?: string;
  deptId?: string;
  locationId?: string;
  remark?: string;
  beforeJson?: string;
  afterJson?: string;
  payload?: string;
  source?: string;
  [key: string]: unknown;
}

export interface AssetEventQuery {
  pageNum?: number;
  pageSize?: number;
  eventType?: string;
}

export interface AssetBillVO {
  id: string;
  billNo?: string;
  billType?: string;
  title?: string;
  applicantName?: string;
  deptName?: string;
  reason?: string;
  applyTime?: string;
  expectedDate?: string;
  approveStatus?: string;
  approveTime?: string;
  approverId?: string;
  effectStatus?: string;
  effectTime?: string;
  flowInstanceId?: string;
  amount?: string | null;
  remark?: string;
  revision?: number;
  [key: string]: unknown;
}

/** 字段名与后端 DepreciationVO 一一对应（periodAmount / netValue / postStatus 等），不再用别名猜测 */
export interface AssetDepreciationVO {
  id?: string;
  assetId?: string;
  assetNo?: string;
  assetName?: string;
  period?: string;
  method?: string;
  originalValue?: string | number | null;
  usefulLife?: string | number | null;
  usedMonths?: string | number | null;
  periodAmount?: string | number | null;
  accumulatedBefore?: string | number | null;
  accumulatedAfter?: string | number | null;
  netValue?: string | number | null;
  tailAdjust?: string | number | null;
  voucherNo?: string | null;
  postStatus?: string;
  calcNote?: string;
  revision?: number;
  [key: string]: unknown;
}

export interface AssetAuditVO {
  id: string;
  tableName?: string;
  recordId?: string;
  action?: string;
  changes?: string | Record<string, unknown> | null;
  operatorName?: string;
  operationTime?: string;
  [key: string]: unknown;
}

export interface AssetLifecycleVO {
  card?: AssetCardVO | null;
  events?: AssetEventVO[];
  bills?: AssetBillVO[];
  depreciations?: AssetDepreciationVO[];
}

export interface AssetAttachmentVO {
  id: string;
  assetId?: string;
  fileId?: string;
  fileName?: string;
  fileType?: string;
  fileSize?: number;
  fileHref?: string;
  createBy?: string;
  createTime?: string;
  [key: string]: unknown;
}

export interface AssetAttachmentSaveDTO {
  fileId: string;
  fileName: string;
  fileType?: string;
  fileSize?: number;
}

export interface AssetLabelVO {
  id: string;
  assetId?: string;
  labelNo?: string;
  labelType?: string;
  qrPayload?: string;
  isPrimary?: string;
  status?: string;
  reason?: string;
  createTime?: string;
  [key: string]: unknown;
}

export interface AssetLabelGenerateDTO {
  reason: 'DAMAGE' | 'LOST' | 'INFO_CHANGED' | 'FIRST_PRINT';
  labelType?: 'QRCODE' | 'BARCODE' | 'RFID';
}

export interface AssetCategoryAttrVO {
  id: string;
  categoryId?: string;
  attrKey?: string;
  attrName?: string;
  attrType?: string;
  options?: string;
  isRequired?: string;
  unit?: string;
  sortOrder?: number;
  status?: string;
  [key: string]: unknown;
}
