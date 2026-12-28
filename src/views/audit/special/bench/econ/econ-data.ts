/**
 * 20261227：AUDIT-TOP-TIER 3.0 L1 —— 经济责任审计差异化标杆专版（econ bench）数据层。
 *
 * 边界与口径：
 * 1. 本文件全部为前端演示数据，新演示 ID 统一使用 `econb-` 前缀，不改动既有台账/种子 ID；
 *    leader.sourceRef 仅只读引用既有 special-core 台账编号（ERP-2026-xx），不回写。
 * 2. 金额严格分口径：decision.amountWan / finding.projectAmountWan = 项目涉及金额（决策/合同/费用发生口径）；
 *    finding.issueAmountWan = 问题金额（审计认定违规/损失口径），两者分列、不混用。
 * 3. 校验与 AI 研判均为本地确定性规则，不请求后端、不伪造模型调用；所有写操作仅组件内存态，刷新复位。
 * 4. 方法库口径（名称/依据/程序/指标）由组件经 getSpecialType('special/econ-resp') 读取，本文件只放专版穿透样本。
 */

// ---------------- 基础类型 ----------------

export type RespType = 'DIRECT' | 'SUPERVISORY' | 'LEADER';
export type Severity = 'HIGH' | 'MID' | 'LOW';
export type FindingStatus = 'OPEN' | 'RECTIFYING' | 'CLOSED';
export type DecisionCategory = '重大投资' | '资产处置' | '大额资金' | '对外担保' | '重大采购' | '重要人事' | '薪酬激励';
export type EconPostEval = 'DONE' | 'PARTIAL' | 'NONE' | 'NA';

export const RESP_TYPE_MAP: Record<RespType, string> = {
  DIRECT: '直接责任',
  SUPERVISORY: '主管责任',
  LEADER: '领导责任'
};

export const RESP_TYPE_ORDER: RespType[] = ['DIRECT', 'SUPERVISORY', 'LEADER'];

export const SEVERITY_MAP: Record<Severity, string> = {
  HIGH: '高',
  MID: '中',
  LOW: '低'
};

export const FINDING_STATUS_MAP: Record<FindingStatus, string> = {
  OPEN: '待整改',
  RECTIFYING: '整改中',
  CLOSED: '已闭环'
};

export const POST_EVAL_MAP: Record<EconPostEval, string> = {
  DONE: '已完成后评估',
  PARTIAL: '后评估不完整',
  NONE: '未开展后评估',
  NA: '不适用'
};

export function fmtWan(n: number): string {
  return Number(n || 0).toLocaleString('zh-CN', { maximumFractionDigits: 2 });
}

// ---------------- 被审计领导人员（econb- 独立样本，sourceRef 只读关联既有台账） ----------------

export interface EconLeader {
  id: string;
  sourceRef: string;
  name: string;
  orgName: string;
  position: string;
  tenureStart: string;
  tenureEnd: string;
  auditYear: number;
  auditStatus: 'REPORTED' | 'ONGOING' | 'CLOSED';
  /** 该领导人员本级重大事项审批权限（万元），用于越权决策校验 */
  authorityLimitWan: number;
  tenureSummary: string;
}

export const ECON_LEADERS: EconLeader[] = [
  {
    id: 'econb-leader-01',
    sourceRef: 'ERP-2026-03',
    name: '赵洪斌',
    orgName: '装备制造子公司',
    position: '执行董事、总经理',
    tenureStart: '2020-01-01',
    tenureEnd: '2025-12-31',
    auditYear: 2026,
    auditStatus: 'REPORTED',
    authorityLimitWan: 2000,
    tenureSummary: '任期内主导产线投资与旧厂区处置，穿透样本集中在资产处置、资金预付、采购招标与对外担保。'
  },
  {
    id: 'econb-leader-02',
    sourceRef: 'ERP-2026-02',
    name: '林淑华',
    orgName: '华东区域事业部',
    position: '党委书记、总经理',
    tenureStart: '2021-07-01',
    tenureEnd: '2026-06-30',
    auditYear: 2026,
    auditStatus: 'ONGOING',
    authorityLimitWan: 1500,
    tenureSummary: '在途审计项目，专版列示审计疑点（尚未计入台账已认定问题数），重点核查传签决策与保理保证金。'
  },
  {
    id: 'econb-leader-03',
    sourceRef: 'ERP-2026-01',
    name: '陈国栋',
    orgName: '集团本部经营管理部',
    position: '总经理',
    tenureStart: '2022-03-01',
    tenureEnd: '2026-02-28',
    auditYear: 2026,
    auditStatus: 'REPORTED',
    authorityLimitWan: 3000,
    tenureSummary: '经营业绩总体完成较好，专版样本聚焦超权限资金归集与职务消费合规性。'
  },
  {
    id: 'econb-leader-04',
    sourceRef: 'ERP-2026-06',
    name: '吴丽华',
    orgName: '金融服务子公司',
    position: '董事长',
    tenureStart: '2019-05-01',
    tenureEnd: '2025-04-30',
    auditYear: 2025,
    auditStatus: 'CLOSED',
    authorityLimitWan: 5000,
    tenureSummary: '任期已归档，样本聚焦基金出资越权与投后评价缺位，整改已闭环。'
  }
];

// ---------------- 权力事项 × 审计关注点 × 责任类型映射矩阵 ----------------

export interface EconPowerItem {
  id: string;
  name: string;
  category: string;
  /** 权力运行关键节点与审计关注点 */
  focus: string[];
  /** 该权力事项常见责任类型 */
  respTypes: RespType[];
  /** 对应方法库审计程序编号（special-catalog P-xx，只读引用） */
  programCode: string;
  authorityNote: string;
}

export const ECON_POWER_MATRIX: EconPowerItem[] = [
  {
    id: 'econb-pow-01',
    name: '重大经济决策（三重一大）',
    category: '重大决策',
    focus: ['党委会前置研究', '集体决策与表决', '会议记录纪要', '决策后评估与纠偏'],
    respTypes: ['DIRECT', 'SUPERVISORY', 'LEADER'],
    programCode: 'P-01',
    authorityNote: '重大决策、重要人事、重大项目、大额资金必须经集体研究，不得以传签圈阅替代会议决策。'
  },
  {
    id: 'econb-pow-02',
    name: '大额资金审批与资金运作',
    category: '资金管理',
    focus: ['审批权限与拆分规避', '付款与合同/发票一致性', '银行 U 盾与印章分管', '资金归集与拆借'],
    respTypes: ['DIRECT', 'SUPERVISORY'],
    programCode: 'P-08',
    authorityNote: '大额资金运作属三重一大；同一项目不得化整为零规避集体决策与上级审批。'
  },
  {
    id: 'econb-pow-03',
    name: '重大投资与并购重组',
    category: '投资管理',
    focus: ['可研论证与尽职调查', '集体决策与权限', '投后评价与减值', '损失追责'],
    respTypes: ['DIRECT', 'SUPERVISORY', 'LEADER'],
    programCode: 'P-08',
    authorityNote: '重大投资须履行可研、法律审查、集体决策与投后评价，超权限事项报集团审批。'
  },
  {
    id: 'econb-pow-04',
    name: '物资采购与招标投标',
    category: '采购招标',
    focus: ['应招未招与程序倒置', '围标串标与关联供应商', '先签合同后补招标', '验收与付款控制'],
    respTypes: ['DIRECT', 'SUPERVISORY'],
    programCode: 'P-01',
    authorityNote: '达到招标标准的采购必须先招标后签约，严禁先实施后补程序。'
  },
  {
    id: 'econb-pow-05',
    name: '重要人事任免与轮岗',
    category: '人事任免',
    focus: ['集体研究与任前廉洁把关', '任职回避与轮岗', '关键岗位不相容分离', '兼职取酬'],
    respTypes: ['SUPERVISORY', 'LEADER'],
    programCode: 'P-05',
    authorityNote: '重要人事任免经党委集体研究，关键岗位定期轮岗，严格执行任职回避。'
  },
  {
    id: 'econb-pow-06',
    name: '资产处置与产权转让',
    category: '资产管理',
    focus: ['资产评估与进场交易', '受让方关联关系', '低价转让与无偿划转', '处置收入与账务核销'],
    respTypes: ['DIRECT', 'SUPERVISORY', 'LEADER'],
    programCode: 'P-03',
    authorityNote: '国有资产转让必须评估并进场公开交易，严禁协议转让给关联方造成流失。'
  },
  {
    id: 'econb-pow-07',
    name: '对外担保与资金拆借',
    category: '担保拆借',
    focus: ['担保审批与反担保', '担保余额比例控制', '被担保方关联关系', '拆借资金回收'],
    respTypes: ['DIRECT', 'SUPERVISORY', 'LEADER'],
    programCode: 'P-08',
    authorityNote: '对外担保须集体决策、法律审查并落实反担保，不得超净资产比例与权限。'
  },
  {
    id: 'econb-pow-08',
    name: '薪酬激励与职务消费',
    category: '薪酬消费',
    focus: ['工资总额与负责人薪酬', '绩效年薪/任期激励兑现', '违规报销与超标准接待', '兼职取酬上缴'],
    respTypes: ['DIRECT', 'SUPERVISORY'],
    programCode: 'P-04',
    authorityNote: '薪酬兑现以审计核实的考核结果为依据，职务消费执行中央八项规定精神。'
  }
];

// ---------------- “三重一大”决策台账与合规性校验 ----------------

export interface EconEvidenceItem {
  name: string;
  present: boolean;
  source: string;
}

export interface EconDecision {
  id: string;
  leaderId: string;
  powerId: string;
  title: string;
  category: DecisionCategory;
  meetingName: string;
  /** 会议日期；空串表示无会议记录（应上会未上会/传签） */
  meetingDate: string;
  execDate: string;
  /** 项目涉及金额（决策事项口径，万元） */
  amountWan: number;
  /** 该事项本级审批权限（万元） */
  authorityLimitWan: number;
  preReview: boolean;
  legalReview: boolean;
  collective: boolean;
  minutesComplete: boolean;
  attendees: number;
  requiredAttendees: number;
  voteFor: number;
  voteAgainst: number;
  voteAbstain: number;
  postEval: EconPostEval;
  status: '已执行' | '执行中' | '已终止';
  /** 化整为零分组：同组多笔合计超 splitLimitWan 即命中 */
  splitGroup?: string;
  splitLimitWan?: number;
  contractDate?: string;
  bidDate?: string;
  evidence: EconEvidenceItem[];
  note?: string;
}

export const ECON_DECISIONS: EconDecision[] = [
  // ===== 赵洪斌（econb-leader-01）：6 项，覆盖全部典型命中 =====
  {
    id: 'econb-dec-101',
    leaderId: 'econb-leader-01',
    powerId: 'econb-pow-03',
    title: '年产 2 万台精密传动部件产线建设项目',
    category: '重大投资',
    meetingName: '党委会 2022 年第 9 次会议',
    meetingDate: '2022-05-18',
    execDate: '2022-06-02',
    amountWan: 8600,
    authorityLimitWan: 10000,
    preReview: true,
    legalReview: true,
    collective: true,
    minutesComplete: true,
    attendees: 9,
    requiredAttendees: 9,
    voteFor: 9,
    voteAgainst: 0,
    voteAbstain: 0,
    postEval: 'NONE',
    status: '已执行',
    evidence: [
      { name: '党委会会议纪要', present: true, source: '党办纪要库' },
      { name: '可研报告与法律审查意见', present: true, source: '投资部/法务部' },
      { name: '决策后评估报告', present: false, source: '投资部（缺失）' }
    ],
    note: '达产率仅达可研 61%，未按制度开展决策后评估。'
  },
  {
    id: 'econb-dec-102',
    leaderId: 'econb-leader-01',
    powerId: 'econb-pow-06',
    title: '旧厂区土地及地上厂房协议转让（受让方：恒远置业）',
    category: '资产处置',
    meetingName: '',
    meetingDate: '',
    execDate: '2023-10-20',
    amountWan: 4200,
    authorityLimitWan: 3000,
    preReview: false,
    legalReview: false,
    collective: false,
    minutesComplete: false,
    attendees: 0,
    requiredAttendees: 9,
    voteFor: 0,
    voteAgainst: 0,
    voteAbstain: 0,
    postEval: 'NONE',
    status: '已执行',
    evidence: [
      { name: '资产转让合同', present: true, source: '合同系统 HT-2023-118' },
      { name: '资产评估报告', present: false, source: '评估机构（缺失）' },
      { name: '进场交易凭证', present: false, source: '产权交易所（缺失）' },
      { name: 'OA 付款审批单', present: true, source: 'OA 审批流' },
      { name: '受让方工商关联信息', present: true, source: '工商数据穿透' }
    ],
    note: '合同签订并收款后补走审批，受让方为原分管副总亲属持股企业。'
  },
  {
    id: 'econb-dec-103',
    leaderId: 'econb-leader-01',
    powerId: 'econb-pow-02',
    title: '向恒远精密设备公司预付设备款（第一笔）',
    category: '大额资金',
    meetingName: '总经理办公会 2024 年第 14 次会议',
    meetingDate: '2024-03-11',
    execDate: '2024-03-15',
    amountWan: 900,
    authorityLimitWan: 1000,
    preReview: true,
    legalReview: false,
    collective: true,
    minutesComplete: true,
    attendees: 7,
    requiredAttendees: 7,
    voteFor: 7,
    voteAgainst: 0,
    voteAbstain: 0,
    postEval: 'NA',
    status: '执行中',
    splitGroup: 'econb-split-01',
    splitLimitWan: 1000,
    evidence: [
      { name: '总办会纪要', present: true, source: '总办会纪要库' },
      { name: '设备采购合同', present: true, source: '合同系统' },
      { name: '付款凭证', present: true, source: '司库系统' }
    ],
    note: '与第二笔预付款对应同一设备采购项目，合计 1800 万元。'
  },
  {
    id: 'econb-dec-104',
    leaderId: 'econb-leader-01',
    powerId: 'econb-pow-02',
    title: '向恒远精密设备公司预付设备款（第二笔）',
    category: '大额资金',
    meetingName: '',
    meetingDate: '',
    execDate: '2024-04-02',
    amountWan: 900,
    authorityLimitWan: 1000,
    preReview: false,
    legalReview: false,
    collective: false,
    minutesComplete: false,
    attendees: 0,
    requiredAttendees: 7,
    voteFor: 0,
    voteAgainst: 0,
    voteAbstain: 0,
    postEval: 'NA',
    status: '执行中',
    splitGroup: 'econb-split-01',
    splitLimitWan: 1000,
    evidence: [
      { name: 'OA 付款审批单（传签）', present: true, source: 'OA 审批流' },
      { name: '付款凭证', present: true, source: '司库系统' },
      { name: '会议纪要', present: false, source: '总办会（缺失）' }
    ],
    note: '以总经理传签替代会议决策，第二笔未上会。'
  },
  {
    id: 'econb-dec-105',
    leaderId: 'econb-leader-01',
    powerId: 'econb-pow-04',
    title: '总部办公楼改造装修工程采购',
    category: '重大采购',
    meetingName: '总经理办公会 2024 年第 21 次会议',
    meetingDate: '2024-08-19',
    execDate: '2024-08-25',
    amountWan: 680,
    authorityLimitWan: 1000,
    preReview: true,
    legalReview: true,
    collective: true,
    minutesComplete: true,
    attendees: 7,
    requiredAttendees: 7,
    voteFor: 7,
    voteAgainst: 0,
    voteAbstain: 0,
    postEval: 'NA',
    status: '已执行',
    contractDate: '2024-08-25',
    bidDate: '2024-09-10',
    evidence: [
      { name: '总办会纪要', present: true, source: '总办会纪要库' },
      { name: '装修工程合同', present: true, source: '合同系统 HT-2024-207' },
      { name: '招标评标资料', present: true, source: '采购平台（晚于合同）' }
    ],
    note: '合同签订在先，招标程序在后，程序倒置。'
  },
  {
    id: 'econb-dec-106',
    leaderId: 'econb-leader-01',
    powerId: 'econb-pow-07',
    title: '为参股公司宏远重工提供连带责任担保',
    category: '对外担保',
    meetingName: '党委会 2025 年第 4 次会议',
    meetingDate: '2025-01-16',
    execDate: '2025-01-22',
    amountWan: 2300,
    authorityLimitWan: 2000,
    preReview: true,
    legalReview: false,
    collective: true,
    minutesComplete: false,
    attendees: 7,
    requiredAttendees: 9,
    voteFor: 5,
    voteAgainst: 1,
    voteAbstain: 1,
    postEval: 'NONE',
    status: '执行中',
    evidence: [
      { name: '党委会会议纪要（仅结论）', present: true, source: '党办纪要库' },
      { name: '法律审查意见', present: false, source: '法务部（缺失）' },
      { name: '反担保协议', present: false, source: '法务/财务（缺失）' },
      { name: '担保合同', present: true, source: '合同系统' }
    ],
    note: '被担保方资产负债率 81%，无反担保措施，担保余额超本级权限。'
  },

  // ===== 林淑华（econb-leader-02）：4 项，含在途疑点 =====
  {
    id: 'econb-dec-201',
    leaderId: 'econb-leader-02',
    powerId: 'econb-pow-03',
    title: '华东区域仓储物流中心扩建项目',
    category: '重大投资',
    meetingName: '党委会 2022 年第 12 次会议',
    meetingDate: '2022-09-08',
    execDate: '2022-10-12',
    amountWan: 6200,
    authorityLimitWan: 8000,
    preReview: true,
    legalReview: true,
    collective: true,
    minutesComplete: true,
    attendees: 9,
    requiredAttendees: 9,
    voteFor: 8,
    voteAgainst: 0,
    voteAbstain: 1,
    postEval: 'PARTIAL',
    status: '执行中',
    evidence: [
      { name: '会议纪要与表决记录', present: true, source: '党办纪要库' },
      { name: '可研与法律审查', present: true, source: '投资部/法务部' },
      { name: '投后评估报告（仅进度）', present: true, source: '投资部' }
    ],
    note: '后评估仅覆盖建设进度，未复核达产与收益指标。'
  },
  {
    id: 'econb-dec-202',
    leaderId: 'econb-leader-02',
    powerId: 'econb-pow-04',
    title: '区域 IT 系统运维服务采购（三年期）',
    category: '重大采购',
    meetingName: '总经理办公会 2023 年第 11 次会议',
    meetingDate: '2023-06-15',
    execDate: '2023-07-01',
    amountWan: 460,
    authorityLimitWan: 500,
    preReview: true,
    legalReview: true,
    collective: true,
    minutesComplete: true,
    attendees: 7,
    requiredAttendees: 7,
    voteFor: 7,
    voteAgainst: 0,
    voteAbstain: 0,
    postEval: 'NA',
    status: '已执行',
    evidence: [
      { name: '会议纪要', present: true, source: '总办会纪要库' },
      { name: '招标与合同资料', present: true, source: '采购平台/合同系统' },
      { name: '验收记录', present: true, source: 'IT 部' }
    ],
    note: '程序与资料完整，验收资料归档规范。'
  },
  {
    id: 'econb-dec-203',
    leaderId: 'econb-leader-02',
    powerId: 'econb-pow-02',
    title: '应收账款保理业务保证金缴存',
    category: '大额资金',
    meetingName: '',
    meetingDate: '',
    execDate: '2024-11-22',
    amountWan: 1200,
    authorityLimitWan: 1500,
    preReview: true,
    legalReview: true,
    collective: false,
    minutesComplete: false,
    attendees: 0,
    requiredAttendees: 7,
    voteFor: 0,
    voteAgainst: 0,
    voteAbstain: 0,
    postEval: 'NA',
    status: '执行中',
    evidence: [
      { name: '传签审批单', present: true, source: 'OA 审批流' },
      { name: '保理合同与保证金回单', present: true, source: '司库系统' },
      { name: '集体决策会议纪要', present: false, source: '总办会（缺失）' }
    ],
    note: '以传签替代集体决策，保理底层应收账款真实性待核。'
  },
  {
    id: 'econb-dec-204',
    leaderId: 'econb-leader-02',
    powerId: 'econb-pow-06',
    title: '淘汰老旧叉车及搬运设备处置',
    category: '资产处置',
    meetingName: '总经理办公会 2025 年第 6 次会议',
    meetingDate: '2025-03-12',
    execDate: '2025-03-28',
    amountWan: 86,
    authorityLimitWan: 500,
    preReview: true,
    legalReview: true,
    collective: true,
    minutesComplete: true,
    attendees: 7,
    requiredAttendees: 7,
    voteFor: 7,
    voteAgainst: 0,
    voteAbstain: 0,
    postEval: 'NA',
    status: '已执行',
    evidence: [
      { name: '评估报告', present: true, source: '评估机构' },
      { name: '进场交易成交确认', present: true, source: '产权交易所' },
      { name: '处置收入入账凭证', present: true, source: '财务共享' }
    ],
    note: '评估、进场、入账完整。'
  },

  // ===== 陈国栋（econb-leader-03）：4 项 =====
  {
    id: 'econb-dec-301',
    leaderId: 'econb-leader-03',
    powerId: 'econb-pow-01',
    title: '集团数字化转型三年规划及首期预算',
    category: '重大投资',
    meetingName: '党委会 2023 年第 7 次会议',
    meetingDate: '2023-04-18',
    execDate: '2023-05-06',
    amountWan: 3500,
    authorityLimitWan: 5000,
    preReview: true,
    legalReview: true,
    collective: true,
    minutesComplete: true,
    attendees: 11,
    requiredAttendees: 11,
    voteFor: 11,
    voteAgainst: 0,
    voteAbstain: 0,
    postEval: 'DONE',
    status: '执行中',
    evidence: [
      { name: '党委会纪要与表决记录', present: true, source: '党办纪要库' },
      { name: '规划论证与法律审查', present: true, source: '战略部/法务部' },
      { name: '年度评估报告', present: true, source: '战略部' }
    ],
    note: '决策与后评估闭环完整。'
  },
  {
    id: 'econb-dec-302',
    leaderId: 'econb-leader-03',
    powerId: 'econb-pow-05',
    title: '供应链中心主任人选任免',
    category: '重要人事',
    meetingName: '党委会 2023 年第 14 次会议',
    meetingDate: '2023-08-22',
    execDate: '2023-08-30',
    amountWan: 0,
    authorityLimitWan: 0,
    preReview: false,
    legalReview: false,
    collective: true,
    minutesComplete: true,
    attendees: 11,
    requiredAttendees: 11,
    voteFor: 10,
    voteAgainst: 0,
    voteAbstain: 1,
    postEval: 'NA',
    status: '已执行',
    evidence: [
      { name: '党委会任免纪要', present: true, source: '党办纪要库' },
      { name: '任前廉洁意见', present: true, source: '纪检监察组' }
    ],
    note: '人事任免集体研究，任前廉洁把关齐全。'
  },
  {
    id: 'econb-dec-303',
    leaderId: 'econb-leader-03',
    powerId: 'econb-pow-08',
    title: '2024 年度负责人绩效年薪兑现方案',
    category: '薪酬激励',
    meetingName: '党委会 2025 年第 3 次会议',
    meetingDate: '2025-02-10',
    execDate: '2025-02-20',
    amountWan: 186,
    authorityLimitWan: 500,
    preReview: false,
    legalReview: true,
    collective: true,
    minutesComplete: true,
    attendees: 11,
    requiredAttendees: 11,
    voteFor: 11,
    voteAgainst: 0,
    voteAbstain: 0,
    postEval: 'NA',
    status: '已执行',
    evidence: [
      { name: '党委会纪要', present: true, source: '党办纪要库' },
      { name: '考核结果与薪酬清算表', present: true, source: 'HR/财务部' }
    ],
    note: '薪酬兑现程序合规，但专项奖励发放另有疑点（见问题清单）。'
  },
  {
    id: 'econb-dec-304',
    leaderId: 'econb-leader-03',
    powerId: 'econb-pow-02',
    title: '向集团财务公司集中归集资金',
    category: '大额资金',
    meetingName: '总经理办公会 2024 年第 24 次会议',
    meetingDate: '2024-12-20',
    execDate: '2024-12-25',
    amountWan: 5000,
    authorityLimitWan: 3000,
    preReview: true,
    legalReview: true,
    collective: true,
    minutesComplete: true,
    attendees: 9,
    requiredAttendees: 9,
    voteFor: 9,
    voteAgainst: 0,
    voteAbstain: 0,
    postEval: 'NA',
    status: '执行中',
    evidence: [
      { name: '总办会纪要', present: true, source: '总办会纪要库' },
      { name: '资金归集协议', present: true, source: '司库系统' },
      { name: '集团审批文件', present: false, source: '集团财务部（缺失）' }
    ],
    note: '金额超本级权限 2000 万元，未报集团审批即归集。'
  },

  // ===== 吴丽华（econb-leader-04）：3 项 =====
  {
    id: 'econb-dec-401',
    leaderId: 'econb-leader-04',
    powerId: 'econb-pow-07',
    title: '为全资子公司银行授信提供连带责任担保',
    category: '对外担保',
    meetingName: '党委会 2021 年第 8 次会议',
    meetingDate: '2021-06-15',
    execDate: '2021-06-28',
    amountWan: 3000,
    authorityLimitWan: 5000,
    preReview: true,
    legalReview: true,
    collective: true,
    minutesComplete: true,
    attendees: 9,
    requiredAttendees: 9,
    voteFor: 9,
    voteAgainst: 0,
    voteAbstain: 0,
    postEval: 'DONE',
    status: '已执行',
    evidence: [
      { name: '党委会纪要', present: true, source: '党办纪要库' },
      { name: '法律审查意见', present: true, source: '法务部' },
      { name: '担保到期解除凭证', present: true, source: '司库系统' }
    ],
    note: '对全资子公司担保，程序完整且已按期解除。'
  },
  {
    id: 'econb-dec-402',
    leaderId: 'econb-leader-04',
    powerId: 'econb-pow-03',
    title: '金融科技股权投资基金 LP 出资',
    category: '重大投资',
    meetingName: '党委会 2022 年第 16 次会议',
    meetingDate: '2022-10-25',
    execDate: '2022-11-10',
    amountWan: 12000,
    authorityLimitWan: 10000,
    preReview: true,
    legalReview: true,
    collective: true,
    minutesComplete: true,
    attendees: 9,
    requiredAttendees: 9,
    voteFor: 8,
    voteAgainst: 0,
    voteAbstain: 1,
    postEval: 'NONE',
    status: '执行中',
    evidence: [
      { name: '党委会纪要与表决记录', present: true, source: '党办纪要库' },
      { name: '基金合伙协议与尽调报告', present: true, source: '投资部' },
      { name: '投后评价报告', present: false, source: '投资部（缺失）' }
    ],
    note: '出资额超本级权限 2000 万元，且未开展投后评价。'
  },
  {
    id: 'econb-dec-403',
    leaderId: 'econb-leader-04',
    powerId: 'econb-pow-01',
    title: '存量不良资产批量处置方案',
    category: '资产处置',
    meetingName: '党委会 2024 年第 2 次会议',
    meetingDate: '2024-01-18',
    execDate: '2024-02-02',
    amountWan: 2600,
    authorityLimitWan: 3000,
    preReview: true,
    legalReview: true,
    collective: true,
    minutesComplete: true,
    attendees: 9,
    requiredAttendees: 9,
    voteFor: 9,
    voteAgainst: 0,
    voteAbstain: 0,
    postEval: 'DONE',
    status: '已执行',
    evidence: [
      { name: '党委会纪要', present: true, source: '党办纪要库' },
      { name: '评估与竞价资料', present: true, source: '资产部' },
      { name: '处置后评价', present: true, source: '资产部' }
    ],
    note: '公开竞价处置，程序与后评价完整。'
  }
];

// ---------------- 合规性校验规则引擎（确定性，本地运行） ----------------

export type EconHitCode =
  | 'MEETING_MISSING'
  | 'NO_PRE_REVIEW'
  | 'NO_LEGAL_REVIEW'
  | 'NO_COLLECTIVE'
  | 'MINUTES_MISSING'
  | 'QUORUM_SHORT'
  | 'OVER_AUTHORITY'
  | 'EXEC_BEFORE_MEETING'
  | 'BID_AFTER_CONTRACT'
  | 'SPLIT_PAYMENT'
  | 'NO_POST_EVAL'
  | 'POST_EVAL_PARTIAL';

export interface EconHit {
  code: EconHitCode;
  label: string;
  level: Severity;
  detail: string;
  evidence: string[];
}

export interface EconDecisionHitRow {
  decisionId: string;
  hits: EconHit[];
}

const PRE_REVIEW_CATS = new Set<DecisionCategory>(['重大投资', '资产处置', '对外担保', '大额资金', '重大采购']);
const LEGAL_REVIEW_CATS = new Set<DecisionCategory>(['重大投资', '资产处置', '对外担保', '重大采购']);
const POST_EVAL_CATS = new Set<DecisionCategory>(['重大投资', '资产处置', '对外担保']);

export const HIT_META: Record<EconHitCode, { label: string; level: Severity }> = {
  MEETING_MISSING: { label: '应上会未上会', level: 'HIGH' },
  NO_PRE_REVIEW: { label: '未履行党委前置研究', level: 'HIGH' },
  NO_LEGAL_REVIEW: { label: '未经法律合规审查', level: 'HIGH' },
  NO_COLLECTIVE: { label: '未集体决策（传签/圈阅替代）', level: 'HIGH' },
  MINUTES_MISSING: { label: '会议记录或纪要缺失', level: 'MID' },
  QUORUM_SHORT: { label: '参会人数/表决未达要求', level: 'HIGH' },
  OVER_AUTHORITY: { label: '越权决策（超审批权限）', level: 'HIGH' },
  EXEC_BEFORE_MEETING: { label: '先执行后补会', level: 'HIGH' },
  BID_AFTER_CONTRACT: { label: '先签合同后履行招标程序', level: 'HIGH' },
  SPLIT_PAYMENT: { label: '化整为零规避审批', level: 'HIGH' },
  NO_POST_EVAL: { label: '决策后评估缺位', level: 'MID' },
  POST_EVAL_PARTIAL: { label: '决策后评估不完整', level: 'LOW' }
};

function hit(code: EconHitCode, detail: string, evidence: string[]): EconHit {
  return { code, label: HIT_META[code].label, level: HIT_META[code].level, detail, evidence };
}

/** 程序合规类校验：应上会、前置研究、法律审查、集体决策、纪要与表决人数 */
function checkProcedureHits(d: EconDecision): EconHit[] {
  const hits: EconHit[] = [];
  const presentEvidence = d.evidence.filter(e => e.present).map(e => e.name);
  const missingEvidence = d.evidence.filter(e => !e.present).map(e => e.name);

  if (d.amountWan > 0 && !d.meetingDate) {
    hits.push(
      hit(
        'MEETING_MISSING',
        `事项金额 ${fmtWan(d.amountWan)} 万元，无会议名称与会议日期，应纳入三重一大集体决策而未上会。`,
        ['OA 审批流/传签记录', ...missingEvidence]
      )
    );
  }
  if (PRE_REVIEW_CATS.has(d.category) && !d.preReview) {
    hits.push(
      hit('NO_PRE_REVIEW', `「${d.category}」属重大经营管理事项，未见党委（党组）前置研究讨论记录。`, [
        '党委前置研究记录（缺失）'
      ])
    );
  }
  if (LEGAL_REVIEW_CATS.has(d.category) && !d.legalReview) {
    hits.push(
      hit('NO_LEGAL_REVIEW', `「${d.category}」事项按制度应经法律合规审查，未发现审查意见。`, [
        '法律合规审查意见书（缺失）'
      ])
    );
  }
  if (!d.collective) {
    hits.push(
      hit('NO_COLLECTIVE', '决策以传签、圈阅或个人审批替代会议集体决策，不符合三重一大决策制度。', [
        '传签/圈阅审批单',
        ...presentEvidence
      ])
    );
  }
  if (!d.minutesComplete) {
    hits.push(
      hit('MINUTES_MISSING', '会议纪要要素不全或缺失（缺表决情况、表态记录或参会签字）。', [
        '会议纪要/记录（缺失或不完整）',
        ...presentEvidence
      ])
    );
  }
  if (d.meetingDate && (d.attendees < d.requiredAttendees || d.voteFor <= Math.floor(d.attendees / 2))) {
    hits.push(
      hit(
        'QUORUM_SHORT',
        `参会 ${d.attendees}/${d.requiredAttendees} 人，同意 ${d.voteFor} 票（反对 ${d.voteAgainst}、弃权 ${d.voteAbstain}），未达章程规定的人数或表决比例。`,
        ['会议签到表', '表决票/纪要表决记录']
      )
    );
  }
  return hits;
}

/** 权限、时序、拆分规避与决策后评估类校验 */
function checkExecutionHits(d: EconDecision, groupTotalWan?: number): EconHit[] {
  const hits: EconHit[] = [];

  if (d.amountWan > 0 && d.amountWan > d.authorityLimitWan) {
    hits.push(
      hit(
        'OVER_AUTHORITY',
        `决策金额 ${fmtWan(d.amountWan)} 万元超过本级审批权限 ${fmtWan(d.authorityLimitWan)} 万元，应报上级/董事会审批而未报。`,
        ['授权管理办法', 'OA 审批权限配置', '上级审批文件（缺失）']
      )
    );
  }
  if (d.meetingDate && d.execDate && d.execDate < d.meetingDate) {
    hits.push(
      hit('EXEC_BEFORE_MEETING', `执行/付款日期 ${d.execDate} 早于会议决策日期 ${d.meetingDate}，存在先执行后补会。`, [
        '合同/付款凭证日期',
        '会议纪要日期'
      ])
    );
  }
  if (d.contractDate && d.bidDate && d.contractDate < d.bidDate) {
    hits.push(
      hit('BID_AFTER_CONTRACT', `合同签订日期 ${d.contractDate} 早于招标/定标日期 ${d.bidDate}，招标程序倒置。`, [
        '合同签订页',
        '中标通知书/评标报告'
      ])
    );
  }
  if (
    d.splitGroup &&
    d.splitLimitWan &&
    groupTotalWan !== undefined &&
    groupTotalWan > d.splitLimitWan &&
    d.amountWan <= d.authorityLimitWan
  ) {
    hits.push(
      hit(
        'SPLIT_PAYMENT',
        `同一项目分拆为多笔付款，组合计 ${fmtWan(groupTotalWan)} 万元超过单笔权限 ${fmtWan(d.splitLimitWan)} 万元，疑似化整为零规避审批。`,
        ['同项目合同/订单台账', '司库付款流水', 'OA 审批流']
      )
    );
  }
  if (POST_EVAL_CATS.has(d.category)) {
    if (d.postEval === 'NONE') {
      hits.push(
        hit('NO_POST_EVAL', '重大投资/资产处置/担保事项未按制度开展决策后评估，决策效果无法追溯评价。', [
          '决策后评估报告（缺失）',
          '投后管理台账'
        ])
      );
    } else if (d.postEval === 'PARTIAL') {
      hits.push(
        hit('POST_EVAL_PARTIAL', '后评估仅覆盖建设进度等部分内容，未对收益、风险与达产情况进行评价。', [
          '阶段性后评估材料'
        ])
      );
    }
  }
  return hits;
}

/** 校验单个决策事项；groupTotalWan 为同拆分组合计金额（由 validateDecisionList 预计算） */
export function validateDecision(d: EconDecision, groupTotalWan?: number): EconHit[] {
  return [...checkProcedureHits(d), ...checkExecutionHits(d, groupTotalWan)];
}

/** 批量校验：预计算拆分组合计，返回按决策 ID 索引的命中表与扁平命中列表 */
export function validateDecisionList(list: EconDecision[]): {
  byId: Record<string, EconHit[]>;
  rows: EconDecisionHitRow[];
  flat: Array<EconHit & { decisionId: string }>;
} {
  const groupTotals = new Map<string, number>();
  list.forEach(d => {
    if (d.splitGroup) groupTotals.set(d.splitGroup, (groupTotals.get(d.splitGroup) || 0) + d.amountWan);
  });
  const byId: Record<string, EconHit[]> = {};
  const rows: EconDecisionHitRow[] = [];
  const flat: Array<EconHit & { decisionId: string }> = [];
  list.forEach(d => {
    const hits = validateDecision(d, d.splitGroup ? groupTotals.get(d.splitGroup) : undefined);
    byId[d.id] = hits;
    rows.push({ decisionId: d.id, hits });
    hits.forEach(h => flat.push({ ...h, decisionId: d.id }));
  });
  return { byId, rows, flat };
}

// ---------------- 任期经营业绩综合评价画像 ----------------

export interface EconScoreDim {
  key: string;
  name: string;
  weight: number;
  score: number;
  note: string;
}

export interface EconTenureTrendPoint {
  phase: '任初' | '任中' | '任末';
  year: string;
  score: number;
  assetGrowthPct: number;
}

export interface EconLeaderScore {
  leaderId: string;
  dims: EconScoreDim[];
  trend: EconTenureTrendPoint[];
}

export const ECON_SCORES: EconLeaderScore[] = [
  {
    leaderId: 'econb-leader-01',
    dims: [
      {
        key: 'result',
        name: '经营成果',
        weight: 20,
        score: 72,
        note: '收入年均增长 6.8%，但产线达产率仅 61%，毛利率连续两年下滑。'
      },
      {
        key: 'compliance',
        name: '合规内控',
        weight: 18,
        score: 64,
        note: '资产处置、担保、采购领域多项程序缺陷，内控缺陷整改率偏低。'
      },
      {
        key: 'decision',
        name: '重大决策',
        weight: 18,
        score: 58,
        note: '6 项抽查决策中 5 项存在命中异常，含未上会、越权与程序倒置。'
      },
      {
        key: 'integrity',
        name: '廉洁从业',
        weight: 16,
        score: 74,
        note: '存在信访举报与职务消费疑点，1 件问题线索已移送纪检监察。'
      },
      {
        key: 'rectify',
        name: '整改落实',
        weight: 14,
        score: 70,
        note: '以往审计问题 3 项未闭环，虚假整改风险需关注。'
      },
      {
        key: 'risk',
        name: '风险防控',
        weight: 14,
        score: 62,
        note: '对外担保无反担保、预付款集中且关联方占比高，风险缓释不足。'
      }
    ],
    trend: [
      { phase: '任初', year: '2020', score: 82, assetGrowthPct: 102.4 },
      { phase: '任中', year: '2023', score: 74, assetGrowthPct: 104.1 },
      { phase: '任末', year: '2025', score: 66, assetGrowthPct: 101.8 }
    ]
  },
  {
    leaderId: 'econb-leader-02',
    dims: [
      {
        key: 'result',
        name: '经营成果',
        weight: 20,
        score: 80,
        note: '区域营收平稳，应收账款周转天数同比增加 18 天。'
      },
      {
        key: 'compliance',
        name: '合规内控',
        weight: 18,
        score: 78,
        note: '保理保证金决策留痕不足，其余流程基本规范。'
      },
      {
        key: 'decision',
        name: '重大决策',
        weight: 18,
        score: 72,
        note: '仓储扩建后评估不完整，保理事项传签替代会议。'
      },
      { key: 'integrity', name: '廉洁从业', weight: 16, score: 84, note: '兼职取酬已补办上缴，供应商投诉正在核实。' },
      { key: 'rectify', name: '整改落实', weight: 14, score: 76, note: '在途审计，整改台账待建立。' },
      { key: 'risk', name: '风险防控', weight: 14, score: 75, note: '保理底层资产真实性与客户集中度需进一步核查。' }
    ],
    trend: [
      { phase: '任初', year: '2021', score: 84, assetGrowthPct: 103.2 },
      { phase: '任中', year: '2023', score: 80, assetGrowthPct: 105.0 },
      { phase: '任末', year: '2026', score: 77, assetGrowthPct: 104.6 }
    ]
  },
  {
    leaderId: 'econb-leader-03',
    dims: [
      {
        key: 'result',
        name: '经营成果',
        weight: 20,
        score: 88,
        note: '任期营收年均增长 12.6%，利润超额完成考核目标。'
      },
      { key: 'compliance', name: '合规内控', weight: 18, score: 84, note: '资金归集超权限，职务消费存在违规报销。' },
      {
        key: 'decision',
        name: '重大决策',
        weight: 18,
        score: 82,
        note: '重大规划与人事决策程序完整，资金归集事项越权。'
      },
      { key: 'integrity', name: '廉洁从业', weight: 16, score: 86, note: '关联咨询业务已清退，未发现重大违纪。' },
      { key: 'rectify', name: '整改落实', weight: 14, score: 80, note: '以往问题整改率 88%，两项持续跟踪。' },
      { key: 'risk', name: '风险防控', weight: 14, score: 83, note: '资金集中管理风险总体可控，权限执行需强化。' }
    ],
    trend: [
      { phase: '任初', year: '2022', score: 85, assetGrowthPct: 106.1 },
      { phase: '任中', year: '2024', score: 86, assetGrowthPct: 108.3 },
      { phase: '任末', year: '2026', score: 84, assetGrowthPct: 107.2 }
    ]
  },
  {
    leaderId: 'econb-leader-04',
    dims: [
      {
        key: 'result',
        name: '经营成果',
        weight: 20,
        score: 86,
        note: '任期不良率控制在目标线以内，基金出资收益待实现。'
      },
      {
        key: 'compliance',
        name: '合规内控',
        weight: 18,
        score: 88,
        note: '担保与资产处置程序规范，基金出资权限与后评估存在缺陷。'
      },
      {
        key: 'decision',
        name: '重大决策',
        weight: 18,
        score: 85,
        note: '决策留痕完整，1 项基金出资超权限且未后评价。'
      },
      { key: 'integrity', name: '廉洁从业', weight: 16, score: 90, note: '谈话与线索核查未发现实质问题，已予了结。' },
      { key: 'rectify', name: '整改落实', weight: 14, score: 82, note: '基金投后评价补做中，其余问题已闭环。' },
      { key: 'risk', name: '风险防控', weight: 14, score: 87, note: '金融子公司风险指标总体稳健。' }
    ],
    trend: [
      { phase: '任初', year: '2019', score: 83, assetGrowthPct: 104.8 },
      { phase: '任中', year: '2022', score: 86, assetGrowthPct: 107.5 },
      { phase: '任末', year: '2025', score: 88, assetGrowthPct: 109.0 }
    ]
  }
];

export function weightedScore(dims: EconScoreDim[]): number {
  const totalWeight = dims.reduce((s, d) => s + d.weight, 0);
  if (!totalWeight) return 0;
  return Math.round((dims.reduce((s, d) => s + d.score * d.weight, 0) / totalWeight) * 10) / 10;
}

export function scoreGrade(score: number): { grade: string; label: string } {
  if (score >= 90) return { grade: 'A', label: '优秀' };
  if (score >= 80) return { grade: 'B', label: '良好' };
  if (score >= 70) return { grade: 'C', label: '一般' };
  return { grade: 'D', label: '较差' };
}

// ---------------- 问题责任认定（直接/主管/领导） ----------------

export interface EconFinding {
  id: string;
  leaderId: string;
  powerId: string;
  decisionIds: string[];
  title: string;
  category: string;
  responsibility: RespType;
  severity: Severity;
  status: FindingStatus;
  foundDate: string;
  /** 项目涉及金额（决策/合同/费用发生口径，万元） */
  projectAmountWan: number;
  /** 问题金额（审计认定违规/损失口径，万元；管理类缺陷可为 0） */
  issueAmountWan: number;
  description: string;
  basis: string;
  evidence: string[];
  /** 在途项目疑点：尚未计入既有台账已认定问题数 */
  provisional?: boolean;
}

export const ECON_FINDINGS: EconFinding[] = [
  // 赵洪斌 5 项（与既有台账 ERP-2026-03 问题数 5 一致）
  {
    id: 'econb-find-101',
    leaderId: 'econb-leader-01',
    powerId: 'econb-pow-06',
    decisionIds: ['econb-dec-102'],
    title: '旧厂区资产未评估、未进场并越权协议转让给关联方',
    category: '资产处置',
    responsibility: 'DIRECT',
    severity: 'HIGH',
    status: 'RECTIFYING',
    foundDate: '2026-01-12',
    projectAmountWan: 4200,
    issueAmountWan: 4200,
    description:
      '旧厂区土地及厂房以 4200 万元协议转让给原分管副总亲属持股的恒远置业，无评估报告、未进产权交易所公开交易，且超本级 3000 万元权限、未经党委会前置研究；审计测算转让价低于评估参考值约 680 万元。',
    basis: '《企业国有资产法》《企业国有资产交易监督管理办法》及企业三重一大决策制度',
    evidence: [
      '资产转让合同 HT-2023-118',
      '工商关联穿透报告',
      'OA 审批流与付款凭证',
      '缺失评估/进场资料清单',
      '审计测算底稿'
    ]
  },
  {
    id: 'econb-find-102',
    leaderId: 'econb-leader-01',
    powerId: 'econb-pow-02',
    decisionIds: ['econb-dec-103', 'econb-dec-104'],
    title: '设备预付款化整为零拆分审批，第二笔未上会',
    category: '资金管理',
    responsibility: 'DIRECT',
    severity: 'HIGH',
    status: 'OPEN',
    foundDate: '2026-01-15',
    projectAmountWan: 1800,
    issueAmountWan: 1800,
    description:
      '同一设备采购项目分两笔各 900 万元预付，合计 1800 万元超过单笔 1000 万元审批权限；第二笔以总经理传签替代集体决策，无会议纪要，预付款长期未到货且对方为关联供应商。',
    basis: '企业资金管理办法、三重一大决策制度及合同付款控制要求',
    evidence: ['两笔付款凭证与 OA 审批单', '采购合同与订单', '供应商关联关系核查', '司库流水']
  },
  {
    id: 'econb-find-103',
    leaderId: 'econb-leader-01',
    powerId: 'econb-pow-04',
    decisionIds: ['econb-dec-105'],
    title: '装修工程先签合同后招标，招标程序倒置',
    category: '采购招标',
    responsibility: 'SUPERVISORY',
    severity: 'MID',
    status: 'RECTIFYING',
    foundDate: '2026-01-18',
    projectAmountWan: 680,
    issueAmountWan: 0,
    description:
      '680 万元装修工程于 2024-08-25 签订合同，2024-09-10 才完成招标定标，程序倒置；审计未发现直接金额损失，认定为采购程序违规。',
    basis: '《招标投标法》及企业采购与招标管理办法',
    evidence: ['装修工程合同', '中标通知书与评标报告', '采购平台时间戳']
  },
  {
    id: 'econb-find-104',
    leaderId: 'econb-leader-01',
    powerId: 'econb-pow-07',
    decisionIds: ['econb-dec-106'],
    title: '违规为高负债参股公司提供担保，审查与反担保缺失',
    category: '担保拆借',
    responsibility: 'DIRECT',
    severity: 'HIGH',
    status: 'OPEN',
    foundDate: '2026-01-20',
    projectAmountWan: 2300,
    issueAmountWan: 2300,
    description:
      '为资产负债率 81% 的参股公司宏远重工提供 2300 万元连带责任担保，无法律审查意见、无反担保措施，党委会参会 7/9 人且纪要缺表决记录，担保金额超本级 2000 万元权限。',
    basis: '企业对外担保管理办法、三重一大决策制度及公司法关于对外担保的规定',
    evidence: ['担保合同', '党委会纪要与签到表', '被担保方财务报表', '缺失法律意见/反担保清单']
  },
  {
    id: 'econb-find-105',
    leaderId: 'econb-leader-01',
    powerId: 'econb-pow-03',
    decisionIds: ['econb-dec-101'],
    title: '重大产线投资决策后评估缺位，达产效益严重低于可研',
    category: '投资管理',
    responsibility: 'LEADER',
    severity: 'MID',
    status: 'RECTIFYING',
    foundDate: '2026-01-22',
    projectAmountWan: 8600,
    issueAmountWan: 0,
    description:
      '8600 万元产线项目达产率仅为可研 61%，未按制度开展决策后评估，任期内未对投资偏差进行纠偏与责任追溯，认定为领导责任（管理监督不到位），无直接问题金额。',
    basis: '中央企业投资监督管理办法、企业投资后评价制度',
    evidence: ['可研报告', '达产率统计底稿', '投资台账', '缺失后评估报告说明']
  },

  // 林淑华 3 项（在途疑点，provisional，不计入既有台账已认定数）
  {
    id: 'econb-find-201',
    leaderId: 'econb-leader-02',
    powerId: 'econb-pow-03',
    decisionIds: ['econb-dec-201'],
    title: '仓储扩建项目后评估不完整，达产与收益指标未复核',
    category: '投资管理',
    responsibility: 'SUPERVISORY',
    severity: 'MID',
    status: 'OPEN',
    foundDate: '2026-11-28',
    projectAmountWan: 6200,
    issueAmountWan: 0,
    description: '后评估仅覆盖建设进度，未复核出租率、投资回收与收益实现，审计疑点待现场核实。',
    basis: '企业投资后评价制度',
    evidence: ['阶段性后评估材料', '项目可研与实际进度表'],
    provisional: true
  },
  {
    id: 'econb-find-202',
    leaderId: 'econb-leader-02',
    powerId: 'econb-pow-02',
    decisionIds: ['econb-dec-203'],
    title: '1200 万元保理保证金以传签替代集体决策',
    category: '资金管理',
    responsibility: 'DIRECT',
    severity: 'HIGH',
    status: 'OPEN',
    foundDate: '2026-12-02',
    projectAmountWan: 1200,
    issueAmountWan: 1200,
    description: '保理保证金缴存未经会议集体决策，纪要缺失，底层应收账款真实性与保理追索权待核，列为在途审计疑点。',
    basis: '三重一大决策制度、资金管理办法',
    evidence: ['传签审批单', '保理合同与回单', '应收账款明细（待函证）'],
    provisional: true
  },
  {
    id: 'econb-find-203',
    leaderId: 'econb-leader-02',
    powerId: 'econb-pow-04',
    decisionIds: ['econb-dec-202'],
    title: 'IT 运维采购验收资料不完整',
    category: '采购招标',
    responsibility: 'SUPERVISORY',
    severity: 'LOW',
    status: 'OPEN',
    foundDate: '2026-12-05',
    projectAmountWan: 460,
    issueAmountWan: 0,
    description: '三年期运维服务部分月度验收单缺失，服务量与付款匹配性需补充测试。',
    basis: '采购与合同付款控制要求',
    evidence: ['合同与付款台账', '部分验收单'],
    provisional: true
  },

  // 陈国栋 2 项（与既有台账 ERP-2026-01 问题数 2 一致）
  {
    id: 'econb-find-301',
    leaderId: 'econb-leader-03',
    powerId: 'econb-pow-02',
    decisionIds: ['econb-dec-304'],
    title: '超权限归集资金 5000 万元未报集团审批',
    category: '资金管理',
    responsibility: 'SUPERVISORY',
    severity: 'MID',
    status: 'RECTIFYING',
    foundDate: '2026-01-08',
    projectAmountWan: 5000,
    issueAmountWan: 5000,
    description:
      '向集团财务公司归集资金 5000 万元，超过本级 3000 万元审批权限，未取得集团书面审批，已补充报备并完善授权。',
    basis: '集团资金集中管理办法、授权管理办法',
    evidence: ['总办会纪要', '资金归集协议与回单', '集团补批文件']
  },
  {
    id: 'econb-find-302',
    leaderId: 'econb-leader-03',
    powerId: 'econb-pow-08',
    decisionIds: [],
    title: '违规发放专项奖励并超标准列支公务接待费',
    category: '职务消费',
    responsibility: 'DIRECT',
    severity: 'MID',
    status: 'OPEN',
    foundDate: '2026-01-10',
    projectAmountWan: 86.4,
    issueAmountWan: 32.6,
    description:
      '以专项奖励名义向部分人员发放未纳入工资总额的奖金 21.8 万元；公务接待费超标准列支 10.8 万元（费用发生额合计 86.4 万元，审计认定违规金额 32.6 万元），相关款项正在清退。',
    basis: '《中央企业工资总额管理办法》《中央八项规定及其实施细则精神》及企业招待费管理办法',
    evidence: ['奖金发放表与银行流水', '招待费发票与清单', '清退凭证（部分）']
  },

  // 吴丽华 1 项（与既有台账 ERP-2026-06 问题数 1 一致）
  {
    id: 'econb-find-401',
    leaderId: 'econb-leader-04',
    powerId: 'econb-pow-03',
    decisionIds: ['econb-dec-402'],
    title: '基金 LP 出资超权限且投后评价缺位',
    category: '投资管理',
    responsibility: 'LEADER',
    severity: 'MID',
    status: 'CLOSED',
    foundDate: '2025-09-15',
    projectAmountWan: 12000,
    issueAmountWan: 0,
    description:
      '1.2 亿元基金出资超本级 1 亿元权限 2000 万元，未开展投后评价；已补办集团审批、完成专项后评价并纳入任期评价，无直接问题金额，整改闭环。',
    basis: '中央企业投资监督管理办法、授权管理办法、投资后评价制度',
    evidence: ['党委会纪要', '基金协议', '集团补批文件', '专项后评价报告']
  }
];

// ---------------- 廉洁从业与信访线索 ----------------

export type ClueStatus = 'VERIFIED' | 'PENDING' | 'CLOSED';

export const CLUE_STATUS_MAP: Record<ClueStatus, string> = {
  VERIFIED: '已核实',
  PENDING: '待核实',
  CLOSED: '已了结'
};

export interface EconClue {
  id: string;
  leaderId: string;
  type: '信访举报' | '礼品礼金' | '职务消费' | '兼职取酬' | '关联交易';
  title: string;
  source: string;
  receivedDate: string;
  status: ClueStatus;
  /** 线索涉及金额（万元，无金额为 0） */
  amountWan: number;
  summary: string;
  result: string;
}

export const ECON_CLUES: EconClue[] = [
  {
    id: 'econb-clue-101',
    leaderId: 'econb-leader-01',
    type: '信访举报',
    title: '举报旧厂区转让存在利益输送',
    source: '集团纪委转办（信访件 XF-2024-018）',
    receivedDate: '2024-02-18',
    status: 'VERIFIED',
    amountWan: 4200,
    summary: '反映受让方与原分管副总亲属存在关联，转让未评估、未进场。',
    result: '部分属实，已并入 econb-find-101；问题线索 1 件移送纪检监察，相关人员立案审查。'
  },
  {
    id: 'econb-clue-102',
    leaderId: 'econb-leader-01',
    type: '礼品礼金',
    title: '中秋礼品登记与报销台账不符',
    source: '审计组现场盘点',
    receivedDate: '2026-01-14',
    status: 'CLOSED',
    amountWan: 3.2,
    summary: '登记礼品 47 份，报销发票对应 63 份，差异 16 份。',
    result: '查实违规收受礼品折合 3.2 万元，已退缴并给予谈话提醒。'
  },
  {
    id: 'econb-clue-103',
    leaderId: 'econb-leader-01',
    type: '职务消费',
    title: '招待费人均超标且存在连号发票',
    source: '费控数据分析模型命中',
    receivedDate: '2026-01-16',
    status: 'VERIFIED',
    amountWan: 18.6,
    summary: '任期招待费 18.6 万元存在人均超标、节假日大额报销与连号发票。',
    result: '认定违规职务消费 18.6 万元，已退赔 6.4 万元，其余按规定处理。'
  },
  {
    id: 'econb-clue-201',
    leaderId: 'econb-leader-02',
    type: '信访举报',
    title: '供应商投诉运维采购存在倾向性',
    source: '供应商书面投诉',
    receivedDate: '2026-11-30',
    status: 'PENDING',
    amountWan: 0,
    summary: '投诉 IT 运维采购评分标准倾向特定供应商，要求核查评标资料。',
    result: '待现场核查评标专家打分与供应商关联关系。'
  },
  {
    id: 'econb-clue-202',
    leaderId: 'econb-leader-02',
    type: '兼职取酬',
    title: '在参股公司兼职未报备且领取津贴',
    source: 'HR 兼职台账比对',
    receivedDate: '2026-12-03',
    status: 'CLOSED',
    amountWan: 12.8,
    summary: '任期内在参股公司兼任董事，领取津贴 12.8 万元未按规定报备上缴。',
    result: '已补办兼职审批，津贴 12.8 万元全额上缴，给予批评教育。'
  },
  {
    id: 'econb-clue-301',
    leaderId: 'econb-leader-03',
    type: '关联交易',
    title: '亲属控制企业承接管理咨询业务',
    source: '关联关系数据穿透',
    receivedDate: '2026-01-09',
    status: 'VERIFIED',
    amountWan: 32.6,
    summary: '其配偶持股的咨询公司承接集团本部咨询项目 32.6 万元，未申报关联关系。',
    result: '业务已终止，费用 32.6 万元清退，纳入 econb-find-302 一并整改。'
  },
  {
    id: 'econb-clue-401',
    leaderId: 'econb-leader-04',
    type: '礼品礼金',
    title: '离任审计谈话反映礼品往来问题',
    source: '离任审计谈话记录',
    receivedDate: '2025-08-20',
    status: 'CLOSED',
    amountWan: 0,
    summary: '谈话中反映节日礼品往来，需与礼品登记台账核对。',
    result: '核对台账与报销凭证未发现违规，线索予以了结。'
  }
];

// ---------------- 专属审计程序模板 / Checklist（内存态执行） ----------------

export interface EconCheckItem {
  id: string;
  phase: '审计准备' | '现场实施' | '报告评价' | '整改跟踪';
  programCode: string;
  title: string;
  procedure: string;
  output: string;
}

export const ECON_CHECKLIST: EconCheckItem[] = [
  {
    id: 'econb-chk-01',
    phase: '审计准备',
    programCode: 'P-01',
    title: '送达审计通知书并取得任期述职报告',
    procedure: '明确审计期间、范围与资料清单，取得被审计领导人员任期述职报告与任期经营责任书。',
    output: '审计通知书回执、述职报告、责任书'
  },
  {
    id: 'econb-chk-02',
    phase: '审计准备',
    programCode: 'P-01',
    title: '采集三重一大台账与决策留痕',
    procedure: '全量采集党委会、总办会会议纪要、OA 审批流、三重一大决策台账与制度授权清单。',
    output: '决策事项清单、会议纪要库、授权权限表'
  },
  {
    id: 'econb-chk-03',
    phase: '审计准备',
    programCode: 'P-10',
    title: '编制实施方案与责任界定口径',
    procedure: '依据经济责任审计规定明确直接/主管/领导责任界定标准、抽样规则与证据要求。',
    output: '审计实施方案、责任界定口径说明'
  },
  {
    id: 'econb-chk-04',
    phase: '现场实施',
    programCode: 'P-01',
    title: '三重一大决策程序穿行测试',
    procedure: '逐事项校验前置研究、法律审查、集体决策、表决人数、纪要完整性与决策后评估，运行本地校验模型。',
    output: '决策合规性校验底稿、命中明细与证据链'
  },
  {
    id: 'econb-chk-05',
    phase: '现场实施',
    programCode: 'P-02',
    title: '任期经营业绩与考核指标复核',
    procedure: '重新计算收入、利润、保值增值率与考核得分，核查年末集中确认、跨期费用与非经常性损益剔除。',
    output: '业绩复核底稿、考核差异表'
  },
  {
    id: 'econb-chk-06',
    phase: '现场实施',
    programCode: 'P-08',
    title: '投资、担保、资金拆借穿透核查',
    procedure: '重大投资/担保/拆借全覆盖，穿透至最终用款方与关联方，核查反担保、比例与审批权限。',
    output: '穿透核查表、函证回函、资金流向图'
  },
  {
    id: 'econb-chk-07',
    phase: '现场实施',
    programCode: 'P-04',
    title: '职务消费、薪酬与廉洁从业核查',
    procedure: '分析招待、差旅、会议、培训、礼品礼金与薪酬发放，核对信访举报线索并访谈。',
    output: '职务消费分析表、线索核查底稿'
  },
  {
    id: 'econb-chk-08',
    phase: '现场实施',
    programCode: 'P-05',
    title: '内控与关键岗位控制测试',
    procedure: '测试资金、采购、销售、投资、担保、合同六大流程关键控制，检查不相容职务分离与轮岗。',
    output: '控制测试底稿、内控缺陷清单'
  },
  {
    id: 'econb-chk-09',
    phase: '现场实施',
    programCode: 'P-07',
    title: '离任交接完整性核对',
    procedure: '将交接清单与印章、合同、银行账户、档案、未决诉讼台账逐一核对并取得书面确认。',
    output: '离任交接核对表、缺失事项清单'
  },
  {
    id: 'econb-chk-10',
    phase: '现场实施',
    programCode: 'P-11',
    title: '以往审计巡视整改回头看',
    procedure: '逐项核验任期内审计、巡视巡察发现问题整改证据，识别虚假整改、纸面整改与边改边犯。',
    output: '整改核验表、未闭环问题清单'
  },
  {
    id: 'econb-chk-11',
    phase: '报告评价',
    programCode: 'P-10',
    title: '问题责任界定与陈述申辩',
    procedure: '按直接/主管/领导责任逐事项取证界定，听取被审计领导人员陈述申辩并复核采纳情况。',
    output: '责任界定表、陈述申辩及复核记录'
  },
  {
    id: 'econb-chk-12',
    phase: '报告评价',
    programCode: 'P-10',
    title: '起草审计报告与评价结论并征求意见',
    procedure: '汇总业绩画像、决策合规、问题责任与廉洁线索，形成评价结论草稿，征求被审计单位意见。',
    output: '审计报告征求意见稿、评价结论草稿'
  },
  {
    id: 'econb-chk-13',
    phase: '整改跟踪',
    programCode: 'P-11',
    title: '整改台账与结果运用建议',
    procedure: '建立问题整改台账，提出考核、薪酬兑现、责任追究与移送建议，跟踪闭环。',
    output: '整改台账、结果运用建议书'
  }
];

// ---------------- 本地 AI 研判（确定性规则，只读建议） ----------------

export interface EconAiRisk {
  level: Severity;
  title: string;
  detail: string;
  evidence: string[];
}

export interface EconAiEvidenceItem {
  item: string;
  status: '已具备' | '待补充';
  source: string;
}

export interface EconAiOutlineSection {
  heading: string;
  points: string[];
}

export interface EconAiSnapshot {
  generatedAt: string;
  summary: string;
  risks: EconAiRisk[];
  evidence: EconAiEvidenceItem[];
  outline: { title: string; sections: EconAiOutlineSection[] };
}

export interface EconAiContext {
  leader: EconLeader;
  decisions: EconDecision[];
  findings: EconFinding[];
  clues: EconClue[];
  score: EconLeaderScore;
  hitIndex: Record<string, EconHit[]>;
}

interface AiStats {
  flatHits: Array<EconHit & { decisionId: string }>;
  highHits: Array<EconHit & { decisionId: string }>;
  hitAmount: number;
  issueSum: number;
  projectSum: number;
  resp: Record<RespType, number>;
  openCount: number;
  pendingClues: number;
  verifiedClues: number;
  clueAmount: number;
  totalScore: number;
  lowest: EconScoreDim;
  minutesMissing: number;
  preMissing: number;
  legalMissing: number;
  postMissing: number;
}

function computeAiStats(ctx: EconAiContext): AiStats {
  const { decisions, findings, clues, score, hitIndex } = ctx;
  const flatHits = decisions.flatMap(d => (hitIndex[d.id] || []).map(h => ({ ...h, decisionId: d.id })));
  const highHits = flatHits.filter(h => h.level === 'HIGH');
  const hitAmount = decisions
    .filter(d => (hitIndex[d.id] || []).some(h => h.level === 'HIGH'))
    .reduce((s, d) => s + d.amountWan, 0);
  const resp: Record<RespType, number> = { DIRECT: 0, SUPERVISORY: 0, LEADER: 0 };
  findings.forEach(f => {
    resp[f.responsibility] += 1;
  });
  return {
    flatHits,
    highHits,
    hitAmount,
    issueSum: findings.reduce((s, f) => s + f.issueAmountWan, 0),
    projectSum: findings.reduce((s, f) => s + f.projectAmountWan, 0),
    resp,
    openCount: findings.filter(f => f.status !== 'CLOSED').length,
    pendingClues: clues.filter(c => c.status === 'PENDING').length,
    verifiedClues: clues.filter(c => c.status === 'VERIFIED').length,
    clueAmount: clues.reduce((s, c) => s + c.amountWan, 0),
    totalScore: weightedScore(score.dims),
    lowest: [...score.dims].sort((a, b) => a.score - b.score)[0],
    minutesMissing: decisions.filter(d => !d.minutesComplete).length,
    preMissing: decisions.filter(d => PRE_REVIEW_CATS.has(d.category) && !d.preReview).length,
    legalMissing: decisions.filter(d => LEGAL_REVIEW_CATS.has(d.category) && !d.legalReview).length,
    postMissing: decisions.filter(d => POST_EVAL_CATS.has(d.category) && d.postEval === 'NONE').length
  };
}

/** 两级阈值映射为风险等级，避免嵌套三元 */
function tierLevel(high: boolean, mid: boolean): Severity {
  if (high) return 'HIGH';
  if (mid) return 'MID';
  return 'LOW';
}

function buildDecisionRisk(ctx: EconAiContext, st: AiStats): EconAiRisk {
  const highLabels = Array.from(new Set(st.highHits.map(h => h.label)))
    .slice(0, 3)
    .join('、');
  return {
    level: tierLevel(st.highHits.length >= 4, st.highHits.length > 0),
    title: `三重一大决策合规：${st.flatHits.length} 项命中、${st.highHits.length} 项高风险`,
    detail: `当前对象 ${ctx.decisions.length} 项决策样本中，规则模型共识别 ${st.flatHits.length} 项程序异常（高风险 ${st.highHits.length} 项），高风险命中涉及决策金额合计 ${fmtWan(st.hitAmount)} 万元（项目涉及金额口径）；高频类型为${highLabels || '无'}。`,
    evidence: st.highHits.slice(0, 4).map(h => `${h.label}（${h.decisionId}）：${h.detail}`)
  };
}

function buildFindingRisk(ctx: EconAiContext, st: AiStats): EconAiRisk {
  return {
    level: tierLevel(st.issueSum >= 3000, st.issueSum > 0),
    title: `问题责任认定：${ctx.findings.length} 个问题，问题金额 ${fmtWan(st.issueSum)} 万元`,
    detail: `按责任类型统计：直接责任 ${st.resp.DIRECT} 项、主管责任 ${st.resp.SUPERVISORY} 项、领导责任 ${st.resp.LEADER} 项；审计认定问题金额合计 ${fmtWan(st.issueSum)} 万元，对应项目涉及金额 ${fmtWan(st.projectSum)} 万元（两口径分列，不可混用）；${st.openCount} 项尚未闭环。`,
    evidence: ctx.findings
      .slice(0, 4)
      .map(f => `${f.id}［${RESP_TYPE_MAP[f.responsibility]}］${f.title}（问题金额 ${fmtWan(f.issueAmountWan)} 万元）`)
  };
}

function buildClueRisk(ctx: EconAiContext, st: AiStats): EconAiRisk {
  const clueDetail =
    ctx.clues.length > 0
      ? `线索涉及金额合计 ${fmtWan(st.clueAmount)} 万元；待核实线索 ${st.pendingClues} 条应优先安排访谈与函证，已核实线索应与问题责任认定、移送处理衔接。`
      : '本对象暂无廉洁从业与信访线索记录，仍应在报告中说明核查范围与“未发现”结论的证据基础。';
  return {
    level: tierLevel(st.pendingClues > 0 || st.verifiedClues > 0, false),
    title: `廉洁从业与信访线索：${ctx.clues.length} 条（已核实 ${st.verifiedClues}、待核实 ${st.pendingClues}）`,
    detail: clueDetail,
    evidence: ctx.clues.slice(0, 4).map(c => `${c.id}［${CLUE_STATUS_MAP[c.status]}］${c.type}：${c.title}`)
  };
}

function buildScoreRisk(ctx: EconAiContext, st: AiStats): EconAiRisk {
  const trend = ctx.score.trend;
  const first = trend[0]?.score ?? '-';
  const last = trend[trend.length - 1]?.score ?? '-';
  return {
    level: tierLevel(st.totalScore < 75, st.totalScore < 85),
    title: `任期业绩画像：加权综合 ${st.totalScore} 分（${scoreGrade(st.totalScore).label}），短板为「${st.lowest.name}」`,
    detail: `六维加权评分中「${st.lowest.name}」仅 ${st.lowest.score} 分；任期趋势由任初 ${first} 分变化至任末 ${last} 分，应在评价结论中说明趋势原因及与考核兑现的衔接。`,
    evidence: ctx.score.dims.map(d => `${d.name} ${d.score} 分（权重 ${d.weight}%）`)
  };
}

function buildEvidenceList(ctx: EconAiContext, st: AiStats): EconAiEvidenceItem[] {
  const { decisions, findings } = ctx;
  return [
    {
      item: '三重一大会议纪要与表决记录',
      status: st.minutesMissing === 0 ? '已具备' : '待补充',
      source:
        st.minutesMissing === 0
          ? `${decisions.length} 项决策均有完整纪要`
          : `${st.minutesMissing} 项决策纪要缺失或要素不全`
    },
    {
      item: '党委前置研究讨论记录',
      status: st.preMissing === 0 ? '已具备' : '待补充',
      source: st.preMissing === 0 ? '适用事项均已前置研究' : `${st.preMissing} 项适用事项缺前置研究记录`
    },
    {
      item: '法律合规审查意见',
      status: st.legalMissing === 0 ? '已具备' : '待补充',
      source: st.legalMissing === 0 ? '适用事项审查意见齐全' : `${st.legalMissing} 项重大事项缺法律审查意见`
    },
    {
      item: '重大事项决策后评估报告',
      status: st.postMissing === 0 ? '已具备' : '待补充',
      source: st.postMissing === 0 ? '适用事项均有后评估或不适用' : `${st.postMissing} 项重大投资/处置/担保未开展后评估`
    },
    {
      item: '问题责任界定底稿（直接/主管/领导）',
      status: findings.every(f => f.evidence.length >= 3) ? '已具备' : '待补充',
      source: `${findings.length} 个问题均已挂接证据清单，部分证据待补充`
    },
    {
      item: '信访举报与廉洁线索核查结论',
      status: st.pendingClues === 0 ? '已具备' : '待补充',
      source: st.pendingClues === 0 ? '线索均已核实或了结' : `${st.pendingClues} 条线索待核实`
    },
    {
      item: '整改闭环证据（整改通知/退赔/补批/验收）',
      status: st.openCount === 0 ? '已具备' : '待补充',
      source: `${findings.length - st.openCount}/${findings.length} 个问题已闭环，${st.openCount} 项在途`
    },
    {
      item: '任期经营责任书与业绩复核表',
      status: '已具备',
      source: '专版六维评分卡与任初—任中—任末趋势已归集，正式报告需以财务审定数复核'
    }
  ];
}

function buildOutline(ctx: EconAiContext, st: AiStats): EconAiSnapshot['outline'] {
  const { leader, decisions, findings, clues, score, hitIndex } = ctx;
  const flatHits = decisions.flatMap(d => (hitIndex[d.id] || []).map(h => ({ ...h, decisionId: d.id })));
  const highHits = flatHits.filter(h => h.level === 'HIGH');
  const trend = score.trend;
  const first = trend[0]?.score ?? '-';
  const mid = trend[1]?.score ?? '-';
  const last = trend[trend.length - 1]?.score ?? '-';
  const assetFirst = trend[0]?.assetGrowthPct ?? '-';
  const assetLast = trend[trend.length - 1]?.assetGrowthPct ?? '-';

  return {
    title: `${leader.name}同志任期经济责任审计报告（评价结论草稿·本地规则生成）`,
    sections: [
      {
        heading: '一、审计概况',
        points: [
          `审计对象：${leader.name}，${leader.orgName}${leader.position}，任期 ${leader.tenureStart} 至 ${leader.tenureEnd}（关联既有台账 ${leader.sourceRef}，本专版为独立穿透样本）。`,
          '审计依据：《审计法》《党政主要领导干部和国有企事业单位主要领导人员经济责任审计规定》《中央企业负责人经营业绩考核办法》等（以 special-catalog ZX-ACC-01 挂载依据为准）。',
          '审计范围：任期内重大经济决策、经营业绩、资产保值增值、廉洁从业、整改落实，重大事项可追溯延伸。'
        ]
      },
      {
        heading: '二、任期经营业绩综合评价',
        points: [
          `六维加权综合得分 ${st.totalScore} 分（${scoreGrade(st.totalScore).label}）：${score.dims.map(d => `${d.name}${d.score}`).join('、')}。`,
          `任期趋势：任初 ${first} 分 → 任中 ${mid} 分 → 任末 ${last} 分；国有权益保值增值率由 ${assetFirst}% 变化至 ${assetLast}%（演示数据，以审定报表为准）。`,
          '业绩真实性需结合收入截止、成本跨期、关联交易与减值计提进一步复核。'
        ]
      },
      {
        heading: '三、重大经济决策与“三重一大”审计情况',
        points: [
          `抽查决策 ${decisions.length} 项，模型命中异常 ${flatHits.length} 项，其中高风险 ${highHits.length} 项，涉及项目金额 ${fmtWan(st.hitAmount)} 万元（项目涉及金额口径）。`,
          ...highHits.slice(0, 5).map(h => `【${h.label}】${h.decisionId}：${h.detail}`),
          '决策程序问题应与会议纪要、OA 审批流、合同付款凭证形成证据链，并在报告中逐项定性。'
        ]
      },
      {
        heading: '四、审计发现问题与责任认定',
        points: [
          `共认定/列示问题 ${findings.length} 项：直接责任 ${st.resp.DIRECT} 项、主管责任 ${st.resp.SUPERVISORY} 项、领导责任 ${st.resp.LEADER} 项；问题金额合计 ${fmtWan(st.issueSum)} 万元，项目涉及金额合计 ${fmtWan(st.projectSum)} 万元（两口径分列）。`,
          ...findings
            .slice(0, 5)
            .map(
              f =>
                `【${RESP_TYPE_MAP[f.responsibility]}·${SEVERITY_MAP[f.severity]}】${f.id} ${f.title}（问题金额 ${fmtWan(f.issueAmountWan)} 万元）`
            ),
          '责任认定应结合岗位职责、会议表决、审批权限与陈述申辩综合判断，不得以模型命中直接替代审计定性。'
        ]
      },
      {
        heading: '五、廉洁从业与信访线索',
        points: clues.length
          ? clues.map(c => `【${CLUE_STATUS_MAP[c.status]}·${c.type}】${c.title}：${c.result}`)
          : ['本对象未列示线索，报告应说明核查范围与证据基础。']
      },
      {
        heading: '六、审计评价结论与整改建议',
        points: [
          `综合评价：${scoreGrade(st.totalScore).label}（${st.totalScore} 分）。建议将评价结果作为干部考核、任免奖惩与任期薪酬兑现的参考。`,
          '建议：限期补正决策程序并完善前置研究/法律审查/后评估机制；对违规担保、资产转让与资金拆分问题追责挽损；建立整改台账并跟踪闭环；对移送线索配合纪检监察核查。',
          '本草稿由本地确定性规则基于专版演示数据生成，AI 只给建议、不修改业务事实；正式报告须经审计组复核、取证与征求意见程序。'
        ]
      },
      {
        heading: '七、附件与证据链清单',
        points: [
          '附件 1：三重一大决策合规性校验命中明细及证据链；',
          '附件 2：问题责任认定表（含金额口径说明）；',
          '附件 3：任期经营业绩评分卡与趋势图；',
          '附件 4：廉洁从业与信访线索核查台账；',
          '附件 5：审计程序 checklist 执行记录（内存态演示，刷新复位）。'
        ]
      }
    ]
  };
}

export function buildEconAiSnapshot(ctx: EconAiContext): EconAiSnapshot {
  const st = computeAiStats(ctx);
  return {
    generatedAt: new Date().toLocaleString('zh-CN', { hour12: false }),
    summary: `本地规则研判：${ctx.leader.name}（${ctx.leader.orgName}）综合评分 ${st.totalScore} 分；决策命中 ${st.flatHits.length} 项、问题 ${ctx.findings.length} 个（问题金额 ${fmtWan(st.issueSum)} 万元）、线索 ${ctx.clues.length} 条。以下为确定性建议，不构成最终审计结论。`,
    risks: [buildDecisionRisk(ctx, st), buildFindingRisk(ctx, st), buildClueRisk(ctx, st), buildScoreRisk(ctx, st)],
    evidence: buildEvidenceList(ctx, st),
    outline: buildOutline(ctx, st)
  };
}
