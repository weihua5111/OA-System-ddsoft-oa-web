/**
 * 项目详情静态Mock数据
 * 用于前端页面开发和演示
 */

/** 项目基本信息 */
export const projectInfo = {
  id: 'PJ20240618-00047',
  name: '工厂MES系统集成项目',
  code: 'MES-2024-001',
  status: 'inProgress',
  statusText: '进行中',
  progress: 33.33,
  customer: '云链技术有限公司',
  customerContact: '张经理',
  customerPhone: '138****8888',
  manager: '超级用户',
  managerDept: '项目一部',
  startDate: '2024-06-11',
  endDate: '2025-01-13',
  actualStartDate: '2024-06-15',
  planDays: 220,
  usedDays: 80,
  remainingDays: 140,
  contractAmount: 820000,
  budgetAmount: 680000,
  costAmount: 305087.04,
  profitAmount: 514912.96,
  profitRate: 62.8,
  description: '本项目为客户提供完整的MES系统集成解决方案，包括需求调研、系统设计、开发实施、测试上线等全流程服务。',
  location: '四川省成都市郫都区',
  priority: 'high',
  projectType: '系统集成',
  industry: '制造业'
};

/** 统计卡片数据 */
export const statCards = [
  { key: 'totalTasks', label: '总任务数', value: 156, unit: '个', color: '#1890ff', icon: 'task' },
  { key: 'completedTasks', label: '已完成', value: 52, unit: '个', color: '#52c41a', icon: 'check' },
  { key: 'members', label: '项目成员', value: 28, unit: '人', color: '#722ed1', icon: 'team' },
  { key: 'documents', label: '文档数', value: 65, unit: '份', color: '#fa8c16', icon: 'file' },
  { key: 'issues', label: '问题数', value: 12, unit: '个', color: '#f5222d', icon: 'warning' },
  { key: 'risks', label: '风险数', value: 5, unit: '个', color: '#fa541c', icon: 'alert' }
];

/** 顶部标签配置 */
export const tabConfig = [
  { key: 'overview', label: '概况', icon: 'home' },
  { key: 'members', label: '成员', icon: 'team' },
  { key: 'opportunity', label: '商机', icon: 'trend' },
  { key: 'design', label: '设计', icon: 'design' },
  { key: 'bidding', label: '投标', icon: 'document' },
  { key: 'contract', label: '合同', icon: 'contract' },
  { key: 'plan', label: '计划', icon: 'schedule' },
  { key: 'progress', label: '进度', icon: 'timeline' },
  { key: 'budget', label: '预算', icon: 'wallet' },
  { key: 'material', label: '材料', icon: 'box' },
  { key: 'purchase', label: '采购', icon: 'shopping' },
  { key: 'subcontract', label: '分包', icon: 'delegate' },
  { key: 'task', label: '任务', icon: 'task' },
  { key: 'hr', label: '人力', icon: 'user' },
  { key: 'workhour', label: '工时', icon: 'clock' },
  { key: 'receivable', label: '收款', icon: 'income' },
  { key: 'payable', label: '付款', icon: 'expense' },
  { key: 'expense', label: '费用', icon: 'receipt' },
  { key: 'settlement', label: '结算', icon: 'calculator' },
  { key: 'document', label: '文档', icon: 'folder' },
  { key: 'quality', label: '质量', icon: 'checkmark' },
  { key: 'aftersale', label: '售后', icon: 'service' },
  { key: 'performance', label: '绩效', icon: 'trophy' },
  { key: 'issue', label: '问题', icon: 'bug' },
  { key: 'risk', label: '风险', icon: 'alert' },
  { key: 'exception', label: '异常', icon: 'error' },
  { key: 'statistics', label: '统计', icon: 'chart' }
];

/** 项目成员数据 */
export const memberList = [
  {
    id: 1,
    name: '超级用户',
    role: '项目经理',
    roleType: 'manager',
    avatar: '',
    dept: '项目一部',
    phone: '138****0001',
    email: 'admin@example.com',
    joinDate: '2024-06-11',
    workload: 100
  },
  {
    id: 2,
    name: '赵天瑜',
    role: '商务人员',
    roleType: 'member',
    avatar: '',
    dept: '商务部',
    phone: '138****0002',
    email: 'zhaoty@example.com',
    joinDate: '2024-06-12',
    workload: 60
  },
  {
    id: 3,
    name: '时天澜',
    role: '总经理',
    roleType: 'viewer',
    avatar: '',
    dept: '总经办',
    phone: '138****0003',
    email: 'shitl@example.com',
    joinDate: '2024-06-11',
    workload: 20
  },
  {
    id: 4,
    name: '市场部负责人',
    role: '市场部负责人',
    roleType: 'member',
    avatar: '',
    dept: '市场部',
    phone: '138****0004',
    email: 'market@example.com',
    joinDate: '2024-06-13',
    workload: 40
  },
  {
    id: 5,
    name: '技术部负责人',
    role: '技术部负责人',
    roleType: 'member',
    avatar: '',
    dept: '技术部',
    phone: '138****0005',
    email: 'tech@example.com',
    joinDate: '2024-06-11',
    workload: 80
  },
  {
    id: 6,
    name: '吴佳怡',
    role: '解决方案部负责人',
    roleType: 'member',
    avatar: '',
    dept: '解决方案部',
    phone: '138****0006',
    email: 'wujiayi@example.com',
    joinDate: '2024-06-14',
    workload: 50
  },
  {
    id: 7,
    name: '马三术',
    role: '解决方案工程师',
    roleType: 'member',
    avatar: '',
    dept: '解决方案部',
    phone: '138****0007',
    email: 'mss@example.com',
    joinDate: '2024-06-15',
    workload: 70
  },
  {
    id: 8,
    name: '卜祥辉',
    role: '项目部负责人',
    roleType: 'member',
    avatar: '',
    dept: '项目部',
    phone: '138****0008',
    email: 'buxh@example.com',
    joinDate: '2024-06-11',
    workload: 90
  },
  {
    id: 9,
    name: '皮成刚',
    role: '采购部负责人',
    roleType: 'member',
    avatar: '',
    dept: '采购部',
    phone: '138****0009',
    email: 'picg@example.com',
    joinDate: '2024-06-20',
    workload: 45
  }
];

/** 销售/商机数据 */
export const salesFunnelData = [
  { stage: '前期沟通', value: 100, count: 12, color: '#1890ff' },
  { stage: '需求确认', value: 80, count: 8, color: '#52c41a' },
  { stage: '方案报价', value: 60, count: 5, color: '#faad14' },
  { stage: '商务谈判', value: 40, count: 3, color: '#722ed1' },
  { stage: '合同签约', value: 20, count: 1, color: '#f5222d' }
];

export const salesFollowList = [
  {
    id: 1,
    type: '需求沟通',
    date: '2024-10-09',
    executor: '赵天瑜',
    stage: '跟进',
    progress: 60,
    nextAction: '2024-06-28'
  },
  {
    id: 2,
    type: '详细沟通需求',
    date: '2024-06-10',
    executor: '上门',
    stage: '跟进',
    progress: 60,
    nextAction: '2024-06-29'
  },
  {
    id: 3,
    type: '沟通返修事宜',
    date: '2024-06-20',
    executor: '超级用户',
    stage: '需求',
    progress: 50,
    nextAction: '-'
  },
  {
    id: 4,
    type: '需求沟通',
    date: '2024-04-10',
    executor: '系统管理员',
    stage: '需求未明',
    progress: 30,
    nextAction: '-'
  },
  {
    id: 5,
    type: '需求沟通',
    date: '2024-04-10',
    executor: '系统管理员',
    stage: '需求未明',
    progress: 30,
    nextAction: '-'
  }
];

/** 投标数据 */
export const biddingList = [
  {
    id: 1,
    no: '投标保证金-20240607-0001',
    customer: '成都云链技术有限公司',
    project: '云链智慧园区项目',
    amount: 100000,
    submitDate: '2024-04-25',
    dueDate: '2024-06-25',
    applicant: '超级用户',
    status: '已退还',
    refundedAmount: 100000,
    unrefundedAmount: 0
  },
  {
    id: 2,
    no: '投标保证金-20240607-0002',
    customer: '成都云链技术有限公司',
    project: '云链智能制造项目',
    amount: 50000,
    submitDate: '2024-05-10',
    dueDate: '2024-07-10',
    applicant: '超级用户',
    status: '未退还',
    refundedAmount: 0,
    unrefundedAmount: 50000
  },
  {
    id: 3,
    no: '投标保证金-20240607-0003',
    customer: '成都云链技术有限公司',
    project: '智能工厂MES系统集成项目',
    amount: 100000,
    submitDate: '2024-05-21',
    dueDate: '2024-06-22',
    applicant: '系统管理员',
    status: '已退还',
    refundedAmount: 100000,
    unrefundedAmount: 0
  }
];

export const biddingStats = {
  total: 2,
  totalAmount: 700000,
  expired: 2,
  expiredAmount: 200000
};

/** 合同数据 */
export const contractList = [
  {
    id: 1,
    no: '销售合同-0001',
    customer: '成都云链技术有限公司',
    type: '销售',
    amount: 600000,
    signDate: '2024-06-19',
    receivable: 600000,
    received: 120000,
    outstanding: 480000,
    invoiceAmount: 120000,
    uninvoiced: 480000,
    status: '执行中'
  },
  {
    id: 2,
    no: '销售合同-0004',
    customer: '成都云链技术有限公司',
    type: '销售',
    amount: 220000,
    signDate: '2024-06-27',
    receivable: 220000,
    received: 22000,
    outstanding: 198000,
    invoiceAmount: 22000,
    uninvoiced: 198000,
    status: '执行中'
  },
  {
    id: 3,
    no: '采购合同-0003',
    customer: '成都云链技术有限公司',
    type: '采购',
    amount: 80000,
    signDate: '2024-06-08',
    receivable: 0,
    received: 0,
    outstanding: 0,
    invoiceAmount: 0,
    uninvoiced: 80000,
    status: '执行中'
  },
  {
    id: 4,
    no: 'EPC合同-0003',
    customer: '成都云链技术有限公司',
    type: 'EPC总包',
    amount: 200000,
    signDate: '2024-06-06',
    receivable: 200000,
    received: 40000,
    outstanding: 160000,
    invoiceAmount: 40000,
    uninvoiced: 160000,
    status: '执行中'
  }
];

export const contractStats = {
  total: 3,
  totalAmount: 500000,
  received: 350000,
  outstanding: 150000,
  invoiced: 350000,
  uninvoiced: 150000
};

/** 预算数据 */
export const budgetSummary = {
  contractAmount: 220000,
  totalCost: 166600,
  grossProfit: 53400,
  grossProfitRate: 24.27,
  budgetedCost: 166600,
  actualCost: 82598.28,
  costVariance: 10300.82
};

export const budgetBreakdown = [
  {
    id: 1,
    category: '材料/设备成本',
    firstBudget: 74870,
    costRate: 44.94,
    latestBudget: 90000,
    latestCostRate: 49.95,
    variance: 15130
  },
  {
    id: 2,
    category: '分包成本',
    firstBudget: 24107.02,
    costRate: 14.47,
    latestBudget: 24107.02,
    latestCostRate: 13.37,
    variance: 0
  },
  {
    id: 3,
    category: '人工成本',
    firstBudget: 30504.48,
    costRate: 18.31,
    latestBudget: 30504.48,
    latestCostRate: 16.91,
    variance: 0
  },
  {
    id: 4,
    category: '费用成本',
    firstBudget: 11596.2,
    costRate: 7.2,
    latestBudget: 11596.2,
    latestCostRate: 6.43,
    variance: 0
  },
  {
    id: 5,
    category: '机械 & 工具成本',
    firstBudget: 25523.33,
    costRate: 15.08,
    latestBudget: 25523.33,
    latestCostRate: 13.38,
    variance: 0
  }
];

export const budgetCostPieData = [
  { name: '人工成本', value: 18.31, color: '#1890ff' },
  { name: '材料/设备成本', value: 49.95, color: '#52c41a' },
  { name: '分包成本', value: 13.37, color: '#faad14' },
  { name: '费用成本', value: 6.43, color: '#722ed1' },
  { name: '机械成本', value: 11.94, color: '#eb2f96' }
];

export const budgetMonitorData = {
  totalBudget: 484197,
  remainingBudget: 230046,
  remainingRate: 47.5,
  categories: [
    { name: '费用预算', total: 90, used: 45 },
    { name: '机具预算', total: 110, used: 60 },
    { name: '材料预算', total: 150, used: 100 },
    { name: '分包预算', total: 100, used: 50 },
    { name: '人工预算', total: 120, used: 70 }
  ]
};

/** 材料库存数据 */
export const materialStats = [
  { key: 'totalValue', label: '库存总金额', value: 1494.0, unit: '元' },
  { key: 'totalCost', label: '库存总成本', value: 313700.0, unit: '元' },
  { key: 'totalItems', label: '物料种类', value: 17.0, unit: '种' },
  { key: 'totalQty', label: '库存数量', value: 8000.0, unit: '件' },
  { key: 'turnoverRate', label: '库存周转率', value: 2.71, unit: '%' },
  { key: 'warningItems', label: '预警物料', value: 1477.0, unit: '项' },
  { key: 'inboundValue', label: '本期入库金额', value: 306200.0, unit: '元' },
  { key: 'outboundValue', label: '本期出库金额', value: 4.44, unit: '元' },
  { key: 'avgPrice', label: '平均单价', value: 888.0, unit: '元' },
  { key: 'allocationCount', label: '调拨次数', value: 1920.0, unit: '次' }
];

export const inventoryList = [
  {
    id: 1,
    warehouse: '智能工厂一厂',
    category: '精密加工',
    materialCode: '500005',
    spec: '90001',
    unit: '套',
    stockQty: 2,
    inQty: 0,
    outQty: 3.44,
    amount: 688.0
  },
  {
    id: 2,
    warehouse: '智能工厂二厂',
    category: '485口IP电话交换机',
    materialCode: '90043',
    spec: 'PQ-AB85220-400740-IP',
    unit: '台',
    stockQty: 1,
    inQty: 0,
    outQty: 0,
    amount: 200.0
  }
];

export const materialCategoryTree = [
  {
    id: '1',
    name: '产品分类',
    children: [
      {
        id: '1-1',
        name: '钣金',
        children: [
          { id: '1-1-1', name: '机柜' },
          { id: '1-1-2', name: '操作台' }
        ]
      },
      {
        id: '1-2',
        name: '电气',
        children: [
          { id: '1-2-1', name: '电力' },
          { id: '1-2-2', name: '传动' },
          { id: '1-2-3', name: '电缆' }
        ]
      },
      {
        id: '1-3',
        name: '机械',
        children: [
          { id: '1-3-1', name: '标准件' },
          { id: '1-3-2', name: '机械加工' }
        ]
      },
      { id: '1-4', name: '人工', children: [] },
      { id: '1-5', name: '机械', children: [] },
      { id: '1-6', name: '运输', children: [] },
      { id: '1-7', name: '印刷', children: [] }
    ]
  }
];

export const productList = [
  { id: 1, code: '90001', brand: '人工', name: '人工', specModel: '人工', budgetPrice: 0.0, costPrice: 0.0 },
  { id: 2, code: '90076', brand: '云链', name: 'JD2020', specModel: 'JD2020', budgetPrice: 100.0, costPrice: 50.0 },
  { id: 3, code: '90075', brand: '云链', name: 'JD2020', specModel: 'JD2020', budgetPrice: 100.0, costPrice: 50.0 },
  { id: 4, code: '90074', brand: '云链', name: 'YJYS+10', specModel: 'YJYS+10', budgetPrice: 100.0, costPrice: 50.0 },
  { id: 5, code: '90073', brand: '云链', name: 'BY-2J4', specModel: 'BY-2J4', budgetPrice: 100.0, costPrice: 50.0 },
  { id: 6, code: '90072', brand: '云链', name: 'BY-2J4', specModel: 'BY-2J4', budgetPrice: 100.0, costPrice: 50.0 }
];

/** 采购数据 */
export const purchaseList = [
  {
    id: 1,
    contractNo: 'CGHT-20240618-0000320',
    reqNo: '采购申请-20240618-0023',
    supplier: '成都云链技术有限公司',
    signDate: '2024-06-18',
    amount: 2888.0,
    paidAmount: 1944.0,
    unpaidAmount: 944.0,
    taxRate: 13,
    taxAmount: 332.55,
    inboundQty: 10,
    returnQty: 4.0
  },
  {
    id: 2,
    contractNo: 'CGHT-20240627-0000323',
    reqNo: '采购申请-20240627-0026',
    supplier: '上海集成制造公司',
    signDate: '2024-06-27',
    amount: 700.0,
    paidAmount: 700.0,
    unpaidAmount: 0,
    taxRate: 13,
    taxAmount: 80.53,
    inboundQty: 0,
    returnQty: 0
  }
];

export const purchaseStats = {
  totalOrders: 3,
  totalAmount: 3608.0,
  paidAmount: 2808.0,
  unpaidAmount: 800.0,
  paymentRate: 77.83,
  totalTax: 1948.0,
  inboundRate: 53.99
};

/** 分包数据 */
export const subcontractList = [
  {
    id: 1,
    contractNo: 'FBHT-0014',
    supplier: '成都云链IPaaS',
    signDate: '2025-09-27',
    amount: 2000.0,
    paidAmount: 1000.0,
    unpaidAmount: 1000.0,
    outputValue: 1750.0,
    progress: 75
  },
  {
    id: 2,
    contractNo: 'FBHT-0015',
    supplier: '成都云链IPaaS',
    signDate: '2025-09-20',
    amount: 750.0,
    paidAmount: 0,
    unpaidAmount: 750.0,
    outputValue: 0,
    progress: 0
  }
];

/** 计划/进度数据 */
export const progressStats = {
  progress: 33.33,
  planEndDate: '2024-11-24',
  totalDays: 220,
  usedDays: 80,
  planCost: 3559.0,
  actualCost: 366487.04,
  costVariance: 52.0,
  scheduleVariance: 8340.0
};

export const wbsList = [
  {
    id: 1,
    name: '1. 项目启动',
    level: 1,
    status: '已完成',
    weight: 0,
    planStart: '2024-01-20',
    planEnd: '2024-02-28',
    actualStart: '2024-01-20',
    actualEnd: '2024-02-28',
    assignee: '超级用户',
    keyNode: '正常',
    progress: 100
  },
  {
    id: 2,
    name: '1.1. 业务模型功能需求管理',
    level: 2,
    status: '正常',
    weight: 0,
    planStart: '2024-04-15',
    planEnd: '2024-04-15',
    actualStart: '2024-04-16',
    actualEnd: '2024-04-16',
    assignee: 'PMO',
    keyNode: '正常',
    progress: 100
  },
  {
    id: 3,
    name: '1.2. 需求及功能文档',
    level: 2,
    status: '正常',
    weight: 0,
    planStart: '2024-02-28',
    planEnd: '2024-03-15',
    actualStart: '2024-02-28',
    actualEnd: '2024-03-15',
    assignee: 'PMO',
    keyNode: '正常',
    progress: 100
  },
  {
    id: 4,
    name: '2. 设计阶段',
    level: 1,
    status: '进行中',
    weight: 0,
    planStart: '2024-06-14',
    planEnd: '2024-06-14',
    actualStart: '2024-06-16',
    actualEnd: '',
    assignee: '超级用户',
    keyNode: '正常',
    progress: 50
  },
  {
    id: 5,
    name: '3. 开发阶段',
    level: 1,
    status: '未开始',
    weight: 0,
    planStart: '2024-08-15',
    planEnd: '2025-08-15',
    actualStart: '',
    actualEnd: '',
    assignee: '',
    keyNode: '正常',
    progress: 0
  },
  {
    id: 6,
    name: '4. 测试阶段',
    level: 1,
    status: '未开始',
    weight: 0,
    planStart: '2024-09-15',
    planEnd: '2025-09-15',
    actualStart: '',
    actualEnd: '',
    assignee: '',
    keyNode: '正常',
    progress: 0
  }
];

/** 工时数据 */
export const workhourStats = [
  { rank: 1, person: '超级用户', total: 40, normal: 36, overtime: 4, cost: 4000 },
  { rank: 2, person: '赵强', total: 34, normal: 30, overtime: 4, cost: 3400 },
  { rank: 3, person: '超级用户', total: 34, normal: 30, overtime: 4, cost: 3400 },
  { rank: 4, person: '周强', total: 24, normal: 20, overtime: 4, cost: 2400 },
  { rank: 5, person: '常性', total: 24, normal: 20, overtime: 4, cost: 2400 }
];

export const workhourPieData = [
  { name: 'PMO', value: 15.4, color: '#1890ff' },
  { name: '销售', value: 29.7, color: '#52c41a' },
  { name: '研发', value: 54.9, color: '#faad14' }
];

export const workhourList = [
  {
    id: 1,
    date: '2024-06-16',
    reporter: 'PMO',
    level1: '项目启动',
    level2: '业务模型功能需求管理',
    level3: '业务架构功能需求管理',
    level4: '业务架构功能需求管理',
    content: '需求调研',
    workHour: 4.0,
    overtime: 0.0,
    total: 4.0
  },
  {
    id: 2,
    date: '2024-06-16',
    reporter: 'PMO',
    level1: '项目启动',
    level2: '需求及功能文档',
    level3: '需求及功能文档',
    level4: '原型及产品需求文档',
    content: '编写需求文档',
    workHour: 4.0,
    overtime: 1.0,
    total: 5.0
  },
  {
    id: 3,
    date: '2024-06-18',
    reporter: 'PMO',
    level1: '设计阶段',
    level2: '概要设计',
    level3: '软件及产品概要设计',
    level4: '产品原型设计',
    content: '原型设计',
    workHour: 4.0,
    overtime: 0.0,
    total: 4.0
  },
  {
    id: 4,
    date: '2024-06-18',
    reporter: 'PMO',
    level1: '设计阶段',
    level2: '概要设计',
    level3: '软件及产品概要设计',
    level4: '方案设计',
    content: '方案编写',
    workHour: 12.0,
    overtime: 2.0,
    total: 14.0
  },
  {
    id: 5,
    date: '2024-09-27 15:00:00',
    reporter: '超级用户',
    level1: '设计',
    level2: 'UI设计',
    level3: '方案设计',
    level4: '方案设计',
    content: 'UI设计',
    workHour: 22.0,
    overtime: 0.0,
    total: 22.0
  }
];

/** 质量数据 */
export const qualityIssueList = [
  {
    id: 1,
    type: '电机问题',
    checkItem: '检查项',
    description: '整改问题描述',
    requirement: '恢复正常运转',
    planDate: '2025-12-25',
    actualDate: '2025-12-25',
    status: '已修复',
    images: ['电机问题.jpg']
  },
  {
    id: 2,
    type: '电机故障',
    checkItem: '电机故障',
    description: '电机故障',
    requirement: '恢复正常',
    planDate: '2025-12-25',
    actualDate: '',
    status: '整改中',
    images: []
  }
];

/** 风险数据 */
export const riskList = [
  {
    id: 1,
    level: '高',
    category: '进度延期风险',
    description: '设计工作【参数建模】计划完成日期为2024年12月15日，进度已超期。',
    owner: '项目部负责人',
    status: '处理中',
    reporter: '超级用户',
    createdAt: '2024-12-16'
  },
  {
    id: 2,
    level: '中',
    category: '进度延期风险',
    description: '设计工作【设备布置图】计划完成日期为2024年11月15日，进度已超期。',
    owner: '项目部负责人',
    status: '处理中',
    reporter: '超级用户',
    createdAt: '2024-11-20'
  },
  {
    id: 3,
    level: '中',
    category: '进度延期风险',
    description: '合同编号：IPD20240418-00047-0001 进度已超期',
    owner: '项目部负责人',
    status: '已关闭',
    reporter: '系统',
    createdAt: '2024-10-01'
  },
  {
    id: 4,
    level: '中',
    category: '进度延期风险',
    description: '合同编号：IPD20240418-00047-0001 进度已超期',
    owner: '项目部负责人',
    status: '处理中',
    reporter: '系统',
    createdAt: '2024-09-15'
  },
  {
    id: 5,
    level: '低',
    category: '进度延期风险',
    description: '设计工作【设备布置图】计划完成日期为2024年11月15日，进度已超期。',
    owner: '项目部负责人',
    status: '已关闭',
    reporter: '超级用户',
    createdAt: '2024-11-10'
  },
  {
    id: 6,
    level: '低',
    category: '成本超支风险',
    description: '此阶段的保证金金额超预算',
    owner: '财务部',
    status: '监控中',
    reporter: '系统',
    createdAt: '2024-08-20'
  },
  {
    id: 7,
    level: '低',
    category: '质量风险',
    description: '部分供应商交付质量不稳定',
    owner: '采购部',
    status: '监控中',
    reporter: '质检员',
    createdAt: '2024-07-15'
  }
];

export const riskStats = {
  total: 20,
  high: 5,
  medium: 8,
  low: 7,
  closed: 12,
  processing: 8
};

/** 文档数据 */
export const documentStats = [
  { label: '全部文档', value: 65 },
  { label: '图纸', value: 2 },
  { label: '已归档', value: 2 },
  { label: '本月新增', value: 63 },
  { label: '本月归档', value: 65 },
  { label: '未共享', value: 0 }
];

export const documentCategoryTree = [
  {
    id: '1',
    name: '全部设计',
    children: [
      { id: '1-1', name: '集成设计' },
      { id: '1-2', name: '00合同及技术附件' },
      { id: '1-3', name: '01开工报告' },
      { id: '1-4', name: '02安全培训记录' },
      { id: '1-5', name: '03施工记录' },
      { id: '1-6', name: '04客户发文' },
      { id: '1-7', name: '05周例会记录' },
      { id: '1-8', name: '06报验资料' }
    ]
  }
];

export const documentList = [
  {
    id: 1,
    category: '集成设计',
    subCategory: '集成设计',
    name: '集成设计方案',
    type: '方案',
    uploader: '超级用户',
    uploadTime: '2024年06月20日09时27分',
    size: '2.5MB',
    status: '已归档'
  },
  {
    id: 2,
    category: '集成设计',
    subCategory: '方案设计',
    name: '方案设计',
    type: '方案',
    uploader: '方案设计.md',
    uploadTime: '2024年06月20日09时27分',
    size: '1.8MB',
    status: '已归档'
  },
  {
    id: 3,
    category: '00合同及技术附件',
    subCategory: '签字盖章版合同',
    name: '签字盖章版合同',
    type: '合同',
    uploader: '超级用户',
    uploadTime: '2024年06月19日15时30分',
    size: '3.2MB',
    status: '待归档'
  },
  {
    id: 4,
    category: '00合同及技术附件',
    subCategory: '技术附件',
    name: '技术附件',
    type: '附件',
    uploader: '技术部',
    uploadTime: '2024年06月18日14时00分',
    size: '4.1MB',
    status: '已归档'
  },
  {
    id: 5,
    category: '01开工报告',
    subCategory: '开工报告',
    name: '01内部开工会议',
    type: '报告',
    uploader: 'PMO',
    uploadTime: '2024年06月15日10时00分',
    size: '0.8MB',
    status: '已归档'
  },
  {
    id: 6,
    category: '02件开工报告',
    subCategory: '外部开工报告',
    name: '02外部开工报告',
    type: '报告',
    uploader: 'PMO',
    uploadTime: '2024年06月16日09时00分',
    size: '1.2MB',
    status: '已归档'
  }
];

/** 售后数据 */
export const aftersaleStats = {
  totalWorkOrders: 94,
  totalWorkHours: 4200,
  totalLaborCost: 9900
};

export const aftersalePieData = [
  { name: '其他', value: 26.5, color: '#1890ff' },
  { name: '产品设计', value: 45.5, color: '#52c41a' },
  { name: '现场调试', value: 29, color: '#faad14' }
];

export const aftersaleList = [
  {
    id: 1,
    orderNo: '售后工单-20240927-0045',
    type: '设备故障',
    level: '一般',
    date: '2024/9/27 14:54:27',
    reporter: '系统管理员',
    handler: '张总',
    category: '系统故障',
    priority: '普通',
    status: '处理完成',
    workHour: 28.0
  },
  {
    id: 2,
    orderNo: '售后工单-20240927-0046',
    type: '设备故障',
    level: '一般',
    date: '2024/9/27 15:30:03',
    reporter: '超级用户',
    handler: '张总',
    category: '设备故障',
    priority: '普通',
    status: '处理完成',
    workHour: 42.0
  },
  {
    id: 3,
    orderNo: '售后工单-20240927-0047',
    type: '设备直连',
    level: '一般',
    date: '2024/9/28 15:56:03',
    reporter: 'PMO',
    handler: '张总',
    category: '其他',
    priority: '普通',
    status: '处理完成',
    workHour: 24.0
  }
];

/** 问题数据 */
export const issueList = [
  {
    id: 1,
    title: '电机异响问题',
    type: '设备问题',
    level: '高',
    status: '处理中',
    reporter: '质检员',
    handler: '维修组',
    createdAt: '2024-09-15',
    deadline: '2024-09-25'
  },
  {
    id: 2,
    title: '软件兼容性问题',
    type: '软件问题',
    level: '中',
    status: '已解决',
    reporter: '测试员',
    handler: '开发组',
    createdAt: '2024-09-10',
    deadline: '2024-09-20'
  },
  {
    id: 3,
    title: '材料延期到货',
    type: '供应链问题',
    level: '高',
    status: '处理中',
    reporter: '采购员',
    handler: '供应商',
    createdAt: '2024-09-18',
    deadline: '2024-09-28'
  }
];

/** 收款数据 */
export const receivableList = [
  {
    id: 1,
    planNo: 'SKJH-001',
    contractNo: '销售合同-0001',
    stage: '预付款',
    amount: 120000,
    dueDate: '2024-06-25',
    actualDate: '2024-06-28',
    status: '已收款',
    invoiceNo: 'INV-2024-06-001'
  },
  {
    id: 2,
    planNo: 'SKJH-002',
    contractNo: '销售合同-0001',
    stage: '进度款',
    amount: 300000,
    dueDate: '2024-09-30',
    actualDate: '-',
    status: '待收款',
    invoiceNo: '-'
  },
  {
    id: 3,
    planNo: 'SKJH-003',
    contractNo: '销售合同-0001',
    stage: '验收款',
    amount: 180000,
    dueDate: '2024-12-31',
    actualDate: '-',
    status: '未到期',
    invoiceNo: '-'
  }
];

/** 付款数据 */
export const payableList = [
  {
    id: 1,
    planNo: 'FKJH-001',
    contractNo: '采购合同-0003',
    stage: '预付款',
    amount: 24000,
    dueDate: '2024-06-15',
    actualDate: '2024-06-16',
    status: '已付款'
  },
  {
    id: 2,
    planNo: 'FKJH-002',
    contractNo: '采购合同-0003',
    stage: '到货款',
    amount: 40000,
    dueDate: '2024-08-20',
    actualDate: '-',
    status: '待付款'
  },
  {
    id: 3,
    planNo: 'FKJH-003',
    contractNo: 'EPC合同-0003',
    stage: '预付款',
    amount: 60000,
    dueDate: '2024-06-10',
    actualDate: '2024-06-12',
    status: '已付款'
  }
];

/** 费用数据 */
export const expenseList = [
  { id: 1, type: '差旅费', amount: 8500, applicant: '超级用户', date: '2024-06-20', status: '已报销', dept: '项目部' },
  { id: 2, type: '招待费', amount: 3200, applicant: '赵天瑜', date: '2024-06-18', status: '已报销', dept: '商务部' },
  {
    id: 3,
    type: '办公费',
    amount: 1500,
    applicant: '系统管理员',
    date: '2024-06-15',
    status: '审批中',
    dept: '综合部'
  },
  { id: 4, type: '交通费', amount: 2800, applicant: '超级用户', date: '2024-06-25', status: '待提交', dept: '项目部' }
];

/** 沟通管理数据 */
export const chatGroups = [
  { id: 1, name: '超级用户', type: '项目经理', unread: 0 },
  { id: 2, name: '系统管理员', type: '管理员', unread: 0 },
  { id: 3, name: '市场部经理', type: '市场', unread: 0 },
  { id: 4, name: '钟鑫', type: '成员', unread: 0 },
  { id: 5, name: '技术部负责人', type: '技术', unread: 0 }
];

export const notificationSettings = [
  { id: 1, name: '全部流程', count: 112, enabled: true },
  { id: 2, name: '市场管理', count: 1, enabled: true },
  { id: 3, name: '设计管理', count: 1, enabled: true },
  { id: 4, name: '合同管理', count: 1, enabled: true },
  { id: 5, name: '财务管理', count: 2, enabled: true },
  { id: 6, name: '项目管理', count: 14, enabled: true },
  { id: 7, name: '任务计划', count: 4, enabled: true },
  { id: 8, name: '材料管理', count: 1, enabled: true },
  { id: 9, name: '售后管理', count: 2, enabled: true }
];

/** 项目启动数据 */
export const projectKickoffForm = {
  projectName: '工厂MES系统集成项目',
  projectNo: 'IPD20240618-00047',
  customerName: '云链技术有限公司',
  projectAmount: 820000.0,
  projectType: '软件件',
  projectManager: '点击选择项目经理',
  projectTarget: '2024-06-26',
  kickoffDate: '2024-06-11',
  acceptanceDate: '2025-01-13',
  autoGenerateMilestone: true,
  remark: '项目启动备注信息',
  attachment: null
};

export const project360Team = {
  manager: { name: '超级用户', dept: '项目一部' },
  business: { name: '关你屁、钟强', dept: '商务部' },
  gm: { name: '时天澜', dept: '总经办' },
  market: { name: '市场部负责人', dept: '市场部' },
  tech: { name: '赵明远', dept: '技术部' },
  design: { name: '吴佳瑶、弋鹰', dept: '解决方案部' },
  solution: { name: '马三术、蔡强', dept: '解决方案部' },
  pm: { name: '卜祥辉', dept: '项目部' },
  purchase: { name: '皮成刚', dept: '采购部' }
};
