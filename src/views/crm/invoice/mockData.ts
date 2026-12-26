/**
 * CRM开票管理模块 - Mock数据
 * @author chenweihua
 * @date 2026-04-23
 */
import type { CrmInvoice, CrmInvoiceQuery, CrmInvoiceStatistics, CrmTaxRate } from './types';

// 模拟客户数据
const mockCustomers = [
  { id: 'c1', name: '深圳市腾云科技有限公司', taxNo: '91440300MA5DXXXX1J' },
  { id: 'c2', name: '北京智慧互联科技公司', taxNo: '91110108MA5DXXXX2K' },
  { id: 'c3', name: '上海数据智能有限公司', taxNo: '91310115MA1HXXXX3L' },
  { id: 'c4', name: '杭州云端软件股份公司', taxNo: '91330108MA5DXXXX4M' },
  { id: 'c5', name: '广州创新信息技术公司', taxNo: '91440101MA5CXXXX5N' }
];

// 模拟合同编号
const mockContracts = [
  { id: 'ct1', no: 'HT202603001' },
  { id: 'ct2', no: 'HT202603002' },
  { id: 'ct3', no: 'HT202603003' }
];

// 模拟开票内容
const invoiceContents = [
  '*软件服务*软件开发服务费',
  '*技术服务*技术服务费',
  '*系统集成*系统集成服务费',
  '*咨询顾问*管理咨询服务费',
  '*运维服务*运维支持服务费'
];

// 生成随机发票记录
function generateInvoice(index: number): CrmInvoice {
  const customer = mockCustomers[index % mockCustomers.length];
  const contract = mockContracts[index % mockContracts.length];
  const types = ['special', 'normal', 'electronic'] as const;
  const statuses = ['pending', 'processing', 'issued', 'voided', 'red_flush'] as const;
  const rates = ['0', '3', '6', '9', '13'] as const;
  const type = types[index % types.length];
  const status = statuses[index % statuses.length];
  const rate = rates[Math.floor(Math.random() * rates.length)] as CrmTaxRate;
  const amount = Math.floor(Math.random() * 500000) + 10000;
  const rateNum = Number.parseFloat(rate) / 100;
  const taxAmount = Math.round(amount * rateNum * 100) / 100;
  const totalAmount = amount + taxAmount;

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
    id: `inv_${String(index + 1).padStart(4, '0')}`,
    invoiceNo: `FP${new Date().getFullYear()}${String(index + 1).padStart(8, '0')}`,
    invoiceCode: `11${String(index + 1).padStart(8, '0')}`,
    invoiceNumber: String(10000000 + index + 1),
    customerId: customer.id,
    customerName: customer.name,
    contractId: contract.id,
    contractNo: contract.no,
    invoiceType: type,
    invoiceStatus: status,
    invoiceDate: dates[index % dates.length],
    invoiceAmount: amount,
    taxRate: rate,
    taxAmount,
    totalAmount,
    invoiceSource: 'receive',
    sellerName: '深圳市某某科技有限公司',
    sellerTaxNo: '91440300MA5HYYYY1X',
    sellerAddress: '深圳市南山区科技园南路XX号',
    sellerPhone: '0755-XXXXXXXX',
    sellerBank: '中国工商银行深圳南山支行',
    sellerAccount: '4000 **** **** 1234',
    buyerName: customer.name,
    buyerTaxNo: customer.taxNo,
    buyerAddress: '客户公司地址',
    buyerPhone: '客户联系电话',
    buyerBank: '客户开户银行',
    buyerAccount: '客户银行账号',
    invoiceContent: invoiceContents[index % invoiceContents.length],
    invoiceItems: [
      {
        id: `item_${index}_1`,
        itemNo: 1,
        goodsName: '软件开发服务费',
        goodsSpec: '标准版',
        unit: '项',
        quantity: 1,
        unitPrice: amount,
        amount,
        taxRate: rate,
        taxAmount,
        totalAmount
      }
    ],
    remark: index % 5 === 0 ? '年度服务费' : undefined,
    voidReason: status === 'voided' ? '发票信息错误' : undefined,
    voidTime: status === 'voided' ? '2026-04-22 15:30:00' : undefined,
    voidBy: status === 'voided' ? '财务专员' : undefined,
    redFlushReason: status === 'red_flush' ? '退货冲销' : undefined,
    createTime: `${dates[index % dates.length]} ${String(Math.floor(Math.random() * 10) + 8).padStart(2, '0')}:${String(Math.floor(Math.random() * 60)).padStart(2, '0')}:00`,
    createBy: '开票专员',
    updateTime: `${dates[index % dates.length]} ${String(Math.floor(Math.random() * 10) + 8).padStart(2, '0')}:${String(Math.floor(Math.random() * 60)).padStart(2, '0')}:00`,
    updateBy: '开票专员'
  };
}

// 生成发票列表
export function getMockInvoiceList(params: CrmInvoiceQuery): { rows: CrmInvoice[]; total: number } {
  const allData: CrmInvoice[] = Array.from({ length: 45 }, (_, i) => generateInvoice(i));

  let filtered = allData;

  if (params.keyword) {
    const kw = params.keyword.toLowerCase();
    filtered = filtered.filter(
      item =>
        item.invoiceNo.toLowerCase().includes(kw) ||
        item.customerName.toLowerCase().includes(kw) ||
        item.contractNo?.toLowerCase().includes(kw) ||
        item.buyerTaxNo.toLowerCase().includes(kw)
    );
  }

  if (params.invoiceStatus) {
    filtered = filtered.filter(item => item.invoiceStatus === params.invoiceStatus);
  }

  if (params.invoiceType) {
    filtered = filtered.filter(item => item.invoiceType === params.invoiceType);
  }

  if (params.customerId) {
    filtered = filtered.filter(item => item.customerId === params.customerId);
  }

  if (params.invoiceDateStart) {
    filtered = filtered.filter(item => item.invoiceDate >= params.invoiceDateStart!);
  }
  if (params.invoiceDateEnd) {
    filtered = filtered.filter(item => item.invoiceDate <= params.invoiceDateEnd!);
  }

  const start = ((params.pageNo || 1) - 1) * (params.pageSize || 10);
  const end = start + (params.pageSize || 10);

  return {
    rows: filtered.slice(start, end),
    total: filtered.length
  };
}

// 获取发票详情
export function getMockInvoiceDetail(id: string): CrmInvoice | null {
  const index = Number.parseInt(id.replace('inv_', '')) - 1;
  if (isNaN(index) || index < 0) return null;
  return generateInvoice(index);
}

// 获取发票统计
export function getMockInvoiceStatistics(): CrmInvoiceStatistics {
  return {
    totalCount: 45,
    totalAmount: 22000000,
    totalTaxAmount: 2860000,
    pendingCount: 8,
    issuedCount: 32,
    voidedCount: 3,
    todayIssued: 156000,
    todayCount: 2
  };
}
