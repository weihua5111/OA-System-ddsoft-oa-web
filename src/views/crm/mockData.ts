/**
 * CRM模块 - Mock模拟数据
 * @author chenweihua
 * @date 2026-04-22
 */

import type {
  CrmContact,
  CrmContract,
  CrmContractStatus,
  CrmCustomer,
  CrmCustomerFull,
  CrmCustomerLevel,
  CrmCustomerQuery,
  CrmFollowupQuery,
  CrmLeadQuery,
  CrmOpportunityQuery,
  CrmCustomerStatus,
  CrmDashboardStats,
  CrmFollowupRecord,
  CrmLead,
  CrmLeadStatus,
  CrmOpportunity,
  CrmOpportunityStage,
  CrmOrder,
  CrmProject,
  CrmPublicPoolCustomer,
  CrmPublicPoolStatus,
  CrmSalesFunnel,
  CrmSalesRanking,
  CrmScale,
  CrmTask
} from './types';

// 基础数据

export const ownerNames = ['张三', '李四', '王五', '赵六', '孙七', '周八', '吴九', '郑十'];
export const ownerIds = [
  'owner_001',
  'owner_002',
  'owner_003',
  'owner_004',
  'owner_005',
  'owner_006',
  'owner_007',
  'owner_008'
];
export const teamNames = ['销售一部', '销售二部', '销售三部', '大客户部'];
export const teamIds = ['team_001', 'team_002', 'team_003', 'team_004'];

export const industries = [
  '信息技术',
  '制造业',
  '金融',
  '医疗健康',
  '教育培训',
  '房地产',
  '批发零售',
  '物流运输',
  '能源化工',
  '建筑工程',
  '餐饮酒店',
  '其他'
];

export const cities = [
  '北京',
  '上海',
  '广州',
  '深圳',
  '杭州',
  '南京',
  '成都',
  '武汉',
  '西安',
  '苏州',
  '天津',
  '重庆',
  '长沙',
  '郑州',
  '青岛',
  '大连',
  '厦门',
  '宁波',
  '沈阳',
  '济南'
];

export const companyNames = [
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
  '上海拼多多网络科技',
  '深圳顺丰速运集团',
  '广州碧桂园房地产开发',
  '杭州农夫山泉股份有限公司',
  '成都五粮液集团',
  '武汉东风汽车集团',
  '南京雨润食品集团',
  '西安航空发动机集团',
  '苏州波司登服饰集团',
  '北京同仁堂健康药业',
  '上海医药集团股份',
  '深圳华大基因科技',
  '广州白云山制药集团',
  '杭州娃哈哈集团',
  '成都新希望农业股份',
  '武汉人福医药集团',
  '南京中央商场集团',
  '西安旅游集团',
  '苏州金螳螂建筑装饰',
  '北京居然之家家居',
  '上海红星美凯龙家居'
];

// 工具函数

export function randomInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

export function randomElement<T>(arr: readonly T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

export function randomDate(start: Date, end: Date): string {
  const date = new Date(start.getTime() + Math.random() * (end.getTime() - start.getTime()));
  return date.toISOString().split('T')[0];
}

export function randomDateTime(): string {
  const date = new Date(Date.now() - Math.random() * 365 * 24 * 60 * 60 * 1000);
  return date.toISOString().replace('T', ' ').substring(0, 19);
}

export function generateId(prefix: string): string {
  return `${prefix}_${Date.now()}_${randomInt(1000, 9999)}`;
}

// 联系人生成

export function generateContact(customerId: string, customerName: string): CrmContact {
  const genders: ('male' | 'female' | 'unknown')[] = ['male', 'female', 'unknown'];
  const positions = ['CEO', '总经理', '总监', '经理', '主管', '专员', '工程师', '财务', '采购', '行政'];
  const departments = ['管理部', '销售部', '市场部', '技术部', '财务部', '采购部', '行政部', '人力资源部'];

  return {
    id: generateId('contact'),
    customerId,
    customerName,
    name: `联系人${randomInt(1, 100)}`,
    gender: randomElement(genders),
    department: randomElement(departments),
    position: randomElement(positions),
    mobile: `1${randomInt(3, 9)}${randomInt(100000000, 999999999)}`,
    landline: `${randomInt(10, 99)}-${randomInt(10000000, 99999999)}`,
    companyEmail: `contact${randomInt(1, 100)}@company.com`,
    personalEmail: `personal${randomInt(1, 100)}@email.com`,
    wechat: `wx_${randomInt(10000, 99999)}`,
    qq: String(randomInt(10000, 999999999)),
    birthday: randomDate(new Date('1970-01-01'), new Date('2000-01-01')),
    decisionInfluence: randomElement(['high', 'medium', 'low'] as const),
    communicationHabit: randomElement(['喜欢电话沟通', '偏好邮件', '常用微信', '喜欢面对面交流', '']),
    interestPreference: randomElement([['高尔夫', '羽毛球'], ['读书', '旅行'], ['摄影', '音乐'], []]),
    taboo: randomElement(['不喜电话', '周末勿扰', '']),
    isDefault: Math.random() > 0.7,
    contactStatus: randomElement(['active', 'active', 'active', 'resigned', 'transferred'] as const),
    remark: '',
    createTime: randomDate(new Date('2023-01-01'), new Date()),
    updateTime: randomDateTime()
  };
}

// 跟进记录生成

export function generateFollowupRecord(customerId: string, customerName: string): CrmFollowupRecord {
  const ownerIdx = randomInt(0, ownerIds.length - 1);
  const followMethods = ['phone', 'visit', 'email', 'wechat', 'meeting', 'exhibition', 'other'] as const;

  return {
    id: generateId('followup'),
    customerId,
    customerName,
    followTime: randomDate(new Date('2024-01-01'), new Date()),
    followMethod: randomElement(followMethods),
    followContent: randomElement([
      '电话沟通了项目需求，客户表示有合作意向',
      '上门拜访，演示了产品功能，反馈良好',
      '发送了产品资料和报价方案',
      '进行了线上视频会议，详细讲解了解决方案',
      '参加了行业展会，与客户进行了深入交流',
      '微信沟通确认了合同细节',
      '客户要求进一步优化方案',
      '约定了下次拜访时间'
    ]),
    nextFollowTime: randomDate(new Date(), new Date(Date.now() + 30 * 24 * 60 * 60 * 1000)),
    nextFollowPurpose: randomElement(['进一步沟通', '签订合同', '项目启动', '售后回访', '']),
    followBy: ownerIds[ownerIdx],
    followByName: ownerNames[ownerIdx],
    followStatus: randomElement(['pending', 'in_progress', 'completed', 'cancelled'] as const),
    createTime: randomDate(new Date('2024-01-01'), new Date())
  };
}

// 合同生成

function generateContractNo(): string {
  const year = new Date().getFullYear();
  const month = String(randomInt(1, 12)).padStart(2, '0');
  const day = String(randomInt(1, 28)).padStart(2, '0');
  const seq = String(randomInt(1000, 9999));
  return `HT${year}${month}${day}${seq}`;
}

export function generateContract(customerId: string, customerName: string): CrmContract {
  const signedDate = randomDate(new Date(Date.now() - 2 * 365 * 24 * 60 * 60 * 1000), new Date());
  const contractAmount = randomInt(10, 500) * 10000;
  const expireDate = new Date(new Date(signedDate).getTime() + randomInt(1, 3) * 365 * 24 * 60 * 60 * 1000)
    .toISOString()
    .split('T')[0];
  const receivedAmount = Math.random() > 0.3 ? Math.floor(contractAmount * Math.random()) : 0;

  const ownerIdx = randomInt(0, ownerIds.length - 1);

  return {
    id: generateId('contract'),
    customerId,
    customerName,
    contractNo: generateContractNo(),
    contractName: `${customerName}合作项目合同`,
    contractAmount,
    signedDate,
    expireDate,
    contractStatus: new Date(expireDate) < new Date() ? 'expired' : Math.random() > 0.2 ? 'effective' : 'not_effective',
    receivedAmount,
    unreceivedAmount: contractAmount - receivedAmount,
    overdueAmount:
      receivedAmount < contractAmount && new Date(expireDate) < new Date() ? contractAmount - receivedAmount : 0,
    paymentCycle: randomElement(['immediate', 'days_30', 'days_60', 'days_90'] as const),
    paymentMethods: randomElement([['银行转账'], ['银行承兑汇票'], ['现金'], ['转账+承兑']]),
    paymentPlans: [],
    collectionRecords: [],
    invoiceRecords: [],
    contractFile: '',
    remark: randomElement(['战略客户重点合同', '年度框架协议', '项目实施合同', '']),
    createTime: randomDate(new Date('2024-01-01'), new Date()),
    createBy: ownerNames[ownerIdx],
    updateTime: randomDateTime(),
    updateBy: ownerNames[randomInt(0, ownerIds.length - 1)]
  };
}

// 客户生成

/** 客户来源值 */
const sourceValues = ['online_ad', 'website', 'referral', 'exhibition', 'field_marketing', 'partner', 'other'] as const;
/** 客户池值 */
const poolValues = ['private', 'public'] as const;
/** 性别值 */
const genderValues = ['male', 'female', 'unknown'] as const;
/** 成交状态值 */
const dealStatusValues = ['pending', 'negotiating', 'signed', 'completed', 'cancelled'] as const;

export function generateCustomer(index: number): CrmCustomer {
  const ownerIdx = randomInt(0, ownerIds.length - 1);
  const teamIdx = randomInt(0, teamIds.length - 1);
  const customerName = companyNames[index % companyNames.length];

  const statuses: CrmCustomerStatus[] = ['potential', 'developing', 'active', 'active', 'inactive', 'churned'];
  const levels: CrmCustomerLevel[] = ['1', '1', '2', '2', '3', '3', '3', '4', '5'];
  const publicPoolStatuses: CrmPublicPoolStatus[] = ['in_private', 'in_private', 'in_public', 'not_in_pool'];
  const scales: CrmScale[] = ['micro', 'small', 'medium', 'medium_large', 'large', 'super_large'];

  const region = randomElement(['华东', '华南', '华北', '华中', '西南', '西北', '东北']);
  const district = randomElement(['朝阳区', '海淀区', '浦东新区', '天河区', '南山区']);
  const location = randomElement(['科技园', '软件园', '工业园', 'CBD', '经济开发区']);
  const address = `${randomElement(cities)}${district}${location}${randomInt(1, 999)}号`;

  return {
    // 一、核心基础字段
    id: generateId('cust'),
    customerNo: `KH${String(index + 1).padStart(6, '0')}`,
    customerName,
    customerType: randomElement([
      'enterprise',
      'enterprise',
      'enterprise',
      'government',
      'individual',
      'channel',
      'partner'
    ] as const),
    contactName: `联系人${randomInt(1, 100)}`,
    contactPhone: `1${randomInt(3, 9)}${randomInt(100000000, 999999999)}`,
    contactEmail: `contact${randomInt(1, 100)}@company.com`,
    industry: randomElement(industries),
    industryDetail: randomElement(['软件开发', '系统集成', '咨询服务', '产品代理', '解决方案'] as const),
    customerLevel: randomElement(levels),
    source: randomElement(sourceValues),
    customerStatus: randomElement(statuses),
    ownerId: ownerIds[ownerIdx],
    ownerName: ownerNames[ownerIdx],
    teamId: teamIds[teamIdx],
    teamName: teamNames[teamIdx],

    // 二、详细信息字段
    gender: randomElement(genderValues),
    birthday: randomDate(new Date('1970-01-01'), new Date('2000-01-01')),
    region,
    city: randomElement(cities),
    district,
    address,
    position: randomElement(['CEO', '总经理', '总监', '经理', '主管', '专员', '董事长', '副总裁'] as const),
    landlinePhone: `${randomInt(10, 99)}-${randomInt(10000000, 99999999)}`,
    wechat: `wx_${randomInt(10000, 99999)}`,
    qq: String(randomInt(10000, 999999999)),
    otherSocialAccount: '',
    remark: randomElement(['', '', '', '重点跟进客户', '有明确采购需求', '需定期回访']),

    // 三、业务相关字段
    firstContactTime: randomDate(new Date('2024-01-01'), new Date()),
    lastFollowTime: randomDate(new Date('2024-01-01'), new Date()),
    nextFollowTime: randomDate(new Date(), new Date(Date.now() + 30 * 24 * 60 * 60 * 1000)),
    followCount: randomInt(0, 50),
    expectedAmount: randomInt(10, 500) * 10000,
    dealCount: randomInt(0, 20),
    totalDealAmount: randomInt(10, 1000) * 10000,
    receivedAmount: randomInt(0, 500) * 10000,
    dealStatus: randomElement(dealStatusValues),
    tags: randomElement([['高价值', 'VIP'], ['新客户'], ['战略'], ['长期'], ['重点维护'], []]),
    pool: randomElement(poolValues),
    publicPoolStatus: randomElement(publicPoolStatuses),
    scale: randomElement(scales),
    annualRevenue: randomInt(100, 10000) * 10000,
    employeeScale: randomElement(['1-50', '51-100', '101-500', '501-1000', '1001-5000'] as const),

    // 发票信息
    invoiceTitle: customerName,
    taxNumber: `${randomInt(9, 9)}${randomInt(100000000, 999999999)}${randomInt(1000, 9999)}`,
    bankName: randomElement(['中国工商银行', '中国建设银行', '中国农业银行', '招商银行', '交通银行'] as const),
    bankAccount: `${randomInt(100000, 999999)}${randomInt(1000000000, 9999999999)}${randomInt(1000, 9999)}`,

    // 四、企业客户专用字段
    creditCode: `${randomInt(9, 9)}${randomInt(100000000, 999999999)}${randomInt(1000, 9999)}`,
    legalPerson: `法人${randomInt(1, 100)}`,
    registeredAddress: address,
    businessAddress: address,
    registeredCapital: `${randomInt(100, 9999)}万元`,
    establishmentDate: randomDate(new Date('2000-01-01'), new Date('2020-12-31')),
    enterpriseNature: randomElement(['private', 'state_owned', 'foreign', 'joint_venture', 'collective'] as const),
    website: `https://www.company${index}.com`,
    businessScope: randomElement(['软件开发', '技术服务', '产品销售', '咨询顾问', '系统集成'] as const),
    products: randomElement([['CRM系统', 'ERP系统'], ['OA系统'], ['数据分析平台', 'BI系统'], ['人力资源系统']]),

    // 系统字段
    createTime: randomDate(new Date('2023-01-01'), new Date()),
    updateTime: randomDateTime()
  };
}

// 线索生成

export function generateLead(): CrmLead {
  const ownerIdx = randomInt(0, ownerIds.length - 1);
  const statuses: CrmLeadStatus[] = ['new', 'contacted', 'qualified', 'converted', 'lost'];
  const intentions: ('A' | 'B' | 'C' | 'D')[] = ['A', 'B', 'B', 'C', 'C', 'D'];

  return {
    id: generateId('lead'),
    leadName: `线索${randomInt(1000, 9999)}`,
    contactName: `联系人${randomInt(1, 100)}`,
    contactPhone: `1${randomInt(3, 9)}${randomInt(100000000, 999999999)}`,
    contactEmail: `email${randomInt(1, 100)}@example.com`,
    company: randomElement(companyNames),
    position: randomElement(['CEO', '总监', '经理', '主管', '专员']),
    industry: randomElement(industries),
    source: randomElement(['官网注册', '展会获客', '客户推荐', '电话营销', '网络推广']),
    status: randomElement(statuses),
    intentionLevel: randomElement(intentions),
    estimatedAmount: randomInt(5, 200) * 10000,
    ownerId: ownerIds[ownerIdx],
    ownerName: ownerNames[ownerIdx],
    nextFollowTime: randomDate(new Date(), new Date(Date.now() + 14 * 24 * 60 * 60 * 1000)),
    lastFollowTime: randomDate(new Date('2024-01-01'), new Date()),
    followCount: randomInt(0, 20),
    convertedCustomerId: Math.random() > 0.7 ? generateId('cust') : undefined,
    convertedTime: Math.random() > 0.7 ? randomDate(new Date('2024-01-01'), new Date()) : undefined,
    remark: '',
    createTime: randomDate(new Date('2024-01-01'), new Date()),
    updateTime: randomDateTime()
  };
}

// 商机生成

export function generateOpportunity(): CrmOpportunity {
  const ownerIdx = randomInt(0, ownerIds.length - 1);
  const stages: CrmOpportunityStage[] = [
    'potential',
    'qualified',
    'solution',
    'proposal',
    'negotiation',
    'contracting',
    'won',
    'lost'
  ];

  return {
    id: generateId('opp'),
    opportunityName: `${randomElement(companyNames)}商机-${randomInt(1000, 9999)}`,
    customerId: generateId('cust'),
    customerName: randomElement(companyNames),
    contactId: generateId('contact'),
    contactName: `联系人${randomInt(1, 100)}`,
    stage: randomElement(stages),
    estimatedAmount: randomInt(10, 500) * 10000,
    probability: randomInt(10, 100),
    expectedCloseDate: randomDate(new Date(), new Date(Date.now() + 90 * 24 * 60 * 60 * 1000)),
    actualCloseDate: Math.random() > 0.5 ? randomDate(new Date('2024-01-01'), new Date()) : undefined,
    winReason: Math.random() > 0.7 ? randomElement(['产品优势', '价格优势', '服务优质', '品牌知名']) : undefined,
    lossReason: Math.random() > 0.9 ? randomElement(['价格过高', '需求不匹配', '竞争失败', '资金问题']) : undefined,
    ownerId: ownerIds[ownerIdx],
    ownerName: ownerNames[ownerIdx],
    productLines: randomElement([['CRM系统', 'ERP系统'], ['OA系统', '人力资源系统'], ['数据分析平台']]),
    competitor: Math.random() > 0.5 ? randomElement(['竞品A公司', '竞品B公司', '竞品C公司']) : undefined,
    remark: '',
    createTime: randomDate(new Date('2024-01-01'), new Date()),
    updateTime: randomDateTime()
  };
}

// 预生成数据

/** 预生成的客户列表 */
export const allCustomers: CrmCustomer[] = [];
for (let i = 0; i < 80; i++) {
  allCustomers.push(generateCustomer(i));
}

/** 预生成的联系人映射 */
export const allContacts: CrmContact[] = [];
allCustomers.forEach(customer => {
  const contactCount = randomInt(1, 5);
  for (let i = 0; i < contactCount; i++) {
    allContacts.push(generateContact(customer.id, customer.customerName));
  }
});

/** 预生成的跟进记录列表 */
export const allFollowupRecords: CrmFollowupRecord[] = [];
allCustomers.forEach(customer => {
  const followupCount = randomInt(0, 10);
  for (let i = 0; i < followupCount; i++) {
    allFollowupRecords.push(generateFollowupRecord(customer.id, customer.customerName));
  }
});

/** 预生成的合同列表 */
export const allContracts: CrmContract[] = [];
allCustomers.forEach(customer => {
  if (customer.dealCount > 0) {
    for (let i = 0; i < Math.min(customer.dealCount, 3); i++) {
      allContracts.push(generateContract(customer.id, customer.customerName));
    }
  }
});

/** 预生成的线索列表 */
export const allLeads: CrmLead[] = [];
for (let i = 0; i < 60; i++) {
  allLeads.push(generateLead());
}

/** 预生成的商机列表 */
export const allOpportunities: CrmOpportunity[] = [];
for (let i = 0; i < 50; i++) {
  allOpportunities.push(generateOpportunity());
}

// 导出函数

/** 获取客户列表 */
export function getMockCustomerList(query: CrmCustomerQuery): { rows: CrmCustomer[]; total: number } {
  let filtered = [...allCustomers];

  if (query.keyword) {
    const keyword = query.keyword.toLowerCase();
    filtered = filtered.filter(
      c =>
        c.customerName.toLowerCase().includes(keyword) ||
        c.contactName.toLowerCase().includes(keyword) ||
        c.contactPhone.includes(keyword)
    );
  }

  if (query.customerStatus) {
    filtered = filtered.filter(c => c.customerStatus === query.customerStatus);
  }

  if (query.customerLevel) {
    filtered = filtered.filter(c => c.customerLevel === query.customerLevel);
  }

  if (query.publicPoolStatus) {
    filtered = filtered.filter(c => c.publicPoolStatus === query.publicPoolStatus);
  }

  if (query.scale) {
    filtered = filtered.filter(c => c.scale === query.scale);
  }

  if (query.industry) {
    filtered = filtered.filter(c => c.industry === query.industry);
  }

  if (query.ownerId) {
    filtered = filtered.filter(c => c.ownerId === query.ownerId);
  }

  const total = filtered.length;
  const startIndex = (query.pageNo - 1) * query.pageSize;
  const rows = filtered.slice(startIndex, startIndex + query.pageSize);

  return { rows, total };
}

/** 获取客户详情 */
export function getMockCustomerDetail(id: string): CrmCustomerFull | null {
  const customer = allCustomers.find(c => c.id === id);
  if (!customer) return null;

  const contacts = allContacts.filter(c => c.customerId === id);
  const followups = allFollowupRecords.filter(f => f.customerId === id);
  const contracts = allContracts.filter(c => c.customerId === id);

  // 模拟salesFollow数据
  const salesFollow = {
    ownerId: customer.ownerId ?? '',
    ownerName: customer.ownerName ?? '',
    teamId: customer.teamId ?? '',
    teamName: customer.teamName ?? '',
    followStatus:
      customer.customerStatus === 'active'
        ? ('completed' as const)
        : customer.customerStatus === 'developing'
          ? ('in_progress' as const)
          : customer.customerStatus === 'potential'
            ? ('pending' as const)
            : ('completed' as const),
    followCount: customer.followCount,
    lastFollowTime: customer.lastFollowTime,
    nextFollowTime: customer.nextFollowTime
  };

  return {
    ...customer,
    contactList: contacts,
    followupList: followups,
    contractList: contracts,
    salesFollow
  };
}

/** 获取公海池客户列表 */
export function getMockPublicPoolCustomers(query: any): { rows: CrmPublicPoolCustomer[]; total: number } {
  const poolCustomers: CrmPublicPoolCustomer[] = allCustomers
    .filter(c => c.customerStatus === 'potential' || c.customerStatus === 'inactive')
    .map(c => ({
      id: c.id,
      customerName: c.customerName,
      contactName: c.contactName,
      contactPhone: c.contactPhone,
      industry: c.industry ?? '',
      city: c.city ?? '',
      lastFollowTime: c.lastFollowTime || '',
      followCount: c.followCount,
      source: c.source ?? '',
      intoPoolTime: randomDate(new Date('2025-01-01'), new Date()),
      daysInPool: randomInt(1, 90)
    }));

  const total = poolCustomers.length;
  const startIndex = ((query.pageNo || 1) - 1) * (query.pageSize || 10);
  const rows = poolCustomers.slice(startIndex, startIndex + (query.pageSize || 10));

  return { rows, total };
}

/** 获取仪表盘统计 */
export function getMockDashboardStats(): CrmDashboardStats {
  const now = new Date();
  const isThisMonth = (dateText?: string) => {
    if (!dateText) return false;
    const d = new Date(dateText);
    return d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth();
  };
  const activeCustomers = allCustomers.filter(c => c.customerStatus === 'active').length;
  const churnedCustomers = allCustomers.filter(c => c.customerStatus === 'churned').length;
  const totalContractAmount = allContracts.reduce((sum, c) => sum + c.contractAmount, 0);
  const collectedAmount = allContracts.reduce((sum, c) => sum + c.receivedAmount, 0);
  const monthFollowups = allFollowupRecords.filter(f => isThisMonth(f.followTime)).length;
  const monthContracts = allContracts.filter(c => isThisMonth(c.signedDate)).length;
  const monthContractAmount = allContracts
    .filter(c => isThisMonth(c.signedDate))
    .reduce((sum, c) => sum + c.contractAmount, 0);
  return {
    totalCustomers: allCustomers.length,
    newCustomersThisMonth: randomInt(10, 30),
    activeCustomers,
    totalRevenue: allContracts.reduce((sum, c) => sum + c.receivedAmount, 0),
    revenueThisMonth: randomInt(50, 200) * 10000,
    pendingAmount: allContracts.reduce((sum, c) => sum + c.unreceivedAmount, 0),
    overdueAmount: allContracts.reduce((sum, c) => sum + c.overdueAmount, 0),
    pendingContracts: allContracts.filter(c => c.contractStatus === 'effective' && c.unreceivedAmount > 0).length,
    pendingFollowups: allFollowupRecords.filter(f => f.followStatus === 'pending').length,
    wonOpportunities: allOpportunities.filter(o => o.stage === 'won').length,
    lostOpportunities: allOpportunities.filter(o => o.stage === 'lost').length,
    conversionRate: Math.round(
      (allOpportunities.filter(o => o.stage === 'won').length / Math.max(allOpportunities.length, 1)) * 100
    ),
    followupsThisMonth: Math.max(monthFollowups, randomInt(12, 48)),
    newFollowupsThisMonth: Math.max(monthFollowups, randomInt(4, 20)),
    totalFollowups: allFollowupRecords.length,
    followupChainGrowth: randomInt(-8, 35),
    followupYearGrowth: randomInt(-5, 45),
    newOpportunities: Math.max(allOpportunities.length, randomInt(6, 24)),
    opportunityGrowth: randomInt(-6, 30),
    activeRate: Math.round((activeCustomers / Math.max(allCustomers.length, 1)) * 100),
    contractsThisMonth: Math.max(monthContracts, randomInt(2, 12)),
    contractAmount: monthContractAmount || randomInt(50, 500) * 10000,
    churnedCustomers,
    churnRate: Math.round((churnedCustomers / Math.max(allCustomers.length, 1)) * 100),
    totalContracts: allContracts.length,
    newContractsThisMonth: Math.max(monthContracts, randomInt(2, 12)),
    totalContractAmount,
    contractAmountGrowth: randomInt(-10, 40),
    collectedAmount,
    collectionRate: Math.round((collectedAmount / Math.max(totalContractAmount, 1)) * 100)
  };
}

/** 获取销售漏斗 */
export function getMockSalesFunnel(): CrmSalesFunnel[] {
  const stages = [
    { stage: 'potential', stageName: '潜在需求' },
    { stage: 'qualified', stageName: '需求确认' },
    { stage: 'solution', stageName: '方案制定' },
    { stage: 'proposal', stageName: '方案提交' },
    { stage: 'negotiation', stageName: '商务谈判' },
    { stage: 'contracting', stageName: '合同签订' }
  ];

  let prevCount = 0;
  return stages.map((s, idx) => {
    const count = idx === 0 ? randomInt(80, 120) : Math.floor((prevCount * randomInt(30, 50)) / 100);
    prevCount = count;
    return {
      stage: s.stage,
      stageName: s.stageName,
      count,
      amount: count * randomInt(10, 50) * 10000,
      conversionRate: idx === 0 ? 100 : randomInt(20, 60)
    };
  });
}

/** 获取销售排行 */
export function getMockSalesRanking(): CrmSalesRanking[] {
  return ownerIds
    .map((ownerId, idx) => ({
      rank: idx + 1,
      ownerId,
      ownerName: ownerNames[idx],
      teamName: teamNames[Math.floor(idx / 2)],
      dealCount: randomInt(5, 30),
      dealAmount: randomInt(50, 500) * 10000,
      newCustomers: randomInt(3, 15),
      followupCount: randomInt(20, 100)
    }))
    .sort((a, b) => b.dealAmount - a.dealAmount)
    .map((item, idx) => ({ ...item, rank: idx + 1 }));
}

/** 获取跟进记录列表 */
export function getMockFollowupList(query: CrmFollowupQuery): { rows: CrmFollowupRecord[]; total: number } {
  let filtered = [...allFollowupRecords];

  if (query.keyword) {
    const keyword = query.keyword.toLowerCase();
    filtered = filtered.filter(
      f => f.customerName.toLowerCase().includes(keyword) || f.followContent.toLowerCase().includes(keyword)
    );
  }

  if (query.customerId) {
    filtered = filtered.filter(f => f.customerId === query.customerId);
  }

  if (query.followMethod) {
    filtered = filtered.filter(f => f.followMethod === query.followMethod);
  }

  if (query.followBy) {
    filtered = filtered.filter(f => f.followBy === query.followBy);
  }

  const total = filtered.length;
  const startIndex = (query.pageNo - 1) * query.pageSize;
  const rows = filtered.slice(startIndex, startIndex + query.pageSize);

  return { rows, total };
}

/** 获取线索列表 */
export function getMockLeadList(query: CrmLeadQuery): { rows: CrmLead[]; total: number } {
  let filtered = [...allLeads];

  if (query.keyword) {
    const keyword = query.keyword.toLowerCase();
    filtered = filtered.filter(
      l =>
        l.leadName.toLowerCase().includes(keyword) ||
        l.contactName.toLowerCase().includes(keyword) ||
        l.contactPhone.includes(keyword)
    );
  }

  if (query.status) {
    filtered = filtered.filter(l => l.status === query.status);
  }

  if (query.intentionLevel) {
    filtered = filtered.filter(l => l.intentionLevel === query.intentionLevel);
  }

  if (query.ownerId) {
    filtered = filtered.filter(l => l.ownerId === query.ownerId);
  }

  const total = filtered.length;
  const startIndex = (query.pageNo - 1) * query.pageSize;
  const rows = filtered.slice(startIndex, startIndex + query.pageSize);

  return { rows, total };
}

/** 获取商机列表 */
export function getMockOpportunityList(query: CrmOpportunityQuery): { rows: CrmOpportunity[]; total: number } {
  let filtered = [...allOpportunities];

  if (query.keyword) {
    const keyword = query.keyword.toLowerCase();
    filtered = filtered.filter(
      o => o.opportunityName.toLowerCase().includes(keyword) || o.customerName.toLowerCase().includes(keyword)
    );
  }

  if (query.stage) {
    filtered = filtered.filter(o => o.stage === query.stage);
  }

  if (query.customerId) {
    filtered = filtered.filter(o => o.customerId === query.customerId);
  }

  if (query.ownerId) {
    filtered = filtered.filter(o => o.ownerId === query.ownerId);
  }

  const total = filtered.length;
  const startIndex = (query.pageNo - 1) * query.pageSize;
  const rows = filtered.slice(startIndex, startIndex + query.pageSize);

  return { rows, total };
}
