/**
 * CRM报价管理模块 - Mock数据
 * @author chenweihua
 * @date 2026-04-23
 */
import type { CrmQuote, CrmQuoteQuery, CrmQuoteStatistics } from './types';

// 模拟客户数据
const mockCustomers = [
  { id: 'c1', name: '深圳市腾云科技有限公司', contact: '张经理', phone: '138****1234' },
  { id: 'c2', name: '北京智慧互联科技公司', contact: '李总监', phone: '139****5678' },
  { id: 'c3', name: '上海数据智能有限公司', contact: '王总', phone: '136****9012' },
  { id: 'c4', name: '杭州云端软件股份公司', contact: '刘经理', phone: '137****3456' },
  { id: 'c5', name: '广州创新信息技术公司', contact: '陈总', phone: '135****7890' },
  { id: 'c6', name: '成都智慧城市科技公司', contact: '赵经理', phone: '133****2345' },
  { id: 'c7', name: '武汉智能制造科技公司', contact: '孙总', phone: '131****6789' },
  { id: 'c8', name: '南京数字经济研究院', contact: '周经理', phone: '130****0123' }
];

// 模拟产品/服务名称
const mockProducts = [
  { name: '企业管理系统（标准版）', spec: '年授权/100用户', unit: '套', price: 88000 },
  { name: 'CRM客户关系管理系统', spec: '年授权/50用户', unit: '套', price: 58000 },
  { name: '数据分析平台', spec: '私有化部署', unit: '套', price: 128000 },
  { name: 'API接口服务', spec: '10万次/月', unit: '年', price: 36000 },
  { name: '技术支持服务', spec: '7x24小时', unit: '年', price: 20000 },
  { name: '系统定制开发', spec: '按人天计费', unit: '人天', price: 3000 },
  { name: '培训服务', spec: '线下培训', unit: '人/天', price: 5000 },
  { name: '运维托管服务', spec: '基础版', unit: '年', price: 48000 }
];

// 模拟商机
const mockOpportunities = [
  { id: 'op1', name: '企业数字化转型项目' },
  { id: 'op2', name: 'CRM系统升级项目' },
  { id: 'op3', name: '数据中台建设项目' },
  { id: 'op4', name: '智能办公系统采购' },
  { id: 'op5', name: '客户服务中心搭建' }
];

// 生成随机报价记录
function generateQuote(index: number): CrmQuote {
  const customer = mockCustomers[index % mockCustomers.length];
  const statuses = ['draft', 'sent', 'accepted', 'rejected', 'expired', 'converted'] as const;
  const types = ['product', 'solution', 'service', 'project', 'mixed'] as const;
  const methods = ['oral', 'written', 'email', 'document'] as const;
  const periods = ['days_7', 'days_15', 'days_30', 'days_60', 'days_90'] as const;
  const status = statuses[index % statuses.length];
  const type = types[index % types.length];
  const period = periods[index % periods.length];

  // 生成报价明细
  const itemCount = (index % 4) + 1;
  const quoteItems = [];
  let subtotal = 0;
  for (let i = 0; i < itemCount; i++) {
    const product = mockProducts[(index + i) % mockProducts.length];
    const quantity = i === 0 ? 1 : Math.floor(Math.random() * 5) + 1;
    const unitPrice = product.price;
    const amount = unitPrice * quantity;
    const discountRate = i === 0 ? 0 : Math.random() * 0.15;
    const discountAmount = amount * discountRate;
    const taxableAmount = amount - discountAmount;
    const taxRate = 0.06;
    const taxAmount = taxableAmount * taxRate;
    const totalAmount = taxableAmount + taxAmount;
    subtotal += totalAmount;

    quoteItems.push({
      id: `qi_${index}_${i}`,
      itemNo: i + 1,
      productId: `p${((index + i) % 8) + 1}`,
      productName: product.name,
      productSpec: product.spec,
      unit: product.unit,
      quantity,
      unitPrice,
      amount,
      discountRate,
      discountAmount,
      taxRate,
      taxAmount,
      totalAmount
    });
  }

  const discountRate = index % 3 === 0 ? 0.05 : 0;
  const discountAmount = subtotal * discountRate;
  const afterDiscount = subtotal - discountAmount;
  const taxRate = 0.06;
  const taxAmount = afterDiscount * taxRate;
  const totalAmount = afterDiscount + taxAmount;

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

  const quoteDate = dates[index % dates.length];
  const validUntil = new Date(quoteDate);
  validUntil.setDate(validUntil.getDate() + Number.parseInt(period.replace('days_', '')));
  const validUntilStr = validUntil.toISOString().split('T')[0];

  return {
    id: `qt_${String(index + 1).padStart(4, '0')}`,
    quoteNo: `BJ${new Date().getFullYear()}${String(index + 1).padStart(6, '0')}`,
    quoteTitle: `${customer.name}-${type === 'product' ? '产品' : type === 'solution' ? '方案' : type === 'service' ? '服务' : type === 'project' ? '项目' : '综合'}报价方案`,
    customerId: customer.id,
    customerName: customer.name,
    contactId: `ctc${(index % 8) + 1}`,
    contactName: customer.contact,
    contactPhone: customer.phone,
    quoteType: type,
    quoteStatus: status,
    quoteMethod: methods[index % methods.length],
    quoteDate,
    validUntil: validUntilStr,
    validPeriod: period,
    subtotal,
    discountRate,
    discountAmount,
    taxRate,
    taxAmount,
    totalAmount,
    currency: 'CNY',
    quoteContent:
      index % 2 === 0 ? `为${customer.name}提供的专业解决方案，涵盖系统设计、实施、培训等全方位服务。` : undefined,
    quoteItems,
    attachFiles: index % 3 === 0 ? ['/uploads/quote_attachment.pdf'] : undefined,
    remark: index % 4 === 0 ? '客户重点意向项目' : undefined,
    opportunityId: index % 2 === 0 ? mockOpportunities[index % mockOpportunities.length].id : undefined,
    opportunityName: index % 2 === 0 ? mockOpportunities[index % mockOpportunities.length].name : undefined,
    sentDate: status !== 'draft' ? quoteDate : undefined,
    responseDate: status === 'accepted' || status === 'rejected' ? dates[(index + 2) % dates.length] : undefined,
    responseResult:
      status === 'accepted'
        ? '价格方案符合预期，同意采购'
        : status === 'rejected'
          ? '预算超出，考虑其他方案'
          : undefined,
    createTime: `${quoteDate} ${String(Math.floor(Math.random() * 10) + 8).padStart(2, '0')}:${String(Math.floor(Math.random() * 60)).padStart(2, '0')}:00`,
    createBy: '销售经理',
    updateTime: `${quoteDate} ${String(Math.floor(Math.random() * 10) + 8).padStart(2, '0')}:${String(Math.floor(Math.random() * 60)).padStart(2, '0')}:00`,
    updateBy: '销售经理'
  };
}

// 生成报价列表
export function getMockQuoteList(params: CrmQuoteQuery): { rows: CrmQuote[]; total: number } {
  const allData: CrmQuote[] = Array.from({ length: 55 }, (_, i) => generateQuote(i));

  let filtered = allData;

  if (params.keyword) {
    const kw = params.keyword.toLowerCase();
    filtered = filtered.filter(
      item =>
        item.quoteNo.toLowerCase().includes(kw) ||
        item.quoteTitle.toLowerCase().includes(kw) ||
        item.customerName.toLowerCase().includes(kw) ||
        item.contactName?.toLowerCase().includes(kw)
    );
  }

  if (params.quoteStatus) {
    filtered = filtered.filter(item => item.quoteStatus === params.quoteStatus);
  }

  if (params.quoteType) {
    filtered = filtered.filter(item => item.quoteType === params.quoteType);
  }

  if (params.customerId) {
    filtered = filtered.filter(item => item.customerId === params.customerId);
  }

  if (params.quoteDateStart) {
    filtered = filtered.filter(item => item.quoteDate >= params.quoteDateStart!);
  }
  if (params.quoteDateEnd) {
    filtered = filtered.filter(item => item.quoteDate <= params.quoteDateEnd!);
  }

  const start = ((params.pageNo || 1) - 1) * (params.pageSize || 10);
  const end = start + (params.pageSize || 10);

  return {
    rows: filtered.slice(start, end),
    total: filtered.length
  };
}

// 获取报价详情
export function getMockQuoteDetail(id: string): CrmQuote | null {
  const index = Number.parseInt(id.replace('qt_', '')) - 1;
  if (isNaN(index) || index < 0) return null;
  return generateQuote(index);
}

// 获取报价统计
export function getMockQuoteStatistics(): CrmQuoteStatistics {
  return {
    totalCount: 55,
    totalAmount: 35800000,
    draftCount: 8,
    sentCount: 15,
    acceptedCount: 22,
    rejectedCount: 6,
    expiredCount: 2,
    conversionRate: 40.0,
    thisMonthCount: 12,
    thisMonthAmount: 6800000
  } as CrmQuoteStatistics;
}
