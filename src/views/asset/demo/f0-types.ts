// 20261220：F0 演示层类型（静态演示数据；后台就绪后由 service 层替换）。
// 依赖：./types。被依赖：demo/f0 数据、demo/index（并入 db）、F0 各页。
// 约束：只声明演示层展示所需字段；状态一律中文，与 UI 规范一致。

import type { Asset, Bill } from './types';

export interface ApiKey {
  id: string;
  keyName: string;
  appName: string;
  keyPrefix: string;
  scopes: string;
  status: '启用' | '禁用';
  createdAt: string;
  lastUsedAt?: string;
  callCount: number;
}

export interface Webhook {
  id: string;
  name: string;
  url: string;
  events: string;
  status: '启用' | '停用';
  lastPushAt?: string;
  successRate: number;
}

export interface OpenApiLog {
  id: string;
  appName: string;
  method: string;
  path: string;
  statusCode: number;
  ip: string;
  costMs: number;
  time: string;
}

export interface Voucher {
  id: string;
  period: string;
  voucherNo: string;
  assetCount: number;
  amount: number;
  status: '待推送' | '已推送' | '推送失败';
  targetSystem: string;
  pushTime?: string;
}

export interface SelfTask {
  id: string;
  type: '领用确认' | '退还确认' | '盘点确认';
  title: string;
  assetNo: string;
  assetName: string;
  from: string;
  deadline: string;
  status: '待确认' | '已同意' | '已驳回';
}

export interface InspectionPlan {
  id: string;
  planNo: string;
  name: string;
  scopeText: string;
  itemCount: number;
  cycle: string;
  assignee: string;
  status: '启用' | '停用';
}

export interface InspectionTask {
  id: string;
  taskNo: string;
  plan: string;
  scope: string;
  assignee: string;
  assetCount: number;
  doneCount: number;
  abnormalCount: number;
  deadline: string;
  status: '待开始' | '进行中' | '已提交';
}

export interface InspectionRecord {
  id: string;
  taskId: string;
  assetNo: string;
  result: '正常' | '异常';
  readings: string;
  photo: boolean;
  abnormalDesc?: string;
  convertedWo?: string;
  time: string;
  operator: string;
}

export interface Knowledge {
  id: string;
  faultCode: string;
  title: string;
  cause: string;
  action: string;
  spares: string;
  avgHours: number;
  uses: number;
  rating: number;
  status: '生效' | '已失效';
}

export interface ComplianceDevice {
  id: string;
  deviceNo: string;
  deviceName: string;
  type: '计量器具' | '特种设备' | '安全附件';
  model: string;
  serialNo: string;
  location: string;
  owner: string;
  verifyCycleMonths: number;
  lastVerify: string;
  nextDue: string;
  certNo: string;
  agency: string;
  status: '有效' | '临期' | '已过期';
}

export interface VerifyLog {
  id: string;
  deviceId: string;
  verifyDate: string;
  result: '合格' | '不合格';
  certNo: string;
  agency: string;
  operator: string;
}

export interface PurchaseOrder {
  id: string;
  orderNo: string;
  supplier: string;
  contractNo: string;
  orderDate: string;
  expectedDate: string;
  totalQty: number;
  receivedQty: number;
  totalAmount: number;
  status: '草稿' | '在途' | '部分验收' | '已验收';
  acceptor?: string;
  acceptDate?: string;
  items: PurchaseItem[];
}

export interface PurchaseItem {
  assetName: string;
  category: string;
  spec: string;
  qty: number;
  receivedQty: number;
  unitPrice: number;
}

export interface InventoryTask {
  id: string;
  taskNo: string;
  planNo: string;
  name: string;
  owner: string;
  scope: string;
  method: '盲盘' | '明盘' | '复盘';
  assetCount: number;
  doneCount: number;
  diffCount: number;
  status: '待开始' | '进行中' | '已完成';
  deadline: string;
}

export interface SelfContext {
  assets: Asset[];
  bills: Bill[];
  tasks: SelfTask[];
}
