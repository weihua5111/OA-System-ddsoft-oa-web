/**
 * 依赖：无。
 * 被依赖：@/service/api/asset（经 asset.ts 统一导出）、资产模块 M2 各页。
 * 约束：字段逐字对照 M2-规格契约 §2 表字段与 §3 端点；DTO 与 VO 不复用演示层类型；id 统一 string。
 */
// 单据主表：审批状态与生效状态是两个独立维度，不能合并成一个 status。
export interface BillVO {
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
  items?: BillItemVO[];
}

export interface BillItemVO {
  id: string;
  billId?: string;
  billNo?: string;
  assetId?: string;
  assetNo?: string;
  assetName?: string;
  quantity?: number;
  unit?: string;
  unitPrice?: string | null;
  beforeValue?: string;
  afterValue?: string;
  itemStatus?: string;
  failReason?: string;
  sortOrder?: number;
}

export interface BillItemSaveDTO {
  assetId?: string;
  assetNo?: string;
  assetName?: string;
  quantity?: number;
  unit?: string;
  unitPrice?: number;
  beforeValue?: string;
  afterValue?: string;
  sortOrder?: number;
}

export interface BillSaveDTO {
  billNo?: string;
  billType: string;
  title: string;
  applicantName?: string;
  deptName?: string;
  reason?: string;
  expectedDate?: string;
  remark?: string;
  revision?: number;
  items: BillItemSaveDTO[];
}

export interface BillQuery {
  pageNum?: number;
  pageSize?: number;
  billType?: string;
  approveStatus?: string;
  keyword?: string;
}

// 维保计划：basis（依据）与 intervalValue（间隔数值）分开存，避免把「法规」塞进数字字段。
export interface MaintPlanVO {
  id: string;
  planNo?: string;
  name?: string;
  triggerType?: string;
  intervalValue?: number;
  intervalUnit?: string;
  basis?: string;
  scopeText?: string;
  assetIds?: string;
  leadDays?: number;
  assigneeId?: string;
  assigneeName?: string;
  sopCode?: string;
  sopVersion?: string;
  nextDue?: string;
  lastDone?: string;
  status?: string;
  remark?: string;
  revision?: number;
}

export interface MaintPlanSaveDTO {
  name: string;
  triggerType: string;
  intervalValue?: number;
  intervalUnit?: string;
  basis?: string;
  scopeText?: string;
  assetIds?: string;
  leadDays?: number;
  assigneeName?: string;
  sopCode?: string;
  sopVersion?: string;
  remark?: string;
  revision?: number;
}

export interface MaintPlanQuery {
  pageNum?: number;
  pageSize?: number;
  keyword?: string;
  status?: string;
  triggerType?: string;
}

// 采购入库：过账是库存增加的唯一入口，草稿态明细不得直接改库存。
export interface StockInVO {
  id: string;
  stockInNo?: string;
  supplierId?: string;
  supplierName?: string;
  purchaseOrderNo?: string;
  warehouse?: string;
  location?: string;
  totalQty?: number;
  totalAmount?: string | null;
  status?: string;
  postTime?: string;
  operatorName?: string;
  remark?: string;
  revision?: number;
  items?: StockInItemVO[];
}

export interface StockInItemVO {
  id: string;
  stockInId?: string;
  stockInNo?: string;
  partCode?: string;
  partName?: string;
  spec?: string;
  unit?: string;
  quantity?: number;
  unitPrice?: string | null;
  amount?: string | null;
  batchNo?: string;
  location?: string;
}

export interface StockInItemSaveDTO {
  partCode?: string;
  partName?: string;
  spec?: string;
  unit?: string;
  quantity?: number;
  unitPrice?: number;
  batchNo?: string;
  location?: string;
}

export interface StockInSaveDTO {
  stockInNo?: string;
  supplierName?: string;
  purchaseOrderNo?: string;
  warehouse?: string;
  location?: string;
  remark?: string;
  revision?: number;
  items: StockInItemSaveDTO[];
}

export interface StockInQuery {
  pageNum?: number;
  pageSize?: number;
  keyword?: string;
  status?: string;
  supplierId?: string;
}

export interface SparePartVO {
  id: string;
  partCode?: string;
  partName?: string;
  spec?: string;
  unit?: string;
  category?: string;
  abc?: string;
  isCritical?: string;
  price?: string | null;
  leadTimeDays?: number;
  onHand?: number;
  reserved?: number;
  safetyStock?: number;
  reorderPoint?: number;
  location?: string;
  lastTxnDate?: string;
  revision?: number;
}

export interface SparePartSaveDTO {
  partCode: string;
  partName: string;
  spec?: string;
  unit?: string;
  category?: string;
  abc?: string;
  isCritical?: '0' | '1';
  price?: number;
  leadTimeDays?: number;
  safetyStock?: number;
  reorderPoint?: number;
  location?: string;
  revision?: number;
}

export interface SparePartQuery {
  pageNum?: number;
  pageSize?: number;
  keyword?: string;
  category?: string;
  abc?: string;
}

export interface SpareTxnVO {
  id: string;
  partCode?: string;
  partName?: string;
  txnType?: string;
  quantity?: number;
  location?: string;
  batchNo?: string;
  refNo?: string;
  operatorName?: string;
  txnTime?: string;
}

// BOM 按版本维护：同一资产同时只有一个 PUBLISHED 版本，旧版本发布时自动转 OBSOLETE。
export interface BomVO {
  id: string;
  assetId?: string;
  assetNo?: string;
  revisionNo?: number;
  status?: string;
  changeReason?: string;
  effectiveDate?: string;
  revision?: number;
  items?: BomItemVO[];
}

export interface BomItemVO {
  id: string;
  bomId?: string;
  assetId?: string;
  level?: number;
  partNo?: string;
  partName?: string;
  qtyPerParent?: number;
  unit?: string;
  makeBuy?: string;
  isCritical?: string;
  criticality?: string;
  supplier?: string;
  leadTimeDays?: number;
  substitute?: string;
  remark?: string;
  sortOrder?: number;
}

export interface BomItemSaveDTO {
  level?: number;
  partNo?: string;
  partName?: string;
  qtyPerParent?: number;
  unit?: string;
  makeBuy?: string;
  isCritical?: '0' | '1';
  criticality?: string;
  supplier?: string;
  leadTimeDays?: number;
  substitute?: string;
  remark?: string;
  sortOrder?: number;
}

export interface BomSaveDTO {
  assetId: string;
  changeReason?: string;
  effectiveDate?: string;
  items: BomItemSaveDTO[];
}
