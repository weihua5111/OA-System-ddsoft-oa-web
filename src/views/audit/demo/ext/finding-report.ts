/**
 * 20261225-chenweihua：G2 组（PBC / 审计发现 / 审计报告 / 审核 / 归档）演示内存库（reactive）。
 * 覆盖：审计方 PBC 资料需求清单、被审计单位填报门户、审计发现（问题）、审计报告、三级复核意见、审计档案归档。
 * 演示态新增 / 催办 / 退回 / 确认接收 / 提交 / 撤回 / 确认 / 下发整改 / 销号 / 草稿 / 提交审核 /
 * 复核通过 / 退回 / 归档提交 / 验收 / 退回重整理均实时改写本内存库，resetFindingReportDemo() 复位。
 * 口径：状态流转须满足前置条件；缺失必填项或非法流转在内存库内 throw new Error('中文原因')。
 */
import { reactive } from 'vue';
import dayjs from 'dayjs';
import type { PageData } from '../../types';
import { archiveChecklist, findingC5Missing } from './rules-engine';

// ---------------- 类型定义 ----------------

export type PbcStatus = 'PENDING' | 'SUBMITTED' | 'RETURNED' | 'CONFIRMED' | 'OVERDUE';
export type FindingStatus = 'DRAFT' | 'PENDING_CONFIRM' | 'CONFIRMED' | 'ISSUED' | 'RECTIFIED' | 'CLOSED';
export type FindingSeverity = 'MAJOR' | 'MEDIUM' | 'MINOR';
export type ReportStatus = 'DRAFT' | 'WRITING' | 'INTERNAL_REVIEW' | 'CONSULTATION' | 'ISSUED' | 'ARCHIVED';
export type ArchiveStatus = 'PENDING' | 'ORGANIZING' | 'SUBMITTED' | 'ACCEPTED' | 'RETURNED';

export const PBC_STATUS_MAP: Record<PbcStatus, string> = {
  PENDING: '待提交',
  SUBMITTED: '已提交',
  RETURNED: '已退回',
  CONFIRMED: '已确认',
  OVERDUE: '逾期'
};

export const FINDING_STATUS_MAP: Record<FindingStatus, string> = {
  DRAFT: '草稿',
  PENDING_CONFIRM: '待确认',
  CONFIRMED: '已确认',
  ISSUED: '已下发整改',
  RECTIFIED: '已整改',
  CLOSED: '已销号'
};

export const FINDING_SEVERITY_MAP: Record<FindingSeverity, string> = {
  MAJOR: '重大',
  MEDIUM: '较大',
  MINOR: '一般'
};

export const REPORT_STATUS_MAP: Record<ReportStatus, string> = {
  DRAFT: '草稿',
  WRITING: '撰写中',
  INTERNAL_REVIEW: '内部审核',
  CONSULTATION: '征求意见',
  ISSUED: '已签发',
  ARCHIVED: '已归档'
};

export const ARCHIVE_STATUS_MAP: Record<ArchiveStatus, string> = {
  PENDING: '待归档',
  ORGANIZING: '整理中',
  SUBMITTED: '已提交',
  ACCEPTED: '已验收',
  RETURNED: '已退回'
};

export const FINDING_SEVERITY_OPTIONS = Object.entries(FINDING_SEVERITY_MAP).map(([value, label]) => ({
  label,
  value
}));

export const FINDING_CATEGORIES = [
  '财务收支',
  '采购招标',
  '工程建设',
  '资产管理',
  '内控管理',
  '合规管理',
  '信息科技',
  '其他'
] as const;

export const REPORT_TYPES = ['审计报告征求意见稿', '正式审计报告', '审计专报', '整改情况报告'] as const;

export interface PbcRequest {
  id: string;
  projectId: string;
  projectName: string;
  portalUnit: string;
  dept: string;
  contact: string;
  name: string;
  requiredDate: string;
  actualDate: string | null;
  status: PbcStatus;
  attachCount: number;
  note: string;
  fillNote: string;
  returnReason: string;
  createdAt: string;
  /** C05：PBC 需求处理轨迹（演示态内存留痕，旧种子缺省由页面按空数组兜底） */
  timeline?: FindingTimeline[];
}

export interface PortalUnit {
  id: string;
  name: string;
  contact: string;
  dept: string;
}

export interface FindingEvidence {
  evdNo: string;
  title: string;
  kind: string;
}

export interface FindingTimeline {
  time: string;
  actor: string;
  action: string;
}

export interface Finding {
  id: string;
  title: string;
  projectId: string;
  projectName: string;
  orgName: string;
  category: string;
  severity: FindingSeverity;
  amount: number;
  basis: string;
  deadline: string;
  status: FindingStatus;
  facts: string;
  impact: string;
  cause: string;
  suggestion: string;
  evidence: FindingEvidence[];
  timeline: FindingTimeline[];
  createdAt: string;
}

export interface ReportSection {
  key: string;
  title: string;
  content: string;
}

export interface AuditReport {
  id: string;
  title: string;
  projectId: string;
  projectName: string;
  type: string;
  orgName: string;
  author: string;
  issueDate: string | null;
  status: ReportStatus;
  findingRefs: string[];
  sections: ReportSection[];
  updatedAt: string;
}

export interface ReviewOpinion {
  id: string;
  role: string;
  actor: string;
  time: string;
  comment: string;
  decision: 'APPROVE' | 'REJECT' | 'NEXT';
}

export interface ReviewChecklistItem {
  key: string;
  label: string;
  checked: boolean;
}

export interface ReviewRecord {
  reportId: string;
  currentRole: string;
  roles: string[];
  checklist: ReviewChecklistItem[];
  opinions: ReviewOpinion[];
}

export interface ArchiveRecord {
  id: string;
  projectId: string;
  projectName: string;
  year: number;
  retention: string;
  volumes: number;
  fileCount: number;
  status: ArchiveStatus;
  archiver: string;
  archiveDate: string | null;
  qualityScore: number;
  note: string;
}

// ---------------- 状态 ----------------

interface StateShape {
  pbc: PbcRequest[];
  portalUnits: PortalUnit[];
  findings: Finding[];
  reports: AuditReport[];
  reviews: ReviewRecord[];
  archives: ArchiveRecord[];
}

export const frState = reactive<StateShape>({
  pbc: [],
  portalUnits: [],
  findings: [],
  reports: [],
  reviews: [],
  archives: []
});

function now(): string {
  return dayjs().format('YYYY-MM-DD HH:mm:ss');
}

// ---------------- 种子数据 ----------------

function seed(): StateShape {
  const units: PortalUnit[] = [
    { id: 'UNIT-01', name: '华南区域分公司', contact: '黄志远', dept: '综合管理部' },
    { id: 'UNIT-02', name: '信息技术中心', contact: '林晓梅', dept: '信息科技部' },
    { id: 'UNIT-03', name: '工程项目管理部', contact: '陈国栋', dept: '工程管理部' }
  ];

  const pbcSeed: Array<Partial<PbcRequest> & { name: string; portalUnit: string; dept: string; contact: string }> = [
    {
      projectId: 'PRJ-2026-01',
      projectName: '2026 年度财务收支审计',
      portalUnit: '华南区域分公司',
      dept: '财务部',
      contact: '吴慧敏',
      name: '2025 年度总账、明细账及会计凭证（电子版）',
      requiredDate: '2026-11-20',
      status: 'CONFIRMED',
      attachCount: 46,
      note: '凭证按月份装订扫描'
    },
    {
      projectId: 'PRJ-2026-01',
      projectName: '2026 年度财务收支审计',
      portalUnit: '华南区域分公司',
      dept: '财务部',
      contact: '吴慧敏',
      name: '2025 年度银行对账单及余额调节表',
      requiredDate: '2026-11-20',
      status: 'CONFIRMED',
      attachCount: 12,
      note: '含全部对公账户'
    },
    {
      projectId: 'PRJ-2026-01',
      projectName: '2026 年度财务收支审计',
      portalUnit: '华南区域分公司',
      dept: '财务部',
      contact: '吴慧敏',
      name: '2025 年度费用报销台账及审批单据',
      requiredDate: '2026-11-22',
      status: 'SUBMITTED',
      attachCount: 38,
      note: ''
    },
    {
      projectId: 'PRJ-2026-01',
      projectName: '2026 年度财务收支审计',
      portalUnit: '华南区域分公司',
      dept: '人力资源部',
      contact: '邓丽华',
      name: '2025 年度工资发放表及社保公积金缴纳记录',
      requiredDate: '2026-11-22',
      status: 'SUBMITTED',
      attachCount: 8,
      note: ''
    },
    {
      projectId: 'PRJ-2026-01',
      projectName: '2026 年度财务收支审计',
      portalUnit: '信息技术中心',
      dept: '信息科技部',
      contact: '林晓梅',
      name: '信息系统权限清单及账号开通审批记录',
      requiredDate: '2026-11-25',
      status: 'PENDING',
      attachCount: 0,
      note: ''
    },
    {
      projectId: 'PRJ-2026-01',
      projectName: '2026 年度财务收支审计',
      portalUnit: '信息技术中心',
      dept: '信息科技部',
      contact: '林晓梅',
      name: '核心系统操作日志及重要数据导出记录',
      requiredDate: '2026-11-25',
      status: 'RETURNED',
      attachCount: 3,
      note: '日志导出不完整，需补充',
      returnReason: '缺少 7-9 月核心系统查询日志，请补充完整后重新提交。'
    },
    {
      projectId: 'PRJ-2026-02',
      projectName: '采购招标专项审计',
      portalUnit: '工程项目管理部',
      dept: '采购部',
      contact: '赵启明',
      name: '2025 年度采购项目立项及招标文件汇编',
      requiredDate: '2026-11-26',
      status: 'PENDING',
      attachCount: 0,
      note: ''
    },
    {
      projectId: 'PRJ-2026-02',
      projectName: '采购招标专项审计',
      portalUnit: '工程项目管理部',
      dept: '采购部',
      contact: '赵启明',
      name: '中标通知书、合同及供应商资质档案',
      requiredDate: '2026-11-26',
      status: 'OVERDUE',
      attachCount: 15,
      note: ''
    },
    {
      projectId: 'PRJ-2026-02',
      projectName: '采购招标专项审计',
      portalUnit: '工程项目管理部',
      dept: '工程管理部',
      contact: '陈国栋',
      name: '工程变更签证及结算审核资料',
      requiredDate: '2026-11-28',
      status: 'PENDING',
      attachCount: 0,
      note: ''
    },
    {
      projectId: 'PRJ-2026-03',
      projectName: '内控管理体系审计',
      portalUnit: '华南区域分公司',
      dept: '综合管理部',
      contact: '黄志远',
      name: '内控制度汇编及岗位说明书',
      requiredDate: '2026-12-02',
      status: 'SUBMITTED',
      attachCount: 20,
      note: ''
    },
    {
      projectId: 'PRJ-2026-03',
      projectName: '内控管理体系审计',
      portalUnit: '信息技术中心',
      dept: '信息科技部',
      contact: '林晓梅',
      name: '权限变更、离职回收审批单据',
      requiredDate: '2026-12-02',
      status: 'PENDING',
      attachCount: 0,
      note: ''
    },
    {
      projectId: 'PRJ-2026-03',
      projectName: '内控管理体系审计',
      portalUnit: '工程项目管理部',
      dept: '工程管理部',
      contact: '陈国栋',
      name: '重大工程合同评审及集体决策记录',
      requiredDate: '2026-12-04',
      status: 'RETURNED',
      attachCount: 5,
      note: '决策记录不全',
      returnReason: '缺少班子集体会议纪要，请补充决策过程留痕。'
    }
  ];

  const pbc: PbcRequest[] = pbcSeed.map((p, i) => ({
    id: `PBC-2026-01-${String(i + 1).padStart(3, '0')}`,
    projectId: p.projectId || 'PRJ-2026-01',
    projectName: p.projectName || '审计项目',
    portalUnit: p.portalUnit,
    dept: p.dept,
    contact: p.contact,
    name: p.name,
    requiredDate: p.requiredDate || '2026-12-01',
    actualDate: p.status === 'CONFIRMED' || p.status === 'SUBMITTED' || p.status === 'OVERDUE' ? '2026-11-19' : null,
    status: (p.status || 'PENDING') as PbcStatus,
    attachCount: p.attachCount || 0,
    note: p.note || '',
    fillNote: '',
    returnReason: p.returnReason || '',
    createdAt: '2026-11-18 09:30:00'
  }));

  const findingSeed: Array<
    Partial<Finding> & { title: string; orgName: string; category: string; severity: FindingSeverity }
  > = [
    {
      id: 'FD-2026-01',
      title: '部分费用报销附件不全且审批链条不完整',
      orgName: '华南区域分公司',
      category: '财务收支',
      severity: 'MAJOR',
      amount: 128.6,
      basis: '《企业内部控制规范》及公司费用报销管理办法第 12 条',
      deadline: '2027-01-31',
      status: 'ISSUED',
      facts:
        '抽查 2025 年 1-9 月费用报销凭证 320 笔，其中 41 笔存在发票与明细清单不符、缺审批人签字情形，涉及金额 128.6 万元。',
      impact: '费用真实性与合规性缺乏有效支撑，存在资金流失风险。',
      cause: '报销审核岗复核流于形式，审批留痕不规范。',
      suggestion: '完善报销前置校验，补全审批签字，加强财务复核。',
      evidence: [{ evdNo: 'EVD-2026-01', title: '费用报销抽查凭证扫描件', kind: '证据底稿' }]
    },
    {
      id: 'FD-2026-02',
      title: '采购招标未按规定公开招标，存在化整为零情形',
      orgName: '工程项目管理部',
      category: '采购招标',
      severity: 'MAJOR',
      amount: 460.0,
      basis: '《招标投标法》及公司采购管理办法第 18 条',
      deadline: '2027-02-28',
      status: 'CONFIRMED',
      facts: '2025 年度 6 个同类采购项目被拆分为单笔低于招标限额分别询价，未履行公开招标程序，合计金额 460 万元。',
      impact: '竞争性不足，采购价格与质量风险上升。',
      cause: '采购人员规避招标限额，部门负责人把关不严。',
      suggestion: '合并同类项目统一招标，重建采购限额管控规则。',
      evidence: [{ evdNo: 'EVD-2026-02', title: '采购项目立项及询价记录', kind: '证据底稿' }]
    },
    {
      id: 'FD-2026-03',
      title: '工程变更签证未及时履行审批，结算依据不足',
      orgName: '工程项目管理部',
      category: '工程建设',
      severity: 'MEDIUM',
      amount: 86.2,
      basis: '公司工程建设项目管理办法第 27 条',
      deadline: '2027-01-31',
      status: 'PENDING_CONFIRM',
      facts: '抽查 3 个在建项目，11 笔工程变更签证先施工后补审批，部分签证无现场影像与工程量复核。',
      impact: '工程结算真实性存疑，易引发造价争议。',
      cause: '现场签证流程滞后，监理复核不到位。',
      suggestion: '变更签证随发生随审批，补齐影像与工程量佐证。',
      evidence: [{ evdNo: 'EVD-2026-03', title: '工程变更签证台账', kind: '证据底稿' }]
    },
    {
      id: 'FD-2026-04',
      title: '固定资产账实不符，部分资产未入账',
      orgName: '华南区域分公司',
      category: '资产管理',
      severity: 'MEDIUM',
      amount: 54.0,
      basis: '公司固定资产管理办法第 9 条',
      deadline: '2027-01-15',
      status: 'ISSUED',
      facts: '盘点发现 23 台办公设备及车辆未登记固定资产台账，账面价值约 54 万元，已使用但未入账。',
      impact: '资产底数不清，存在流失与减值风险。',
      cause: '资产购置与入账衔接脱节，定期盘点不到位。',
      suggestion: '补登台账，建立资产定期盘点与标签管理机制。',
      evidence: [{ evdNo: 'EVD-2026-04', title: '固定资产盘点表', kind: '证据底稿' }]
    },
    {
      id: 'FD-2026-05',
      title: '信息系统权限回收不及时，离职账号未注销',
      orgName: '信息技术中心',
      category: '信息科技',
      severity: 'MEDIUM',
      amount: 0,
      basis: '公司信息安全管理办法第 15 条',
      deadline: '2027-01-31',
      status: 'CONFIRMED',
      facts: '核查 2025 年离职人员账号，7 个账号在离职后仍可登录核心业务系统，最长超过 40 天。',
      impact: '存在越权操作与数据泄露隐患。',
      cause: '人事与信息系统权限联动机制缺失。',
      suggestion: '建立离职权限自动回收流程，定期比对人员与账号清单。',
      evidence: [{ evdNo: 'EVD-2026-05', title: '权限账号比对记录', kind: '证据底稿' }]
    },
    {
      id: 'FD-2026-06',
      title: '内控关键岗位未按规定轮岗，不相容岗位未分离',
      orgName: '华南区域分公司',
      category: '内控管理',
      severity: 'MINOR',
      amount: 0,
      basis: '《企业内部控制规范》岗位分离要求',
      deadline: '2027-02-28',
      status: 'DRAFT',
      facts: '出纳岗兼任银行对账及票据保管超过 3 年，不相容岗位未分离。',
      impact: '差错与舞弊难以相互牵制发现。',
      cause: '人员配置紧张，轮岗制度未落地。',
      suggestion: '按不相容岗位分离要求调整分工，制定轮岗计划。',
      evidence: []
    },
    {
      id: 'FD-2026-07',
      title: '合同归档不及时，部分合同缺法律审核意见',
      orgName: '工程项目管理部',
      category: '合规管理',
      severity: 'MINOR',
      amount: 0,
      basis: '公司合同管理办法第 11 条',
      deadline: '2027-02-28',
      status: 'RECTIFIED',
      facts: '抽查合同 58 份，9 份未在签订后 10 日内归档，4 份缺法律审核意见。',
      impact: '合同履约风险与纠纷举证能力受限。',
      cause: '合同归口管理薄弱，归档提醒机制缺失。',
      suggestion: '规范合同归档时限，法律审核前置。',
      evidence: [{ evdNo: 'EVD-2026-07', title: '合同归档抽查表', kind: '证据底稿' }]
    },
    {
      id: 'FD-2026-08',
      title: '供应商资质档案不完整，缺少年度复核记录',
      orgName: '工程项目管理部',
      category: '采购招标',
      severity: 'MINOR',
      amount: 0,
      basis: '公司供应商管理办法第 14 条',
      deadline: '2027-01-31',
      status: 'ISSUED',
      facts: '在册供应商 86 家，21 家缺少营业执照、资质证书有效期限复核记录。',
      impact: '供应商准入与履约能力判断依据不足。',
      cause: '供应商档案动态维护不到位。',
      suggestion: '补全资质档案，建立年度复核与到期预警。',
      evidence: []
    },
    {
      id: 'FD-2026-09',
      title: '大额资金支付缺少联签，审批留痕不完整',
      orgName: '华南区域分公司',
      category: '财务收支',
      severity: 'MAJOR',
      amount: 320.5,
      basis: '公司资金管理办法第 19 条',
      deadline: '2027-01-31',
      status: 'CONFIRMED',
      facts: '2025 年 5 笔超过 50 万元的对外支付未按规定执行分管领导与财务负责人联签。',
      impact: '大额支付管控弱化，资金安全风险上升。',
      cause: '联签规则执行不严格，事后补签普遍。',
      suggestion: '大额支付联签前置，留痕可追溯。',
      evidence: [{ evdNo: 'EVD-2026-08', title: '大额支付审批单据', kind: '证据底稿' }]
    },
    {
      id: 'FD-2026-10',
      title: '库存材料账龄较长，长期未盘点处置',
      orgName: '华南区域分公司',
      category: '资产管理',
      severity: 'MINOR',
      amount: 22.8,
      basis: '公司存货管理办法第 16 条',
      deadline: '2027-02-28',
      status: 'DRAFT',
      facts: '库存材料中 12.6 万元物资库龄超过 2 年，长期挂账未计提减值、未处置。',
      impact: '存货账面价值偏高，存在跌价损失。',
      cause: '存货定期盘点与减值评估缺失。',
      suggestion: '开展库龄分析，及时处置呆滞物资并计提减值。',
      evidence: []
    },
    {
      id: 'FD-2026-11',
      title: '会议纪要与决策记录不一致，集体决策留痕不规范',
      orgName: '工程项目管理部',
      category: '内控管理',
      severity: 'MEDIUM',
      amount: 0,
      basis: '公司"三重一大"决策制度实施办法',
      deadline: '2027-01-31',
      status: 'PENDING_CONFIRM',
      facts: '3 项重大事项会议纪要表决结果与会议记录存在出入，参会人员签字不全。',
      impact: '决策过程合规性与可追溯性不足。',
      cause: '纪要整理与复核不严格。',
      suggestion: '规范纪要复核与签字确认，确保决策留痕完整。',
      evidence: [{ evdNo: 'EVD-2026-09', title: '会议纪要及记录比对件', kind: '证据底稿' }]
    },
    {
      id: 'FD-2026-12',
      title: '信息系统日志保留期限不足，审计追溯受限',
      orgName: '信息技术中心',
      category: '信息科技',
      severity: 'MINOR',
      amount: 0,
      basis: '《网络安全法》及公司信息安全管理办法',
      deadline: '2027-02-28',
      status: 'CLOSED',
      facts: '部分系统操作日志仅保留 90 天，未达到审计与追溯要求的 180 天。',
      impact: '事后审计与安全事件追溯能力受限。',
      cause: '日志存储策略配置偏低。',
      suggestion: '调整日志保留策略，扩容日志存储。',
      evidence: [{ evdNo: 'EVD-2026-10', title: '日志保留策略配置截图', kind: '证据底稿' }]
    }
  ];

  const findings: Finding[] = findingSeed.map(f => ({
    id: f.id || 'FD-2026-00',
    title: f.title,
    projectId: 'PRJ-2026-01',
    projectName: '2026 年度财务收支审计',
    orgName: f.orgName,
    category: f.category,
    severity: f.severity,
    amount: f.amount || 0,
    basis: f.basis || '',
    deadline: f.deadline || '2027-02-28',
    status: (f.status || 'DRAFT') as FindingStatus,
    facts: f.facts || '',
    impact: f.impact || '',
    cause: f.cause || '',
    suggestion: f.suggestion || '',
    evidence: f.evidence || [],
    timeline: [
      { time: '2026-11-20 10:12:00', actor: '审计组 · 孙明远', action: '录入审计发现' },
      { time: '2026-11-22 15:40:00', actor: '项目主审 · 何静', action: '补充事实与定性依据' }
    ],
    createdAt: '2026-11-20 10:12:00'
  }));

  const reportSeed: Array<Partial<AuditReport> & { title: string; type: string; orgName: string; author: string }> = [
    {
      id: 'RPT-2026-01',
      title: '华南区域分公司 2026 年度财务收支审计报告',
      projectId: 'PRJ-2026-01',
      projectName: '2026 年度财务收支审计',
      type: '审计报告征求意见稿',
      orgName: '华南区域分公司',
      author: '何静',
      status: 'INTERNAL_REVIEW',
      issueDate: null,
      findingRefs: ['FD-2026-01', 'FD-2026-04', 'FD-2026-09']
    },
    {
      id: 'RPT-2026-02',
      title: '信息技术中心信息系统内控专项审计报告',
      projectId: 'PRJ-2026-01',
      projectName: '2026 年度财务收支审计',
      type: '审计专报',
      orgName: '信息技术中心',
      author: '孙明远',
      status: 'WRITING',
      issueDate: null,
      findingRefs: ['FD-2026-05', 'FD-2026-12']
    },
    {
      id: 'RPT-2026-03',
      title: '采购招标专项审计报告（征求意见稿）',
      projectId: 'PRJ-2026-02',
      projectName: '采购招标专项审计',
      type: '审计报告征求意见稿',
      orgName: '工程项目管理部',
      author: '何静',
      status: 'CONSULTATION',
      issueDate: null,
      findingRefs: ['FD-2026-02', 'FD-2026-08']
    },
    {
      id: 'RPT-2026-04',
      title: '工程项目建设管理审计报告',
      projectId: 'PRJ-2026-02',
      projectName: '采购招标专项审计',
      type: '正式审计报告',
      orgName: '工程项目管理部',
      author: '罗建军',
      status: 'ISSUED',
      issueDate: '2026-12-10',
      findingRefs: ['FD-2026-03']
    },
    {
      id: 'RPT-2026-05',
      title: '内控管理体系建设审计报告',
      projectId: 'PRJ-2026-03',
      projectName: '内控管理体系审计',
      type: '正式审计报告',
      orgName: '华南区域分公司',
      author: '罗建军',
      status: 'ISSUED',
      issueDate: '2026-12-05',
      findingRefs: ['FD-2026-06', 'FD-2026-11']
    },
    {
      id: 'RPT-2026-06',
      title: '合同与合规管理审计专报',
      projectId: 'PRJ-2026-03',
      projectName: '内控管理体系审计',
      type: '审计专报',
      orgName: '工程项目管理部',
      author: '孙明远',
      status: 'DRAFT',
      issueDate: null,
      findingRefs: ['FD-2026-07']
    },
    {
      id: 'RPT-2026-07',
      title: '资产盘点与存货管理审计报告',
      projectId: 'PRJ-2026-01',
      projectName: '2026 年度财务收支审计',
      type: '正式审计报告',
      orgName: '华南区域分公司',
      author: '何静',
      status: 'ISSUED',
      issueDate: '2026-12-08',
      findingRefs: ['FD-2026-10']
    },
    {
      id: 'RPT-2026-08',
      title: '上年度审计发现整改情况报告',
      projectId: 'PRJ-2026-01',
      projectName: '2026 年度财务收支审计',
      type: '整改情况报告',
      orgName: '华南区域分公司',
      author: '罗建军',
      status: 'CONSULTATION',
      issueDate: null,
      findingRefs: ['FD-2026-07']
    },
    {
      id: 'RPT-2026-09',
      title: '重大资金支付管控审计专报',
      projectId: 'PRJ-2026-01',
      projectName: '2026 年度财务收支审计',
      type: '审计专报',
      orgName: '华南区域分公司',
      author: '孙明远',
      status: 'WRITING',
      issueDate: null,
      findingRefs: ['FD-2026-09']
    },
    {
      id: 'RPT-2026-10',
      title: '2026 年度审计项目综合报告（归档卷）',
      projectId: 'PRJ-2026-01',
      projectName: '2026 年度财务收支审计',
      type: '正式审计报告',
      orgName: '华南区域分公司',
      author: '罗建军',
      status: 'ARCHIVED',
      issueDate: '2026-12-18',
      findingRefs: ['FD-2026-01', 'FD-2026-02']
    }
  ];

  const sectionsFor = (title: string): ReportSection[] => [
    { key: 'cover', title: '报告封面', content: title },
    {
      key: 'overview',
      title: '审计概况',
      content:
        '本次审计依据年度审计计划立项，围绕被审计单位财务收支、采购招标、工程建设、资产管理及内控合规等事项开展，审计期间为 2025 年 1 月至 2025 年 12 月。'
    },
    {
      key: 'basis',
      title: '审计依据',
      content: '《中华人民共和国审计法》《企业内部控制规范》及公司各项内部管理制度。'
    },
    { key: 'findings', title: '审计发现', content: '详见本报告引用的审计发现清单。' },
    {
      key: 'evaluation',
      title: '审计评价',
      content: '被审计单位整体运行基本规范，但在费用报销、采购招标、岗位分离等方面仍存在改进空间。'
    },
    { key: 'suggestion', title: '审计建议', content: '建议完善制度执行、强化复核留痕、推动问题整改闭环。' },
    { key: 'feedback', title: '被审计单位反馈', content: '（待征求意见后回填）' },
    { key: 'attach', title: '附件', content: '证据底稿、抽样明细及相关佐证材料。' }
  ];

  const reports: AuditReport[] = reportSeed.map(r => ({
    id: r.id || 'RPT-2026-00',
    title: r.title,
    projectId: r.projectId || 'PRJ-2026-01',
    projectName: r.projectName || '审计项目',
    type: r.type,
    orgName: r.orgName,
    author: r.author,
    issueDate: r.issueDate || null,
    status: (r.status || 'DRAFT') as ReportStatus,
    findingRefs: r.findingRefs || [],
    sections: sectionsFor(r.title),
    updatedAt: '2026-12-20 14:20:00'
  }));

  const reviews: ReviewRecord[] = [
    {
      reportId: 'RPT-2026-01',
      currentRole: '部门负责人',
      roles: ['项目主审', '部门负责人', '总审计师'],
      checklist: [
        { key: 'c1', label: '审计事实清楚、证据充分', checked: true },
        { key: 'c2', label: '定性依据准确、引用制度无误', checked: true },
        { key: 'c3', label: '问题金额与底稿核对一致', checked: true },
        { key: 'c4', label: '审计建议可行、整改时限合理', checked: false },
        { key: 'c5', label: '报告格式与编号规范', checked: true }
      ],
      opinions: [
        {
          id: 'REV-2026-001',
          role: '项目主审',
          actor: '何静',
          time: '2026-12-19 10:05:00',
          comment: '事实与底稿已核对，金额一致，提请部门负责人复核。',
          decision: 'NEXT'
        },
        {
          id: 'REV-2026-002',
          role: '部门负责人',
          actor: '罗建军',
          time: '2026-12-20 09:40:00',
          comment: '建议补充整改时限的合理性说明，再提交总审计师。',
          decision: 'NEXT'
        },
        {
          id: 'REV-2026-004',
          role: '项目主审',
          actor: '何静',
          time: '2026-12-19 09:12:00',
          comment: '证据清单已关联 EVD-2026-01、EVD-2026-04、EVD-2026-08，引用无误。',
          decision: 'NEXT'
        },
        {
          id: 'REV-2026-005',
          role: '部门负责人',
          actor: '罗建军',
          time: '2026-12-20 10:15:00',
          comment: '重大问题定性措辞已与制度条款对应，提请总审计师终审。',
          decision: 'NEXT'
        }
      ]
    },
    {
      reportId: 'RPT-2026-03',
      currentRole: '项目主审',
      roles: ['项目主审', '部门负责人', '总审计师'],
      checklist: [
        { key: 'c1', label: '审计事实清楚、证据充分', checked: true },
        { key: 'c2', label: '定性依据准确、引用制度无误', checked: false },
        { key: 'c3', label: '问题金额与底稿核对一致', checked: true }
      ],
      opinions: [
        {
          id: 'REV-2026-003',
          role: '项目主审',
          actor: '何静',
          time: '2026-12-18 16:20:00',
          comment: '提请复核招标规避事项的定性表述。',
          decision: 'NEXT'
        },
        {
          id: 'REV-2026-006',
          role: '部门负责人',
          actor: '罗建军',
          time: '2026-12-19 11:02:00',
          comment: '采购限额拆分事实清楚，建议补充供应商竞争不足的佐证。',
          decision: 'NEXT'
        }
      ]
    },
    {
      reportId: 'RPT-2026-04',
      currentRole: '总审计师',
      roles: ['项目主审', '部门负责人', '总审计师'],
      checklist: [
        { key: 'c1', label: '审计事实清楚、证据充分', checked: true },
        { key: 'c2', label: '定性依据准确、引用制度无误', checked: true },
        { key: 'c3', label: '问题金额与底稿核对一致', checked: true },
        { key: 'c4', label: '审计建议可行、整改时限合理', checked: true },
        { key: 'c5', label: '报告格式与编号规范', checked: true }
      ],
      opinions: [
        {
          id: 'REV-2026-007',
          role: '项目主审',
          actor: '罗建军',
          time: '2026-12-08 09:30:00',
          comment: '工程变更签证事项已与现场影像核对，提请部门负责人复核。',
          decision: 'NEXT'
        },
        {
          id: 'REV-2026-008',
          role: '总审计师',
          actor: '周明远',
          time: '2026-12-10 15:40:00',
          comment: '复核通过，同意签发正式审计报告。',
          decision: 'APPROVE'
        }
      ]
    },
    {
      reportId: 'RPT-2026-05',
      currentRole: '部门负责人',
      roles: ['项目主审', '部门负责人', '总审计师'],
      checklist: [
        { key: 'c1', label: '审计事实清楚、证据充分', checked: true },
        { key: 'c2', label: '定性依据准确、引用制度无误', checked: true },
        { key: 'c3', label: '问题金额与底稿核对一致', checked: true },
        { key: 'c4', label: '审计建议可行、整改时限合理', checked: true },
        { key: 'c5', label: '报告格式与编号规范', checked: true }
      ],
      opinions: [
        {
          id: 'REV-2026-009',
          role: '项目主审',
          actor: '罗建军',
          time: '2026-12-04 14:10:00',
          comment: '岗位分离与集体决策事项表述完整，提请部门负责人复核。',
          decision: 'NEXT'
        },
        {
          id: 'REV-2026-010',
          role: '部门负责人',
          actor: '罗建军',
          time: '2026-12-05 10:25:00',
          comment: '复核通过，可提交总审计师终审。',
          decision: 'NEXT'
        }
      ]
    }
  ];

  const archiveSeed: Array<Partial<ArchiveRecord> & { projectName: string; archiver: string }> = [
    {
      id: 'ARC-2026-001',
      projectId: 'PRJ-2026-01',
      projectName: '2026 年度财务收支审计',
      year: 2026,
      retention: '30 年',
      volumes: 6,
      fileCount: 128,
      status: 'ACCEPTED',
      archiver: '周敏',
      archiveDate: '2026-12-20',
      qualityScore: 96,
      note: '卷宗完整、目录清晰'
    },
    {
      id: 'ARC-2026-002',
      projectId: 'PRJ-2026-02',
      projectName: '采购招标专项审计',
      year: 2026,
      retention: '30 年',
      volumes: 4,
      fileCount: 86,
      status: 'SUBMITTED',
      archiver: '周敏',
      archiveDate: null,
      qualityScore: 90,
      note: ''
    },
    {
      id: 'ARC-2026-003',
      projectId: 'PRJ-2026-03',
      projectName: '内控管理体系审计',
      year: 2026,
      retention: '10 年',
      volumes: 3,
      fileCount: 54,
      status: 'ORGANIZING',
      archiver: '吴倩',
      archiveDate: null,
      qualityScore: 0,
      note: '正在整理卷宗目录'
    },
    {
      id: 'ARC-2026-004',
      projectId: 'PRJ-2026-01',
      projectName: '2026 年度财务收支审计',
      year: 2026,
      retention: '永久',
      volumes: 2,
      fileCount: 30,
      status: 'SUBMITTED',
      archiver: '周敏',
      archiveDate: null,
      qualityScore: 92,
      note: '综合报告卷'
    },
    {
      id: 'ARC-2026-005',
      projectId: 'PRJ-2025-04',
      projectName: '2025 年度工程结算审计',
      year: 2025,
      retention: '30 年',
      volumes: 5,
      fileCount: 76,
      status: 'RETURNED',
      archiver: '吴倩',
      archiveDate: null,
      qualityScore: 78,
      note: '底稿索引不全，需重整理'
    },
    {
      id: 'ARC-2026-006',
      projectId: 'PRJ-2025-03',
      projectName: '2025 年度预算执行审计',
      year: 2025,
      retention: '30 年',
      volumes: 4,
      fileCount: 68,
      status: 'ACCEPTED',
      archiver: '周敏',
      archiveDate: '2026-11-28',
      qualityScore: 94,
      note: ''
    },
    {
      id: 'ARC-2026-007',
      projectId: 'PRJ-2026-02',
      projectName: '采购招标专项审计',
      year: 2026,
      retention: '10 年',
      volumes: 2,
      fileCount: 41,
      status: 'PENDING',
      archiver: '',
      archiveDate: null,
      qualityScore: 0,
      note: ''
    },
    {
      id: 'ARC-2026-008',
      projectId: 'PRJ-2025-06',
      projectName: '2025 年度经济责任审计',
      year: 2025,
      retention: '永久',
      volumes: 7,
      fileCount: 112,
      status: 'ACCEPTED',
      archiver: '周敏',
      archiveDate: '2026-11-20',
      qualityScore: 97,
      note: ''
    },
    {
      id: 'ARC-2026-009',
      projectId: 'PRJ-2026-03',
      projectName: '内控管理体系审计',
      year: 2026,
      retention: '10 年',
      volumes: 2,
      fileCount: 35,
      status: 'ORGANIZING',
      archiver: '吴倩',
      archiveDate: null,
      qualityScore: 0,
      note: ''
    },
    {
      id: 'ARC-2026-010',
      projectId: 'PRJ-2025-02',
      projectName: '2025 年度合规管理审计',
      year: 2025,
      retention: '10 年',
      volumes: 3,
      fileCount: 47,
      status: 'SUBMITTED',
      archiver: '吴倩',
      archiveDate: null,
      qualityScore: 89,
      note: ''
    }
  ];

  const archives: ArchiveRecord[] = archiveSeed.map(a => ({
    id: a.id || 'ARC-2026-000',
    projectId: a.projectId || 'PRJ-2026-01',
    projectName: a.projectName,
    year: a.year || 2026,
    retention: a.retention || '10 年',
    volumes: a.volumes || 0,
    fileCount: a.fileCount || 0,
    status: (a.status || 'PENDING') as ArchiveStatus,
    archiver: a.archiver || '',
    archiveDate: a.archiveDate || null,
    qualityScore: a.qualityScore || 0,
    note: a.note || ''
  }));

  return { pbc, portalUnits: units, findings, reports, reviews, archives };
}

export function resetFindingReportDemo(): void {
  const clone = <T>(v: T): T => JSON.parse(JSON.stringify(v)) as T;
  const s = seed();
  frState.pbc = clone(s.pbc);
  frState.portalUnits = clone(s.portalUnits);
  frState.findings = clone(s.findings);
  frState.reports = clone(s.reports);
  frState.reviews = clone(s.reviews);
  frState.archives = clone(s.archives);
}

resetFindingReportDemo();

// ---------------- 通用工具 ----------------

function kw(v?: string | null): string {
  return (v || '').trim().toLowerCase();
}

function paginate<T>(list: T[], pageNum = 1, pageSize = 20): PageData<T> {
  const p = Math.max(1, Number(pageNum) || 1);
  const s = Math.max(1, Number(pageSize) || 20);
  const start = (p - 1) * s;
  return { rows: list.slice(start, start + s), total: list.length, pageNum: p, pageSize: s };
}

// ---------------- PBC 需求清单（审计方） ----------------

export function pbcPage(query: {
  projectId?: string;
  status?: string;
  keyword?: string;
  pageNum?: number;
  pageSize?: number;
}): PageData<PbcRequest> {
  const text = kw(query.keyword);
  const list = frState.pbc.filter(p => {
    if (query.projectId && p.projectId !== query.projectId) return false;
    if (query.status && p.status !== query.status) return false;
    if (text) {
      const hit = [p.name, p.dept, p.contact, p.portalUnit, p.note].some(v => kw(v).includes(text));
      if (!hit) return false;
    }
    return true;
  });
  return paginate(list, query.pageNum, query.pageSize);
}

export function pbcGet(id: string): PbcRequest {
  const p = frState.pbc.find(x => x.id === id);
  if (!p) throw new Error('PBC 需求不存在');
  return { ...p };
}

export function pbcCreate(cmd: {
  projectId: string;
  portalUnit: string;
  dept: string;
  contact: string;
  name: string;
  requiredDate: string;
  note?: string;
}): string {
  const name = (cmd.name || '').trim();
  if (!name) throw new Error('资料名称不能为空');
  if (!cmd.requiredDate) throw new Error('要求提交日期不能为空');
  const seq = frState.pbc.length + 1;
  const id = `PBC-2026-01-${String(seq).padStart(3, '0')}`;
  const unit = frState.portalUnits.find(u => u.name === cmd.portalUnit);
  frState.pbc.push({
    id,
    projectId: cmd.projectId || 'PRJ-2026-01',
    projectName: '2026 年度财务收支审计',
    portalUnit: cmd.portalUnit || unit?.name || '华南区域分公司',
    dept: cmd.dept || unit?.dept || '综合管理部',
    contact: cmd.contact || unit?.contact || '',
    name,
    requiredDate: cmd.requiredDate,
    actualDate: null,
    status: 'PENDING',
    attachCount: 0,
    note: cmd.note || '',
    fillNote: '',
    returnReason: '',
    createdAt: now()
  });
  return id;
}

export function pbcUrge(id: string): void {
  const p = frState.pbc.find(x => x.id === id);
  if (!p) throw new Error('PBC 需求不存在');
  if (p.status === 'CONFIRMED') throw new Error('已确认接收的资料无需催办');
  if (p.status === 'SUBMITTED') throw new Error('已提交资料无需催办');
  if (p.status === 'PENDING' && kw(p.requiredDate) && dayjs(p.requiredDate).isBefore(dayjs(), 'day')) {
    p.status = 'OVERDUE';
  }
}

export function pbcReturn(id: string, reason: string): void {
  const p = frState.pbc.find(x => x.id === id);
  if (!p) throw new Error('PBC 需求不存在');
  const r = (reason || '').trim();
  if (!r) throw new Error('退回原因不能为空');
  if (p.status !== 'SUBMITTED') throw new Error('仅已提交的资料可退回');
  p.status = 'RETURNED';
  p.returnReason = r;
}

export function pbcConfirm(id: string): void {
  const p = frState.pbc.find(x => x.id === id);
  if (!p) throw new Error('PBC 需求不存在');
  if (p.status !== 'SUBMITTED' && p.status !== 'RETURNED') throw new Error('当前状态不可确认接收');
  p.status = 'CONFIRMED';
  p.actualDate = dayjs().format('YYYY-MM-DD');
  p.returnReason = '';
}

// ---------------- 被审计单位填报门户 ----------------

export function portalUnits(): PortalUnit[] {
  return [...frState.portalUnits];
}

export function portalPage(unitName: string, query: { status?: string; keyword?: string }): PbcRequest[] {
  const text = kw(query.keyword);
  return frState.pbc
    .filter(p => {
      if (p.portalUnit !== unitName) return false;
      if (query.status && p.status !== query.status) return false;
      if (text) {
        const hit = [p.name, p.note, p.fillNote].some(v => kw(v).includes(text));
        if (!hit) return false;
      }
      return true;
    })
    .map(p => ({ ...p }));
}

export function portalSubmit(id: string, fillNote: string, attachCount: number): void {
  const p = frState.pbc.find(x => x.id === id);
  if (!p) throw new Error('PBC 需求不存在');
  if (p.status === 'CONFIRMED') throw new Error('资料已确认，不能重复提交');
  const count = Number(attachCount) || 0;
  p.fillNote = fillNote || '';
  p.attachCount = count;
  p.actualDate = dayjs().format('YYYY-MM-DD');
  p.status = 'SUBMITTED';
  p.returnReason = '';
}

export function portalWithdraw(id: string): void {
  const p = frState.pbc.find(x => x.id === id);
  if (!p) throw new Error('PBC 需求不存在');
  if (p.status !== 'SUBMITTED') throw new Error('仅已提交的资料可撤回');
  p.status = 'PENDING';
  p.actualDate = null;
}

// ---------------- 审计发现 ----------------

export function findingPage(query: {
  severity?: string;
  category?: string;
  status?: string;
  keyword?: string;
  pageNum?: number;
  pageSize?: number;
}): PageData<Finding> {
  const text = kw(query.keyword);
  const list = frState.findings.filter(f => {
    if (query.severity && f.severity !== query.severity) return false;
    if (query.category && f.category !== query.category) return false;
    if (query.status && f.status !== query.status) return false;
    if (text) {
      const hit = [f.title, f.orgName, f.basis, f.facts].some(v => kw(v).includes(text));
      if (!hit) return false;
    }
    return true;
  });
  return paginate(list, query.pageNum, query.pageSize);
}

export function findingGet(id: string): Finding {
  const f = frState.findings.find(x => x.id === id);
  if (!f) throw new Error('审计发现不存在');
  return { ...f, evidence: [...f.evidence], timeline: [...f.timeline] };
}

export function findingCreate(cmd: {
  title: string;
  orgName: string;
  category: string;
  severity: FindingSeverity;
  amount: number;
  basis: string;
  deadline: string;
  facts?: string;
}): string {
  const title = (cmd.title || '').trim();
  if (!title) throw new Error('发现标题不能为空');
  const seq = frState.findings.length + 1;
  const id = `FD-2026-${String(seq).padStart(2, '0')}`;
  frState.findings.push({
    id,
    title,
    projectId: 'PRJ-2026-01',
    projectName: '2026 年度财务收支审计',
    orgName: cmd.orgName || '华南区域分公司',
    category: cmd.category || '财务收支',
    severity: cmd.severity || 'MINOR',
    amount: Number(cmd.amount) || 0,
    basis: cmd.basis || '',
    deadline: cmd.deadline || '2027-02-28',
    status: 'DRAFT',
    facts: cmd.facts || '',
    impact: '',
    cause: '',
    suggestion: '',
    evidence: [],
    timeline: [{ time: now(), actor: '审计组 · 当前用户', action: '录入审计发现' }],
    createdAt: now()
  });
  return id;
}

export function findingUpdate(id: string, patch: Partial<Finding>): void {
  const f = frState.findings.find(x => x.id === id);
  if (!f) throw new Error('审计发现不存在');
  if (f.status === 'CLOSED') throw new Error('已销号发现不可编辑');
  const allowed: Array<keyof Finding> = [
    'title',
    'orgName',
    'category',
    'severity',
    'amount',
    'basis',
    'deadline',
    'facts',
    'impact',
    'cause',
    'suggestion'
  ];
  for (const k of allowed) {
    if (patch[k] !== undefined) (f[k] as Finding[keyof Finding]) = patch[k];
  }
  f.timeline.push({ time: now(), actor: '当前用户', action: '更新发现要点' });
}

export function findingConfirm(id: string): void {
  const f = frState.findings.find(x => x.id === id);
  if (!f) throw new Error('审计发现不存在');
  if (f.status !== 'PENDING_CONFIRM' && f.status !== 'DRAFT') throw new Error('当前状态不可确认');
  // R-PRJ-005：5C 要素（事实 / 依据 / 原因 / 影响 / 建议）缺一不可确认
  const missing = findingC5Missing({ ...f });
  if (missing.length) throw new Error(`R-PRJ-005 审计发现 5C 要素不完整：${missing.join('、')}`);
  f.status = 'CONFIRMED';
  f.timeline.push({ time: now(), actor: '项目主审', action: '确认审计发现' });
}

export function findingIssue(id: string): void {
  const f = frState.findings.find(x => x.id === id);
  if (!f) throw new Error('审计发现不存在');
  if (f.status !== 'CONFIRMED') throw new Error('已确认的发现才可下发整改');
  f.status = 'ISSUED';
  f.timeline.push({ time: now(), actor: '项目主审', action: '下发整改' });
}

export function findingClose(id: string): void {
  const f = frState.findings.find(x => x.id === id);
  if (!f) throw new Error('审计发现不存在');
  if (f.status !== 'RECTIFIED') throw new Error('已整改的发现才可销号');
  f.status = 'CLOSED';
  f.timeline.push({ time: now(), actor: '项目主审', action: '问题销号' });
}

// ---------------- 审计报告 ----------------

export function reportPage(query: {
  type?: string;
  status?: string;
  keyword?: string;
  pageNum?: number;
  pageSize?: number;
}): PageData<AuditReport> {
  const text = kw(query.keyword);
  const list = frState.reports.filter(r => {
    if (query.type && r.type !== query.type) return false;
    if (query.status && r.status !== query.status) return false;
    if (text) {
      const hit = [r.title, r.orgName, r.author].some(v => kw(v).includes(text));
      if (!hit) return false;
    }
    return true;
  });
  return paginate(list, query.pageNum, query.pageSize);
}

export function reportGet(id: string): AuditReport {
  const r = frState.reports.find(x => x.id === id);
  if (!r) throw new Error('审计报告不存在');
  return { ...r, sections: r.sections.map(s => ({ ...s })), findingRefs: [...r.findingRefs] };
}

export function reportCreate(cmd: { title: string; type: string; orgName: string; author: string }): string {
  const title = (cmd.title || '').trim();
  if (!title) throw new Error('报告标题不能为空');
  const seq = frState.reports.length + 1;
  const id = `RPT-2026-${String(seq).padStart(2, '0')}`;
  const sections: ReportSection[] = [
    { key: 'cover', title: '报告封面', content: title },
    { key: 'overview', title: '审计概况', content: '' },
    { key: 'basis', title: '审计依据', content: '' },
    { key: 'findings', title: '审计发现', content: '' },
    { key: 'evaluation', title: '审计评价', content: '' },
    { key: 'suggestion', title: '审计建议', content: '' },
    { key: 'feedback', title: '被审计单位反馈', content: '' },
    { key: 'attach', title: '附件', content: '' }
  ];
  frState.reports.push({
    id,
    title,
    projectId: 'PRJ-2026-01',
    projectName: '2026 年度财务收支审计',
    type: cmd.type || '审计报告征求意见稿',
    orgName: cmd.orgName || '华南区域分公司',
    author: cmd.author || '当前用户',
    issueDate: null,
    status: 'DRAFT',
    findingRefs: [],
    sections,
    updatedAt: now()
  });
  return id;
}

export function reportSaveSection(id: string, sectionKey: string, content: string): void {
  const r = frState.reports.find(x => x.id === id);
  if (!r) throw new Error('审计报告不存在');
  if (r.status === 'ARCHIVED' || r.status === 'ISSUED') throw new Error('已签发或归档报告不可编辑');
  const sec = r.sections.find(s => s.key === sectionKey);
  if (sec) sec.content = content;
  r.updatedAt = now();
}

export function reportSaveDraft(id: string): void {
  const r = frState.reports.find(x => x.id === id);
  if (!r) throw new Error('审计报告不存在');
  if (r.status === 'DRAFT') r.status = 'WRITING';
  r.updatedAt = now();
}

export function reportSubmitReview(id: string): void {
  const r = frState.reports.find(x => x.id === id);
  if (!r) throw new Error('审计报告不存在');
  if (r.status !== 'WRITING' && r.status !== 'DRAFT') throw new Error('当前状态不可提交审核');
  r.status = 'INTERNAL_REVIEW';
  const review = frState.reviews.find(x => x.reportId === id);
  if (!review) {
    frState.reviews.push({
      reportId: id,
      currentRole: '项目主审',
      roles: ['项目主审', '部门负责人', '总审计师'],
      checklist: [
        { key: 'c1', label: '审计事实清楚、证据充分', checked: false },
        { key: 'c2', label: '定性依据准确、引用制度无误', checked: false },
        { key: 'c3', label: '问题金额与底稿核对一致', checked: false },
        { key: 'c4', label: '审计建议可行、整改时限合理', checked: false },
        { key: 'c5', label: '报告格式与编号规范', checked: false }
      ],
      opinions: []
    });
  }
  r.updatedAt = now();
}

// ---------------- 三级复核 ----------------

export function reviewGet(reportId: string): ReviewRecord {
  const r = frState.reviews.find(x => x.reportId === reportId);
  if (!r) throw new Error('复核记录不存在');
  return { ...r, checklist: r.checklist.map(c => ({ ...c })), opinions: r.opinions.map(o => ({ ...o })) };
}

export function reviewToggleCheck(reportId: string, key: string): void {
  const r = frState.reviews.find(x => x.reportId === reportId);
  if (!r) throw new Error('复核记录不存在');
  const item = r.checklist.find(c => c.key === key);
  if (item) item.checked = !item.checked;
}

export function reviewAddOpinion(reportId: string, comment: string, decision: 'APPROVE' | 'REJECT' | 'NEXT'): void {
  const r = frState.reviews.find(x => x.reportId === reportId);
  if (!r) throw new Error('复核记录不存在');
  const text = (comment || '').trim();
  if (!text) throw new Error('审核意见不能为空');
  if (r.checklist.some(c => !c.checked)) throw new Error('请先完成审核要点检查清单');
  const report = frState.reports.find(x => x.id === reportId);
  const idx = r.roles.indexOf(r.currentRole);
  const isLastRole = idx === r.roles.length - 1;
  // R-PRJ-003：终审环节不得再「转下一级」，必须明确通过或退回
  if (isLastRole && decision === 'NEXT') {
    throw new Error(`R-PRJ-003 当前已是终审（${r.currentRole}），须明确「通过」或「退回」，不能继续流转`);
  }
  // 三级复核意见逐条留痕（记录前不做状态变更，避免校验失败后留下脏数据）
  if (decision === 'REJECT') {
    r.opinions.push({
      id: `REV-2026-${String(r.opinions.length + 1).padStart(3, '0')}`,
      role: r.currentRole,
      actor: '当前用户',
      time: now(),
      comment: text,
      decision
    });
    if (report) report.status = 'DRAFT';
    return;
  }
  // R-PRJ-003：签发前项目主审 / 部门负责人 / 总审计师三级必须全部给出「通过」意见
  const projected = [...r.opinions, { role: r.currentRole, decision }];
  if (isLastRole) {
    const notApproved = r.roles.filter(role => !projected.some(o => o.role === role && o.decision === 'APPROVE'));
    if (notApproved.length) {
      throw new Error(`R-PRJ-003 三级复核未全部通过（缺：${notApproved.join('、')}），报告不可签发`);
    }
  }
  r.opinions.push({
    id: `REV-2026-${String(r.opinions.length + 1).padStart(3, '0')}`,
    role: r.currentRole,
    actor: '当前用户',
    time: now(),
    comment: text,
    decision
  });
  if (!isLastRole) {
    r.currentRole = r.roles[idx + 1];
  } else if (report) {
    report.status = 'ISSUED';
    report.issueDate = dayjs().format('YYYY-MM-DD');
  }
}

// ---------------- 档案归档 ----------------

export function archivePage(query: {
  year?: number;
  status?: string;
  keyword?: string;
  pageNum?: number;
  pageSize?: number;
}): PageData<ArchiveRecord> {
  const text = kw(query.keyword);
  const list = frState.archives.filter(a => {
    if (query.year && Number(a.year) !== Number(query.year)) return false;
    if (query.status && a.status !== query.status) return false;
    if (text) {
      const hit = [a.id, a.projectName, a.archiver].some(v => kw(v).includes(text));
      if (!hit) return false;
    }
    return true;
  });
  return paginate(list, query.pageNum, query.pageSize);
}

export function archiveGet(id: string): ArchiveRecord {
  const a = frState.archives.find(x => x.id === id);
  if (!a) throw new Error('档案记录不存在');
  return { ...a };
}

export function archiveSubmit(id: string): void {
  const a = frState.archives.find(x => x.id === id);
  if (!a) throw new Error('档案记录不存在');
  if (a.status !== 'ORGANIZING' && a.status !== 'RETURNED' && a.status !== 'PENDING')
    throw new Error('当前状态不可提交归档');
  // R-PRJ-004：归档清单逐项校验（电子文件数 / 案卷数 / 报告已签发），缺项列出并阻断提交归档
  const reportIssued = frState.reports.some(
    r => r.projectId === a.projectId && (r.status === 'ISSUED' || r.status === 'ARCHIVED')
  );
  const missing = archiveChecklist({ fileCount: a.fileCount, volumes: a.volumes, reportIssued })
    .filter(i => !i.pass)
    .map(i => i.label);
  if (missing.length) throw new Error(`R-PRJ-004 归档清单缺项，不可提交归档：${missing.join('、')}`);
  a.status = 'SUBMITTED';
  a.archiveDate = dayjs().format('YYYY-MM-DD');
}

export function archiveAccept(id: string, score: number): void {
  const a = frState.archives.find(x => x.id === id);
  if (!a) throw new Error('档案记录不存在');
  if (a.status !== 'SUBMITTED') throw new Error('仅已提交案卷可验收');
  a.status = 'ACCEPTED';
  a.qualityScore = Number(score) || 90;
}

export function archiveReturn(id: string, reason: string): void {
  const a = frState.archives.find(x => x.id === id);
  if (!a) throw new Error('档案记录不存在');
  const r = (reason || '').trim();
  if (!r) throw new Error('退回原因不能为空');
  if (a.status !== 'SUBMITTED') throw new Error('仅已提交案卷可退回');
  a.status = 'RETURNED';
  a.note = r;
}

// ============================================================================
// C05 深度补齐（20261227）：仅增量追加，不改变既有函数签名与语义。
// 覆盖 PBC 编辑/删除/轨迹、发现删除/证据维护、报告删除/元数据/发现关联、
// 档案新建/编辑/删除；所有写操作均在前端演示内存态生效并追加轨迹。
// ============================================================================

// ---------------- PBC 编辑 / 删除 / 轨迹 ----------------

export type PbcUpdateCmd = Partial<
  Pick<PbcRequest, 'portalUnit' | 'dept' | 'contact' | 'name' | 'requiredDate' | 'note'>
>;

export function pbcUpdate(id: string, cmd: PbcUpdateCmd): void {
  const p = frState.pbc.find(x => x.id === id);
  if (!p) throw new Error('PBC 需求不存在');
  if (p.status === 'CONFIRMED') throw new Error('已确认接收的资料需求不可编辑，如需变更请新建需求');
  if (cmd.name !== undefined) {
    const name = cmd.name.trim();
    if (!name) throw new Error('资料名称不能为空');
    p.name = name;
  }
  if (cmd.requiredDate !== undefined) {
    if (!cmd.requiredDate) throw new Error('要求提交日期不能为空');
    p.requiredDate = cmd.requiredDate;
  }
  if (cmd.portalUnit !== undefined) p.portalUnit = cmd.portalUnit.trim() || p.portalUnit;
  if (cmd.dept !== undefined) p.dept = cmd.dept.trim() || p.dept;
  if (cmd.contact !== undefined) p.contact = cmd.contact.trim() || p.contact;
  if (cmd.note !== undefined) p.note = cmd.note;
  p.timeline ||= [];
  p.timeline.push({ time: now(), actor: '当前用户', action: '编辑 PBC 资料需求' });
}

export function pbcRemove(id: string): void {
  const idx = frState.pbc.findIndex(x => x.id === id);
  if (idx < 0) throw new Error('PBC 需求不存在');
  const p = frState.pbc[idx];
  if (p.status === 'SUBMITTED' || p.status === 'CONFIRMED') {
    throw new Error('已提交或已确认的需求不可删除，可退回后作废处理');
  }
  frState.pbc.splice(idx, 1);
}

export function pbcAppendLog(id: string, action: string, actor = '当前用户'): void {
  const p = frState.pbc.find(x => x.id === id);
  if (!p) throw new Error('PBC 需求不存在');
  const text = (action || '').trim();
  if (!text) return;
  p.timeline ||= [];
  p.timeline.push({ time: now(), actor, action: text });
}

// ---------------- 审计发现：删除 / 证据维护 ----------------

export function findingRemove(id: string): void {
  const idx = frState.findings.findIndex(x => x.id === id);
  if (idx < 0) throw new Error('审计发现不存在');
  const f = frState.findings[idx];
  if (f.status !== 'DRAFT') throw new Error('仅草稿状态的审计发现可删除，已确认发现请走作废/整改流程');
  frState.findings.splice(idx, 1);
}

export function findingEvidenceAdd(id: string, evd: { evdNo: string; title: string; kind?: string }): void {
  const f = frState.findings.find(x => x.id === id);
  if (!f) throw new Error('审计发现不存在');
  const title = (evd.title || '').trim();
  if (!title) throw new Error('证据名称不能为空');
  const evdNo = (evd.evdNo || '').trim() || `EVD-2026-${String(f.evidence.length + 1).padStart(2, '0')}`;
  if (f.evidence.some(e => e.evdNo === evdNo)) throw new Error(`证据编号 ${evdNo} 已存在`);
  f.evidence.push({ evdNo, title, kind: evd.kind?.trim() || '证据底稿' });
  f.timeline.push({ time: now(), actor: '当前用户', action: `关联审计证据 ${evdNo}：${title}` });
}

export function findingEvidenceRemove(id: string, evdNo: string): void {
  const f = frState.findings.find(x => x.id === id);
  if (!f) throw new Error('审计发现不存在');
  const idx = f.evidence.findIndex(e => e.evdNo === evdNo);
  if (idx < 0) throw new Error('证据不存在或已解除关联');
  const [removed] = f.evidence.splice(idx, 1);
  f.timeline.push({ time: now(), actor: '当前用户', action: `解除证据关联 ${removed.evdNo}：${removed.title}` });
}

// ---------------- 审计报告：删除 / 元数据 / 发现关联 ----------------

export type ReportUpdateCmd = Partial<Pick<AuditReport, 'title' | 'type' | 'orgName' | 'author'>>;

export function reportUpdateMeta(id: string, cmd: ReportUpdateCmd): void {
  const r = frState.reports.find(x => x.id === id);
  if (!r) throw new Error('审计报告不存在');
  if (r.status === 'ISSUED' || r.status === 'ARCHIVED') throw new Error('已签发或归档报告不可编辑，修订请重新发起复核');
  if (cmd.title !== undefined) {
    const title = cmd.title.trim();
    if (!title) throw new Error('报告标题不能为空');
    r.title = title;
  }
  if (cmd.type !== undefined) r.type = cmd.type;
  if (cmd.orgName !== undefined) r.orgName = cmd.orgName.trim() || r.orgName;
  if (cmd.author !== undefined) r.author = cmd.author.trim() || r.author;
  r.updatedAt = now();
}

export function reportRemove(id: string): void {
  const idx = frState.reports.findIndex(x => x.id === id);
  if (idx < 0) throw new Error('审计报告不存在');
  const r = frState.reports[idx];
  if (r.status !== 'DRAFT') throw new Error('仅草稿状态报告可删除，已进入复核/签发流程的报告请作废处理');
  frState.reports.splice(idx, 1);
  const rIdx = frState.reviews.findIndex(x => x.reportId === id);
  if (rIdx >= 0) frState.reviews.splice(rIdx, 1);
}

export function reportLinkFinding(id: string, findingId: string, linked: boolean): void {
  const r = frState.reports.find(x => x.id === id);
  if (!r) throw new Error('审计报告不存在');
  if (r.status === 'ISSUED' || r.status === 'ARCHIVED') throw new Error('已签发或归档报告不可调整发现引用');
  const f = frState.findings.find(x => x.id === findingId);
  if (!f) throw new Error('审计发现不存在');
  const has = r.findingRefs.includes(findingId);
  if (linked && !has) {
    r.findingRefs.push(findingId);
  } else if (!linked && has) {
    r.findingRefs = r.findingRefs.filter(x => x !== findingId);
  }
  r.updatedAt = now();
}

// ---------------- 审计档案：新建 / 编辑 / 删除 ----------------

export interface ArchiveCmd {
  projectId: string;
  projectName: string;
  year: number;
  retention: string;
  volumes: number;
  fileCount: number;
  archiver: string;
  note?: string;
}

export function archiveCreate(cmd: ArchiveCmd): string {
  const projectName = (cmd.projectName || '').trim();
  if (!projectName) throw new Error('所属审计项目名称不能为空');
  if (!cmd.year || cmd.year < 2000 || cmd.year > 2100) throw new Error('归档年度不合法');
  const seq = frState.archives.length + 1;
  const id = `ARC-2026-${String(seq).padStart(3, '0')}`;
  frState.archives.unshift({
    id,
    projectId: cmd.projectId || 'PRJ-2026-01',
    projectName,
    year: Number(cmd.year),
    retention: cmd.retention || '10 年',
    volumes: Number(cmd.volumes) || 0,
    fileCount: Number(cmd.fileCount) || 0,
    status: 'PENDING',
    archiver: cmd.archiver || '当前用户',
    archiveDate: null,
    qualityScore: 0,
    note: cmd.note || ''
  });
  return id;
}

export type ArchiveUpdateCmd = Partial<
  Pick<ArchiveRecord, 'projectName' | 'year' | 'retention' | 'volumes' | 'fileCount' | 'archiver' | 'note'>
>;

export function archiveUpdate(id: string, cmd: ArchiveUpdateCmd): void {
  const a = frState.archives.find(x => x.id === id);
  if (!a) throw new Error('档案记录不存在');
  if (a.status === 'SUBMITTED' || a.status === 'ACCEPTED') {
    throw new Error('已提交或已验收案卷不可编辑，退回后可重新整理');
  }
  if (cmd.projectName !== undefined) {
    const v = cmd.projectName.trim();
    if (!v) throw new Error('项目名称不能为空');
    a.projectName = v;
  }
  if (cmd.year !== undefined) {
    if (!cmd.year || cmd.year < 2000 || cmd.year > 2100) throw new Error('归档年度不合法');
    a.year = Number(cmd.year);
  }
  if (cmd.retention !== undefined) a.retention = cmd.retention;
  if (cmd.volumes !== undefined) a.volumes = Math.max(0, Number(cmd.volumes) || 0);
  if (cmd.fileCount !== undefined) a.fileCount = Math.max(0, Number(cmd.fileCount) || 0);
  if (cmd.archiver !== undefined) a.archiver = cmd.archiver.trim();
  if (cmd.note !== undefined) a.note = cmd.note;
}

export function archiveRemove(id: string): void {
  const idx = frState.archives.findIndex(x => x.id === id);
  if (idx < 0) throw new Error('档案记录不存在');
  const a = frState.archives[idx];
  if (a.status !== 'PENDING' && a.status !== 'RETURNED') {
    throw new Error('仅待归档或已退回案卷可删除，已提交/已验收案卷须按档案销毁程序处理');
  }
  frState.archives.splice(idx, 1);
}
