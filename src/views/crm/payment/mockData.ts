/**
 * CRM付款管理模块 - Mock数据
 * @author chenweihua
 * @date 2026-04-23
 */
import type { CrmPayment, CrmPaymentQuery, CrmPaymentStatistics } from './types';

// 模拟供应商数据
const mockSuppliers = [
  { id: 's1', name: '深圳市云服务供应商' },
  { id: 's2', name: '北京硬件设备公司' },
  { id: 's3', name: '上海网络科技公司' },
  { id: 's4', name: '杭州软件开发公司' },
  { id: 's5', name: '广州物流配送公司' },
  { id: 's6', name: '成都咨询服务公司' }
];

// 模拟合同编号
const mockContracts = [
  { id: 'ct1', no: 'CG202603001' },
  { id: 'ct2', no: 'CG202603002' },
  { id: 'ct3', no: 'CG202603003' },
  { id: 'ct4', no: 'CG202603004' },
  { id: 'ct5', no: 'CG202603005' }
];

// 生成随机付款记录
function generatePayment(index: number): CrmPayment {
  const supplier = mockSuppliers[index % mockSuppliers.length];
  const contract = mockContracts[index % mockContracts.length];
  const methods = ['bank_transfer', 'cash', 'check', 'commercial_acceptance', 'electronic'] as const;
  const statuses = ['pending_approval', 'pending', 'paid', 'cancelled', 'rejected'] as const;
  const approvals = ['draft', 'pending', 'approved', 'rejected', 'cancelled'] as const;
  const status = statuses[index % statuses.length];
  const approval = approvals[index % approvals.length];
  const amount = Math.floor(Math.random() * 300000) + 5000;

  const dates = [
    '2026-04-20',
    '2026-04-18',
    '2026-04-15',
    '2026-04-12',
    '2026-04-10',
    '2026-04-08',
    '2026-04-05',
    '2026-04-03',
    '2026-03-28',
    '2026-03-25'
  ];

  return {
    id: `pay_${String(index + 1).padStart(4, '0')}`,
    paymentNo: `FK${new Date().getFullYear()}${String(index + 1).padStart(6, '0')}`,
    supplierId: supplier.id,
    supplierName: supplier.name,
    contractId: contract.id,
    contractNo: contract.no,
    paymentDate: dates[index % dates.length],
    paymentAmount: amount,
    paymentMethod: methods[index % methods.length],
    paymentStatus: status,
    approvalStatus: approval,
    approvedBy: approval === 'approved' ? '财务主管' : undefined,
    approvedTime: approval === 'approved' ? '2026-04-22 14:30:00' : undefined,
    bankName: index % 2 === 0 ? '中国建设银行深圳分行' : undefined,
    bankAccount: index % 2 === 0 ? `6227 **** ${Math.floor(Math.random() * 9000) + 1000}` : undefined,
    remark: index % 4 === 0 ? '季度供应商款项' : undefined,
    createTime: `${dates[index % dates.length]} ${String(Math.floor(Math.random() * 10) + 8).padStart(2, '0')}:${String(Math.floor(Math.random() * 60)).padStart(2, '0')}:00`,
    createBy: '采购专员',
    updateTime: `${dates[index % dates.length]} ${String(Math.floor(Math.random() * 10) + 8).padStart(2, '0')}:${String(Math.floor(Math.random() * 60)).padStart(2, '0')}:00`,
    updateBy: '采购专员'
  };
}

// 生成付款列表
export function getMockPaymentList(params: CrmPaymentQuery): { rows: CrmPayment[]; total: number } {
  const allData: CrmPayment[] = Array.from({ length: 40 }, (_, i) => generatePayment(i));

  let filtered = allData;

  if (params.keyword) {
    const kw = params.keyword.toLowerCase();
    filtered = filtered.filter(
      item =>
        item.paymentNo.toLowerCase().includes(kw) ||
        item.supplierName.toLowerCase().includes(kw) ||
        item.contractNo.toLowerCase().includes(kw)
    );
  }

  if (params.paymentStatus) {
    filtered = filtered.filter(item => item.paymentStatus === params.paymentStatus);
  }

  if (params.supplierId) {
    filtered = filtered.filter(item => item.supplierId === params.supplierId);
  }

  if (params.contractId) {
    filtered = filtered.filter(item => item.contractId === params.contractId);
  }

  if (params.paymentDateStart) {
    filtered = filtered.filter(item => item.paymentDate >= params.paymentDateStart!);
  }
  if (params.paymentDateEnd) {
    filtered = filtered.filter(item => item.paymentDate <= params.paymentDateEnd!);
  }

  const start = ((params.pageNo || 1) - 1) * (params.pageSize || 10);
  const end = start + (params.pageSize || 10);

  return {
    rows: filtered.slice(start, end),
    total: filtered.length
  };
}

// 获取付款详情
export function getMockPaymentDetail(id: string): CrmPayment | null {
  const index = Number.parseInt(id.replace('pay_', '')) - 1;
  if (isNaN(index) || index < 0) return null;
  return generatePayment(index);
}

// 获取付款统计
export function getMockPaymentStatistics(): CrmPaymentStatistics {
  return {
    totalCount: 40,
    totalAmount: 18500000,
    pendingApprovalAmount: 3200000,
    pendingPaymentAmount: 4500000,
    paidAmount: 10800000,
    todayPayment: 65000,
    todayCount: 2
  };
}
