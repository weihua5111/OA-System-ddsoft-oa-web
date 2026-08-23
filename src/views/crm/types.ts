/**
 * CRM模块 - 类型定义
 * @author chenweihua
 * @date 2026-04-22
 */

// ==================== 客户相关类型 ====================

/** 客户状态 */
export type CrmCustomerStatus = 'potential' | 'developing' | 'active' | 'inactive' | 'churned';

/** 客户等级（1-5级） */
export type CrmCustomerLevel = '1' | '2' | '3' | '4' | '5';

/** 客户类型 */
export type CrmCustomerType = 'enterprise' | 'individual' | 'government' | 'other';

/** 企业性质 */
export type CrmEnterpriseNature = 'private' | 'state_owned' | 'foreign' | 'joint_venture' | 'collective' | 'other';

/** 员工规模 */
export type CrmEmployeeScale = '1-50' | '51-100' | '101-500' | '501-1000' | '1001-5000' | '5000+';

/** 营收规模 */
export type CrmRevenueRange = '0-100万' | '100-500万' | '500-1000万' | '1000-5000万' | '5000万以上';

/** 客户来源 */
export type CrmCustomerSource = 'online_ad' | 'website' | 'referral' | 'exhibition' | 'field_marketing' | 'partner' | 'other';

/** 客户归属公海/私海 */
export type CrmCustomerPool = 'private' | 'public';

/** 公海状态（作为独立字段，用于公海池管理等场景） */
export type CrmPublicPoolStatus = 'in_public' | 'in_private' | 'not_in_pool';

/** 企业规模（微型/小型/中型/中大型/大型/超大型） */
export type CrmScale = 'micro' | 'small' | 'medium' | 'medium_large' | 'large' | 'super_large';

/** 客户性别 */
export type CrmGender = 'male' | 'female' | 'unknown';

/** 客户信息 */
export interface CrmCustomer {
  // ========== 一、核心基础字段（必填） ==========
  id: string;
  customerNo?: string;                    // 客户编号
  customerName: string;                   // 客户名称
  customerType: CrmCustomerType;           // 客户类型
  contactName: string;                    // 联系人姓名
  contactPhone: string;                   // 联系电话
  contactEmail?: string;                  // 电子邮箱
  industry?: string;                      // 所属行业
  industryDetail?: string;                // 行业细分
  customerLevel: CrmCustomerLevel;        // 客户等级
  source?: CrmCustomerSource;             // 客户来源
  customerStatus: CrmCustomerStatus;       // 跟进状态
  ownerId?: string;                       // 负责员工ID
  ownerName?: string;                     // 负责员工
  teamId?: string;                        // 团队ID
  teamName?: string;                      // 所属团队

  // ========== 二、详细信息字段（常用） ==========
  gender?: CrmGender;                     // 性别
  birthday?: string;                      // 生日
  region?: string;                        // 地区（省）
  city?: string;                          // 城市（市）
  district?: string;                      // 区县（区）
  address?: string;                       // 详细地址
  position?: string;                       // 职务/职位
  landlinePhone?: string;                 // 固定电话
  wechat?: string;                        // 微信
  qq?: string;                            // QQ
  otherSocialAccount?: string;             // 其他社交账号
  remark?: string;                        // 备注

  // ========== 三、业务相关字段（CRM常用） ==========
  firstContactTime?: string;               // 首次接触时间
  lastFollowTime?: string;                // 最近跟进时间
  nextFollowTime?: string;                // 下次跟进时间
  followCount: number;                     // 跟进次数
  expectedAmount?: number;                // 预计成交金额
  dealCount: number;                      // 成交次数
  totalDealAmount: number;                // 成交总金额
  receivedAmount?: number;                // 已回款金额
  dealStatus?: 'pending' | 'negotiating' | 'signed' | 'completed' | 'cancelled';  // 成交状态
  tags?: string[];                        // 客户标签
  pool?: CrmCustomerPool;                 // 所属公海/私海
  publicPoolStatus?: CrmPublicPoolStatus; // 公海状态
  scale?: CrmScale;                       // 企业规模（微型/小型/中型/中大型/大型/超大型）
  annualRevenue?: number;                 // 年营收
  employeeScale?: CrmEmployeeScale;       // 员工规模

  // 发票信息
  invoiceTitle?: string;                  // 发票抬头
  taxNumber?: string;                     // 税号
  bankName?: string;                      // 开户行
  bankAccount?: string;                   // 银行账号

  // ========== 四、企业客户专用字段 ==========
  creditCode?: string;                    // 统一社会信用代码
  legalPerson?: string;                   // 法人
  registeredAddress?: string;             // 注册地址
  businessAddress?: string;              // 经营地址
  registeredCapital?: string;             // 注册资本
  establishmentDate?: string;           // 成立日期
  enterpriseNature?: CrmEnterpriseNature; // 企业性质
  website?: string;                      // 官网
  businessScope?: string;                // 经营范围
  products?: string[];                    // 合作意向产品/服务

  // ========== 系统字段 ==========
  createTime: string;
  updateTime: string;
}

/** 客户跟进销售信息 */
export interface CrmCustomerSalesFollow {
  ownerId: string;
  ownerName: string;
  teamId: string;
  teamName: string;
  followStatus: CrmFollowStatus;
  followCount: number;
  lastFollowTime?: string;
  nextFollowTime?: string;
}

/** 客户详情（含联系人列表） */
export interface CrmCustomerFull extends CrmCustomer {
  contactList: CrmContact[];
  followupList: CrmFollowupRecord[];
  contractList: CrmContract[];
  salesFollow: CrmCustomerSalesFollow;
}

/** 客户查询参数 */
export interface CrmCustomerQuery {
  pageNo: number;
  pageSize: number;
  keyword?: string;
  customerStatus?: CrmCustomerStatus;
  customerLevel?: CrmCustomerLevel;
  industry?: string;
  ownerId?: string;
  teamId?: string;
  publicPoolStatus?: CrmPublicPoolStatus;
  scale?: CrmScale;
}

/** 公海池客户 */
export interface CrmPublicPoolCustomer {
  id: string;
  customerName: string;
  contactName: string;
  contactPhone: string;
  industry: string;
  city: string;
  lastFollowTime: string;
  followCount: number;
  source: string;
  intoPoolTime: string;
  daysInPool: number;
}

// ==================== 联系人相关类型 ====================

/** 联系人状态 */
export type CrmContactStatus = 'active' | 'resigned' | 'transferred';

/** 决策影响力 */
export type CrmDecisionInfluence = 'high' | 'medium' | 'low';

/** 联系人信息 */
export interface CrmContact {
  id: string;
  customerId: string;
  customerName?: string;
  name: string;
  gender: 'male' | 'female' | 'unknown';
  department: string;
  position: string;
  mobile: string;
  landline?: string;
  companyEmail: string;
  personalEmail?: string;
  wechat?: string;
  qq?: string;
  birthday?: string;
  decisionInfluence: CrmDecisionInfluence;
  communicationHabit?: string;
  interestPreference?: string[];
  taboo?: string;
  isDefault: boolean;
  contactStatus: CrmContactStatus;
  remark?: string;
  createTime: string;
  updateTime: string;
}

/** 联系人查询参数 */
export interface CrmContactQuery {
  pageNo: number;
  pageSize: number;
  keyword?: string;
  customerId?: string;
  contactStatus?: CrmContactStatus;
}

// ==================== 跟进记录相关类型 ====================

/** 跟进状态 */
export type CrmFollowStatus = 'pending' | 'in_progress' | 'completed' | 'cancelled';

/** 跟进记录 */
export interface CrmFollowupRecord {
  id: string;
  customerId: string;
  customerName: string;
  followTime: string;
  followMethod: 'phone' | 'visit' | 'email' | 'wechat' | 'meeting' | 'exhibition' | 'other';
  followContent: string;
  nextFollowTime?: string;
  nextFollowPurpose?: string;
  followBy: string;
  followByName: string;
  followStatus: CrmFollowStatus;
  attachments?: string[];
  createTime: string;
}

/** 跟进记录查询参数 */
export interface CrmFollowupQuery {
  pageNo: number;
  pageSize: number;
  keyword?: string;
  customerId?: string;
  followMethod?: string;
  followBy?: string;
  startDate?: string;
  endDate?: string;
}

// ==================== 线索相关类型 ====================

/** 线索状态 */
export type CrmLeadStatus = 'new' | 'contacted' | 'qualified' | 'converted' | 'lost';

/** 线索信息 */
export interface CrmLead {
  id: string;
  leadName: string;
  contactName: string;
  contactPhone: string;
  contactEmail: string;
  company: string;
  position: string;
  industry: string;
  source: string;
  status: CrmLeadStatus;
  intentionLevel: 'A' | 'B' | 'C' | 'D';
  estimatedAmount: number;
  ownerId: string;
  ownerName: string;
  nextFollowTime?: string;
  lastFollowTime?: string;
  followCount: number;
  convertedCustomerId?: string;
  convertedTime?: string;
  remark?: string;
  createTime: string;
  updateTime: string;
}

/** 线索查询参数 */
export interface CrmLeadQuery {
  pageNo: number;
  pageSize: number;
  keyword?: string;
  status?: CrmLeadStatus;
  intentionLevel?: string;
  ownerId?: string;
}

// ==================== 商机相关类型 ====================

/** 商机阶段 */
export type CrmOpportunityStage = 'potential' | 'qualified' | 'solution' | 'proposal' | 'negotiation' | 'contracting' | 'won' | 'lost';

/** 商机信息 */
export interface CrmOpportunity {
  id: string;
  opportunityName: string;
  customerId: string;
  customerName: string;
  contactId: string;
  contactName: string;
  stage: CrmOpportunityStage;
  estimatedAmount: number;
  probability: number;
  expectedCloseDate: string;
  actualCloseDate?: string;
  winReason?: string;
  lossReason?: string;
  ownerId: string;
  ownerName: string;
  productLines: string[];
  competitor?: string;
  remark?: string;
  createTime: string;
  updateTime: string;
}

/** 商机查询参数 */
export interface CrmOpportunityQuery {
  pageNo: number;
  pageSize: number;
  keyword?: string;
  stage?: CrmOpportunityStage;
  customerId?: string;
  ownerId?: string;
}

// ==================== 订单相关类型 ====================

/** 订单状态 */
export type CrmOrderStatus = 'pending' | 'confirmed' | 'processing' | 'shipped' | 'delivered' | 'completed' | 'cancelled';

/** 订单信息 */
export interface CrmOrder {
  id: string;
  orderNo: string;
  customerId: string;
  customerName: string;
  contractId?: string;
  orderAmount: number;
  paidAmount: number;
  status: CrmOrderStatus;
  orderDate: string;
  deliveryDate?: string;
  deliveryAddress: string;
  contactName: string;
  contactPhone: string;
  items: CrmOrderItem[];
  remark?: string;
  createTime: string;
  updateTime: string;
}

/** 订单明细 */
export interface CrmOrderItem {
  id: string;
  productId: string;
  productName: string;
  productCode: string;
  quantity: number;
  unitPrice: number;
  totalPrice: number;
}

/** 订单查询参数 */
export interface CrmOrderQuery {
  pageNo: number;
  pageSize: number;
  keyword?: string;
  status?: CrmOrderStatus;
  customerId?: string;
  startDate?: string;
  endDate?: string;
}

// ==================== 项目相关类型 ====================

/** 项目状态 */
export type CrmProjectStatus = 'planning' | 'in_progress' | 'testing' | 'completed' | 'suspended' | 'cancelled';

/** 项目信息 */
export interface CrmProject {
  id: string;
  projectName: string;
  customerId: string;
  customerName: string;
  contractId?: string;
  projectType: string;
  status: CrmProjectStatus;
  startDate: string;
  endDate: string;
  actualEndDate?: string;
  projectManager: string;
  teamMembers: string[];
  progress: number;
  budget: number;
  cost: number;
  description?: string;
  milestones: CrmProjectMilestone[];
  createTime: string;
  updateTime: string;
}

/** 项目里程碑 */
export interface CrmProjectMilestone {
  id: string;
  milestoneName: string;
  plannedDate: string;
  actualDate?: string;
  status: 'pending' | 'in_progress' | 'completed';
  deliverable?: string;
}

/** 项目查询参数 */
export interface CrmProjectQuery {
  pageNo: number;
  pageSize: number;
  keyword?: string;
  status?: CrmProjectStatus;
  customerId?: string;
  ownerId?: string;
}

// ==================== 任务相关类型 ====================

/** 任务状态 */
export type CrmTaskStatus = 'pending' | 'in_progress' | 'completed' | 'cancelled' | 'overdue';

/** 任务优先级 */
export type CrmTaskPriority = 'low' | 'medium' | 'high' | 'urgent';

/** 任务信息 */
export interface CrmTask {
  id: string;
  taskTitle: string;
  taskType: string;
  customerId?: string;
  customerName?: string;
  relatedId?: string;
  relatedType?: string;
  status: CrmTaskStatus;
  priority: CrmTaskPriority;
  assigneeId: string;
  assigneeName: string;
  dueDate: string;
  completedDate?: string;
  description?: string;
  subTasks?: CrmSubTask[];
  createTime: string;
  updateTime: string;
}

/** 子任务 */
export interface CrmSubTask {
  id: string;
  title: string;
  completed: boolean;
  assigneeId?: string;
  dueDate?: string;
}

/** 任务查询参数 */
export interface CrmTaskQuery {
  pageNo: number;
  pageSize: number;
  keyword?: string;
  status?: CrmTaskStatus;
  priority?: CrmTaskPriority;
  assigneeId?: string;
  customerId?: string;
}

// ==================== 合同相关类型 ====================

/** 合同状态 */
export type CrmContractStatus = 'not_effective' | 'effective' | 'expired' | 'terminated' | 'dissolved';

/** 回款周期 */
export type CrmPaymentCycle = 'immediate' | 'days_7' | 'days_30' | 'days_60' | 'days_90' | 'other';

/** 合同信息 */
export interface CrmContract {
  id: string;
  customerId: string;
  customerName: string;
  contractNo: string;
  contractName: string;
  contractAmount: number;
  signedDate: string;
  expireDate: string;
  contractStatus: CrmContractStatus;
  receivedAmount: number;
  unreceivedAmount: number;
  overdueAmount: number;
  paymentCycle: CrmPaymentCycle;
  paymentMethods: string[];
  paymentPlans: CrmPaymentPlan[];
  collectionRecords: CrmCollectionRecord[];
  invoiceRecords: CrmInvoiceRecord[];
  contractFile?: string;
  remark?: string;
  createTime: string;
  createBy: string;
  updateTime: string;
  updateBy: string;
}

/** 回款计划 */
export interface CrmPaymentPlan {
  id: string;
  contractId: string;
  planAmount: number;
  planDate: string;
  actualAmount: number;
  actualDate: string;
  status: 'pending' | 'partial' | 'completed' | 'overdue';
  remark: string;
}

/** 合同查询参数 */
export interface CrmContractQuery {
  pageNo: number;
  pageSize: number;
  keyword?: string;
  contractStatus?: CrmContractStatus;
  customerId?: string;
  signedDateStart?: string;
  signedDateEnd?: string;
}

// ==================== 工单相关类型 ====================

/** 工单状态 */
export type CrmWorkOrderStatus = 'pending' | 'assigned' | 'processing' | 'resolved' | 'closed' | 'rejected';

/** 工单优先级 */
export type CrmWorkOrderPriority = 'low' | 'medium' | 'high' | 'urgent';

/** 工单信息 */
export interface CrmWorkOrder {
  id: string;
  workOrderNo: string;
  title: string;
  customerId: string;
  customerName: string;
  contactName: string;
  contactPhone: string;
  category: string;
  priority: CrmWorkOrderPriority;
  status: CrmWorkOrderStatus;
  assigneeId?: string;
  assigneeName?: string;
  content: string;
  attachments?: string[];
  solution?: string;
  resolveTime?: string;
  satisfaction?: number;
  remark?: string;
  createTime: string;
  updateTime: string;
}

/** 工单查询参数 */
export interface CrmWorkOrderQuery {
  pageNo: number;
  pageSize: number;
  keyword?: string;
  status?: CrmWorkOrderStatus;
  priority?: CrmWorkOrderPriority;
  customerId?: string;
  assigneeId?: string;
}

// ==================== 营销相关类型 ====================

/** 营销活动状态 */
export type CrmMarketingStatus = 'planning' | 'ongoing' | 'completed' | 'cancelled';

/** 营销活动信息 */
export interface CrmMarketing {
  id: string;
  campaignName: string;
  campaignType: string;
  status: CrmMarketingStatus;
  startDate: string;
  endDate: string;
  budget: number;
  actualCost: number;
  targetCount: number;
  reachCount: number;
  responseCount: number;
  conversionCount: number;
  conversionRate: number;
  channels: string[];
  description?: string;
  createTime: string;
  updateTime: string;
}

/** 营销查询参数 */
export interface CrmMarketingQuery {
  pageNo: number;
  pageSize: number;
  keyword?: string;
  status?: CrmMarketingStatus;
  campaignType?: string;
}

// ==================== 采购相关类型 ====================

/** 采购状态 */
export type CrmPurchaseStatus = 'pending' | 'submitted' | 'approved' | 'purchasing' | 'received' | 'completed' | 'cancelled';

/** 采购信息 */
export interface CrmPurchase {
  id: string;
  purchaseNo: string;
  supplierId: string;
  supplierName: string;
  contactName: string;
  contactPhone: string;
  totalAmount: number;
  paidAmount: number;
  status: CrmPurchaseStatus;
  purchaseDate: string;
  expectedDate: string;
  actualDate?: string;
  warehouseId?: string;
  warehouseName?: string;
  items: CrmPurchaseItem[];
  remark?: string;
  createTime: string;
  updateTime: string;
}

/** 采购明细 */
export interface CrmPurchaseItem {
  id: string;
  productId: string;
  productName: string;
  quantity: number;
  unitPrice: number;
  totalPrice: number;
}

/** 采购查询参数 */
export interface CrmPurchaseQuery {
  pageNo: number;
  pageSize: number;
  keyword?: string;
  status?: CrmPurchaseStatus;
  supplierId?: string;
  startDate?: string;
  endDate?: string;
}

// ==================== 服务相关类型 ====================

/** 客户服务状态 */
export type CrmServiceStatus = 'pending' | 'processing' | 'completed' | 'evaluated';

/** 客户服务信息 */
export interface CrmService {
  id: string;
  serviceNo: string;
  customerId: string;
  customerName: string;
  serviceType: string;
  status: CrmServiceStatus;
  serviceContent: string;
  serviceResult?: string;
  serviceStaff: string;
  serviceDate: string;
  duration?: number;
  satisfaction?: number;
  remark?: string;
  createTime: string;
  updateTime: string;
}

/** 服务查询参数 */
export interface CrmServiceQuery {
  pageNo: number;
  pageSize: number;
  keyword?: string;
  status?: CrmServiceStatus;
  customerId?: string;
  serviceType?: string;
}

// ==================== 高级分析相关类型 ====================

/** 销售预测 */
export interface CrmSalesForecast {
  month: string;
  predictedAmount: number;
  predictedCount: number;
  confidence: number;
}

/** RFM分析结果 */
export interface CrmRFMResult {
  customerId: string;
  customerName: string;
  rScore: number;
  fScore: number;
  mScore: number;
  rfmLevel: '重要价值' | '重要发展' | '重要保持' | '重要挽留' | '一般价值' | '一般发展' | '一般保持' | '一般挽留';
  totalScore: number;
}

/** 漏斗诊断 */
export interface CrmFunnelDiagnosis {
  stage: string;
  stageName: string;
  count: number;
  conversionRate: number;
  avgDays: number;
  lossRate: number;
}

// ==================== 仪表盘相关类型 ====================

/** 仪表盘统计 */
export interface CrmDashboardStats {
  totalCustomers: number;
  newCustomersThisMonth: number;
  activeCustomers: number;
  totalRevenue: number;
  revenueThisMonth: number;
  pendingAmount: number;
  overdueAmount: number;
  pendingContracts: number;
  pendingFollowups: number;
  wonOpportunities: number;
  lostOpportunities: number;
  conversionRate: number;
  /** 本月跟进次数 */
  followupsThisMonth: number;
  /** 本月新增跟进次数 */
  newFollowupsThisMonth: number;
  /** 跟进总次数 */
  totalFollowups: number;
  /** 环比增长率 */
  followupChainGrowth: number;
  /** 同比增长率 */
  followupYearGrowth: number;
  /** 本月商机数 */
  newOpportunities: number;
  /** 商机环比增长 */
  opportunityGrowth: number;
  /** 活跃占比 */
  activeRate: number;
  /** 本月签约数 */
  contractsThisMonth: number;
  /** 签约金额 */
  contractAmount: number;
  /** 流失客户数 */
  churnedCustomers: number;
  /** 流失率 */
  churnRate: number;
  /** 合同总数 */
  totalContracts: number;
  /** 本月新增合同数 */
  newContractsThisMonth: number;
  /** 合同总金额 */
  totalContractAmount: number;
  /** 合同金额环比增长 */
  contractAmountGrowth: number;
  /** 已回款金额 */
  collectedAmount: number;
  /** 回款率 */
  collectionRate: number;
}

/** 销售漏斗 */
export interface CrmSalesFunnel {
  stage: string;
  stageName: string;
  count: number;
  amount: number;
  conversionRate: number;
}

/** 销售排行 */
export interface CrmSalesRanking {
  rank: number;
  ownerId: string;
  ownerName: string;
  teamName: string;
  dealCount: number;
  dealAmount: number;
  newCustomers: number;
  followupCount: number;
}

// ==================== 常量映射 ====================

/** 客户状态颜色 */
export const CrmCustomerStatusColors: Record<CrmCustomerStatus, string> = {
  potential: '#94a3b8',
  developing: '#3b82f6',
  active: '#22c55e',
  inactive: '#f59e0b',
  churned: '#ef4444'
};

/** 客户状态标签 */
export const CrmCustomerStatusLabels: Record<CrmCustomerStatus, string> = {
  potential: '潜在客户',
  developing: '开发中',
  active: '活跃客户',
  inactive: '不活跃',
  churned: '已流失'
};

/** 客户等级颜色 */
export const CrmCustomerLevelColors: Record<CrmCustomerLevel, string> = {
  '1': '#ef4444',
  '2': '#f97316',
  '3': '#f59e0b',
  '4': '#3b82f6',
  '5': '#94a3b8'
};

/** 客户等级标签 */
export const CrmCustomerLevelLabels: Record<CrmCustomerLevel, string> = {
  '1': '1级(重要客户)',
  '2': '2级(优质客户)',
  '3': '3级(普通客户)',
  '4': '4级(低价值客户)',
  '5': '5级(潜在客户)'
};

/** 客户状态选项 */
export const CrmCustomerStatusOptions = [
  { label: '潜在客户', value: 'potential' },
  { label: '开发中', value: 'developing' },
  { label: '活跃客户', value: 'active' },
  { label: '不活跃', value: 'inactive' },
  { label: '已流失', value: 'churned' }
];

/** 客户等级选项 */
export const CrmCustomerLevelOptions = [
  { label: '1级(重要客户)', value: '1' },
  { label: '2级(优质客户)', value: '2' },
  { label: '3级(普通客户)', value: '3' },
  { label: '4级(低价值客户)', value: '4' },
  { label: '5级(潜在客户)', value: '5' }
];

/** 行业选项 */
export const CrmIndustryOptions = [
  { label: '信息技术', value: '信息技术' },
  { label: '制造业', value: '制造业' },
  { label: '金融', value: '金融' },
  { label: '医疗健康', value: '医疗健康' },
  { label: '教育培训', value: '教育培训' },
  { label: '房地产', value: '房地产' },
  { label: '批发零售', value: '批发零售' },
  { label: '物流运输', value: '物流运输' },
  { label: '能源化工', value: '能源化工' },
  { label: '建筑工程', value: '建筑工程' },
  { label: '餐饮酒店', value: '餐饮酒店' },
  { label: '其他', value: '其他' }
];

/** 客户来源选项 */
export const CrmCustomerSourceOptions = [
  { label: '线上广告', value: 'online_ad' },
  { label: '官网', value: 'website' },
  { label: '转介绍', value: 'referral' },
  { label: '展会', value: 'exhibition' },
  { label: '地推', value: 'field_marketing' },
  { label: '合作伙伴', value: 'partner' },
  { label: '其他', value: 'other' }
];

/** 客户来源标签 */
export const CrmCustomerSourceLabels: Record<CrmCustomerSource, string> = {
  online_ad: '线上广告',
  website: '官网',
  referral: '转介绍',
  exhibition: '展会',
  field_marketing: '地推',
  partner: '合作伙伴',
  other: '其他'
};

/** 客户类型选项 */
export const CrmCustomerTypeOptions = [
  { label: '企业客户', value: 'enterprise' },
  { label: '个人客户', value: 'individual' },
  { label: '渠道商', value: 'channel' },
  { label: '合作伙伴', value: 'partner' }
];

/** 员工规模选项 */
export const CrmEmployeeScaleOptions = [
  { label: '1-50人', value: '1-50' },
  { label: '51-100人', value: '51-100' },
  { label: '101-500人', value: '101-500' },
  { label: '501-1000人', value: '501-1000' },
  { label: '1001-5000人', value: '1001-5000' },
  { label: '5000人以上', value: '5000+' }
];

/** 营收规模选项 */
export const CrmRevenueRangeOptions = [
  { label: '100万以下', value: '0-100万' },
  { label: '100-500万', value: '100-500万' },
  { label: '500-1000万', value: '500-1000万' },
  { label: '1000-5000万', value: '1000-5000万' },
  { label: '5000万以上', value: '5000万以上' }
];

/** 企业性质选项 */
export const CrmEnterpriseNatureOptions = [
  { label: '国有企业', value: 'state_owned' },
  { label: '民营企业', value: 'private' },
  { label: '外资企业', value: 'foreign' },
  { label: '合资企业', value: 'joint_venture' },
  { label: '集体企业', value: 'collective' },
  { label: '其他', value: 'other' }
];

/** 公海/私海选项 */
export const CrmCustomerPoolOptions = [
  { label: '私海', value: 'private' },
  { label: '公海', value: 'public' }
];

/** 公海状态选项 */
export const CrmPublicPoolStatusOptions = [
  { label: '在公海', value: 'in_public' },
  { label: '在私海', value: 'in_private' },
  { label: '未入池', value: 'not_in_pool' }
];

/** 企业规模选项 */
export const CrmScaleOptions = [
  { label: '微型', value: 'micro' },
  { label: '小型', value: 'small' },
  { label: '中型', value: 'medium' },
  { label: '中大型', value: 'medium_large' },
  { label: '大型', value: 'large' },
  { label: '超大型', value: 'super_large' }
];

/** 企业规模标签 */
export const CrmScaleLabels: Record<CrmScale, string> = {
  micro: '微型',
  small: '小型',
  medium: '中型',
  medium_large: '中大型',
  large: '大型',
  super_large: '超大型'
};

/** 公海状态标签 */
export const CrmPublicPoolStatusLabels: Record<CrmPublicPoolStatus, string> = {
  in_public: '在公海',
  in_private: '在私海',
  not_in_pool: '未入池'
};

/** 公海状态颜色 */
export const CrmPublicPoolStatusColors: Record<CrmPublicPoolStatus, string> = {
  in_public: '#ef4444',
  in_private: '#22c55e',
  not_in_pool: '#94a3b8'
};

/** 成交状态选项 */
export const CrmDealStatusOptions = [
  { label: '待跟进', value: 'pending' },
  { label: '洽谈中', value: 'negotiating' },
  { label: '已签约', value: 'signed' },
  { label: '已完成', value: 'completed' },
  { label: '已取消', value: 'cancelled' }
];

/** 性别选项 */
export const CrmGenderOptions = [
  { label: '男', value: 'male' },
  { label: '女', value: 'female' },
  { label: '未知', value: 'unknown' }
];

/** 客户标签选项 */
export const CrmCustomerTagOptions = [
  { label: '高价值客户', value: '高价值' },
  { label: '敏感客户', value: '敏感' },
  { label: '重点维护', value: '重点维护' },
  { label: '战略客户', value: '战略' },
  { label: '新客户', value: '新客户' },
  { label: '长期客户', value: '长期' },
  { label: 'VIP客户', value: 'VIP' }
];

/** 跟进方式选项 */
export const CrmFollowupMethodOptions = [
  { label: '电话', value: 'phone' },
  { label: '拜访', value: 'visit' },
  { label: '邮件', value: 'email' },
  { label: '微信', value: 'wechat' },
  { label: '视频会议', value: 'meeting' },
  { label: '展会', value: 'exhibition' },
  { label: '其他', value: 'other' }
];

/** 商机阶段颜色 */
export const CrmOpportunityStageColors: Record<CrmOpportunityStage, string> = {
  potential: '#94a3b8',
  qualified: '#3b82f6',
  solution: '#8b5cf6',
  proposal: '#f59e0b',
  negotiation: '#f97316',
  contracting: '#22c55e',
  won: '#10b981',
  lost: '#ef4444'
};

/** 商机阶段标签 */
export const CrmOpportunityStageLabels: Record<CrmOpportunityStage, string> = {
  potential: '潜在需求',
  qualified: '需求确认',
  solution: '方案制定',
  proposal: '方案提交',
  negotiation: '商务谈判',
  contracting: '合同签订',
  won: '已成交',
  lost: '已流失'
};

/** 商机阶段选项 */
export const CrmOpportunityStageOptions = [
  { label: '潜在需求', value: 'potential' },
  { label: '需求确认', value: 'qualified' },
  { label: '方案制定', value: 'solution' },
  { label: '方案提交', value: 'proposal' },
  { label: '商务谈判', value: 'negotiation' },
  { label: '合同签订', value: 'contracting' },
  { label: '已成交', value: 'won' },
  { label: '已流失', value: 'lost' }
];

/** 联系人状态选项 */
export const CrmContactStatusOptions = [
  { label: '在职', value: 'active' },
  { label: '已离职', value: 'resigned' },
  { label: '已调岗', value: 'transferred' }
];

/** 决策影响力选项 */
export const CrmDecisionInfluenceOptions = [
  { label: '高', value: 'high' },
  { label: '中', value: 'medium' },
  { label: '低', value: 'low' }
];

/** 合同状态颜色 */
export const CrmContractStatusColors: Record<CrmContractStatus, string> = {
  not_effective: '#94a3b8',
  effective: '#22c55e',
  expired: '#ef4444',
  terminated: '#f59e0b',
  dissolved: '#6b7280'
};

/** 合同状态标签 */
export const CrmContractStatusLabels: Record<CrmContractStatus, string> = {
  not_effective: '未生效',
  effective: '生效中',
  expired: '已过期',
  terminated: '已终止',
  dissolved: '已解除'
};

/** 合同状态选项 */
export const CrmContractStatusOptions = [
  { label: '未生效', value: 'not_effective' },
  { label: '生效中', value: 'effective' },
  { label: '已过期', value: 'expired' },
  { label: '已终止', value: 'terminated' },
  { label: '已解除', value: 'dissolved' }
];

/** 销售负责人选项 */
export const CrmSalesOwnerOptions = [
  { label: '张三', value: 'owner_001' },
  { label: '李四', value: 'owner_002' },
  { label: '王五', value: 'owner_003' },
  { label: '赵六', value: 'owner_004' },
  { label: '孙七', value: 'owner_005' },
  { label: '周八', value: 'owner_006' }
];

/** 线索状态颜色 */
export const CrmLeadStatusColors: Record<CrmLeadStatus, string> = {
  new: '#3b82f6',
  contacted: '#f59e0b',
  qualified: '#22c55e',
  converted: '#10b981',
  lost: '#ef4444'
};

/** 线索状态标签 */
export const CrmLeadStatusLabels: Record<CrmLeadStatus, string> = {
  new: '新线索',
  contacted: '已联系',
  qualified: '已合格',
  converted: '已转化',
  lost: '已流失'
};

/** 线索状态选项 */
export const CrmLeadStatusOptions = [
  { label: '新线索', value: 'new' },
  { label: '已联系', value: 'contacted' },
  { label: '已合格', value: 'qualified' },
  { label: '已转化', value: 'converted' },
  { label: '已流失', value: 'lost' }
];

/** 跟进状态颜色 */
export const CrmFollowStatusColors: Record<CrmFollowStatus, string> = {
  pending: '#f59e0b',
  in_progress: '#3b82f6',
  completed: '#22c55e',
  cancelled: '#94a3b8'
};

/** 跟进状态标签 */
export const CrmFollowStatusLabels: Record<CrmFollowStatus, string> = {
  pending: '待跟进',
  in_progress: '跟进中',
  completed: '已完成',
  cancelled: '已取消'
};

/** 任务状态颜色 */
export const CrmTaskStatusColors: Record<CrmTaskStatus, string> = {
  pending: '#f59e0b',
  in_progress: '#3b82f6',
  completed: '#22c55e',
  cancelled: '#94a3b8',
  overdue: '#ef4444'
};

/** 任务优先级颜色 */
export const CrmTaskPriorityColors: Record<CrmTaskPriority, string> = {
  low: '#94a3b8',
  medium: '#3b82f6',
  high: '#f59e0b',
  urgent: '#ef4444'
};
