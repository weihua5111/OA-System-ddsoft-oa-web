// 20261219-chenweihua：资产模块演示数据类型（静态演示数据，后端就绪后由 service 层替换）。
// 依赖：无。被依赖：demo/* 数据文件、components/As*、各页面。
// 约束：字段命名与《需求规格书》08 册数据模型对齐；此处只声明演示层用到的字段，不做全量物理字段。

/** 资产状态（02 册状态机） */
export type AssetStatus = 'IDLE' | 'INUSE' | 'BORROWED' | 'MAINT' | 'SUSPEND' | 'SCRAPPED' | 'DISPOSED' | 'LOST';

/** 使用状态（与 status 两个维度，01 册 R-ST-004） */
export type UseStatus = '在用' | '闲置' | '停用' | '封存';

/** 关键度（04 册 §4.2） */
export type Criticality = 'A' | 'B' | 'C';

export interface AssetCategory {
  id: string;
  code: string;
  name: string;
  parentId: string;
  level: number;
  isLeaf: boolean;
  gbCode?: string;
  isFixedAsset: boolean;
  isItAsset: boolean;
  depreciationMethod?: DepMethod;
  usefulLifeMonths?: number;
  salvageRate?: number;
  codePrefix?: string;
  status: '0' | '1';
  sort: number;
  remark?: string;
}

export interface CategoryAttr {
  id: string;
  categoryId: string;
  key: string;
  name: string;
  type: 'text' | 'number' | 'date' | 'select' | 'boolean';
  options?: string[];
  required: boolean;
  unit?: string;
  searchable: boolean;
  unique: boolean;
  status: '0' | '1';
}

export interface AssetLocation {
  id: string;
  code: string;
  name: string;
  parentId: string;
  level: number;
  isLeaf: boolean;
  type: '园区' | '楼栋' | '楼层' | '房间' | '库位' | '虚拟';
  manager: string;
  capacity?: number;
  isVirtual: boolean;
  status: '0' | '1';
  /** 后台映射时带上，供编辑弹框走乐观锁 */
  revision?: number;
}

export interface Supplier {
  id: string;
  code: string;
  name: string;
  creditCode: string;
  type: '制造商' | '经销商' | '服务商' | '出租方';
  contact: string;
  phone: string;
  isMaintProvider: boolean;
  serviceLevel: string;
  status: '0' | '1';
}

export type DepMethod = 'STRAIGHT' | 'DOUBLE_DECLINING' | 'SUM_OF_YEARS' | 'UNITS';

export interface Asset {
  id: string;
  assetNo: string;
  name: string;
  categoryId: string;
  categoryPath: string;
  brand: string;
  model: string;
  unit: string;
  quantity: number;
  serialNo?: string;
  externalNo?: string;
  dept: string;
  owner: string;
  user?: string;
  keeper: string;
  costCenter?: string;
  locationId: string;
  locationPath: string;
  status: AssetStatus;
  useStatus: UseStatus;
  idleDays: number;
  criticality: Criticality;
  isFixedAsset: boolean;
  isItAsset: boolean;
  originalValue: number;
  accumulatedDepreciation: number;
  impairment: number;
  netValue: number;
  usefulLifeMonths: number;
  salvageRate: number;
  depMethod: DepMethod;
  depStartPeriod: string;
  isDepreciatedFull: boolean;
  valueConfirmed: boolean;
  purchaseDate: string;
  enableDate: string;
  warrantyEnd?: string;
  supplier?: string;
  contractNo?: string;
  invoiceNo?: string;
  maintCycleDays?: number;
  lastMaintDate?: string;
  nextMaintDate?: string;
  repairCount: number;
  repairCost: number;
  downtimeHours: number;
  meterValue?: number;
  meterUnit?: string;
  ext: Record<string, string | number>;
  labelNo: string;
  remark?: string;
}

export interface AssetEvent {
  id: string;
  assetId: string;
  type: string;
  time: string;
  billNo?: string;
  operator: string;
  dept: string;
  location: string;
  before?: string;
  after?: string;
  source: '单据' | '工单' | '任务' | '接口' | '导入';
  note?: string;
}

export type BillType =
  'IN' | 'RECV' | 'RET' | 'BORROW' | 'RETURN' | 'TRANSFER' | 'CHANGE' | 'SCRAP' | 'DISPOSE' | 'SURPLUS' | 'LOSS';

export interface Bill {
  id: string;
  billNo: string;
  type: BillType;
  title: string;
  applicant: string;
  dept: string;
  applyTime: string;
  reason: string;
  approveStatus: '草稿' | '审批中' | '已通过' | '已驳回' | '已撤回';
  /** 20261220-chenweihua：审批时间与审批人，后台态用于渲染真实审批轨迹（后端 BillVO 只给 approverId，无姓名） */
  approveTime?: string;
  approverId?: string;
  effectStatus: '未生效' | '已生效' | '部分生效' | '已作废';
  effectTime?: string;
  flowInstanceId?: string;
  assetCount: number;
  amount?: number;
  expectedDate?: string;
  items: BillItem[];
}

export interface BillItem {
  assetNo: string;
  assetName: string;
  quantity: number;
  before?: string;
  after?: string;
  itemStatus: '待执行' | '已执行' | '执行失败';
  failReason?: string;
}

export interface Period {
  period: string;
  status: '未开始' | '进行中' | '已结账';
  closedBy?: string;
  closedTime?: string;
  depAmount?: number;
  assetCount?: number;
}

export interface Depreciation {
  id: string;
  assetNo: string;
  assetName: string;
  period: string;
  method: DepMethod;
  openingNet: number;
  amount: number;
  accumulatedAfter: number;
  closingNet: number;
  remainingMonths: number;
  status: '正常' | '尾差调整' | '已冲回';
}

export interface ValueChange {
  id: string;
  assetNo: string;
  assetName: string;
  type: '改良增值' | '减值' | '重估' | '处置' | '盘亏' | '调整';
  amount: number;
  before: number;
  after: number;
  period: string;
  approver: string;
  reason: string;
  time: string;
}

export interface MaintPlan {
  id: string;
  planNo: string;
  name: string;
  type: '时间型' | '读数型' | '条件型' | '组合';
  scope: string;
  interval: string;
  leadDays: number;
  assignee: string;
  nextDue: string;
  lastDone?: string;
  status: '启用' | '停用';
  sop: string;
}

export interface WorkOrder {
  id: string;
  orderNo: string;
  type: 'PM' | 'CM' | '巡检异常' | '委外';
  source: '报修' | '计划' | '巡检' | '预警';
  assetNo: string;
  assetName: string;
  location: string;
  criticality: Criticality;
  reporter: string;
  reportTime: string;
  faultCode: string;
  faultName: string;
  urgency: '普通' | '紧急' | '特急';
  assignee?: string;
  status: '已报修' | '已受理' | '已派工' | '处理中' | '已暂停' | '待验收' | '已关闭' | '已取消';
  responseDeadline?: string;
  repairDeadline?: string;
  arriveTime?: string;
  startTime?: string;
  finishTime?: string;
  downtimeHours?: number;
  laborCost: number;
  spareCost: number;
  outsourceCost: number;
  cause?: string;
  action?: string;
  spares: { partCode: string; partName: string; qty: number; batch: string }[];
  acceptance?: '通过' | '不通过';
  satisfaction?: number;
  reworkCount: number;
}

export interface SparePart {
  id: string;
  code: string;
  name: string;
  spec: string;
  unit: string;
  category: string;
  abc: 'A' | 'B' | 'C';
  critical: boolean;
  price: number;
  leadTimeDays: number;
  onHand: number;
  reserved: number;
  safetyStock: number;
  reorderPoint: number;
  location: string;
  lastTxnDate: string;
  noTxnDays: number;
}

export interface SpareTxn {
  id: string;
  partCode: string;
  partName: string;
  type: '采购入库' | '工单领用' | '退库' | '库位调拨' | '盘点调整' | '报废出库';
  qty: number;
  location: string;
  batch: string;
  refNo: string;
  operator: string;
  time: string;
}

/** 采购入库单（演示态）：过账才回写 spareParts.onHand 与 spareTxns */
export interface StockInItem {
  partCode: string;
  partName: string;
  spec: string;
  unit: string;
  quantity: number;
  unitPrice: number;
  batchNo: string;
  location: string;
}

export interface StockIn {
  id: string;
  stockInNo: string;
  supplierName: string;
  purchaseOrderNo: string;
  warehouse: string;
  location: string;
  status: 'DRAFT' | 'POSTED';
  postTime?: string;
  totalQty: number;
  totalAmount: number;
  remark?: string;
  items: StockInItem[];
}

/** 资产组件清单（演示态）：同一资产多版本，只有一版 PUBLISHED */
export interface BomItem {
  level: number;
  partNo: string;
  partName: string;
  qtyPerParent: number;
  unit: string;
  makeBuy: 'MAKE' | 'BUY';
  isCritical: boolean;
  criticality: 'A' | 'B' | 'C';
  supplier: string;
  leadTimeDays: number;
  substitute: string;
  remark?: string;
}

export interface Bom {
  id: string;
  assetId: string;
  revisionNo: number;
  status: 'DRAFT' | 'PUBLISHED' | 'OBSOLETE';
  changeReason: string;
  effectiveDate: string;
  items: BomItem[];
}

export interface InventoryPlan {
  id: string;
  planNo: string;
  name: string;
  type: '全域盘点' | '滚动盘点' | '抽盘' | '专项盘点' | '交接盘点';
  scope: string;
  startDate: string;
  endDate: string;
  owner: string;
  baselineCount: number;
  baselineValue: number;
  checkedCount: number;
  matchCount: number;
  diffCount: number;
  diffValue: number;
  toleranceRate: number;
  freeze: boolean;
  status: '草稿' | '已发布' | '进行中' | '已完成' | '已归档' | '已作废';
  baselineTime?: string;
}

export interface InventoryResult {
  id: string;
  planNo: string;
  assetNo: string;
  assetName: string;
  baselineLocation: string;
  actualLocation?: string;
  result: '账实相符' | '盘亏' | '盘盈' | '位置不符' | '状态不符' | '责任人不符' | '损毁';
  reason?: string;
  handleStatus: '待处理' | '已处理' | '已忽略';
  conclusion?: string;
  billNo?: string;
  checker: string;
  checkTime: string;
  reviewer?: string;
  photo: boolean;
}

export interface AlertRule {
  id: string;
  code: string;
  name: string;
  type: '维保' | '质保' | '借用' | '盘点' | '库存' | '证照' | '闲置' | '折旧' | '一致性' | '流程';
  condition: string;
  leadDays?: number;
  severity: '提示' | '警告' | '紧急' | '严重';
  targets: string;
  channels: string;
  escalation: string;
  autoAction: string;
  enabled: boolean;
}

export interface Alert {
  id: string;
  ruleCode: string;
  ruleName: string;
  severity: '提示' | '警告' | '紧急' | '严重';
  objectType: '资产' | '工单' | '备件' | '单据' | '盘点';
  objectNo: string;
  objectName: string;
  dept: string;
  owner: string;
  message: string;
  status: '待处理' | '已处理' | '已忽略' | '已升级';
  createdAt: string;
  handledBy?: string;
  handledAt?: string;
  handleNote?: string;
  convertedTo?: string;
  escalationLevel: number;
}

export interface AuditLog {
  id: string;
  table: string;
  recordId: string;
  field: string;
  before: string;
  after: string;
  operator: string;
  time: string;
  source: '页面' | '接口' | '任务' | '导入';
}
