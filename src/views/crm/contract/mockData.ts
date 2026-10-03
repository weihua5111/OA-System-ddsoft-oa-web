/**
 * CRM合同管理模块 - Mock模拟数据
 * @author chenweihua
 * @date 2026-04-22
 */

import type {
  CrmCollectionRecord,
  CrmContract,
  CrmContractQuery,
  CrmContractStatistics,
  CrmContractStatus,
  CrmInvoiceRecord,
  CrmPaymentCycle,
  CrmPaymentPlan,
  CrmPaymentPlanStatus
} from './types';

// ==================== 基础数据 ====================

const ownerNames = ['张三', '李四', '王五', '赵六', '孙七', '周八'];
const ownerIds = ['owner_001', 'owner_002', 'owner_003', 'owner_004', 'owner_005', 'owner_006'];

const companyNames = [
  '北京华盛科技有限公司',
  '上海鼎新信息技术有限公司',
  '深圳前海创新科技集团',
  '广州云智数据服务有限公司',
  '杭州数字未来网络科技',
  '成都天府智能科技有限公司',
  '武汉光谷创新软件股份',
  '南京紫金山软件集团',
  '西安古都信息技术有限公司',
  '苏州工业园区智造科技',
  '北京中科软信息技术研究院',
  '上海浦东软件园股份',
  '深圳腾讯云科技有限公司',
  '广州网易网络有限公司',
  '杭州阿里巴巴云计算',
  '成都华为技术有限公司',
  '武汉小米科技有限公司',
  '南京苏宁易购集团',
  '西安比亚迪汽车工业',
  '苏州京东物流有限公司',
  '北京联想科技集团',
  '上海百度在线网络技术',
  '深圳大疆创新科技',
  '广州恒大集团',
  '杭州海康威视数字技术',
  '成都京东方科技集团',
  '武汉长江存储技术',
  '南京中兴通讯股份',
  '西安三星电子技术研究所',
  '苏州华大半导体有限公司',
  '北京字节跳动网络技术',
  '上海拼多多网络科技'
];

const contractNames = [
  '企业数字化转型项目合同',
  'CRM系统采购合同',
  'ERP系统实施合同',
  'OA办公系统开发合同',
  '数据分析平台建设合同',
  '智能客服系统合同',
  '营销自动化平台合同',
  '人力资源管理系统合同',
  '供应链管理系统合同',
  '财务共享中心合同',
  '云计算服务合同',
  '信息安全服务合同'
];

// ==================== 工具函数 ====================

function randomInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function randomElement<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

function randomDate(start: Date, end: Date): string {
  const date = new Date(start.getTime() + Math.random() * (end.getTime() - start.getTime()));
  return date.toISOString().split('T')[0];
}

function randomDateTime(): string {
  const date = new Date(Date.now() - Math.random() * 365 * 24 * 60 * 60 * 1000);
  return date.toISOString().replace('T', ' ').substring(0, 19);
}

function generateId(prefix: string): string {
  return `${prefix}_${Date.now()}_${randomInt(1000, 9999)}`;
}

function generateContractNo(): string {
  const year = new Date().getFullYear();
  const month = String(randomInt(1, 12)).padStart(2, '0');
  const day = String(randomInt(1, 28)).padStart(2, '0');
  const seq = String(randomInt(1000, 9999));
  return `HT${year}${month}${day}${seq}`;
}

function generateInvoiceNo(): string {
  const prefix = randomElement(['FP', 'FP_N']);
  const year = new Date().getFullYear();
  const seq = String(randomInt(10000000, 99999999));
  return `${prefix}${year}${seq}`;
}

// ==================== 数据生成器 ====================

function generatePaymentPlan(contractId: string, contractAmount: number, signedDate: string): CrmPaymentPlan[] {
  const plans: CrmPaymentPlan[] = [];
  const planCount = randomInt(2, 5);
  const planAmount = Math.floor(contractAmount / planCount);
  const signedTime = new Date(signedDate).getTime();

  for (let i = 0; i < planCount; i++) {
    const planDate = new Date(signedTime + (i + 1) * 30 * 24 * 60 * 60 * 1000);
    const isPast = planDate.getTime() < Date.now();
    const isCompleted = Math.random() > 0.3;
    const actualAmount = isCompleted
      ? planAmount
      : isPast && Math.random() > 0.5
        ? Math.floor(planAmount * Math.random())
        : 0;

    let status: CrmPaymentPlanStatus = 'pending';
    if (isCompleted && actualAmount >= planAmount) status = 'completed';
    else if (actualAmount > 0) status = 'partial';
    else if (isPast) status = 'overdue';

    plans.push({
      id: generateId('plan'),
      contractId,
      planAmount,
      planDate: planDate.toISOString().split('T')[0],
      actualAmount,
      actualDate: actualAmount > 0 ? randomDate(new Date(planDate), new Date()) : '',
      status,
      remark: ''
    });
  }

  return plans;
}

function generateCollectionRecord(contractId: string): CrmCollectionRecord {
  const collectorIdx = randomInt(0, ownerIds.length - 1);
  return {
    id: generateId('col'),
    contractId,
    collectionTime: randomDate(new Date(Date.now() - 180 * 24 * 60 * 60 * 1000), new Date()),
    collectionMethod: randomElement(['phone', 'email', 'visit', 'legal']),
    collectionResult: randomElement(['承诺近期回款', '正在审批中', '资金紧张需延期', '已安排付款', '拒绝沟通']),
    collector: ownerIds[collectorIdx],
    collectorName: ownerNames[collectorIdx],
    nextFollowTime: randomDate(new Date(), new Date(Date.now() + 30 * 24 * 60 * 60 * 1000)),
    remark: ''
  };
}

function generateInvoiceRecord(contractId: string, signedDate: string): CrmInvoiceRecord {
  const invoiceAmount = randomInt(10000, 100000);
  return {
    id: generateId('inv'),
    contractId,
    invoiceNo: generateInvoiceNo(),
    invoiceAmount,
    invoiceDate: randomDate(new Date(signedDate), new Date()),
    invoiceType: randomElement(['special', 'normal']),
    status: 'issued',
    taxAmount: Math.floor(invoiceAmount * 0.06),
    invoiceContent: randomElement(['*软件服务*技术服务费', '*信息技术服务*系统开发费', '*咨询服务*']),
    remark: ''
  };
}

function generateContract(index: number): CrmContract {
  const customerId = generateId('cust');
  const ownerIdx = randomInt(0, ownerIds.length - 1);
  const signedDate = randomDate(new Date(Date.now() - 2 * 365 * 24 * 60 * 60 * 1000), new Date());
  const contractAmount = randomInt(10, 500) * 10000;
  const expireDate = new Date(new Date(signedDate).getTime() + randomInt(1, 3) * 365 * 24 * 60 * 60 * 1000)
    .toISOString()
    .split('T')[0];
  const contractAmountNum = new Date(expireDate) < new Date() ? 0 : Math.random() * contractAmount;
  const receivedAmount = Math.floor(contractAmountNum);
  const id = generateId('contract');

  const paymentPlans = generatePaymentPlan(id, contractAmount, signedDate);
  const collectionCount = randomInt(0, 3);
  const collectionRecords: CrmCollectionRecord[] = [];
  for (let i = 0; i < collectionCount; i++) {
    collectionRecords.push(generateCollectionRecord(id));
  }
  const invoiceCount = randomInt(1, 4);
  const invoiceRecords: CrmInvoiceRecord[] = [];
  for (let i = 0; i < invoiceCount; i++) {
    invoiceRecords.push(generateInvoiceRecord(id, signedDate));
  }

  let contractStatus: CrmContractStatus;
  const expireTime = new Date(expireDate).getTime();
  if (expireTime < Date.now()) {
    contractStatus = 'expired';
  } else {
    contractStatus = Math.random() > 0.2 ? 'effective' : 'not_effective';
  }

  return {
    id,
    customerId,
    customerName: companyNames[index % companyNames.length],
    contractNo: generateContractNo(),
    contractName: contractNames[index % contractNames.length],
    contractAmount,
    signedDate,
    expireDate,
    contractStatus,
    receivedAmount,
    unreceivedAmount: contractAmount - receivedAmount,
    overdueAmount: receivedAmount < contractAmount && expireTime < Date.now() ? contractAmount - receivedAmount : 0,
    lastPaymentDate: receivedAmount > 0 ? randomDate(new Date(signedDate), new Date()) : signedDate,
    paymentCycle: randomElement(['immediate', 'days_30', 'days_60', 'days_90'] as CrmPaymentCycle[]),
    paymentMethods: randomElement([['银行转账'], ['银行承兑汇票'], ['现金'], ['转账+承兑']]),
    paymentPlans,
    collectionRecords,
    invoiceRecords,
    contractFile: '',
    remark: randomElement(['战略客户重点合同', '年度框架协议', '项目实施合同', '']),
    createTime: randomDate(new Date('2024-01-01'), new Date()),
    createBy: ownerNames[ownerIdx],
    updateTime: randomDateTime(),
    updateBy: ownerNames[randomInt(0, ownerIds.length - 1)]
  };
}

// ==================== 生成完整数据 ====================

const allContracts: CrmContract[] = [];
for (let i = 0; i < 80; i++) {
  allContracts.push(generateContract(i));
}

// ==================== 导出函数 ====================

/** 获取合同列表 */
export function getMockContractList(query: CrmContractQuery): { rows: CrmContract[]; total: number } {
  let filtered = [...allContracts];

  if (query.keyword) {
    const keyword = query.keyword.toLowerCase();
    filtered = filtered.filter(
      c =>
        c.contractNo.toLowerCase().includes(keyword) ||
        c.customerName.toLowerCase().includes(keyword) ||
        c.contractName.toLowerCase().includes(keyword)
    );
  }

  if (query.contractStatus) {
    filtered = filtered.filter(c => c.contractStatus === query.contractStatus);
  }

  if (query.customerId) {
    filtered = filtered.filter(c => c.customerId === query.customerId);
  }

  if (query.signedDateStart) {
    filtered = filtered.filter(c => c.signedDate >= query.signedDateStart!);
  }

  if (query.signedDateEnd) {
    filtered = filtered.filter(c => c.signedDate <= query.signedDateEnd!);
  }

  const total = filtered.length;
  const startIndex = (query.pageNo - 1) * query.pageSize;
  const rows = filtered.slice(startIndex, startIndex + query.pageSize);

  return { rows, total };
}

/** 获取合同详情 */
export function getMockContractDetail(id: string): CrmContract | null {
  return allContracts.find(c => c.id === id) || null;
}

/** 获取合同统计 */
export function getMockContractStatistics(): CrmContractStatistics {
  const effective = allContracts.filter(c => c.contractStatus === 'effective');
  const expired = allContracts.filter(c => c.contractStatus === 'expired');
  const pending = allContracts.filter(c => c.contractStatus === 'effective' && c.unreceivedAmount > 0);

  return {
    totalCount: allContracts.length,
    totalAmount: allContracts.reduce((sum, c) => sum + c.contractAmount, 0),
    receivedAmount: allContracts.reduce((sum, c) => sum + c.receivedAmount, 0),
    unreceivedAmount: allContracts.reduce((sum, c) => sum + c.unreceivedAmount, 0),
    overdueAmount: allContracts.reduce((sum, c) => sum + c.overdueAmount, 0),
    effectiveCount: effective.length,
    expiredCount: expired.length,
    pendingCount: pending.length
  };
}

/** 导出所有合同数据 */
export { allContracts };
