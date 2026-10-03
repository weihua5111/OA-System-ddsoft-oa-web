/**
 * CRM收款管理模块 - Mock数据
 * @author chenweihua
 * @date 2026-04-23
 */
import type { CrmReceive, CrmReceiveQuery, CrmReceiveStatistics } from './types';

// 模拟客户数据
const mockCustomers = [
  { id: 'c1', name: '深圳市腾云科技有限公司' },
  { id: 'c2', name: '北京智慧互联科技公司' },
  { id: 'c3', name: '上海数据智能有限公司' },
  { id: 'c4', name: '杭州云端软件股份公司' },
  { id: 'c5', name: '广州创新信息技术公司' },
  { id: 'c6', name: '成都智慧城市科技公司' },
  { id: 'c7', name: '武汉智能制造科技公司' },
  { id: 'c8', name: '南京数字经济研究院' }
];

// 模拟合同编号
const mockContracts = [
  { id: 'ct1', no: 'HT202603001' },
  { id: 'ct2', no: 'HT202603002' },
  { id: 'ct3', no: 'HT202603003' },
  { id: 'ct4', no: 'HT202603004' },
  { id: 'ct5', no: 'HT202603005' }
];

// 模拟联系人
const mockContacts = [
  { id: 'ctc1', name: '张经理' },
  { id: 'ctc2', name: '李总监' },
  { id: 'ctc3', name: '王总' },
  { id: 'ctc4', name: '刘经理' },
  { id: 'ctc5', name: '陈总' }
];

// 生成随机收款记录
function generateReceive(index: number): CrmReceive {
  const customer = mockCustomers[index % mockCustomers.length];
  const contract = mockContracts[index % mockContracts.length];
  const contact = mockContacts[index % mockContacts.length];
  const methods = ['bank_transfer', 'cash', 'check', 'commercial_acceptance', 'electronic'] as const;
  const statuses = ['pending', 'partial', 'received', 'confirmed'] as const;
  const confirms = ['unconfirmed', 'confirmed', 'rejected'] as const;
  const status = statuses[Math.floor(Math.random() * statuses.length)];
  const amount = Math.floor(Math.random() * 500000) + 10000;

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
    id: `recv_${String(index + 1).padStart(4, '0')}`,
    receiveNo: `SK${new Date().getFullYear()}${String(index + 1).padStart(6, '0')}`,
    customerId: customer.id,
    customerName: customer.name,
    contractId: contract.id,
    contractNo: contract.no,
    contactId: contact.id,
    contactName: contact.name,
    receiveDate: dates[index % dates.length],
    receiveAmount: amount,
    receiveMethod: methods[index % methods.length],
    receiveStatus: status,
    confirmStatus: confirms[index % confirms.length],
    confirmedBy: confirms[index % confirms.length] === 'confirmed' ? '管理员' : undefined,
    confirmedTime: confirms[index % confirms.length] === 'confirmed' ? '2026-04-22 10:30:00' : undefined,
    bankName: index % 2 === 0 ? '中国工商银行深圳分行' : undefined,
    bankAccount: index % 2 === 0 ? `6222 **** ${Math.floor(Math.random() * 9000) + 1000}` : undefined,
    remark: index % 3 === 0 ? '客户银行转账，备注项目款' : undefined,
    createTime: `${dates[index % dates.length]} ${String(Math.floor(Math.random() * 10) + 8).padStart(2, '0')}:${String(Math.floor(Math.random() * 60)).padStart(2, '0')}:00`,
    createBy: '系统管理员',
    updateTime: `${dates[index % dates.length]} ${String(Math.floor(Math.random() * 10) + 8).padStart(2, '0')}:${String(Math.floor(Math.random() * 60)).padStart(2, '0')}:00`,
    updateBy: '系统管理员'
  };
}

// 生成收款列表
export function getMockReceiveList(params: CrmReceiveQuery): { rows: CrmReceive[]; total: number } {
  const allData: CrmReceive[] = Array.from({ length: 50 }, (_, i) => generateReceive(i));

  let filtered = allData;

  // 关键字过滤
  if (params.keyword) {
    const kw = params.keyword.toLowerCase();
    filtered = filtered.filter(
      item =>
        item.receiveNo.toLowerCase().includes(kw) ||
        item.customerName.toLowerCase().includes(kw) ||
        item.contractNo.toLowerCase().includes(kw)
    );
  }

  // 状态过滤
  if (params.receiveStatus) {
    filtered = filtered.filter(item => item.receiveStatus === params.receiveStatus);
  }

  // 客户过滤
  if (params.customerId) {
    filtered = filtered.filter(item => item.customerId === params.customerId);
  }

  // 合同过滤
  if (params.contractId) {
    filtered = filtered.filter(item => item.contractId === params.contractId);
  }

  // 日期范围过滤
  if (params.receiveDateStart) {
    filtered = filtered.filter(item => item.receiveDate >= params.receiveDateStart!);
  }
  if (params.receiveDateEnd) {
    filtered = filtered.filter(item => item.receiveDate <= params.receiveDateEnd!);
  }

  // 分页
  const start = ((params.pageNo || 1) - 1) * (params.pageSize || 10);
  const end = start + (params.pageSize || 10);

  return {
    rows: filtered.slice(start, end),
    total: filtered.length
  };
}

// 获取收款详情
export function getMockReceiveDetail(id: string): CrmReceive | null {
  const index = Number.parseInt(id.replace('recv_', '')) - 1;
  if (isNaN(index) || index < 0) return null;
  return generateReceive(index);
}

// 获取收款统计
export function getMockReceiveStatistics(): CrmReceiveStatistics {
  return {
    totalCount: 50,
    totalAmount: 25800000,
    pendingAmount: 5200000,
    receivedAmount: 20600000,
    confirmedAmount: 18500000,
    todayReceived: 85000,
    todayCount: 3
  };
}
