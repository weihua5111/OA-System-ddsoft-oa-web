/**
 * 合作伙伴管理模块 —— 静态 Mock 数据
 *
 * 接后端前的临时数据层：所有页面从这里取数，后续替换为 service/api 调用即可，
 * 页面组件不需要改。类型定义与规划文档中的字段一一对应。
 */

// ==================== MDM 伙伴主数据 ====================

export type PartnerRole = 'supplier' | 'dealer' | 'agent' | 'isv' | 'service_provider' | 'outsourcer';
export type PartnerLevel = 'strategic' | 'preferred' | 'qualified' | 'observe' | 'eliminated';
export type PartnerStatus = 'active' | 'pending' | 'frozen' | 'eliminated';

export interface PartnerContact {
  id: string;
  name: string;
  title: string;
  phone: string;
  email: string;
  isDefault: boolean;
}

export interface PartnerBankAccount {
  id: string;
  bankName: string;
  accountName: string;
  accountNo: string;
  isDefault: boolean;
}

export interface PartnerQualification {
  id: string;
  type: string;
  certNo: string;
  expireDate: string;
  status: 'valid' | 'expiring' | 'expired';
}

export interface Partner {
  id: string;
  code: string;
  name: string;
  creditCode: string;
  legalPerson: string;
  registerCapital: number; // 万元
  establishDate: string;
  industry: string;
  scale: string;
  province: string;
  city: string;
  district: string;
  address: string;
  website: string;
  taxNo: string;
  roles: PartnerRole[];
  level: PartnerLevel;
  status: PartnerStatus;
  tags: string[];
  ownerName: string;
  ownerDept: string;
  createdAt: string;
  contacts: PartnerContact[];
  bankAccounts: PartnerBankAccount[];
  qualifications: PartnerQualification[];
  // 交易汇总（mock）
  totalPurchase: number; // 累计采购额
  totalSales: number; // 累计销售额
  performance: number; // 绩效分 0-100
}

export const PARTNER_ROLE_LABEL: Record<PartnerRole, string> = {
  supplier: '供应商',
  dealer: '经销商',
  agent: '代理商',
  isv: 'ISV/集成商',
  service_provider: '服务商',
  outsourcer: '外协厂'
};

export const PARTNER_LEVEL_LABEL: Record<PartnerLevel, string> = {
  strategic: '战略',
  preferred: '优选',
  qualified: '合格',
  observe: '观察',
  eliminated: '淘汰'
};

export const PARTNER_STATUS_LABEL: Record<PartnerStatus, string> = {
  active: '合作中',
  pending: '待准入',
  frozen: '已冻结',
  eliminated: '已淘汰'
};

export const partners: Partner[] = [
  {
    id: '1',
    code: 'PART-20260115-001',
    name: '深圳市华芯精密制造有限公司',
    creditCode: '91440300MA5F8K2X1A',
    legalPerson: '张建国',
    registerCapital: 5000,
    establishDate: '2015-03-12',
    industry: '电子元器件制造',
    scale: '500-1000人',
    province: '广东省',
    city: '深圳市',
    district: '宝安区',
    address: '西乡街道宝源路168号华芯科技园A栋',
    website: 'www.huaxin-example.com',
    taxNo: '91440300MA5F8K2X1A',
    roles: ['supplier', 'outsourcer'],
    level: 'strategic',
    status: 'active',
    tags: ['战略供应商', 'ISO9001', '来料免检'],
    ownerName: '陈伟华',
    ownerDept: '采购部',
    createdAt: '2026-01-15 10:23:00',
    contacts: [
      {
        id: 'c1',
        name: '李明',
        title: '销售总监',
        phone: '13800138001',
        email: 'liming@huaxin-example.com',
        isDefault: true
      },
      {
        id: 'c2',
        name: '王芳',
        title: '客户经理',
        phone: '13800138002',
        email: 'wangfang@huaxin-example.com',
        isDefault: false
      }
    ],
    bankAccounts: [
      {
        id: 'b1',
        bankName: '招商银行深圳宝安支行',
        accountName: '深圳市华芯精密制造有限公司',
        accountNo: '7559 8888 1234 567',
        isDefault: true
      }
    ],
    qualifications: [
      { id: 'q1', type: '营业执照', certNo: '91440300MA5F8K2X1A', expireDate: '2035-03-11', status: 'valid' },
      { id: 'q2', type: 'ISO9001 质量体系', certNo: 'ISO-2024-88912', expireDate: '2027-06-30', status: 'valid' },
      { id: 'q3', type: '高新技术企业', certNo: 'GR202444001234', expireDate: '2026-12-31', status: 'expiring' }
    ],
    totalPurchase: 12580000,
    totalSales: 0,
    performance: 92
  },
  {
    id: '2',
    code: 'PART-20260120-002',
    name: '广州顺达物流运输有限公司',
    creditCode: '91440101MA5CJ4Y5B2',
    legalPerson: '刘志强',
    registerCapital: 1000,
    establishDate: '2018-07-22',
    industry: '物流运输',
    scale: '100-300人',
    province: '广东省',
    city: '广州市',
    district: '白云区',
    address: '太和镇物流园B区12栋',
    website: 'www.shunda56-example.com',
    taxNo: '91440101MA5CJ4Y5B2',
    roles: ['service_provider'],
    level: 'preferred',
    status: 'active',
    tags: ['物流服务商', '粤港专线'],
    ownerName: '李敏',
    ownerDept: '供应链部',
    createdAt: '2026-01-20 14:05:00',
    contacts: [
      {
        id: 'c1',
        name: '赵强',
        title: '运营经理',
        phone: '13900139001',
        email: 'zhaoqiang@shunda56-example.com',
        isDefault: true
      }
    ],
    bankAccounts: [
      {
        id: 'b1',
        bankName: '工商银行广州白云支行',
        accountName: '广州顺达物流运输有限公司',
        accountNo: '3602 0088 0910 0011',
        isDefault: true
      }
    ],
    qualifications: [
      {
        id: 'q1',
        type: '道路运输经营许可证',
        certNo: '粤交运管穗字4401112233',
        expireDate: '2027-03-15',
        status: 'valid'
      }
    ],
    totalPurchase: 2380000,
    totalSales: 0,
    performance: 85
  },
  {
    id: '3',
    code: 'PART-20260201-003',
    name: '北京宏图数码科技有限公司',
    creditCode: '91110108MA01C7D8X3',
    legalPerson: '王晓东',
    registerCapital: 2000,
    establishDate: '2016-11-08',
    industry: 'IT产品分销',
    scale: '300-500人',
    province: '北京市',
    city: '北京市',
    district: '海淀区',
    address: '中关村软件园2号楼3层',
    website: 'www.hongtu-it-example.com',
    taxNo: '91110108MA01C7D8X3',
    roles: ['dealer', 'agent'],
    level: 'preferred',
    status: 'active',
    tags: ['华北总代', '金牌经销商'],
    ownerName: '陈伟华',
    ownerDept: '销售部',
    createdAt: '2026-02-01 09:00:00',
    contacts: [
      {
        id: 'c1',
        name: '孙磊',
        title: '总经理',
        phone: '13700137001',
        email: 'sunlei@hongtu-it-example.com',
        isDefault: true
      },
      {
        id: 'c2',
        name: '周婷',
        title: '销售经理',
        phone: '13700137002',
        email: 'zhouting@hongtu-it-example.com',
        isDefault: false
      }
    ],
    bankAccounts: [
      {
        id: 'b1',
        bankName: '建设银行北京中关村支行',
        accountName: '北京宏图数码科技有限公司',
        accountNo: '1100 1088 1000 5678',
        isDefault: true
      }
    ],
    qualifications: [
      { id: 'q1', type: '营业执照', certNo: '91110108MA01C7D8X3', expireDate: '2036-11-07', status: 'valid' }
    ],
    totalPurchase: 0,
    totalSales: 28600000,
    performance: 88
  },
  {
    id: '4',
    code: 'PART-20260210-004',
    name: '上海联创系统集成有限公司',
    creditCode: '91310115MA1K9P45Y4',
    legalPerson: '陈海燕',
    registerCapital: 3000,
    establishDate: '2019-04-25',
    industry: '软件与系统集成',
    scale: '100-300人',
    province: '上海市',
    city: '上海市',
    district: '浦东新区',
    address: '张江高科技园区博云路2号608室',
    website: 'www.lianchuang-si-example.com',
    taxNo: '91310115MA1K9P45Y4',
    roles: ['isv', 'agent'],
    level: 'qualified',
    status: 'active',
    tags: ['认证ISV', '联合方案'],
    ownerName: '张明',
    ownerDept: '渠道部',
    createdAt: '2026-02-10 16:40:00',
    contacts: [
      {
        id: 'c1',
        name: '吴刚',
        title: '商务总监',
        phone: '13600136001',
        email: 'wugang@lianchuang-si-example.com',
        isDefault: true
      }
    ],
    bankAccounts: [
      {
        id: 'b1',
        bankName: '浦发银行上海张江支行',
        accountName: '上海联创系统集成有限公司',
        accountNo: '0764 2078 8010 0099',
        isDefault: true
      }
    ],
    qualifications: [
      { id: 'q1', type: 'CMMI3 认证', certNo: 'CMMI-3-2024-0567', expireDate: '2027-09-30', status: 'valid' }
    ],
    totalPurchase: 0,
    totalSales: 6800000,
    performance: 79
  },
  {
    id: '5',
    code: 'PART-20260301-005',
    name: '苏州恒力包装材料厂',
    creditCode: '91320500MA1X7ZQ6W5',
    legalPerson: '钱伟',
    registerCapital: 500,
    establishDate: '2020-09-15',
    industry: '包装材料',
    scale: '50-100人',
    province: '江苏省',
    city: '苏州市',
    district: '昆山市',
    address: '昆山开发区前进东路588号',
    website: '',
    taxNo: '91320500MA1X7ZQ6W5',
    roles: ['supplier'],
    level: 'observe',
    status: 'active',
    tags: ['包装材料', '小批试用'],
    ownerName: '陈伟华',
    ownerDept: '采购部',
    createdAt: '2026-03-01 11:20:00',
    contacts: [
      {
        id: 'c1',
        name: '钱伟',
        title: '厂长',
        phone: '13500135001',
        email: 'qianwei@hengli-pack-example.com',
        isDefault: true
      }
    ],
    bankAccounts: [
      {
        id: 'b1',
        bankName: '农业银行昆山支行',
        accountName: '苏州恒力包装材料厂',
        accountNo: '1051 2088 0010 2233',
        isDefault: true
      }
    ],
    qualifications: [
      { id: 'q1', type: '营业执照', certNo: '91320500MA1X7ZQ6W5', expireDate: '2030-09-14', status: 'valid' },
      { id: 'q2', type: '印刷经营许可证', certNo: '苏印证字3205001122', expireDate: '2026-11-30', status: 'expiring' }
    ],
    totalPurchase: 320000,
    totalSales: 0,
    performance: 68
  },
  {
    id: '6',
    code: 'PART-20260315-006',
    name: '成都天府经贸有限公司',
    creditCode: '91510100MA6C3RT7U6',
    legalPerson: '李婷',
    registerCapital: 1500,
    establishDate: '2017-05-30',
    industry: '商贸批发',
    scale: '100-300人',
    province: '四川省',
    city: '成都市',
    district: '武侯区',
    address: '武侯祠大街266号华达商城15F',
    website: '',
    taxNo: '91510100MA6C3RT7U6',
    roles: ['dealer'],
    level: 'qualified',
    status: 'pending',
    tags: ['西南经销商', '待授权'],
    ownerName: '张明',
    ownerDept: '渠道部',
    createdAt: '2026-03-15 10:00:00',
    contacts: [
      {
        id: 'c1',
        name: '李婷',
        title: '法人',
        phone: '13400134001',
        email: 'liting@tf-trade-example.com',
        isDefault: true
      }
    ],
    bankAccounts: [],
    qualifications: [
      { id: 'q1', type: '营业执照', certNo: '91510100MA6C3RT7U6', expireDate: '2037-05-29', status: 'valid' }
    ],
    totalPurchase: 0,
    totalSales: 0,
    performance: 0
  },
  {
    id: '7',
    code: 'PART-20260320-007',
    name: '东莞市精工表面处理有限公司',
    creditCode: '91441900MA5U8VW9V7',
    legalPerson: '黄志强',
    registerCapital: 800,
    establishDate: '2014-08-19',
    industry: '表面处理加工',
    scale: '200-500人',
    province: '广东省',
    city: '东莞市',
    district: '长安镇',
    address: '长安镇振安科技园C栋',
    website: '',
    taxNo: '91441900MA5U8VW9V7',
    roles: ['outsourcer'],
    level: 'eliminated',
    status: 'eliminated',
    tags: ['已淘汰', '质量事故'],
    ownerName: '陈伟华',
    ownerDept: '采购部',
    createdAt: '2026-03-20 15:30:00',
    contacts: [{ id: 'c1', name: '黄志强', title: '老板', phone: '13300133001', email: '', isDefault: true }],
    bankAccounts: [],
    qualifications: [],
    totalPurchase: 1500000,
    totalSales: 0,
    performance: 42
  },
  {
    id: '8',
    code: 'PART-20260401-008',
    name: '杭州云启软件技术有限公司',
    creditCode: '91330106MA27YXA8B8',
    legalPerson: '林志远',
    registerCapital: 1000,
    establishDate: '2021-02-10',
    industry: 'SaaS软件',
    scale: '50-100人',
    province: '浙江省',
    city: '杭州市',
    district: '西湖区',
    address: '文三路478号华星时代广场22F',
    website: 'www.yunqi-soft-example.com',
    taxNo: '91330106MA27YXA8B8',
    roles: ['supplier', 'isv'],
    level: 'qualified',
    status: 'active',
    tags: ['SaaS供应商', 'API对接'],
    ownerName: '陈伟华',
    ownerDept: '信息部',
    createdAt: '2026-04-01 09:15:00',
    contacts: [
      {
        id: 'c1',
        name: '郑楠',
        title: '客户成功经理',
        phone: '13200132001',
        email: 'zhengnan@yunqi-soft-example.com',
        isDefault: true
      }
    ],
    bankAccounts: [
      {
        id: 'b1',
        bankName: '杭州银行西湖支行',
        accountName: '杭州云启软件技术有限公司',
        accountNo: '3301 0188 0012 3456',
        isDefault: true
      }
    ],
    qualifications: [
      { id: 'q1', type: '软件企业认定', certNo: 'RQ-2024-3301-0889', expireDate: '2027-02-09', status: 'valid' }
    ],
    totalPurchase: 560000,
    totalSales: 0,
    performance: 82
  }
];

// ==================== 供应商准入申请 ====================

export type AdmissionStatus = 'pending' | 'reviewing' | 'approved' | 'rejected';

export interface SupplierAdmission {
  id: string;
  code: string;
  partnerName: string;
  category: string; // 供应品类
  expectedAmount: number; // 预估年采购额
  applicant: string;
  applyDate: string;
  status: AdmissionStatus;
  currentStep: string;
  reason?: string;
}

export const ADMISSION_STATUS_LABEL: Record<AdmissionStatus, string> = {
  pending: '待提交',
  reviewing: '审核中',
  approved: '已通过',
  rejected: '已拒绝'
};

export const admissions: SupplierAdmission[] = [
  {
    id: '1',
    code: 'SQ-2026-001',
    partnerName: '深圳市华芯精密制造有限公司',
    category: '电子元器件',
    expectedAmount: 8000000,
    applicant: '陈伟华',
    applyDate: '2026-01-10',
    status: 'approved',
    currentStep: '已入库'
  },
  {
    id: '2',
    code: 'SQ-2026-002',
    partnerName: '苏州恒力包装材料厂',
    category: '包装材料',
    expectedAmount: 300000,
    applicant: '陈伟华',
    applyDate: '2026-02-20',
    status: 'approved',
    currentStep: '小批试用'
  },
  {
    id: '3',
    code: 'SQ-2026-003',
    partnerName: '宁波甬兴五金制品有限公司',
    category: '五金结构件',
    expectedAmount: 1200000,
    applicant: '李明',
    applyDate: '2026-04-05',
    status: 'reviewing',
    currentStep: '资质审核中'
  },
  {
    id: '4',
    code: 'SQ-2026-004',
    partnerName: '佛山顺德家电配件厂',
    category: '塑胶配件',
    expectedAmount: 800000,
    applicant: '陈伟华',
    applyDate: '2026-04-12',
    status: 'pending',
    currentStep: '草稿'
  },
  {
    id: '5',
    code: 'SQ-2026-005',
    partnerName: '东莞市精工表面处理有限公司',
    category: '表面处理',
    expectedAmount: 2000000,
    applicant: '陈伟华',
    applyDate: '2025-11-08',
    status: 'rejected',
    currentStep: '质量体系审核未通过',
    reason: 'ISO 体系资料不全，现场审核发现 3 项不符合项'
  }
];

// ==================== 经销商授权 ====================

export type DealerLevel = 'general' | 'first' | 'second' | 'retail';

export interface DealerAuthorization {
  id: string;
  authNo: string;
  partnerName: string;
  level: DealerLevel;
  region: string;
  productLines: string[];
  startDate: string;
  endDate: string;
  creditLimit: number;
  status: 'active' | 'expiring' | 'expired' | 'revoked';
  annualTarget: number;
  achievedAmount: number;
}

export const DEALER_LEVEL_LABEL: Record<DealerLevel, string> = {
  general: '总代',
  first: '一级代理',
  second: '二级分销',
  retail: '零售终端'
};

export const dealerAuthorizations: DealerAuthorization[] = [
  {
    id: '1',
    authNo: 'AUTH-2026-001',
    partnerName: '北京宏图数码科技有限公司',
    level: 'general',
    region: '北京市/天津市/河北省',
    productLines: ['全系列产品'],
    startDate: '2026-01-01',
    endDate: '2026-12-31',
    creditLimit: 5000000,
    status: 'active',
    annualTarget: 30000000,
    achievedAmount: 18600000
  },
  {
    id: '2',
    authNo: 'AUTH-2026-002',
    partnerName: '成都天府经贸有限公司',
    level: 'first',
    region: '四川省/重庆市',
    productLines: ['A系列产品', 'B系列产品'],
    startDate: '2026-04-01',
    endDate: '2027-03-31',
    creditLimit: 1000000,
    status: 'active',
    annualTarget: 8000000,
    achievedAmount: 0
  },
  {
    id: '3',
    authNo: 'AUTH-2025-018',
    partnerName: '武汉中南科贸有限公司',
    level: 'first',
    region: '湖北省',
    productLines: ['A系列产品'],
    startDate: '2025-07-01',
    endDate: '2026-06-30',
    creditLimit: 2000000,
    status: 'expiring',
    annualTarget: 12000000,
    achievedAmount: 9800000
  },
  {
    id: '4',
    authNo: 'AUTH-2024-009',
    partnerName: '西安丝路电子有限公司',
    level: 'second',
    region: '陕西省',
    productLines: ['B系列产品'],
    startDate: '2024-06-01',
    endDate: '2026-05-31',
    creditLimit: 500000,
    status: 'expired',
    annualTarget: 3000000,
    achievedAmount: 2100000
  }
];

// ==================== 工作台统计 ====================

export interface DashboardStat {
  partnerTotal: number;
  supplierActive: number;
  dealerActive: number;
  pendingAdmission: number;
  expiringQualifications: number;
  expiringAuthorizations: number;
  monthPurchase: number;
  monthSales: number;
}

export const dashboardStat: DashboardStat = {
  partnerTotal: partners.length + 42,
  supplierActive: 28,
  dealerActive: 36,
  pendingAdmission: 3,
  expiringQualifications: 5,
  expiringAuthorizations: 2,
  monthPurchase: 1860000,
  monthSales: 4280000
};

export interface TodoItem {
  id: string;
  type: 'admission' | 'qualification' | 'authorization' | 'order' | 'settlement';
  title: string;
  partnerName: string;
  dueDate: string;
  priority: 'high' | 'medium' | 'low';
}

export const todoItems: TodoItem[] = [
  {
    id: '1',
    type: 'admission',
    title: '准入申请待资质审核',
    partnerName: '宁波甬兴五金制品有限公司',
    dueDate: '2026-04-18',
    priority: 'high'
  },
  {
    id: '2',
    type: 'qualification',
    title: '印刷经营许可证 15 天后到期',
    partnerName: '苏州恒力包装材料厂',
    dueDate: '2026-04-30',
    priority: 'high'
  },
  {
    id: '3',
    type: 'authorization',
    title: '经销商授权书即将到期',
    partnerName: '武汉中南科贸有限公司',
    dueDate: '2026-06-30',
    priority: 'medium'
  },
  {
    id: '4',
    type: 'qualification',
    title: '高新技术企业证书 20 天后到期',
    partnerName: '深圳市华芯精密制造有限公司',
    dueDate: '2026-12-31',
    priority: 'medium'
  },
  {
    id: '5',
    type: 'settlement',
    title: '3 月对账单待供应商确认',
    partnerName: '广州顺达物流运输有限公司',
    dueDate: '2026-04-15',
    priority: 'low'
  }
];
