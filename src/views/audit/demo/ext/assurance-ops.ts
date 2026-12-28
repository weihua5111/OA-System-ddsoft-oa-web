/**
 * 20261225-chenweihua：W16 保证协同运营演示内存库（reactive）。
 * 覆盖：问题一本账、监督协同与线索移送、检查与督查、综合监督报告。
 * 演示态状态流转、新建移送、督办发起、报告提交审核/签发等操作实时改写本内存库，resetAssuranceOpsDemo() 复位。
 * 口径：问题编号沿用 ISS-2026-01…08 与既有整改模块互链；线索移送区分移送方 / 接收方与办结状态。
 */
import { reactive } from 'vue';
import dayjs from 'dayjs';
import type { PageData } from '../../types';

// ---------------- 类型定义：问题一本账 ----------------

export type IssueSource = 'AUDIT' | 'EXTERNAL' | 'INSPECTION' | 'EVALUATION' | 'COMPLIANCE';
export type IssueSeverity = 'MAJOR' | 'LARGER' | 'NORMAL';
export type IssueStatus = 'FIXING' | 'TO_VERIFY' | 'CLOSED';

export interface IssueTimeline {
  date: string;
  action: string;
  operator: string;
}

export interface OneIssue {
  id: string;
  code: string;
  title: string;
  source: IssueSource;
  unit: string;
  category: string;
  severity: IssueSeverity;
  amount: number;
  owner: string;
  dept: string;
  deadline: string;
  status: IssueStatus;
  progress: number;
  relatedIssues: string[];
  facts: string;
  timeline: IssueTimeline[];
  createdAt: string;
}

// ---------------- 类型定义：监督协同 ----------------

export interface SynergyMechanism {
  id: string;
  code: string;
  counterpart: string;
  matter: string;
  frequency: string;
  ownerDept: string;
  status: 'ACTIVE' | 'PAUSED';
  note: string;
}

export type ClueStatus = 'PENDING' | 'ACCEPTED' | 'FEEDBACK' | 'CLOSED';

export interface ClueTransfer {
  id: string;
  code: string;
  fromParty: string;
  toParty: string;
  matter: string;
  status: ClueStatus;
  deadline: string;
  createdAt: string;
  remark: string;
}

export interface JointInspection {
  id: string;
  code: string;
  title: string;
  parties: string[];
  date: string;
  result: string;
}

// ---------------- 类型定义：检查与督查 ----------------

export type InspectionType = 'SPECIAL' | 'ROUTINE' | 'JOINT' | 'REVIEW';
export type InspectionStatus = 'PLANNED' | 'DOING' | 'DONE';

export interface SupervisorOrder {
  id: string;
  topic: string;
  status: 'URGENT' | 'ONGOING' | 'DONE';
  deadline: string;
  owner: string;
}

export interface InspectionTask {
  id: string;
  code: string;
  name: string;
  type: InspectionType;
  leadDept: string;
  target: string;
  startDate: string;
  endDate: string;
  status: InspectionStatus;
  progress: number;
  orders: SupervisorOrder[];
  owner: string;
  updatedAt: string;
}

// ---------------- 类型定义：综合监督报告 ----------------

export type ReportStatus = 'DRAFT' | 'REVIEW' | 'ISSUED';

export interface ReportSection {
  id: string;
  title: string;
  content: string;
}

export interface ReportBlock {
  id: string;
  label: string;
  value: string;
}

export interface AssuranceReport {
  id: string;
  code: string;
  title: string;
  period: string;
  status: ReportStatus;
  owner: string;
  ownerDept: string;
  sections: ReportSection[];
  blocks: ReportBlock[];
  createdAt: string;
  issuedAt: string | null;
  summary: string;
}

// ---------------- 种子：问题一本账 ----------------

const issueSeed: OneIssue[] = [
  {
    id: 'ISS-2026-01',
    code: 'ISS-2026-01',
    title: '部分会议决议留痕不完整',
    source: 'AUDIT',
    unit: '集团本部（本部机关）',
    category: '议事决策与授权管理',
    severity: 'LARGER',
    amount: 0,
    owner: '陈志远',
    dept: '综合管理部',
    deadline: '2027-01-20',
    status: 'FIXING',
    progress: 55,
    relatedIssues: [],
    facts:
      '2026 年度本部总经理办公会 12 次会议中，3 次会议纪要未附表决记录与出席人员签字，2 份重大事项决议未在会后 5 个工作日内归档。',
    timeline: [
      { date: '2026-11-20 09:10', action: '问题立项并下发整改通知', operator: '审计一组' },
      { date: '2026-11-28 15:40', action: '责任部门提交整改措施与责任人', operator: '陈志远' },
      { date: '2026-12-12 10:20', action: '补全 8 份历史会议纪要与表决记录', operator: '梁淑芬' }
    ],
    createdAt: '2026-11-20 09:10:00'
  },
  {
    id: 'ISS-2026-02',
    code: 'ISS-2026-02',
    title: '银行对账差异调节不及时',
    source: 'AUDIT',
    unit: '财务部',
    category: '资金管理',
    severity: 'LARGER',
    amount: 128.5,
    owner: '黄国强',
    dept: '财务管理中心',
    deadline: '2026-12-10',
    status: 'FIXING',
    progress: 70,
    relatedIssues: ['GAP-2026-07'],
    facts: '年末 3 个银行账户存在未达账项，最长挂账 27 天，余额调节表由出纳一人编制且未经复核签字。',
    timeline: [
      { date: '2026-10-18 14:00', action: '问题立项并下发整改通知', operator: '审计二组' },
      { date: '2026-11-05 11:30', action: '完成 2 个账户未达账项清理', operator: '黄国强' }
    ],
    createdAt: '2026-10-18 14:00:00'
  },
  {
    id: 'ISS-2026-03',
    code: 'ISS-2026-03',
    title: '投后评估报告未按期提交',
    source: 'EVALUATION',
    unit: '投资发展部',
    category: '对外投资管理',
    severity: 'MAJOR',
    amount: 3200.0,
    owner: '周子昂',
    dept: '投资发展部',
    deadline: '2026-12-28',
    status: 'TO_VERIFY',
    progress: 90,
    relatedIssues: ['GAP-2026-01'],
    facts: '某股权投资项目出资已满 12 个月，被投企业季度经营数据未按协议回流，投后评估报告延期 2 个季度未提交。',
    timeline: [
      { date: '2026-09-22 10:00', action: '问题立项并下发整改通知', operator: '审计一组' },
      { date: '2026-11-30 16:20', action: '投后评估报告初稿提交', operator: '周子昂' },
      { date: '2026-12-20 09:40', action: '整改材料提交验收', operator: '周子昂' }
    ],
    createdAt: '2026-09-22 10:00:00'
  },
  {
    id: 'ISS-2026-04',
    code: 'ISS-2026-04',
    title: '审批授权台账更新滞后',
    source: 'EVALUATION',
    unit: '集团本部（本部机关）',
    category: '授权审批管理',
    severity: 'NORMAL',
    amount: 0,
    owner: '陈志远',
    dept: '综合管理部',
    deadline: '2027-02-15',
    status: 'FIXING',
    progress: 10,
    relatedIssues: [],
    facts: '岗位调整后 6 名人员的审批授权未同步更新授权台账，部分系统审批权限仍保留在已调离人员名下。',
    timeline: [{ date: '2026-12-05 13:20', action: '问题立项并下发整改通知', operator: '内控评价组' }],
    createdAt: '2026-12-05 13:20:00'
  },
  {
    id: 'ISS-2026-05',
    code: 'ISS-2026-05',
    title: '系统账号离职回收不及时',
    source: 'AUDIT',
    unit: '信息技术部',
    category: '信息系统与数据权限',
    severity: 'NORMAL',
    amount: 0,
    owner: '冯远鹏',
    dept: '信息技术部',
    deadline: '2026-11-30',
    status: 'CLOSED',
    progress: 100,
    relatedIssues: ['GAP-2026-05'],
    facts: '抽查 18 名近半年离职人员，4 个业务系统账号未在离职当日禁用，最长保留 19 天。',
    timeline: [
      { date: '2026-09-10 09:00', action: '问题立项并下发整改通知', operator: '审计三组' },
      { date: '2026-10-22 17:10', action: '离职账号联动回收上线', operator: '冯远鹏' },
      { date: '2026-11-28 10:00', action: '验收通过并销号', operator: '审计三组' }
    ],
    createdAt: '2026-09-10 09:00:00'
  },
  {
    id: 'ISS-2026-06',
    code: 'ISS-2026-06',
    title: '渠道费用分摊依据不足',
    source: 'COMPLIANCE',
    unit: '华南区域事业部',
    category: '销售与费用管理',
    severity: 'NORMAL',
    amount: 86.2,
    owner: '林秀兰',
    dept: '区域运营中心',
    deadline: '2027-01-30',
    status: 'FIXING',
    progress: 45,
    relatedIssues: ['GAP-2026-04'],
    facts: '下半年渠道返利与市场推广费按区域打包列支，未按项目 / 客户分摊，2 笔合计 32 万元推广费缺少合同与验收依据。',
    timeline: [{ date: '2026-11-08 15:30', action: '问题立项并下发整改通知', operator: '合规检查组' }],
    createdAt: '2026-11-08 15:30:00'
  },
  {
    id: 'ISS-2026-07',
    code: 'ISS-2026-07',
    title: '超长账龄应收款核销审批待补',
    source: 'AUDIT',
    unit: '营销中心',
    category: '应收款项管理',
    severity: 'LARGER',
    amount: 456.8,
    owner: '孙丽华',
    dept: '营销中心',
    deadline: '2026-12-15',
    status: 'FIXING',
    progress: 60,
    relatedIssues: ['GAP-2026-10'],
    facts: '账龄超 3 年的应收账款 12 笔，部分核销依据仅为业务员说明，缺少法律追偿记录与坏账认定审批。',
    timeline: [
      { date: '2026-10-25 11:00', action: '问题立项并下发整改通知', operator: '审计二组' },
      { date: '2026-12-02 14:40', action: '完成 7 笔应收款追偿材料补充', operator: '孙丽华' }
    ],
    createdAt: '2026-10-25 11:00:00'
  },
  {
    id: 'ISS-2026-08',
    code: 'ISS-2026-08',
    title: '单一来源采购占比偏高',
    source: 'EVALUATION',
    unit: '采购管理部',
    category: '采购与招标管理',
    severity: 'NORMAL',
    amount: 210.0,
    owner: '赵德柱',
    dept: '供应链中心',
    deadline: '2027-03-10',
    status: 'FIXING',
    progress: 20,
    relatedIssues: ['GAP-2026-06'],
    facts: '本年度单一来源采购占采购总额 24%，高于内控评价基准 15%，部分项目缺少市场询价与唯一性论证材料。',
    timeline: [{ date: '2026-12-10 10:30', action: '问题立项并下发整改通知', operator: '内控评价组' }],
    createdAt: '2026-12-10 10:30:00'
  },
  {
    id: 'ISS-2026-09',
    code: 'ISS-2026-09',
    title: '工程分包签证合规线索待核实',
    source: 'INSPECTION',
    unit: '工程管理部',
    category: '工程与项目结算',
    severity: 'MAJOR',
    amount: 1560.0,
    owner: '赵德柱',
    dept: '工程管理部',
    deadline: '2027-01-18',
    status: 'TO_VERIFY',
    progress: 65,
    relatedIssues: ['GAP-2026-02'],
    facts: '巡视移交线索反映个别在建项目分包商资质材料不全、现场签证依据不充分，需结合结算审计核实分包与签证合规性。',
    timeline: [
      { date: '2026-11-25 10:00', action: '巡视线索移送并登记一本账', operator: '集团纪检监察组' },
      { date: '2026-12-08 14:30', action: '完成分包合同与签证台账核对', operator: '赵德柱' }
    ],
    createdAt: '2026-11-25 10:00:00'
  },
  {
    id: 'ISS-2026-10',
    code: 'ISS-2026-10',
    title: '境外子企业外汇税务合规待完善',
    source: 'EXTERNAL',
    unit: '境外子企业',
    category: '涉外经营与税务',
    severity: 'LARGER',
    amount: 0,
    owner: '何俊杰',
    dept: '财务管理中心',
    deadline: '2027-02-28',
    status: 'FIXING',
    progress: 30,
    relatedIssues: [],
    facts: '外部审计提示境外子企业外汇登记、转让定价与税务申报资料归集不完整，存在合规披露风险。',
    timeline: [{ date: '2026-12-16 16:00', action: '外部审计问题纳入台账跟踪', operator: '审计部' }],
    createdAt: '2026-12-16 16:00:00'
  }
];

// ---------------- 种子：监督协同 ----------------

const mechanismSeed: SynergyMechanism[] = [
  {
    id: 'sm-01',
    code: 'SYN-2026-01',
    counterpart: '巡视工作领导小组',
    matter: '监督计划互通、问题线索双向移送与整改情况共享',
    frequency: '季度例会',
    ownerDept: '审计部',
    status: 'ACTIVE',
    note: '年度监督计划提前对接，巡视反馈问题纳入一本账跟踪'
  },
  {
    id: 'sm-02',
    code: 'SYN-2026-02',
    counterpart: '纪检监察组',
    matter: '廉洁风险线索移送、举报核查情况会商与联合督查',
    frequency: '按需会商',
    ownerDept: '审计部',
    status: 'ACTIVE',
    note: '涉及违纪违法线索按程序移送，审计结论作为核查参考'
  },
  {
    id: 'sm-03',
    code: 'SYN-2026-03',
    counterpart: '风控合规部',
    matter: '风险地图、合规义务与内控缺陷信息共享，联合开展风险评估',
    frequency: '季度对接',
    ownerDept: '风控合规部',
    status: 'ACTIVE',
    note: '风控监测预警与审计发现相互印证'
  },
  {
    id: 'sm-04',
    code: 'SYN-2026-04',
    counterpart: '财务管理中心',
    matter: '财务异常线索、资金风险与成本费用数据联合核查',
    frequency: '月度沟通',
    ownerDept: '审计二组',
    status: 'ACTIVE',
    note: '资金流水与报销数据作为审计抽样输入'
  },
  {
    id: 'sm-05',
    code: 'SYN-2026-05',
    counterpart: '人力资源部',
    matter: '干部任免、薪酬考核与经责审计信息衔接',
    frequency: '半年度',
    ownerDept: '审计部',
    status: 'ACTIVE',
    note: '经责审计结果与考核任用挂钩'
  },
  {
    id: 'sm-06',
    code: 'SYN-2026-06',
    counterpart: '法务合规岗',
    matter: '合同合规、诉讼仲裁与监管整改事项联合复核',
    frequency: '季度会商',
    ownerDept: '风控合规部',
    status: 'ACTIVE',
    note: '重大法律风险事项纳入监督范围'
  },
  {
    id: 'sm-07',
    code: 'SYN-2026-07',
    counterpart: '信息技术部',
    matter: '数据接口与审计取数协同，系统控制测试结果共享',
    frequency: '按需对接',
    ownerDept: '信息技术部',
    status: 'PAUSED',
    note: '审计数据中台对接推进中，暂以人工取数为主'
  },
  {
    id: 'sm-08',
    code: 'SYN-2026-08',
    counterpart: '战略投资部',
    matter: '投资并购尽调信息共享与投后风险反馈',
    frequency: '季度对接',
    ownerDept: '投资发展部',
    status: 'ACTIVE',
    note: '并购尽调结论与投后监督相互衔接'
  }
];

const clueSeed: ClueTransfer[] = [
  {
    id: 'cl-01',
    code: 'CLUE-2026-01',
    fromParty: '巡视工作领导小组',
    toParty: '审计部',
    matter: '工程分包与签证合规线索（涉及 2 个在建项目）',
    status: 'ACCEPTED',
    deadline: '2027-01-18',
    createdAt: '2026-11-25 10:00',
    remark: '已登记 ISS-2026-09，结合结算审计核实'
  },
  {
    id: 'cl-02',
    code: 'CLUE-2026-02',
    fromParty: '纪检监察组',
    toParty: '审计部',
    matter: '采购环节廉洁风险举报线索',
    status: 'FEEDBACK',
    deadline: '2026-12-31',
    createdAt: '2026-11-18 15:20',
    remark: '审计核查结论已反馈纪检监察组'
  },
  {
    id: 'cl-03',
    code: 'CLUE-2026-03',
    fromParty: '风控合规部',
    toParty: '审计部',
    matter: '渠道费用归集口径异常风险提示',
    status: 'ACCEPTED',
    deadline: '2027-01-30',
    createdAt: '2026-11-08 15:30',
    remark: '纳入销售循环专项检查'
  },
  {
    id: 'cl-04',
    code: 'CLUE-2026-04',
    fromParty: '财务管理中心',
    toParty: '审计二组',
    matter: '银行未达账项挂账周期偏长风险线索',
    status: 'CLOSED',
    deadline: '2026-12-10',
    createdAt: '2026-10-18 14:00',
    remark: '核查完成并纳入问题整改'
  },
  {
    id: 'cl-05',
    code: 'CLUE-2026-05',
    fromParty: '审计部',
    toParty: '风控合规部',
    matter: '单一来源采购占比偏高内控缺陷反馈',
    status: 'FEEDBACK',
    deadline: '2026-12-20',
    createdAt: '2026-12-10 10:30',
    remark: '合规条线复核采购制度与论证材料'
  },
  {
    id: 'cl-06',
    code: 'CLUE-2026-06',
    fromParty: '巡视工作领导小组',
    toParty: '人力资源部',
    matter: '干部选拔任用程序规范性建议线索',
    status: 'PENDING',
    deadline: '2027-01-10',
    createdAt: '2026-12-12 09:40',
    remark: '待接收部门反馈核查安排'
  },
  {
    id: 'cl-07',
    code: 'CLUE-2026-07',
    fromParty: '信息技术部',
    toParty: '审计三组',
    matter: '边缘系统账号权限复核缺口提示',
    status: 'CLOSED',
    deadline: '2026-11-30',
    createdAt: '2026-09-10 09:00',
    remark: '账号回收整改已验收销号'
  },
  {
    id: 'cl-08',
    code: 'CLUE-2026-08',
    fromParty: '外部审计项目组',
    toParty: '审计部',
    matter: '境外子企业外汇税务合规问题提示',
    status: 'ACCEPTED',
    deadline: '2027-02-28',
    createdAt: '2026-12-16 16:00',
    remark: '已登记 ISS-2026-10'
  },
  {
    id: 'cl-09',
    code: 'CLUE-2026-09',
    fromParty: '法务合规岗',
    toParty: '审计部',
    matter: '重大合同履约争议风险事项清单',
    status: 'PENDING',
    deadline: '2027-01-15',
    createdAt: '2026-12-18 11:20',
    remark: '待审计部确认纳入下年度监督计划'
  },
  {
    id: 'cl-10',
    code: 'CLUE-2026-10',
    fromParty: '审计部',
    toParty: '投资发展部',
    matter: '投后评估报告延期风险反馈',
    status: 'FEEDBACK',
    deadline: '2026-12-28',
    createdAt: '2026-09-22 10:00',
    remark: '投后跟踪台账整改情况已反馈'
  }
];

const jointSeed: JointInspection[] = [
  {
    id: 'ji-01',
    code: 'JI-2026-01',
    title: '采购招标合规联合督查',
    parties: ['审计部', '风控合规部', '供应链中心'],
    date: '2026-06-18',
    result: '发现单一来源论证材料不全等问题 3 项，已纳入整改跟踪'
  },
  {
    id: 'ji-02',
    code: 'JI-2026-02',
    title: '资金管理联合检查',
    parties: ['审计二组', '财务管理中心', '风控合规部'],
    date: '2026-07-22',
    result: '完成账户与票据业务检查，未达账项问题纳入台账'
  },
  {
    id: 'ji-03',
    code: 'JI-2026-03',
    title: '用工薪酬合规联合督查',
    parties: ['审计部', '人力资源部'],
    date: '2026-10-15',
    result: '编制用工与竞业限制复核完成，待安排专项审计'
  },
  {
    id: 'ji-04',
    code: 'JI-2026-04',
    title: '工程结算联合审计',
    parties: ['审计部', '工程管理部', '风控合规部'],
    date: '2026-11-30',
    result: '四个在建项目结算与变更审计完成，签证问题移送核实'
  },
  {
    id: 'ji-05',
    code: 'JI-2026-05',
    title: '信息安全联合检查',
    parties: ['审计三组', '信息技术部', '风控合规部'],
    date: '2026-09-28',
    result: '账号权限与数据备份控制基本有效，边缘系统纳入后续计划'
  }
];

// ---------------- 种子：检查与督查 ----------------

const inspectionSeed: InspectionTask[] = [
  {
    id: 'in-01',
    code: 'INSP-2026-01',
    name: '采购与招标管理专项检查',
    type: 'SPECIAL',
    leadDept: '审计一组',
    target: '本部及二级单位采购标段',
    startDate: '2026-03-01',
    endDate: '2026-05-31',
    status: 'DONE',
    progress: 100,
    owner: '梁淑芬',
    updatedAt: '2026-05-31 16:00',
    orders: [{ id: 'so-01', topic: '单一来源论证材料补齐', status: 'DONE', deadline: '2026-06-30', owner: '赵德柱' }]
  },
  {
    id: 'in-02',
    code: 'INSP-2026-02',
    name: '银行账户与资金收付常规督查',
    type: 'ROUTINE',
    leadDept: '审计二组',
    target: '财务管理中心及重点子企业账户',
    startDate: '2026-04-01',
    endDate: '2026-06-30',
    status: 'DONE',
    progress: 100,
    owner: '黄国强',
    updatedAt: '2026-06-28 11:20',
    orders: [{ id: 'so-02', topic: '未达账项复核岗位分离', status: 'DONE', deadline: '2026-12-10', owner: '黄国强' }]
  },
  {
    id: 'in-03',
    code: 'INSP-2026-03',
    name: '应收账款与渠道费用专项审计',
    type: 'SPECIAL',
    leadDept: '审计二组',
    target: '营销中心及华南区域事业部',
    startDate: '2026-06-01',
    endDate: '2026-08-31',
    status: 'DOING',
    progress: 68,
    owner: '孙丽华',
    updatedAt: '2026-12-18 15:00',
    orders: [
      { id: 'so-03', topic: '超长账龄应收款追偿材料补充', status: 'ONGOING', deadline: '2026-12-15', owner: '孙丽华' },
      { id: 'so-04', topic: '渠道费用分摊依据补齐', status: 'URGENT', deadline: '2027-01-30', owner: '林秀兰' }
    ]
  },
  {
    id: 'in-04',
    code: 'INSP-2026-04',
    name: '对外投资与投后管理专项检查',
    type: 'SPECIAL',
    leadDept: '审计一组',
    target: '投资发展部及重点股权投资项目',
    startDate: '2026-07-01',
    endDate: '2026-09-30',
    status: 'DOING',
    progress: 52,
    owner: '周子昂',
    updatedAt: '2026-12-12 14:10',
    orders: [
      { id: 'so-05', topic: '投后评估报告与季度数据回流', status: 'URGENT', deadline: '2026-12-28', owner: '周子昂' }
    ]
  },
  {
    id: 'in-05',
    code: 'INSP-2026-05',
    name: '信息系统一般控制检查',
    type: 'JOINT',
    leadDept: '信息技术部',
    target: '核心业务系统账号与变更管理',
    startDate: '2026-08-01',
    endDate: '2026-10-31',
    status: 'DOING',
    progress: 74,
    owner: '冯远鹏',
    updatedAt: '2026-12-08 10:15',
    orders: [{ id: 'so-06', topic: '边缘系统权限复核补齐', status: 'ONGOING', deadline: '2027-01-20', owner: '冯远鹏' }]
  },
  {
    id: 'in-06',
    code: 'INSP-2026-06',
    name: '在建项目结算与变更督查',
    type: 'JOINT',
    leadDept: '审计部',
    target: '四个在建项目',
    startDate: '2026-09-01',
    endDate: '2026-12-15',
    status: 'DOING',
    progress: 81,
    owner: '赵德柱',
    updatedAt: '2026-12-19 17:10',
    orders: [
      { id: 'so-07', topic: '分包商资质与签证依据核实', status: 'URGENT', deadline: '2027-01-18', owner: '赵德柱' },
      { id: 'so-08', topic: '工程进度款超付核查', status: 'ONGOING', deadline: '2027-01-10', owner: '赵德柱' }
    ]
  },
  {
    id: 'in-07',
    code: 'INSP-2026-07',
    name: '内控缺陷整改回头看',
    type: 'REVIEW',
    leadDept: '审计三组',
    target: '本年度内控评价缺陷事项',
    startDate: '2026-11-01',
    endDate: '2027-01-31',
    status: 'PLANNED',
    progress: 18,
    owner: '梁淑芬',
    updatedAt: '2026-12-20 09:25',
    orders: []
  },
  {
    id: 'in-08',
    code: 'INSP-2026-08',
    name: '子企业内部控制评价复核',
    type: 'REVIEW',
    leadDept: '内控评价组',
    target: '华南区域事业部及重点子企业',
    startDate: '2026-05-01',
    endDate: '2026-11-30',
    status: 'DONE',
    progress: 100,
    owner: '陈志远',
    updatedAt: '2026-11-26 13:50',
    orders: [{ id: 'so-09', topic: '审批授权台账动态更新', status: 'ONGOING', deadline: '2027-02-15', owner: '陈志远' }]
  },
  {
    id: 'in-09',
    code: 'INSP-2026-09',
    name: '用工与薪酬合规督查',
    type: 'JOINT',
    leadDept: '人力资源部',
    target: '本部及二级单位薪酬发放',
    startDate: '2026-10-01',
    endDate: '2026-12-31',
    status: 'PLANNED',
    progress: 8,
    owner: '林秀兰',
    updatedAt: '2026-12-18 17:05',
    orders: []
  },
  {
    id: 'in-10',
    code: 'INSP-2026-10',
    name: '境外子企业合规专项检查',
    type: 'SPECIAL',
    leadDept: '审计部',
    target: '境外子企业外汇与税务事项',
    startDate: '2027-01-05',
    endDate: '2027-03-31',
    status: 'PLANNED',
    progress: 0,
    owner: '何俊杰',
    updatedAt: '2026-12-24 10:00',
    orders: []
  }
];

// ---------------- 种子：综合监督报告 ----------------

const reportSeed: AssuranceReport[] = [
  {
    id: 'rp-01',
    code: 'ASR-2026-01',
    title: '2026 年度上半年内控审计综合监督报告',
    period: '2026 年上半年',
    status: 'ISSUED',
    owner: '陈志远',
    ownerDept: '审计部',
    createdAt: '2026-07-10 09:00',
    issuedAt: '2026-07-25 16:30',
    summary: '上半年三道防线监督覆盖与问题整改总体情况，形成风险与缺陷结论。',
    sections: [
      {
        id: 'rs-01',
        title: '监督工作概览',
        content: '上半年完成专项检查 4 项、联合督查 2 次，覆盖采购、资金、销售、IT 等重点领域。'
      },
      {
        id: 'rs-02',
        title: '主要发现与风险',
        content: '集中反映在资金对账、投后管理、渠道费用等领域，重大及重要问题 5 项。'
      },
      {
        id: 'rs-03',
        title: '整改与后续安排',
        content: '已销号问题 1 项，其余按期限推进；下半年重点安排投资与工程领域专项检查。'
      }
    ],
    blocks: [
      { id: 'rb-01', label: '专项检查', value: '4 项' },
      { id: 'rb-02', label: '发现问题', value: '10 项' },
      { id: 'rb-03', label: '已销号', value: '1 项' },
      { id: 'rb-04', label: '整改中', value: '9 项' }
    ]
  },
  {
    id: 'rp-02',
    code: 'ASR-2026-02',
    title: '采购与招标专项审计报告',
    period: '2026 年一季度',
    status: 'ISSUED',
    owner: '梁淑芬',
    ownerDept: '审计一组',
    createdAt: '2026-05-20 10:00',
    issuedAt: '2026-06-12 11:00',
    summary: '采购招标流程、供应商准入与合同履约专项审计结论。',
    sections: [
      { id: 'rs-04', title: '审计范围与方法', content: '抽查本部及二级单位招标标段 36 个，访谈采购、业务与合规岗位。' },
      { id: 'rs-05', title: '审计发现', content: '单一来源论证材料不全、个别供应商复评逾期等问题 3 项。' },
      { id: 'rs-06', title: '整改建议', content: '完善唯一性论证与市场询价记录，扩大竞争性采购覆盖范围。' }
    ],
    blocks: [
      { id: 'rb-05', label: '抽查标段', value: '36 个' },
      { id: 'rb-06', label: '发现问题', value: '3 项' },
      { id: 'rb-07', label: '重要以上', value: '1 项' }
    ]
  },
  {
    id: 'rp-03',
    code: 'ASR-2026-03',
    title: '资金管理专项审计报告',
    period: '2026 年二季度',
    status: 'ISSUED',
    owner: '黄国强',
    ownerDept: '审计二组',
    createdAt: '2026-07-05 14:00',
    issuedAt: '2026-07-28 10:20',
    summary: '银行账户、大额支付、票据与担保业务检查结论。',
    sections: [
      { id: 'rs-07', title: '检查范围', content: '覆盖本部及重点子企业银行账户 27 个，核对大额支付与票据承兑记录。' },
      { id: 'rs-08', title: '风险提示', content: '未达账项挂账周期偏长、对账复核岗位未分离等问题。' }
    ],
    blocks: [
      { id: 'rb-08', label: '检查账户', value: '27 个' },
      { id: 'rb-09', label: '发现问题', value: '2 项' }
    ]
  },
  {
    id: 'rp-04',
    code: 'ASR-2026-04',
    title: '内控评价缺陷整改跟踪报告',
    period: '2026 年三季度',
    status: 'REVIEW',
    owner: '陈志远',
    ownerDept: '内控评价组',
    createdAt: '2026-11-20 09:30',
    issuedAt: null,
    summary: '关键控制设计与运行有效性复核及缺陷整改跟踪情况。',
    sections: [
      { id: 'rs-09', title: '缺陷认定', content: '本年度认定一般缺陷 6 项、重要缺陷 2 项，关键控制覆盖情况已复核。' },
      { id: 'rs-10', title: '整改进展', content: '账号回收整改已验收销号，其余缺陷按计划推进。' }
    ],
    blocks: [
      { id: 'rb-10', label: '缺陷总数', value: '8 项' },
      { id: 'rb-11', label: '已销号', value: '1 项' }
    ]
  },
  {
    id: 'rp-05',
    code: 'ASR-2026-05',
    title: '对外投资与投后管理专项监督报告',
    period: '2026 年三季度',
    status: 'REVIEW',
    owner: '周子昂',
    ownerDept: '审计一组',
    createdAt: '2026-12-05 11:00',
    issuedAt: null,
    summary: '股权投资决策、信息回流与投后评估情况监督结论。',
    sections: [
      {
        id: 'rs-11',
        title: '监督发现',
        content: '部分被投企业季度数据回流不及时，投后评估报告延期，退出安排跟踪不足。'
      },
      { id: 'rs-12', title: '后续建议', content: '建立季度风险跟踪台账，明确投后评估与退出节点要求。' }
    ],
    blocks: [{ id: 'rb-12', label: '抽查项目', value: '9 个' }]
  },
  {
    id: 'rp-06',
    code: 'ASR-2026-06',
    title: '销售与收款循环监督报告',
    period: '2026 年四季度',
    status: 'DRAFT',
    owner: '孙丽华',
    ownerDept: '审计二组',
    createdAt: '2026-12-18 15:00',
    issuedAt: null,
    summary: '客户信用、账龄管理与渠道费用监督进展（草稿）。',
    sections: [
      { id: 'rs-13', title: '检查进展', content: '应收款账龄与渠道费用抽样核对进行中，部分推广费依据待补齐。' }
    ],
    blocks: [{ id: 'rb-13', label: '抽查客户', value: '42 户' }]
  },
  {
    id: 'rp-07',
    code: 'ASR-2026-07',
    title: '工程结算与变更联合审计报告',
    period: '2026 年四季度',
    status: 'DRAFT',
    owner: '赵德柱',
    ownerDept: '审计部',
    createdAt: '2026-12-19 17:10',
    issuedAt: null,
    summary: '在建项目结算、签证变更与分包合规审计进展（草稿）。',
    sections: [{ id: 'rs-14', title: '审计进展', content: '四个在建项目结算底稿核对完成，分包与签证问题待核实闭环。' }],
    blocks: [{ id: 'rb-14', label: '在建项目', value: '4 个' }]
  },
  {
    id: 'rp-08',
    code: 'ASR-2026-08',
    title: '境外子企业合规监督报告',
    period: '2026 年度',
    status: 'DRAFT',
    owner: '何俊杰',
    ownerDept: '财务管理中心',
    createdAt: '2026-12-22 10:00',
    issuedAt: null,
    summary: '外汇、税务与信息披露合规监督情况（草稿）。',
    sections: [{ id: 'rs-15', title: '风险事项', content: '境外子企业资料归集不完整，转让定价与税务申报待补充核验。' }],
    blocks: []
  },
  {
    id: 'rp-09',
    code: 'ASR-2026-09',
    title: '监督协同与线索移送年度分析报告',
    period: '2026 年度',
    status: 'DRAFT',
    owner: '陈志远',
    ownerDept: '审计部',
    createdAt: '2026-12-23 09:30',
    issuedAt: null,
    summary: '与巡视、纪检、风控、财务、人力等条线协同及线索移送情况分析（草稿）。',
    sections: [{ id: 'rs-16', title: '协同机制运行', content: '全年召开协同例会 6 次，移送线索 10 条，办结 4 条。' }],
    blocks: [
      { id: 'rb-15', label: '移送线索', value: '10 条' },
      { id: 'rb-16', label: '已办结', value: '4 条' }
    ]
  },
  {
    id: 'rp-10',
    code: 'ASR-2026-10',
    title: '2027 年度监督计划预审说明',
    period: '2027 年度',
    status: 'DRAFT',
    owner: '陈志远',
    ownerDept: '审计部',
    createdAt: '2026-12-24 10:00',
    issuedAt: null,
    summary: '三道防线协同事项盘点与下年度监督资源安排（草稿）。',
    sections: [{ id: 'rs-17', title: '计划预审', content: '拟将对外投资、工程分包、用工薪酬纳入下年度重点监督领域。' }],
    blocks: []
  }
];

// ---------------- 内存状态 ----------------

export const assuranceOpsState = reactive({
  issues: [] as OneIssue[],
  mechanisms: [] as SynergyMechanism[],
  clues: [] as ClueTransfer[],
  joints: [] as JointInspection[],
  inspections: [] as InspectionTask[],
  reports: [] as AssuranceReport[]
});

function now(): string {
  return dayjs().format('YYYY-MM-DD HH:mm');
}

export function resetAssuranceOpsDemo(): void {
  const clone = <T>(v: T): T => JSON.parse(JSON.stringify(v)) as T;
  assuranceOpsState.issues = clone(issueSeed);
  assuranceOpsState.mechanisms = clone(mechanismSeed);
  assuranceOpsState.clues = clone(clueSeed);
  assuranceOpsState.joints = clone(jointSeed);
  assuranceOpsState.inspections = clone(inspectionSeed);
  assuranceOpsState.reports = clone(reportSeed);
}

resetAssuranceOpsDemo();

// ---------------- 工具 ----------------

function kw(v?: string | null): string {
  return (v || '').trim().toLowerCase();
}

function paginate<T>(list: T[], pageNum = 1, pageSize = 10): PageData<T> {
  const p = Math.max(1, Number(pageNum) || 1);
  const s = Math.max(1, Number(pageSize) || 10);
  const start = (p - 1) * s;
  return { rows: list.slice(start, start + s), total: list.length, pageNum: p, pageSize: s };
}

function findIssue(id: string): OneIssue {
  const x = assuranceOpsState.issues.find(i => i.id === id);
  if (!x) throw new Error('AUD-ASR-404 问题记录不存在');
  return x;
}

function findClue(id: string): ClueTransfer {
  const x = assuranceOpsState.clues.find(c => c.id === id);
  if (!x) throw new Error('AUD-ASR-404 线索移送不存在');
  return x;
}

function findInspection(id: string): InspectionTask {
  const x = assuranceOpsState.inspections.find(t => t.id === id);
  if (!x) throw new Error('AUD-ASR-404 检查任务不存在');
  return x;
}

function findReport(id: string): AssuranceReport {
  const x = assuranceOpsState.reports.find(r => r.id === id);
  if (!x) throw new Error('AUD-ASR-404 监督报告不存在');
  return x;
}

// ---------------- 问题一本账 ----------------

export interface IssueQuery {
  source?: string | null;
  status?: string | null;
  severity?: string | null;
  keyword?: string;
  pageNum?: number;
  pageSize?: number;
}

export function issueList(query?: IssueQuery): PageData<OneIssue> {
  const text = kw(query?.keyword);
  const filtered = assuranceOpsState.issues.filter(i => {
    if (query?.source && i.source !== query.source) return false;
    if (query?.status && i.status !== query.status) return false;
    if (query?.severity && i.severity !== query.severity) return false;
    if (
      text &&
      !(
        i.title.toLowerCase().includes(text) ||
        i.code.toLowerCase().includes(text) ||
        i.unit.toLowerCase().includes(text) ||
        i.owner.toLowerCase().includes(text)
      )
    ) {
      return false;
    }
    return true;
  });
  return paginate(filtered, query?.pageNum, query?.pageSize);
}

export function issueGet(id: string): OneIssue {
  return findIssue(id);
}

export function issueStatus(id: string, status: IssueStatus): void {
  const x = findIssue(id);
  if (status === 'CLOSED' && x.status !== 'TO_VERIFY') throw new Error('待验证问题通过后方可销号');
  x.status = status;
  if (status === 'CLOSED') {
    x.progress = 100;
    x.timeline.push({ date: now(), action: '验收通过并销号', operator: '审计部' });
  } else if (status === 'TO_VERIFY') {
    x.progress = Math.max(x.progress, 90);
    x.timeline.push({ date: now(), action: '整改材料提交，转入待验证', operator: x.owner });
  } else {
    x.timeline.push({ date: now(), action: '状态更新为整改中', operator: x.owner });
  }
}

export interface IssueCmd {
  title: string;
  source: IssueSource;
  unit: string;
  category: string;
  severity: IssueSeverity;
  amount: number;
  owner: string;
  dept: string;
  deadline: string;
  facts: string;
}

export function issueCreate(cmd: IssueCmd): string {
  if (!cmd.title.trim()) throw new Error('请填写问题标题');
  const seq = assuranceOpsState.issues.length + 1;
  const id = `ISS-2026-${String(seq).padStart(2, '0')}`;
  assuranceOpsState.issues.unshift({
    id,
    code: id,
    title: cmd.title.trim(),
    source: cmd.source,
    unit: cmd.unit.trim() || '集团本部',
    category: cmd.category.trim() || '其他事项',
    severity: cmd.severity,
    amount: cmd.amount || 0,
    owner: cmd.owner.trim() || '待分配',
    dept: cmd.dept.trim() || '待分配部门',
    deadline: cmd.deadline || '2027-03-31',
    status: 'FIXING',
    progress: 10,
    relatedIssues: [],
    facts: cmd.facts.trim(),
    timeline: [{ date: now(), action: '问题登记入一本账', operator: '审计部' }],
    createdAt: now()
  });
  return id;
}

// ---------------- 监督协同 ----------------

export function mechanismList(): SynergyMechanism[] {
  return [...assuranceOpsState.mechanisms];
}

export function clueList(query?: { status?: string | null; keyword?: string }): ClueTransfer[] {
  const text = kw(query?.keyword);
  return assuranceOpsState.clues.filter(c => {
    if (query?.status && c.status !== query.status) return false;
    if (
      text &&
      !(
        c.matter.toLowerCase().includes(text) ||
        c.code.toLowerCase().includes(text) ||
        c.fromParty.toLowerCase().includes(text) ||
        c.toParty.toLowerCase().includes(text)
      )
    ) {
      return false;
    }
    return true;
  });
}

export function jointList(): JointInspection[] {
  return [...assuranceOpsState.joints];
}

export interface ClueCmd {
  fromParty: string;
  toParty: string;
  matter: string;
  deadline: string;
  remark: string;
}

export function clueCreate(cmd: ClueCmd): string {
  if (!cmd.matter.trim()) throw new Error('请填写移送事项');
  const seq = assuranceOpsState.clues.length + 1;
  const id = `cl-${String(seq).padStart(2, '0')}`;
  assuranceOpsState.clues.unshift({
    id,
    code: `CLUE-2026-${String(seq).padStart(2, '0')}`,
    fromParty: cmd.fromParty.trim() || '审计部',
    toParty: cmd.toParty.trim() || '审计部',
    matter: cmd.matter.trim(),
    status: 'PENDING',
    deadline: cmd.deadline || '2027-01-31',
    createdAt: now(),
    remark: cmd.remark.trim()
  });
  return id;
}

export function clueStatus(id: string, status: ClueStatus): void {
  const c = findClue(id);
  c.status = status;
}

// ---------------- 检查与督查 ----------------

export interface InspectionQuery {
  type?: string | null;
  status?: string | null;
  keyword?: string;
  pageNum?: number;
  pageSize?: number;
}

export function inspectionList(query?: InspectionQuery): PageData<InspectionTask> {
  const text = kw(query?.keyword);
  const filtered = assuranceOpsState.inspections.filter(t => {
    if (query?.type && t.type !== query.type) return false;
    if (query?.status && t.status !== query.status) return false;
    if (
      text &&
      !(
        t.name.toLowerCase().includes(text) ||
        t.code.toLowerCase().includes(text) ||
        t.target.toLowerCase().includes(text)
      )
    ) {
      return false;
    }
    return true;
  });
  return paginate(filtered, query?.pageNum, query?.pageSize);
}

export function inspectionGet(id: string): InspectionTask {
  return findInspection(id);
}

export interface OrderCmd {
  topic: string;
  owner: string;
  deadline: string;
}

export function inspectionOrderAdd(id: string, cmd: OrderCmd): void {
  const t = findInspection(id);
  if (!cmd.topic.trim()) throw new Error('请填写督办事项');
  t.orders.unshift({
    id: `so-${Date.now()}`,
    topic: cmd.topic.trim(),
    status: 'URGENT',
    deadline: cmd.deadline || '2027-01-31',
    owner: cmd.owner.trim() || '待分配'
  });
  if (t.status === 'PLANNED') t.status = 'DOING';
  t.updatedAt = now();
}

export function inspectionOrderDone(id: string, orderId: string): void {
  const t = findInspection(id);
  const o = t.orders.find(x => x.id === orderId);
  if (!o) throw new Error('督办单不存在');
  o.status = 'DONE';
  t.updatedAt = now();
}

// ---------------- 综合监督报告 ----------------

export interface ReportQuery {
  status?: string | null;
  keyword?: string;
  pageNum?: number;
  pageSize?: number;
}

export function reportList(query?: ReportQuery): PageData<AssuranceReport> {
  const text = kw(query?.keyword);
  const filtered = assuranceOpsState.reports.filter(r => {
    if (query?.status && r.status !== query.status) return false;
    if (
      text &&
      !(
        r.title.toLowerCase().includes(text) ||
        r.code.toLowerCase().includes(text) ||
        r.owner.toLowerCase().includes(text)
      )
    ) {
      return false;
    }
    return true;
  });
  return paginate(filtered, query?.pageNum, query?.pageSize);
}

export function reportGet(id: string): AssuranceReport {
  return findReport(id);
}

export function reportSubmit(id: string): void {
  const r = findReport(id);
  if (r.status !== 'DRAFT') throw new Error('仅草稿可提交审核');
  r.status = 'REVIEW';
}

export function reportIssue(id: string): void {
  const r = findReport(id);
  if (r.status !== 'REVIEW') throw new Error('仅审核中报告可签发');
  r.status = 'ISSUED';
  r.issuedAt = now();
}

export function reportSectionAdd(id: string, title: string, content: string): void {
  const r = findReport(id);
  if (!title.trim()) throw new Error('请填写章节标题');
  r.sections.push({ id: `rs-${Date.now()}`, title: title.trim(), content: content.trim() });
}

export function reportBlockAdd(id: string, label: string, value: string): void {
  const r = findReport(id);
  if (!label.trim()) throw new Error('请填写数据块名称');
  r.blocks.push({ id: `rb-${Date.now()}`, label: label.trim(), value: value.trim() || '—' });
}

// ============================================================================
// 20261227-C10 深度补齐：问题一本账 / 监督协同 / 检查督查 / 综合报告的增改删与子表维护。
// 仅改写前端演示内存库，刷新后由 resetAssuranceOpsDemo 复位；新增 ID 使用 c10- 前缀，不动既有种子 ID。
// ============================================================================

function c10Id(prefix: string): string {
  return `${prefix}-c10-${Date.now().toString(36)}-${Math.floor(Math.random() * 1e4).toString(36)}`;
}

function progressByStatus(status: InspectionStatus): number {
  if (status === 'DONE') return 100;
  if (status === 'DOING') return 30;
  return 0;
}

// ---- 问题一本账 ----

export type IssueUpdateCmd = IssueCmd;

export function issueUpdate(id: string, cmd: IssueUpdateCmd): void {
  const x = findIssue(id);
  if (x.status === 'CLOSED') throw new Error('已销号问题为只读台账，不可编辑');
  if (!cmd.title.trim()) throw new Error('请填写问题标题');
  Object.assign(x, {
    title: cmd.title.trim(),
    source: cmd.source,
    unit: cmd.unit.trim() || x.unit,
    category: cmd.category.trim() || x.category,
    severity: cmd.severity,
    amount: cmd.amount || 0,
    owner: cmd.owner.trim() || x.owner,
    dept: cmd.dept.trim() || x.dept,
    deadline: cmd.deadline || x.deadline,
    facts: cmd.facts.trim()
  });
}

export function issueRemove(id: string): void {
  const idx = assuranceOpsState.issues.findIndex(x => x.id === id);
  if (idx < 0) throw new Error('问题不存在或已删除');
  assuranceOpsState.issues.splice(idx, 1);
}

export function issueTimelineAdd(id: string, action: string, operator: string): void {
  const x = findIssue(id);
  if (!action.trim()) throw new Error('请填写整改/跟进记录内容');
  x.timeline.push({ date: now(), action: action.trim(), operator: operator.trim() || x.owner || '审计部' });
}

export function issueRelatedAdd(id: string, code: string): void {
  const x = findIssue(id);
  const c = code.trim();
  if (!c) throw new Error('请填写关联问题编号');
  if (!x.relatedIssues.includes(c)) x.relatedIssues.push(c);
}

export function issueRelatedRemove(id: string, code: string): void {
  const x = findIssue(id);
  x.relatedIssues = x.relatedIssues.filter(c => c !== code);
}

// ---- 监督协同：机制 / 线索 / 联合检查 ----

export interface MechanismCmd {
  counterpart: string;
  matter: string;
  frequency: string;
  ownerDept: string;
  status: SynergyMechanism['status'];
  note: string;
}

export function mechanismCreate(cmd: MechanismCmd): string {
  if (!cmd.counterpart.trim()) throw new Error('请填写协同单位');
  if (!cmd.matter.trim()) throw new Error('请填写协同事项');
  const id = c10Id('mech');
  assuranceOpsState.mechanisms.unshift({
    id,
    code: `SYN-C10-${String(assuranceOpsState.mechanisms.length + 1).padStart(2, '0')}`,
    counterpart: cmd.counterpart.trim(),
    matter: cmd.matter.trim(),
    frequency: cmd.frequency.trim() || '按需',
    ownerDept: cmd.ownerDept.trim() || '审计部',
    status: cmd.status,
    note: cmd.note.trim()
  });
  return id;
}

export function mechanismUpdate(id: string, cmd: MechanismCmd): void {
  const m = assuranceOpsState.mechanisms.find(x => x.id === id);
  if (!m) throw new Error('协同机制不存在');
  Object.assign(m, {
    counterpart: cmd.counterpart.trim() || m.counterpart,
    matter: cmd.matter.trim() || m.matter,
    frequency: cmd.frequency.trim() || m.frequency,
    ownerDept: cmd.ownerDept.trim() || m.ownerDept,
    status: cmd.status,
    note: cmd.note.trim()
  });
}

export function mechanismRemove(id: string): void {
  const idx = assuranceOpsState.mechanisms.findIndex(x => x.id === id);
  if (idx < 0) throw new Error('协同机制不存在');
  assuranceOpsState.mechanisms.splice(idx, 1);
}

export function clueRemove(id: string): void {
  const idx = assuranceOpsState.clues.findIndex(x => x.id === id);
  if (idx < 0) throw new Error('移送线索不存在');
  assuranceOpsState.clues.splice(idx, 1);
}

export interface JointCmd {
  title: string;
  parties: string;
  date: string;
  result: string;
}

export function jointCreate(cmd: JointCmd): string {
  if (!cmd.title.trim()) throw new Error('请填写联合检查名称');
  const id = c10Id('joint');
  assuranceOpsState.joints.unshift({
    id,
    code: `JNT-C10-${String(assuranceOpsState.joints.length + 1).padStart(2, '0')}`,
    title: cmd.title.trim(),
    parties: cmd.parties
      .split(/[,，、]/)
      .map(s => s.trim())
      .filter(Boolean),
    date: cmd.date || now().slice(0, 10),
    result: cmd.result.trim() || '进行中'
  });
  return id;
}

export function jointRemove(id: string): void {
  const idx = assuranceOpsState.joints.findIndex(x => x.id === id);
  if (idx < 0) throw new Error('联合检查记录不存在');
  assuranceOpsState.joints.splice(idx, 1);
}

// ---- 检查与督查 ----

export interface InspectionCmd {
  name: string;
  type: InspectionType;
  leadDept: string;
  target: string;
  startDate: string;
  endDate: string;
  owner: string;
  status: InspectionStatus;
}

export function inspectionCreate(cmd: InspectionCmd): string {
  if (!cmd.name.trim()) throw new Error('请填写检查任务名称');
  const id = c10Id('insp');
  assuranceOpsState.inspections.unshift({
    id,
    code: `INSP-C10-${String(assuranceOpsState.inspections.length + 1).padStart(2, '0')}`,
    name: cmd.name.trim(),
    type: cmd.type,
    leadDept: cmd.leadDept.trim() || '审计部',
    target: cmd.target.trim() || '集团本部及所属单位',
    startDate: cmd.startDate || now().slice(0, 10),
    endDate: cmd.endDate || '2027-03-31',
    status: cmd.status || 'PLANNED',
    progress: progressByStatus(cmd.status),
    orders: [],
    owner: cmd.owner.trim() || '待分配',
    updatedAt: now()
  });
  return id;
}

export function inspectionUpdate(id: string, cmd: InspectionCmd): void {
  const t = findInspection(id);
  Object.assign(t, {
    name: cmd.name.trim() || t.name,
    type: cmd.type,
    leadDept: cmd.leadDept.trim() || t.leadDept,
    target: cmd.target.trim() || t.target,
    startDate: cmd.startDate || t.startDate,
    endDate: cmd.endDate || t.endDate,
    owner: cmd.owner.trim() || t.owner,
    status: cmd.status,
    progress: cmd.status === 'DONE' ? 100 : t.progress,
    updatedAt: now()
  });
}

export function inspectionRemove(id: string): void {
  const idx = assuranceOpsState.inspections.findIndex(x => x.id === id);
  if (idx < 0) throw new Error('检查任务不存在');
  assuranceOpsState.inspections.splice(idx, 1);
}

export function inspectionOrderRemove(id: string, orderId: string): void {
  const t = findInspection(id);
  const idx = t.orders.findIndex(o => o.id === orderId);
  if (idx < 0) throw new Error('督办单不存在');
  t.orders.splice(idx, 1);
  t.updatedAt = now();
}

// ---- 综合监督报告 ----

export interface ReportCmd {
  title: string;
  period: string;
  owner: string;
  ownerDept: string;
  summary: string;
}

export function reportCreate(cmd: ReportCmd): string {
  if (!cmd.title.trim()) throw new Error('请填写报告标题');
  const id = c10Id('rpt');
  assuranceOpsState.reports.unshift({
    id,
    code: `RPT-C10-${String(assuranceOpsState.reports.length + 1).padStart(2, '0')}`,
    title: cmd.title.trim(),
    period: cmd.period.trim() || '2026 年度',
    status: 'DRAFT',
    owner: cmd.owner.trim() || '审计部',
    ownerDept: cmd.ownerDept.trim() || '审计部',
    sections: [],
    blocks: [],
    createdAt: now(),
    issuedAt: null,
    summary: cmd.summary.trim()
  });
  return id;
}

export function reportUpdate(id: string, cmd: ReportCmd): void {
  const r = findReport(id);
  if (r.status === 'ISSUED') throw new Error('已签发报告为只读台账，不可编辑');
  Object.assign(r, {
    title: cmd.title.trim() || r.title,
    period: cmd.period.trim() || r.period,
    owner: cmd.owner.trim() || r.owner,
    ownerDept: cmd.ownerDept.trim() || r.ownerDept,
    summary: cmd.summary.trim()
  });
}

export function reportRemove(id: string): void {
  const r = findReport(id);
  if (r.status === 'ISSUED') throw new Error('已签发报告不可删除，可保留台账');
  const idx = assuranceOpsState.reports.findIndex(x => x.id === id);
  assuranceOpsState.reports.splice(idx, 1);
}

export function reportSectionRemove(id: string, sectionId: string): void {
  const r = findReport(id);
  const idx = r.sections.findIndex(s => s.id === sectionId);
  if (idx < 0) throw new Error('章节不存在');
  r.sections.splice(idx, 1);
}

export function reportBlockRemove(id: string, blockId: string): void {
  const r = findReport(id);
  const idx = r.blocks.findIndex(b => b.id === blockId);
  if (idx < 0) throw new Error('数据块不存在');
  r.blocks.splice(idx, 1);
}
