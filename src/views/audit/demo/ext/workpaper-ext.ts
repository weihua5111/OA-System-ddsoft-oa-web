/**
 * 20261225-chenweihua：H 组（审计底稿与证据、访谈）演示内存库（reactive 模块级单例）。
 * 覆盖：底稿模板库、项目底稿索引、底稿编辑器、底稿 QA 复核、底稿借阅调阅、审计证据库、证据详情、访谈记录。
 * 演示态新增 / 编辑 / 流转 / 确认 / 驳回 / 归还均实时改写本内存库，resetWorkpaperDemo() 复位。
 * 口径对齐后端：已归档 / 已复核底稿只读；提交复核前须有编制记录；复核通过 / 退回必须留意见；
 * 借阅单须经审批后方可归还；证据入库后方可归档。
 */
import { reactive } from 'vue';
import dayjs from 'dayjs';
import type { PageData } from '../../types';
import { evidenceHash, workpaperElementMissing, workpaperIsEmpty } from './rules-engine';

// ---------------- 枚举与中文映射 ----------------

export type TemplateStatus = 'ENABLED' | 'DISABLED' | 'DRAFT';
export const TEMPLATE_STATUS_MAP: Record<TemplateStatus, string> = {
  ENABLED: '启用',
  DISABLED: '停用',
  DRAFT: '草稿'
};
export const TEMPLATE_STATUS_OPTIONS = [
  { label: '启用', value: 'ENABLED' },
  { label: '停用', value: 'DISABLED' },
  { label: '草稿', value: 'DRAFT' }
];

export const CYCLE_OPTIONS = ['销售收款', '采购付款', '存货生产', '资金管理', '人力资源', '财务报告', '信息技术'];

export const TEMPLATE_TYPE_OPTIONS = ['主底稿', '明细表', '测试表', '确认函', '分析表'];

export type ReviewStatus = 'PENDING' | 'REVIEWING' | 'REVIEWED' | 'RETURNED';
export const REVIEW_STATUS_MAP: Record<ReviewStatus, string> = {
  PENDING: '待复核',
  REVIEWING: '复核中',
  REVIEWED: '已复核',
  RETURNED: '已退回'
};
export const REVIEW_STATUS_OPTIONS = [
  { label: '待复核', value: 'PENDING' },
  { label: '复核中', value: 'REVIEWING' },
  { label: '已复核', value: 'REVIEWED' },
  { label: '已退回', value: 'RETURNED' }
];

export type WpConclusion = 'SATISFIED' | 'BASIC' | 'UNSATISFIED' | 'PENDING';
export const WP_CONCLUSION_MAP: Record<WpConclusion, string> = {
  SATISFIED: '满意',
  BASIC: '基本满意',
  UNSATISFIED: '不满意',
  PENDING: '待定'
};
export const WP_CONCLUSION_OPTIONS = [
  { label: '满意', value: 'SATISFIED' },
  { label: '基本满意', value: 'BASIC' },
  { label: '不满意', value: 'UNSATISFIED' },
  { label: '待定', value: 'PENDING' }
];

const CONCLUSION_TEXT_MAP: Record<WpConclusion, string> = {
  SATISFIED: '相关控制运行有效，结论满意。',
  BASIC: '控制基本有效，存在少量需补充完善的事项。',
  UNSATISFIED: '控制存在明显偏差，需补充程序并重新评价。',
  PENDING: '结论待补充程序后确定。'
};

export type WpStatus = 'DRAFT' | 'IN_PROGRESS' | 'COMPLETED' | 'ARCHIVED';
export const WP_STATUS_MAP: Record<WpStatus, string> = {
  DRAFT: '草稿',
  IN_PROGRESS: '编制中',
  COMPLETED: '已完成',
  ARCHIVED: '已归档'
};
export const WP_STATUS_OPTIONS = [
  { label: '草稿', value: 'DRAFT' },
  { label: '编制中', value: 'IN_PROGRESS' },
  { label: '已完成', value: 'COMPLETED' },
  { label: '已归档', value: 'ARCHIVED' }
];

export type QaReviewType = 'PM' | 'DEPT' | 'QC' | 'CROSS';
export const QA_TYPE_MAP: Record<QaReviewType, string> = {
  PM: '项目经理复核',
  DEPT: '部门复核',
  QC: '质控复核',
  CROSS: '交叉复核'
};
export const QA_TYPE_OPTIONS = [
  { label: '项目经理复核', value: 'PM' },
  { label: '部门复核', value: 'DEPT' },
  { label: '质控复核', value: 'QC' },
  { label: '交叉复核', value: 'CROSS' }
];

export type QaConclusion = 'PASS' | 'MODIFY' | 'FAIL';
export const QA_CONCLUSION_MAP: Record<QaConclusion, string> = {
  PASS: '通过',
  MODIFY: '需修改',
  FAIL: '不通过'
};
export const QA_CONCLUSION_OPTIONS = [
  { label: '通过', value: 'PASS' },
  { label: '需修改', value: 'MODIFY' },
  { label: '不通过', value: 'FAIL' }
];

export type QaStatus = 'PENDING' | 'REVIEWING' | 'DONE';
export const QA_STATUS_MAP: Record<QaStatus, string> = {
  PENDING: '待复核',
  REVIEWING: '复核中',
  DONE: '已完成'
};
export const QA_STATUS_OPTIONS = [
  { label: '待复核', value: 'PENDING' },
  { label: '复核中', value: 'REVIEWING' },
  { label: '已完成', value: 'DONE' }
];

export type BorrowPurpose = 'OTHER_PROJECT' | 'EXTERNAL_CHECK' | 'INTERNAL_CHECK' | 'QA';
export const BORROW_PURPOSE_MAP: Record<BorrowPurpose, string> = {
  OTHER_PROJECT: '其他项目参考',
  EXTERNAL_CHECK: '外部检查',
  INTERNAL_CHECK: '内部检查',
  QA: '质量复核'
};
export type BorrowMethod = 'ONLINE' | 'DOWNLOAD' | 'COPY';
export const BORROW_METHOD_MAP: Record<BorrowMethod, string> = {
  ONLINE: '在线查看',
  DOWNLOAD: '下载',
  COPY: '复制'
};
export type BorrowStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'RETURNED' | 'OVERDUE';
export const BORROW_STATUS_MAP: Record<BorrowStatus, string> = {
  PENDING: '待审批',
  APPROVED: '已批准',
  REJECTED: '已驳回',
  RETURNED: '已归还',
  OVERDUE: '逾期未还'
};
export const BORROW_STATUS_OPTIONS = [
  { label: '待审批', value: 'PENDING' },
  { label: '已批准', value: 'APPROVED' },
  { label: '已驳回', value: 'REJECTED' },
  { label: '已归还', value: 'RETURNED' },
  { label: '逾期未还', value: 'OVERDUE' }
];

export type EvidenceType =
  'CONTRACT' | 'VOUCHER' | 'LEDGER' | 'MINUTES' | 'INTERVIEW' | 'SCREENSHOT' | 'CONFIRMATION' | 'IMAGE';
export const EVIDENCE_TYPE_MAP: Record<EvidenceType, string> = {
  CONTRACT: '合同协议',
  VOUCHER: '原始凭证',
  LEDGER: '账簿报表',
  MINUTES: '会议纪要',
  INTERVIEW: '访谈记录',
  SCREENSHOT: '系统截图',
  CONFIRMATION: '外部函证',
  IMAGE: '影像资料'
};
export const EVIDENCE_TYPE_OPTIONS = Object.entries(EVIDENCE_TYPE_MAP).map(([value, label]) => ({ label, value }));

export type EvidenceLevel = 'HIGH' | 'MEDIUM' | 'LOW';
export const EVIDENCE_LEVEL_MAP: Record<EvidenceLevel, string> = {
  HIGH: '高',
  MEDIUM: '中',
  LOW: '低'
};

const LEVEL_SCORE_MAP: Record<EvidenceLevel, { sufficiency: number; relevance: number; reliability: number }> = {
  HIGH: { sufficiency: 90, relevance: 88, reliability: 92 },
  MEDIUM: { sufficiency: 75, relevance: 72, reliability: 74 },
  LOW: { sufficiency: 60, relevance: 58, reliability: 62 }
};
export type EvidenceStatus = 'PENDING' | 'STORED' | 'ARCHIVED' | 'RETURNED';
export const EVIDENCE_STATUS_MAP: Record<EvidenceStatus, string> = {
  PENDING: '待整理',
  STORED: '已入库',
  ARCHIVED: '已归档',
  RETURNED: '已退回'
};
export const EVIDENCE_STATUS_OPTIONS = [
  { label: '待整理', value: 'PENDING' },
  { label: '已入库', value: 'STORED' },
  { label: '已归档', value: 'ARCHIVED' },
  { label: '已退回', value: 'RETURNED' }
];

export type InterviewMethod = 'ONSITE' | 'ONLINE' | 'PHONE';
export const INTERVIEW_METHOD_MAP: Record<InterviewMethod, string> = {
  ONSITE: '现场',
  ONLINE: '线上',
  PHONE: '电话'
};
export type InterviewConfirm = 'PENDING' | 'CONFIRMED' | 'OBJECTED' | 'ARCHIVED';
export const INTERVIEW_CONFIRM_MAP: Record<InterviewConfirm, string> = {
  PENDING: '待确认',
  CONFIRMED: '被访谈人已确认',
  OBJECTED: '有异议',
  ARCHIVED: '已归档'
};
export const INTERVIEW_CONFIRM_OPTIONS = [
  { label: '待确认', value: 'PENDING' },
  { label: '被访谈人已确认', value: 'CONFIRMED' },
  { label: '有异议', value: 'OBJECTED' },
  { label: '已归档', value: 'ARCHIVED' }
];

// ---------------- 实体类型 ----------------

export interface TemplateField {
  key: string;
  label: string;
  type: string;
}

export interface WorkpaperTemplate {
  id: string;
  code: string;
  name: string;
  cycle: string;
  wpType: string;
  version: string;
  useCount: number;
  status: TemplateStatus;
  fields: TemplateField[];
  desc: string;
}

export interface WpRecordRow {
  id: string;
  date: string;
  operator: string;
  content: string;
}

export interface WpTimelineItem {
  time: string;
  actor: string;
  action: string;
  opinion: string;
}

export interface Workpaper {
  id: string;
  code: string;
  name: string;
  projectId: string;
  projectName: string;
  cycle: string;
  procedure: string;
  indexNo: string;
  preparer: string;
  prepareDate: string;
  reviewer: string;
  reviewStatus: ReviewStatus;
  conclusion: WpConclusion;
  status: WpStatus;
  objective: string;
  procedureRecord: string;
  findings: string;
  conclusionText: string;
  evidenceIds: string[];
  records: WpRecordRow[];
  timeline: WpTimelineItem[];
}

export interface QaPoint {
  key: string;
  label: string;
  checked: boolean;
  note: string;
}

export interface QaTask {
  id: string;
  workpaperId: string;
  workpaperCode: string;
  reviewType: QaReviewType;
  reviewer: string;
  points: QaPoint[];
  score: number | null;
  conclusion: QaConclusion;
  opinion: string;
  reviewDate: string;
  status: QaStatus;
}

export interface BorrowOrder {
  id: string;
  workpaperId: string;
  workpaperCode: string;
  workpaperName: string;
  borrower: string;
  dept: string;
  purpose: BorrowPurpose;
  method: BorrowMethod;
  applyDate: string;
  deadline: string;
  status: BorrowStatus;
  opinion: string;
}

export interface EvidenceAttachment {
  name: string;
  size: string;
  time: string;
}

export interface EvidenceChainItem {
  time: string;
  actor: string;
  action: string;
  opinion?: string;
}

export interface Evidence {
  id: string;
  code: string;
  name: string;
  type: EvidenceType;
  projectId: string;
  projectName: string;
  workpaperId: string;
  sourceUnit: string;
  collector: string;
  collectDate: string;
  level: EvidenceLevel;
  scores: { sufficiency: number; relevance: number; reliability: number };
  status: EvidenceStatus;
  sourceMethod: string;
  description: string;
  matter: string;
  findingIds: string[];
  attachments: EvidenceAttachment[];
  chain: EvidenceChainItem[];
  custody: string;
  /** R-EVD-001：登记时生成的证据指纹（FNV-1a，重算比对可发现篡改）；历史种子数据可为空 */
  hash?: string;
}

export interface InterviewRecord {
  id: string;
  time: string;
  actor: string;
  note: string;
}

export interface Interview {
  id: string;
  code: string;
  topic: string;
  projectId: string;
  projectName: string;
  interviewee: string;
  title: string;
  unit: string;
  interviewer: string;
  date: string;
  method: InterviewMethod;
  durationMin: number;
  points: string[];
  confirmStatus: InterviewConfirm;
  confirmNote: string;
  records: InterviewRecord[];
}

// ---------------- 状态（模块级单例） ----------------

export const workpaperState = reactive({
  templates: [] as WorkpaperTemplate[],
  workpapers: [] as Workpaper[],
  qaTasks: [] as QaTask[],
  borrows: [] as BorrowOrder[],
  evidences: [] as Evidence[],
  interviews: [] as Interview[]
});

function now(): string {
  return dayjs().format('YYYY-MM-DD HH:mm:ss');
}

let seq = 3000;
function uid(prefix: string): string {
  seq += 1;
  return `${prefix}-d${seq}`;
}

// ---------------- 种子数据 ----------------

function seedTemplates(): WorkpaperTemplate[] {
  const fieldSets: Record<string, TemplateField[]> = {
    main: [
      { key: 'objective', label: '审计目标', type: '多行文本' },
      { key: 'procedure', label: '审计程序执行记录', type: '多行文本' },
      { key: 'finding', label: '审计发现', type: '多行文本' },
      { key: 'conclusion', label: '审计结论', type: '多行文本' }
    ],
    detail: [
      { key: 'itemNo', label: '明细编号', type: '单行文本' },
      { key: 'amount', label: '金额（元）', type: '数值' },
      { key: 'voucher', label: '凭证号', type: '单行文本' },
      { key: 'remark', label: '备注', type: '多行文本' }
    ],
    test: [
      { key: 'controlPoint', label: '控制点描述', type: '单行文本' },
      { key: 'testSample', label: '抽样样本量', type: '数值' },
      { key: 'testResult', label: '测试结果', type: '多行文本' },
      { key: 'deviation', label: '偏差情况', type: '多行文本' }
    ],
    confirm: [
      { key: 'counterparty', label: '函证对象', type: '单行文本' },
      { key: 'balance', label: '账面余额（元）', type: '数值' },
      { key: 'reply', label: '回函差异', type: '多行文本' }
    ],
    analysis: [
      { key: 'metric', label: '分析指标', type: '单行文本' },
      { key: 'compare', label: '对比口径', type: '单行文本' },
      { key: 'fluctuation', label: '波动说明', type: '多行文本' }
    ]
  };
  const rows: Array<[string, string, string, string, string, number, TemplateStatus]> = [
    ['WPT-001', '货币资金实质性程序底稿', '资金管理', '主底稿', 'V1.2', 46, 'ENABLED'],
    ['WPT-002', '采购付款控制测试底稿', '采购付款', '测试表', 'V1.1', 38, 'ENABLED'],
    ['WPT-003', '收入截止性测试底稿', '销售收款', '测试表', 'V1.0', 27, 'ENABLED'],
    ['WPT-004', '销售收款控制测试底稿', '销售收款', '测试表', 'V1.3', 41, 'ENABLED'],
    ['WPT-005', '存货监盘明细表', '存货生产', '明细表', 'V1.0', 22, 'ENABLED'],
    ['WPT-006', '往来款项确认函', '采购付款', '确认函', 'V1.1', 35, 'ENABLED'],
    ['WPT-007', '费用分析表', '财务报告', '分析表', 'V1.0', 18, 'DISABLED'],
    ['WPT-008', '薪酬人事控制测试底稿', '人力资源', '测试表', 'V1.0', 15, 'ENABLED'],
    ['WPT-009', '信息系统一般控制测试底稿', '信息技术', '主底稿', 'V0.9', 9, 'DRAFT'],
    ['WPT-010', '财务报告复核分析表', '财务报告', '分析表', 'V1.2', 24, 'ENABLED'],
    ['WPT-011', '固定资产抽盘明细表', '存货生产', '明细表', 'V1.0', 12, 'ENABLED']
  ];
  const typeKey: Record<string, string> = {
    主底稿: 'main',
    明细表: 'detail',
    测试表: 'test',
    确认函: 'confirm',
    分析表: 'analysis'
  };
  return rows.map(([code, name, cycle, wpType, version, useCount, status]) => ({
    id: code,
    code,
    name,
    cycle,
    wpType,
    version,
    useCount,
    status,
    fields: fieldSets[typeKey[wpType]],
    desc: `适用于${cycle}循环下的${name}编制，预置审计目标、程序记录、发现与结论等标准字段，可按项目实际裁剪。`
  }));
}

function seedWorkpapers(): Workpaper[] {
  const rows: Array<{
    id: string;
    code: string;
    name: string;
    projectId: string;
    projectName: string;
    cycle: string;
    procedure: string;
    indexNo: string;
    preparer: string;
    prepareDate: string;
    reviewer: string;
    reviewStatus: ReviewStatus;
    conclusion: WpConclusion;
    status: WpStatus;
    evidenceIds: string[];
  }> = [
    {
      id: 'WP-2026-01',
      code: 'WP-2026-01',
      name: '货币资金实质性程序底稿',
      projectId: 'PRJ-2026-01',
      projectName: '集团本部 2026 年度内控综合审计项目',
      cycle: '资金管理',
      procedure: '货币资金实质性程序',
      indexNo: 'C1-01',
      preparer: '陈志远',
      prepareDate: '2026-11-28',
      reviewer: '林秀兰',
      reviewStatus: 'REVIEWING',
      conclusion: 'BASIC',
      status: 'IN_PROGRESS',
      evidenceIds: ['EVD-2026-01', 'EVD-2026-02', 'EVD-2026-13']
    },
    {
      id: 'WP-2026-02',
      code: 'WP-2026-02',
      name: '销售与收款控制测试底稿',
      projectId: 'PRJ-2026-01',
      projectName: '集团本部 2026 年度内控综合审计项目',
      cycle: '销售收款',
      procedure: '销售收款循环控制测试',
      indexNo: 'A2-03',
      preparer: '孙丽华',
      prepareDate: '2026-10-15',
      reviewer: '黄国强',
      reviewStatus: 'REVIEWED',
      conclusion: 'SATISFIED',
      status: 'COMPLETED',
      evidenceIds: ['EVD-2026-03']
    },
    {
      id: 'WP-2026-03',
      code: 'WP-2026-03',
      name: '采购付款控制测试底稿',
      projectId: 'PRJ-2026-03',
      projectName: '采购与供应商合规专项审计',
      cycle: '采购付款',
      procedure: '采购付款循环控制测试',
      indexNo: 'D2-01',
      preparer: '赵德柱',
      prepareDate: '2026-09-20',
      reviewer: '林秀兰',
      reviewStatus: 'PENDING',
      conclusion: 'PENDING',
      status: 'DRAFT',
      evidenceIds: ['EVD-2026-05']
    },
    {
      id: 'WP-2026-04',
      code: 'WP-2026-04',
      name: '收入截止性测试底稿',
      projectId: 'PRJ-2026-01',
      projectName: '集团本部 2026 年度内控综合审计项目',
      cycle: '销售收款',
      procedure: '收入截止性测试',
      indexNo: 'A3-02',
      preparer: '孙丽华',
      prepareDate: '2026-10-18',
      reviewer: '黄国强',
      reviewStatus: 'REVIEWED',
      conclusion: 'BASIC',
      status: 'COMPLETED',
      evidenceIds: ['EVD-2026-04']
    },
    {
      id: 'WP-2026-05',
      code: 'WP-2026-05',
      name: '存货监盘与抽盘底稿',
      projectId: 'PRJ-2026-02',
      projectName: '财务部资金管理专项审计',
      cycle: '存货生产',
      procedure: '存货监盘程序',
      indexNo: 'B1-04',
      preparer: '马俊杰',
      prepareDate: '2026-11-05',
      reviewer: '陈志远',
      reviewStatus: 'RETURNED',
      conclusion: 'UNSATISFIED',
      status: 'IN_PROGRESS',
      evidenceIds: ['EVD-2026-07']
    },
    {
      id: 'WP-2026-06',
      code: 'WP-2026-06',
      name: '应付账款明细表与函证底稿',
      projectId: 'PRJ-2026-02',
      projectName: '财务部资金管理专项审计',
      cycle: '采购付款',
      procedure: '应付账款函证程序',
      indexNo: 'D3-01',
      preparer: '赵德柱',
      prepareDate: '2026-11-10',
      reviewer: '林秀兰',
      reviewStatus: 'REVIEWING',
      conclusion: 'BASIC',
      status: 'IN_PROGRESS',
      evidenceIds: ['EVD-2026-06']
    },
    {
      id: 'WP-2026-07',
      code: 'WP-2026-07',
      name: '工资薪酬与人事管理控制测试底稿',
      projectId: 'PRJ-2026-01',
      projectName: '集团本部 2026 年度内控综合审计项目',
      cycle: '人力资源',
      procedure: '人力资源循环控制测试',
      indexNo: 'E1-02',
      preparer: '郑晓梅',
      prepareDate: '2026-10-22',
      reviewer: '黄国强',
      reviewStatus: 'REVIEWED',
      conclusion: 'SATISFIED',
      status: 'COMPLETED',
      evidenceIds: ['EVD-2026-08']
    },
    {
      id: 'WP-2026-08',
      code: 'WP-2026-08',
      name: '财务报告编制与合并底稿',
      projectId: 'PRJ-2026-01',
      projectName: '集团本部 2026 年度内控综合审计项目',
      cycle: '财务报告',
      procedure: '财务报告流程复核',
      indexNo: 'F1-01',
      preparer: '黄国强',
      prepareDate: '2026-12-02',
      reviewer: '林秀兰',
      reviewStatus: 'PENDING',
      conclusion: 'PENDING',
      status: 'IN_PROGRESS',
      evidenceIds: ['EVD-2026-09']
    },
    {
      id: 'WP-2026-09',
      code: 'WP-2026-09',
      name: '信息系统一般控制测试底稿',
      projectId: 'PRJ-2026-02',
      projectName: '财务部资金管理专项审计',
      cycle: '信息技术',
      procedure: 'IT 一般控制测试',
      indexNo: 'G1-03',
      preparer: '冯远鹏',
      prepareDate: '2026-11-12',
      reviewer: '陈志远',
      reviewStatus: 'REVIEWED',
      conclusion: 'BASIC',
      status: 'COMPLETED',
      evidenceIds: ['EVD-2026-10']
    },
    {
      id: 'WP-2026-10',
      code: 'WP-2026-10',
      name: '费用报销与审批控制测试底稿',
      projectId: 'PRJ-2026-03',
      projectName: '采购与供应商合规专项审计',
      cycle: '采购付款',
      procedure: '费用报销控制测试',
      indexNo: 'D4-02',
      preparer: '赵德柱',
      prepareDate: '2026-09-28',
      reviewer: '林秀兰',
      reviewStatus: 'RETURNED',
      conclusion: 'BASIC',
      status: 'IN_PROGRESS',
      evidenceIds: ['EVD-2026-11']
    },
    {
      id: 'WP-2026-11',
      code: 'WP-2026-11',
      name: '银行存款余额调节表复核底稿',
      projectId: 'PRJ-2026-02',
      projectName: '财务部资金管理专项审计',
      cycle: '资金管理',
      procedure: '银行对账复核程序',
      indexNo: 'C2-02',
      preparer: '陈志远',
      prepareDate: '2026-10-30',
      reviewer: '黄国强',
      reviewStatus: 'REVIEWED',
      conclusion: 'SATISFIED',
      status: 'ARCHIVED',
      evidenceIds: ['EVD-2026-12']
    },
    {
      id: 'WP-2026-12',
      code: 'WP-2026-12',
      name: '在建工程与固定资产抽盘底稿',
      projectId: 'PRJ-2026-01',
      projectName: '集团本部 2026 年度内控综合审计项目',
      cycle: '存货生产',
      procedure: '固定资产抽盘程序',
      indexNo: 'B2-01',
      preparer: '郑晓梅',
      prepareDate: '2026-11-20',
      reviewer: '陈志远',
      reviewStatus: 'REVIEWING',
      conclusion: 'PENDING',
      status: 'COMPLETED',
      evidenceIds: []
    }
  ];
  return rows.map((r, i) => ({
    ...r,
    objective: `围绕${r.cycle}循环的${r.procedure}，验证相关控制设计与运行的有效性，识别重大错报或控制偏差。`,
    procedureRecord: `已按抽样方案选取样本，检查相关合同、凭证、审批记录与系统留痕，记录执行过程与样本结果。`,
    findings:
      i === 0
        ? '部分银行账户对账单取得不完整，存在未达账项调节依据不足的迹象。'
        : '未发现重大偏差，个别样本存在单据附件不齐的一般问题。',
    conclusionText: CONCLUSION_TEXT_MAP[r.conclusion] ?? '结论待补充程序后确定。',
    records: [
      {
        id: `${r.id}-R1`,
        date: r.prepareDate,
        operator: r.preparer,
        content: `开始编制${r.name}，归集基础资料与样本。`
      },
      {
        id: `${r.id}-R2`,
        date: dayjs(r.prepareDate).add(1, 'day').format('YYYY-MM-DD'),
        operator: r.preparer,
        content: '完成样本检查与证据归集，形成初步审计发现。'
      }
    ],
    timeline: [
      {
        time: `${r.prepareDate} 09:10:00`,
        actor: r.preparer,
        action: '创建底稿',
        opinion: '初始化底稿头信息与样本范围。'
      },
      {
        time: `${r.prepareDate} 16:40:00`,
        actor: r.preparer,
        action: '提交复核',
        opinion: '底稿编制完成，提交复核。'
      }
    ]
  }));
}

function seedQaTasks(): QaTask[] {
  const pointLabels = ['完整性', '逻辑性', '证据充分性', '引用准确性', '格式规范'];
  const rows: Array<[string, string, QaReviewType, string, number | null, QaConclusion, QaStatus, string]> = [
    ['WQA-2026-001', 'WP-2026-01', 'PM', '林秀兰', 88, 'MODIFY', 'DONE', '证据引用基本完整，个别样本附件需补齐。'],
    ['WQA-2026-002', 'WP-2026-02', 'DEPT', '黄国强', 92, 'PASS', 'DONE', '底稿逻辑清晰、证据充分，予以通过。'],
    ['WQA-2026-003', 'WP-2026-03', 'PM', '林秀兰', null, 'PASS', 'PENDING', ''],
    ['WQA-2026-004', 'WP-2026-04', 'QC', '陈志远', 85, 'MODIFY', 'DONE', '截止性测试样本期间需再核对一处。'],
    ['WQA-2026-005', 'WP-2026-05', 'CROSS', '孙丽华', 62, 'FAIL', 'DONE', '监盘记录与抽盘照片对应关系不足，需重做。'],
    ['WQA-2026-006', 'WP-2026-06', 'PM', '林秀兰', null, 'MODIFY', 'REVIEWING', ''],
    ['WQA-2026-007', 'WP-2026-07', 'DEPT', '黄国强', 90, 'PASS', 'DONE', '人事与薪酬测试底稿通过复核。'],
    ['WQA-2026-008', 'WP-2026-08', 'QC', '陈志远', null, 'PASS', 'PENDING', ''],
    ['WQA-2026-009', 'WP-2026-09', 'CROSS', '冯远鹏', 87, 'PASS', 'DONE', 'IT 一般控制测试底稿通过复核。'],
    ['WQA-2026-010', 'WP-2026-10', 'PM', '林秀兰', 71, 'MODIFY', 'REVIEWING', ''],
    ['WQA-2026-011', 'WP-2026-11', 'DEPT', '黄国强', 94, 'PASS', 'DONE', '银行对账复核底稿通过复核。']
  ];
  return rows.map(([id, wpId, reviewType, reviewer, score, conclusion, status, opinion]) => ({
    id,
    workpaperId: wpId,
    workpaperCode: wpId,
    reviewType,
    reviewer,
    points: pointLabels.map((label, k) => ({
      key: `p${k}`,
      label,
      checked: score !== null ? score >= 70 : false,
      note: ''
    })),
    score,
    conclusion,
    opinion,
    reviewDate: status === 'DONE' ? '2026-12-08' : '',
    status
  }));
}

function seedBorrows(): BorrowOrder[] {
  const rows: Array<[string, string, string, string, BorrowPurpose, BorrowMethod, string, BorrowStatus, string]> = [
    [
      'WP-BRW-001',
      'WP-2026-01',
      '货币资金实质性程序底稿',
      '周永康',
      'OTHER_PROJECT',
      'ONLINE',
      '2026-12-05',
      'APPROVED',
      '同意在线查阅，不得复制外传。'
    ],
    [
      'WP-BRW-002',
      'WP-2026-02',
      '销售与收款控制测试底稿',
      '吴海燕',
      'QA',
      'ONLINE',
      '2026-12-02',
      'APPROVED',
      '质控复核使用，限本部门查阅。'
    ],
    [
      'WP-BRW-003',
      'WP-2026-05',
      '存货监盘与抽盘底稿',
      '赵磊',
      'EXTERNAL_CHECK',
      'DOWNLOAD',
      '2026-12-10',
      'PENDING',
      ''
    ],
    [
      'WP-BRW-004',
      'WP-2026-06',
      '应付账款明细表与函证底稿',
      '孙丽华',
      'INTERNAL_CHECK',
      'ONLINE',
      '2026-11-28',
      'RETURNED',
      '已按期归还。'
    ],
    [
      'WP-BRW-005',
      'WP-2026-08',
      '财务报告编制与合并底稿',
      '黄国强',
      'OTHER_PROJECT',
      'COPY',
      '2026-12-08',
      'REJECTED',
      '涉及合并报表敏感信息，不予复制。'
    ],
    [
      'WP-BRW-006',
      'WP-2026-09',
      '信息系统一般控制测试底稿',
      '冯远鹏',
      'INTERNAL_CHECK',
      'ONLINE',
      '2026-11-20',
      'OVERDUE',
      '已超过借阅期限，需立即归还。'
    ],
    [
      'WP-BRW-007',
      'WP-2026-10',
      '费用报销与审批控制测试底稿',
      '马俊杰',
      'OTHER_PROJECT',
      'DOWNLOAD',
      '2026-12-12',
      'PENDING',
      ''
    ],
    [
      'WP-BRW-008',
      'WP-2026-11',
      '银行存款余额调节表复核底稿',
      '郑晓梅',
      'QA',
      'ONLINE',
      '2026-11-25',
      'RETURNED',
      '已按期归还。'
    ]
  ];
  // 借阅人所属部门沿用项目成员与战略行动种子中的既有口径，未登记人员以 '-' 兜底（与借阅申请一致）
  const borrowerDept: Record<string, string> = {
    吴海燕: '人力资源部',
    赵磊: '信息技术部',
    孙丽华: '审计一部',
    黄国强: '审计二部',
    冯远鹏: '信息审计组',
    马俊杰: '审计三部',
    郑晓梅: '审计二部'
  };
  return rows.map(([id, wpId, wpName, borrower, purpose, method, applyDate, status, opinion]) => {
    const wp = workpaperState.workpapers.find(w => w.id === wpId);
    return {
      id,
      workpaperId: wpId,
      workpaperCode: wpId,
      workpaperName: wpName || wp?.name || wpId,
      borrower,
      dept: borrowerDept[borrower] || '-',
      purpose,
      method,
      applyDate,
      deadline: dayjs(applyDate).add(15, 'day').format('YYYY-MM-DD'),
      status,
      opinion
    };
  });
}

function seedEvidences(): Evidence[] {
  const rows: Array<{
    id: string;
    code: string;
    name: string;
    type: EvidenceType;
    projectId: string;
    projectName: string;
    workpaperId: string;
    sourceUnit: string;
    collector: string;
    collectDate: string;
    level: EvidenceLevel;
    status: EvidenceStatus;
    sourceMethod: string;
    description: string;
    matter: string;
    findingIds: string[];
  }> = [
    {
      id: 'EVD-2026-01',
      code: 'EVD-2026-01',
      name: '2026 年 11 月银行存款对账单（基本户）',
      type: 'LEDGER',
      projectId: 'PRJ-2026-01',
      projectName: '集团本部 2026 年度内控综合审计项目',
      workpaperId: 'WP-2026-01',
      sourceUnit: '工行营业部',
      collector: '陈志远',
      collectDate: '2026-11-28',
      level: 'HIGH',
      status: 'STORED',
      sourceMethod: '银行函证及柜台打印取得',
      description: '基本户 2026 年 11 月完整银行对账单，含期初余额、本期发生额与期末余额。',
      matter: '验证货币资金账面余额真实性与完整性，核对未达账项。',
      findingIds: ['FD-2026-01']
    },
    {
      id: 'EVD-2026-02',
      code: 'EVD-2026-02',
      name: '货币资金盘点表与监盘记录',
      type: 'VOUCHER',
      projectId: 'PRJ-2026-01',
      projectName: '集团本部 2026 年度内控综合审计项目',
      workpaperId: 'WP-2026-01',
      sourceUnit: '财务部',
      collector: '陈志远',
      collectDate: '2026-11-29',
      level: 'HIGH',
      status: 'STORED',
      sourceMethod: '现场监盘取得',
      description: '库存现金盘点表及监盘签字记录，含盘点时点与差异说明。',
      matter: '验证库存现金账实相符。',
      findingIds: []
    },
    {
      id: 'EVD-2026-03',
      code: 'EVD-2026-03',
      name: '销售合同抽样台账与合同正本',
      type: 'CONTRACT',
      projectId: 'PRJ-2026-01',
      projectName: '集团本部 2026 年度内控综合审计项目',
      workpaperId: 'WP-2026-02',
      sourceUnit: '营销中心',
      collector: '孙丽华',
      collectDate: '2026-10-15',
      level: 'MEDIUM',
      status: 'STORED',
      sourceMethod: '业务部门提供并核对原件',
      description: '抽样销售合同 15 份及合同台账，含签约金额、付款条款与审批会签。',
      matter: '验证销售合同签订与审批控制有效性。',
      findingIds: []
    },
    {
      id: 'EVD-2026-04',
      code: 'EVD-2026-04',
      name: '期末销售发票与发货单据抽样',
      type: 'VOUCHER',
      projectId: 'PRJ-2026-01',
      projectName: '集团本部 2026 年度内控综合审计项目',
      workpaperId: 'WP-2026-04',
      sourceUnit: '营销中心',
      collector: '孙丽华',
      collectDate: '2026-10-18',
      level: 'MEDIUM',
      status: 'ARCHIVED',
      sourceMethod: '业务部门提供',
      description: '期末前后发票、发货单与签收记录抽样，用于收入截止性测试。',
      matter: '验证收入确认时点是否跨期。',
      findingIds: []
    },
    {
      id: 'EVD-2026-05',
      code: 'EVD-2026-05',
      name: '采购合同与供应商准入审批记录',
      type: 'CONTRACT',
      projectId: 'PRJ-2026-03',
      projectName: '采购与供应商合规专项审计',
      workpaperId: 'WP-2026-03',
      sourceUnit: '供应链中心',
      collector: '赵德柱',
      collectDate: '2026-09-20',
      level: 'MEDIUM',
      status: 'PENDING',
      sourceMethod: '业务部门提供',
      description: '抽样采购合同与供应商准入、比价审批记录。',
      matter: '验证采购准入与比价控制有效性。',
      findingIds: []
    },
    {
      id: 'EVD-2026-06',
      code: 'EVD-2026-06',
      name: '应付账款询证函回函（部分）',
      type: 'CONFIRMATION',
      projectId: 'PRJ-2026-02',
      projectName: '财务部资金管理专项审计',
      workpaperId: 'WP-2026-06',
      sourceUnit: '往来供应商',
      collector: '赵德柱',
      collectDate: '2026-11-10',
      level: 'HIGH',
      status: 'STORED',
      sourceMethod: '函证回函取得',
      description: '应付账款询证函回函 12 份，其中 2 份存在小额差异并已调节。',
      matter: '验证应付账款余额真实性与完整性。',
      findingIds: []
    },
    {
      id: 'EVD-2026-07',
      code: 'EVD-2026-07',
      name: '存货盘点表与抽盘照片',
      type: 'IMAGE',
      projectId: 'PRJ-2026-02',
      projectName: '财务部资金管理专项审计',
      workpaperId: 'WP-2026-05',
      sourceUnit: '物流仓储部',
      collector: '马俊杰',
      collectDate: '2026-11-05',
      level: 'MEDIUM',
      status: 'RETURNED',
      sourceMethod: '现场抽盘拍照取得',
      description: '存货抽盘表及现场照片，部分物料标签与台账对应不清。',
      matter: '验证存货账实相符。',
      findingIds: []
    },
    {
      id: 'EVD-2026-08',
      code: 'EVD-2026-08',
      name: '工资表与考勤记录抽样',
      type: 'LEDGER',
      projectId: 'PRJ-2026-01',
      projectName: '集团本部 2026 年度内控综合审计项目',
      workpaperId: 'WP-2026-07',
      sourceUnit: '人力资源部',
      collector: '郑晓梅',
      collectDate: '2026-10-22',
      level: 'MEDIUM',
      status: 'STORED',
      sourceMethod: '人事部门提供',
      description: '月度工资表、考勤与排班记录抽样，核对薪酬核算依据。',
      matter: '验证薪酬核算与人事审批控制。',
      findingIds: []
    },
    {
      id: 'EVD-2026-09',
      code: 'EVD-2026-09',
      name: '财务报表合并工作底稿',
      type: 'LEDGER',
      projectId: 'PRJ-2026-01',
      projectName: '集团本部 2026 年度内控综合审计项目',
      workpaperId: 'WP-2026-08',
      sourceUnit: '财务部',
      collector: '黄国强',
      collectDate: '2026-12-02',
      level: 'HIGH',
      status: 'PENDING',
      sourceMethod: '财务部门提供',
      description: '合并报表抵销分录与合并工作底稿。',
      matter: '验证财务报告编制与合并抵销完整性。',
      findingIds: []
    },
    {
      id: 'EVD-2026-10',
      code: 'EVD-2026-10',
      name: '系统权限台账与权限截图',
      type: 'SCREENSHOT',
      projectId: 'PRJ-2026-02',
      projectName: '财务部资金管理专项审计',
      workpaperId: 'WP-2026-09',
      sourceUnit: '信息技术部',
      collector: '冯远鹏',
      collectDate: '2026-11-12',
      level: 'MEDIUM',
      status: 'ARCHIVED',
      sourceMethod: '系统导出与截图',
      description: '核心业务系统账号权限台账及关键权限截图。',
      matter: '验证系统账号与权限管理控制。',
      findingIds: []
    },
    {
      id: 'EVD-2026-11',
      code: 'EVD-2026-11',
      name: '费用报销单与审批流记录',
      type: 'VOUCHER',
      projectId: 'PRJ-2026-03',
      projectName: '采购与供应商合规专项审计',
      workpaperId: 'WP-2026-10',
      sourceUnit: '财务部',
      collector: '赵德柱',
      collectDate: '2026-09-28',
      level: 'LOW',
      status: 'RETURNED',
      sourceMethod: '财务部门提供',
      description: '费用报销单及线上审批流记录抽样，部分单据附件不完整。',
      matter: '验证费用报销审批控制。',
      findingIds: []
    },
    {
      id: 'EVD-2026-12',
      code: 'EVD-2026-12',
      name: '银行存款余额调节表',
      type: 'LEDGER',
      projectId: 'PRJ-2026-02',
      projectName: '财务部资金管理专项审计',
      workpaperId: 'WP-2026-11',
      sourceUnit: '财务部',
      collector: '陈志远',
      collectDate: '2026-10-30',
      level: 'HIGH',
      status: 'ARCHIVED',
      sourceMethod: '财务部门提供',
      description: '各银行账户余额调节表及未达账项说明。',
      matter: '验证银行对账与未达账项清理。',
      findingIds: []
    },
    {
      id: 'EVD-2026-13',
      code: 'EVD-2026-13',
      name: '访谈纪要（财务部资金岗）',
      type: 'INTERVIEW',
      projectId: 'PRJ-2026-01',
      projectName: '集团本部 2026 年度内控综合审计项目',
      workpaperId: 'WP-2026-01',
      sourceUnit: '财务部',
      collector: '陈志远',
      collectDate: '2026-11-25',
      level: 'MEDIUM',
      status: 'STORED',
      sourceMethod: '现场访谈记录',
      description: '资金岗岗位分工、支付审批与印章管理访谈纪要。',
      matter: '了解资金管理流程与关键控制执行情况。',
      findingIds: []
    }
  ];
  return rows.map((r, i) => ({
    ...r,
    scores: LEVEL_SCORE_MAP[r.level],
    attachments: [
      { name: `${r.code}_附件${i + 1}.pdf`, size: '1.2 MB', time: `${r.collectDate} 14:20:00` },
      { name: `${r.code}_附件${i + 1}-2.png`, size: '386 KB', time: `${r.collectDate} 14:35:00` }
    ],
    chain: [
      { time: `${r.collectDate} 14:20:00`, actor: r.collector, action: '证据收集登记' },
      {
        time:
          r.status === 'STORED' || r.status === 'ARCHIVED' ? `${r.collectDate} 16:00:00` : `${r.collectDate} 16:00:00`,
        actor: '审计组长',
        action: r.status === 'RETURNED' ? '证据退回补充' : '证据入库确认'
      }
    ],
    custody: `审计档案柜 ${String.fromCharCode(65 + (i % 4))} 区 · 项目 ${r.projectId}`
  }));
}

function seedInterviews(): Interview[] {
  const rows: Array<{
    id: string;
    code: string;
    topic: string;
    projectId: string;
    projectName: string;
    interviewee: string;
    title: string;
    unit: string;
    interviewer: string;
    date: string;
    method: InterviewMethod;
    durationMin: number;
    points: string[];
    confirmStatus: InterviewConfirm;
    confirmNote: string;
  }> = [
    {
      id: 'ITV-2026-01',
      code: 'ITV-2026-01',
      topic: '货币资金岗位分工与支付审批访谈',
      projectId: 'PRJ-2026-01',
      projectName: '集团本部 2026 年度内控综合审计项目',
      interviewee: '王建国',
      title: '财务部经理',
      unit: '集团财务部',
      interviewer: '陈志远',
      date: '2026-11-25',
      method: 'ONSITE',
      durationMin: 45,
      points: ['资金支付审批分级授权与复核分工', '银行账户开立、注销与对账职责', '印章、网银 U 盾的保管与使用'],
      confirmStatus: 'CONFIRMED',
      confirmNote: '纪要内容与访谈陈述一致，被访谈人确认。'
    },
    {
      id: 'ITV-2026-02',
      code: 'ITV-2026-02',
      topic: '销售合同签订与回款流程访谈',
      projectId: 'PRJ-2026-01',
      projectName: '集团本部 2026 年度内控综合审计项目',
      interviewee: '李梅',
      title: '销售部主管',
      unit: '营销中心',
      interviewer: '孙丽华',
      date: '2026-10-16',
      method: 'ONLINE',
      durationMin: 38,
      points: ['合同评审与定价审批流程', '发货、开票与回款跟踪机制', '逾期应收款催收职责'],
      confirmStatus: 'CONFIRMED',
      confirmNote: '纪要已确认。'
    },
    {
      id: 'ITV-2026-03',
      code: 'ITV-2026-03',
      topic: '供应商准入与招标采购访谈',
      projectId: 'PRJ-2026-03',
      projectName: '采购与供应商合规专项审计',
      interviewee: '张建军',
      title: '采购部经理',
      unit: '供应链中心',
      interviewer: '赵德柱',
      date: '2026-09-21',
      method: 'ONSITE',
      durationMin: 50,
      points: ['供应商准入资质审查流程', '招标方式选择与评标留痕', '关联供应商回避与申报'],
      confirmStatus: 'OBJECTED',
      confirmNote: '被访谈人对“关联申报留痕不足”一处有异议，需补充核实。'
    },
    {
      id: 'ITV-2026-04',
      code: 'ITV-2026-04',
      topic: '存货出入库与盘点流程访谈',
      projectId: 'PRJ-2026-02',
      projectName: '财务部资金管理专项审计',
      interviewee: '刘芳',
      title: '仓储主管',
      unit: '物流仓储部',
      interviewer: '马俊杰',
      date: '2026-11-06',
      method: 'PHONE',
      durationMin: 30,
      points: ['出入库单据流转与系统录入', '定期盘点与差异处理流程'],
      confirmStatus: 'PENDING',
      confirmNote: ''
    },
    {
      id: 'ITV-2026-05',
      code: 'ITV-2026-05',
      topic: '薪酬核算与人事审批访谈',
      projectId: 'PRJ-2026-01',
      projectName: '集团本部 2026 年度内控综合审计项目',
      interviewee: '陈晓燕',
      title: '人事主管',
      unit: '人力资源部',
      interviewer: '郑晓梅',
      date: '2026-10-23',
      method: 'ONSITE',
      durationMin: 40,
      points: ['考勤、加班与调休审批', '薪酬调整与发放复核流程'],
      confirmStatus: 'ARCHIVED',
      confirmNote: '纪要已归档。'
    },
    {
      id: 'ITV-2026-06',
      code: 'ITV-2026-06',
      topic: '财务报告编制与合并流程访谈',
      projectId: 'PRJ-2026-01',
      projectName: '集团本部 2026 年度内控综合审计项目',
      interviewee: '黄国强',
      title: '财务经理',
      unit: '集团财务部',
      interviewer: '陈志远',
      date: '2026-12-03',
      method: 'ONLINE',
      durationMin: 55,
      points: ['结账日程与对账流程', '合并抵销与报表复核分工', '重大会计估计与判断依据'],
      confirmStatus: 'PENDING',
      confirmNote: ''
    },
    {
      id: 'ITV-2026-07',
      code: 'ITV-2026-07',
      topic: '信息系统权限与账号管理访谈',
      projectId: 'PRJ-2026-02',
      projectName: '财务部资金管理专项审计',
      interviewee: '冯远鹏',
      title: '系统管理员',
      unit: '信息技术部',
      interviewer: '冯远鹏',
      date: '2026-11-13',
      method: 'ONSITE',
      durationMin: 42,
      points: ['账号开通、变更与回收流程', '关键权限审批与定期复核', '外包人员权限管理'],
      confirmStatus: 'CONFIRMED',
      confirmNote: '纪要已确认。'
    },
    {
      id: 'ITV-2026-08',
      code: 'ITV-2026-08',
      topic: '费用报销审批流程访谈',
      projectId: 'PRJ-2026-03',
      projectName: '采购与供应商合规专项审计',
      interviewee: '赵德柱',
      title: '财务部会计',
      unit: '财务部',
      interviewer: '赵德柱',
      date: '2026-09-29',
      method: 'PHONE',
      durationMin: 28,
      points: ['报销单据审核要点', '超标准与例外报销处理'],
      confirmStatus: 'PENDING',
      confirmNote: ''
    },
    {
      id: 'ITV-2026-09',
      code: 'ITV-2026-09',
      topic: '固定资产管理与处置访谈',
      projectId: 'PRJ-2026-01',
      projectName: '集团本部 2026 年度内控综合审计项目',
      interviewee: '郑晓梅',
      title: '资产管理员',
      unit: '资产管理部',
      interviewer: '郑晓梅',
      date: '2026-11-20',
      method: 'ONLINE',
      durationMin: 35,
      points: ['资产登记、调拨与折旧政策', '资产处置审批与残值处理'],
      confirmStatus: 'CONFIRMED',
      confirmNote: '纪要已确认。'
    },
    {
      id: 'ITV-2026-10',
      code: 'ITV-2026-10',
      topic: '资金集中管理与银企直联访谈',
      projectId: 'PRJ-2026-02',
      projectName: '财务部资金管理专项审计',
      interviewee: '何丽君',
      title: '资金结算主管',
      unit: '资金结算中心',
      interviewer: '陈志远',
      date: '2026-11-27',
      method: 'ONSITE',
      durationMin: 48,
      points: ['资金归集下拨流程', '银企直联支付与复核控制', '资金头寸监控与预警'],
      confirmStatus: 'OBJECTED',
      confirmNote: '被访谈人对“非工作日支付留痕”一处表述有异议，需核实系统日志。'
    }
  ];
  return rows.map(r => ({
    ...r,
    records: [
      {
        id: `${r.id}-R1`,
        time: `${r.date} 09:00:00`,
        actor: r.interviewer,
        note: '说明访谈目的与保密要求，开始记录。'
      },
      {
        id: `${r.id}-R2`,
        time: `${r.date} 09:20:00`,
        actor: r.interviewee,
        note: '围绕访谈要点逐项说明流程与控制情况。'
      }
    ]
  }));
}

export function resetWorkpaperDemo(): void {
  workpaperState.templates = seedTemplates();
  workpaperState.workpapers = seedWorkpapers();
  workpaperState.qaTasks = seedQaTasks();
  workpaperState.evidences = seedEvidences();
  workpaperState.interviews = seedInterviews();
  workpaperState.borrows = seedBorrows();
}

resetWorkpaperDemo();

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

// ---------------- 模板库 ----------------

export function templatePage(query: {
  keyword?: string;
  cycle?: string | null;
  wpType?: string | null;
  status?: string | null;
  pageNum?: number;
  pageSize?: number;
}): PageData<WorkpaperTemplate> {
  const text = kw(query.keyword);
  const list = workpaperState.templates.filter(t => {
    if (query.cycle && t.cycle !== query.cycle) return false;
    if (query.wpType && t.wpType !== query.wpType) return false;
    if (query.status && t.status !== query.status) return false;
    if (text && ![t.name, t.code, t.desc].some(v => kw(v).includes(text))) return false;
    return true;
  });
  return paginate(list, query.pageNum, query.pageSize);
}

export function templateGet(id: string): WorkpaperTemplate {
  const t = workpaperState.templates.find(x => x.id === id);
  if (!t) throw new Error('AUD-WP-404 底稿模板不存在');
  return JSON.parse(JSON.stringify(t)) as WorkpaperTemplate;
}

export interface TemplateCmd {
  name: string;
  cycle: string;
  wpType: string;
  desc: string;
}

export function templateCreate(cmd: TemplateCmd): string {
  const name = (cmd.name || '').trim();
  if (!name) throw new Error('AUD-WP-400 模板名称不能为空');
  if (!cmd.cycle) throw new Error('AUD-WP-400 适用业务循环不能为空');
  const id = uid('WPT');
  const code = `WPT-${String(workpaperState.templates.length + 1).padStart(3, '0')}`;
  workpaperState.templates.unshift({
    id,
    code,
    name,
    cycle: cmd.cycle,
    wpType: cmd.wpType || '主底稿',
    version: 'V1.0',
    useCount: 0,
    status: 'DRAFT',
    fields: seedTemplates()[0].fields,
    desc: cmd.desc || ''
  });
  return id;
}

export function templateToggleStatus(id: string, status: TemplateStatus): void {
  const t = workpaperState.templates.find(x => x.id === id);
  if (!t) throw new Error('AUD-WP-404 底稿模板不存在');
  t.status = status;
}

export function templateCopyVersion(id: string): string {
  const t = workpaperState.templates.find(x => x.id === id);
  if (!t) throw new Error('AUD-WP-404 底稿模板不存在');
  const nextVer = dayjs().format('V0.0');
  const id2 = uid('WPT');
  const code = `WPT-${String(workpaperState.templates.length + 1).padStart(3, '0')}`;
  workpaperState.templates.unshift({
    ...JSON.parse(JSON.stringify(t)),
    id: id2,
    code,
    version: nextVer,
    useCount: 0,
    status: 'DRAFT',
    name: `${t.name}（副本）`
  });
  return id2;
}

/** C04：编辑模板基础信息；启用中模板须复制新版本后修改，保证已生成底稿口径稳定 */
export function templateUpdate(id: string, cmd: TemplateCmd): void {
  const t = workpaperState.templates.find(x => x.id === id);
  if (!t) throw new Error('AUD-WP-404 底稿模板不存在');
  if (t.status === 'ENABLED') {
    throw new Error('AUD-WP-409 启用中的模板不可直接修改，请使用「复制版本」生成草稿后编辑');
  }
  const name = (cmd.name || '').trim();
  if (!name) throw new Error('AUD-WP-400 模板名称不能为空');
  if (!cmd.cycle) throw new Error('AUD-WP-400 适用业务循环不能为空');
  t.name = name;
  t.cycle = cmd.cycle;
  t.wpType = cmd.wpType || t.wpType;
  t.desc = cmd.desc || '';
}

/** C04：删除从未使用的草稿模板；已使用 / 启用模板保留版本与引用轨迹 */
export function templateRemove(id: string): void {
  const t = workpaperState.templates.find(x => x.id === id);
  if (!t) throw new Error('AUD-WP-404 底稿模板不存在');
  if (t.status === 'ENABLED') throw new Error('AUD-WP-409 启用中的模板不可删除，请先停用');
  if (t.useCount > 0) throw new Error('AUD-WP-409 该模板已被底稿引用，不可删除，可停用保留');
  workpaperState.templates = workpaperState.templates.filter(x => x.id !== id);
}

// ---------------- 底稿 ----------------

export function workpaperPage(query: {
  projectId?: string;
  reviewStatus?: string | null;
  conclusion?: string | null;
  keyword?: string;
  pageNum?: number;
  pageSize?: number;
}): PageData<Workpaper> {
  const text = kw(query.keyword);
  const list = workpaperState.workpapers.filter(w => {
    if (query.projectId && w.projectId !== query.projectId) return false;
    if (query.reviewStatus && w.reviewStatus !== query.reviewStatus) return false;
    if (query.conclusion && w.conclusion !== query.conclusion) return false;
    if (text && ![w.name, w.code, w.indexNo, w.preparer, w.procedure].some(v => kw(v).includes(text))) return false;
    return true;
  });
  return paginate(list, query.pageNum, query.pageSize);
}

export function workpaperGet(id: string): Workpaper {
  const w = workpaperState.workpapers.find(x => x.id === id);
  if (!w) throw new Error('AUD-WP-404 底稿不存在');
  return JSON.parse(JSON.stringify(w)) as Workpaper;
}

export function workpaperProjectList(projectId: string): Workpaper[] {
  return JSON.parse(JSON.stringify(workpaperState.workpapers.filter(w => w.projectId === projectId))) as Workpaper[];
}

export interface WorkpaperCmd {
  name: string;
  projectId: string;
  cycle: string;
  procedure: string;
  indexNo: string;
}

export function workpaperCreate(cmd: WorkpaperCmd): string {
  const name = (cmd.name || '').trim();
  if (!name) throw new Error('AUD-WP-400 底稿名称不能为空');
  if (!cmd.projectId) throw new Error('AUD-WP-400 所属项目不能为空');
  const id = uid('WP-2026');
  const code = `WP-2026-${String(workpaperState.workpapers.length + 1).padStart(2, '0')}`;
  const project = workpaperState.workpapers.find(w => w.projectId === cmd.projectId);
  workpaperState.workpapers.unshift({
    id,
    code,
    name,
    projectId: cmd.projectId,
    projectName: project?.projectName || cmd.projectId,
    cycle: cmd.cycle || '资金管理',
    procedure: cmd.procedure || '',
    indexNo: cmd.indexNo || '-',
    preparer: '当前审计人员',
    prepareDate: dayjs().format('YYYY-MM-DD'),
    reviewer: '待指派',
    reviewStatus: 'PENDING',
    conclusion: 'PENDING',
    status: 'DRAFT',
    objective: '',
    procedureRecord: '',
    findings: '',
    conclusionText: '',
    evidenceIds: [],
    records: [],
    timeline: [{ time: now(), actor: '当前审计人员', action: '创建底稿', opinion: '新建空白底稿。' }]
  });
  return id;
}

export interface WorkpaperEditCmd {
  objective: string;
  procedureRecord: string;
  findings: string;
  conclusionText: string;
}

export function workpaperUpdate(id: string, cmd: WorkpaperEditCmd): void {
  const w = workpaperState.workpapers.find(x => x.id === id);
  if (!w) throw new Error('AUD-WP-404 底稿不存在');
  if (w.status === 'ARCHIVED') throw new Error('AUD-WP-409 已归档底稿不可编辑');
  w.objective = cmd.objective;
  w.procedureRecord = cmd.procedureRecord;
  w.findings = cmd.findings;
  w.conclusionText = cmd.conclusionText;
}

export function workpaperSaveDraft(id: string, cmd: WorkpaperEditCmd): void {
  const w = workpaperState.workpapers.find(x => x.id === id);
  if (!w) throw new Error('AUD-WP-404 底稿不存在');
  if (w.status === 'ARCHIVED') throw new Error('AUD-WP-409 已归档底稿不可保存');
  workpaperUpdate(id, cmd);
  w.timeline.push({ time: now(), actor: w.preparer, action: '保存草稿', opinion: '保存当前编制内容。' });
}

export function workpaperSubmitReview(id: string): void {
  const w = workpaperState.workpapers.find(x => x.id === id);
  if (!w) throw new Error('AUD-WP-404 底稿不存在');
  if (w.status === 'ARCHIVED') throw new Error('AUD-WP-409 已归档底稿不可提交复核');
  // R-WP-002：空底稿校验（目标 / 审计过程 / 发现记录均空，且没有任何写了内容的审计记录）
  if (workpaperIsEmpty(w)) throw new Error('R-WP-002 空底稿：审计目标、审计过程、发现记录均为空，不能提交复核');
  // R-WP-001：底稿要素（编制人 / 编制日期 / 审计结论 / 审计记录）缺一不可提交复核
  const missing = workpaperElementMissing(w);
  if (missing.length) throw new Error(`R-WP-001 底稿要素不完整：${missing.join('、')}`);
  w.reviewStatus = 'REVIEWING';
  w.status = w.status === 'DRAFT' ? 'IN_PROGRESS' : w.status;
  w.timeline.push({ time: now(), actor: w.preparer, action: '提交复核', opinion: '底稿提交复核。' });
}

export function workpaperApprove(id: string, opinion: string): void {
  const w = workpaperState.workpapers.find(x => x.id === id);
  if (!w) throw new Error('AUD-WP-404 底稿不存在');
  if (!opinion.trim()) throw new Error('AUD-WP-400 复核意见不能为空');
  if (w.reviewStatus !== 'REVIEWING') throw new Error('AUD-WP-409 仅复核中底稿可通过复核');
  // R-WP-001：复核通过同样要求编制要素完整（防止退回重编过程中结论被清空后直接通过）
  const missing = workpaperElementMissing(w);
  if (missing.length) throw new Error(`R-WP-001 底稿要素不完整，不能通过复核：${missing.join('、')}`);
  w.reviewStatus = 'REVIEWED';
  w.status = 'COMPLETED';
  w.timeline.push({ time: now(), actor: w.reviewer, action: '复核通过', opinion: opinion.trim() });
}

export function workpaperReject(id: string, opinion: string): void {
  const w = workpaperState.workpapers.find(x => x.id === id);
  if (!w) throw new Error('AUD-WP-404 底稿不存在');
  if (!opinion.trim()) throw new Error('AUD-WP-400 退回意见不能为空');
  if (w.reviewStatus !== 'REVIEWING') throw new Error('AUD-WP-409 仅复核中底稿可退回');
  w.reviewStatus = 'RETURNED';
  w.timeline.push({ time: now(), actor: w.reviewer, action: '复核退回', opinion: opinion.trim() });
}

export function workpaperAddRecord(id: string, content: string): void {
  const w = workpaperState.workpapers.find(x => x.id === id);
  if (!w) throw new Error('AUD-WP-404 底稿不存在');
  const text = (content || '').trim();
  if (!text) throw new Error('AUD-WP-400 记录内容不能为空');
  w.records.push({ id: uid('WPR'), date: dayjs().format('YYYY-MM-DD'), operator: w.preparer, content: text });
  w.timeline.push({ time: now(), actor: w.preparer, action: '补充审计记录', opinion: text });
}

/** C04：底稿关联证据（幂等），归档底稿禁止变更关联 */
export function workpaperLinkEvidence(wpId: string, evidenceId: string): void {
  const w = workpaperState.workpapers.find(x => x.id === wpId);
  if (!w) throw new Error('AUD-WP-404 底稿不存在');
  if (w.status === 'ARCHIVED') throw new Error('AUD-WP-409 已归档底稿不可调整证据关联');
  const ev = workpaperState.evidences.find(e => e.id === evidenceId);
  if (!ev) throw new Error('AUD-EVD-404 证据不存在');
  if (w.evidenceIds.includes(evidenceId)) throw new Error('AUD-WP-409 该证据已关联，请勿重复操作');
  w.evidenceIds.push(evidenceId);
  w.timeline.push({ time: now(), actor: w.preparer, action: '关联审计证据', opinion: `关联证据 ${ev.code} ${ev.name}` });
}

/** C04：解除底稿与证据的关联（不删除证据本身） */
export function workpaperUnlinkEvidence(wpId: string, evidenceId: string): void {
  const w = workpaperState.workpapers.find(x => x.id === wpId);
  if (!w) throw new Error('AUD-WP-404 底稿不存在');
  if (w.status === 'ARCHIVED') throw new Error('AUD-WP-409 已归档底稿不可调整证据关联');
  const idx = w.evidenceIds.indexOf(evidenceId);
  if (idx < 0) throw new Error('AUD-WP-404 关联关系不存在');
  w.evidenceIds.splice(idx, 1);
  const ev = workpaperState.evidences.find(e => e.id === evidenceId);
  w.timeline.push({
    time: now(),
    actor: w.preparer,
    action: '解除证据关联',
    opinion: `解除与证据 ${ev?.code || evidenceId} 的关联（证据本身保留）`
  });
}

// ---------------- QA 复核任务 ----------------

export function qaPage(query: {
  reviewType?: string | null;
  status?: string | null;
  conclusion?: string | null;
  keyword?: string;
  pageNum?: number;
  pageSize?: number;
}): PageData<QaTask> {
  const text = kw(query.keyword);
  const list = workpaperState.qaTasks.map(t => ({
    ...t,
    workpaperName: workpaperState.workpapers.find(w => w.id === t.workpaperId)?.name || t.workpaperCode
  }));
  const filtered = list.filter(t => {
    if (query.reviewType && t.reviewType !== query.reviewType) return false;
    if (query.status && t.status !== query.status) return false;
    if (query.conclusion && t.conclusion !== query.conclusion) return false;
    if (text && ![t.workpaperCode, t.reviewer, t.workpaperName].some(v => kw(v).includes(text))) return false;
    return true;
  });
  return paginate(filtered, query.pageNum, query.pageSize);
}

export function qaGet(id: string): QaTask {
  const t = workpaperState.qaTasks.find(x => x.id === id);
  if (!t) throw new Error('AUD-WP-404 复核任务不存在');
  return JSON.parse(JSON.stringify(t)) as QaTask;
}

/** C04：发起 QA 复核任务（选择底稿 + 复核类型 + 复核人），默认五项检查要点 */
export function qaCreate(cmd: { workpaperId: string; reviewType: QaReviewType; reviewer: string }): string {
  const w = workpaperState.workpapers.find(x => x.id === cmd.workpaperId);
  if (!w) throw new Error('AUD-WP-404 待复核底稿不存在');
  if (!cmd.reviewer.trim()) throw new Error('AUD-WP-400 复核人不能为空');
  const id = uid('WQA');
  const pointLabels = ['完整性', '逻辑性', '证据充分性', '引用准确性', '格式规范'];
  workpaperState.qaTasks.unshift({
    id,
    workpaperId: w.id,
    workpaperCode: w.code,
    reviewType: cmd.reviewType,
    reviewer: cmd.reviewer.trim(),
    points: pointLabels.map((label, k) => ({ key: `p${k}`, label, checked: false, note: '' })),
    score: null,
    conclusion: 'PASS',
    opinion: '',
    reviewDate: '',
    status: 'PENDING'
  });
  return id;
}

export interface QaSubmitCmd {
  score: number | null;
  conclusion: QaConclusion;
  opinion: string;
  points: QaPoint[];
}

export function qaSubmit(id: string, cmd: QaSubmitCmd): void {
  const t = workpaperState.qaTasks.find(x => x.id === id);
  if (!t) throw new Error('AUD-WP-404 复核任务不存在');
  if (t.status === 'DONE') throw new Error('AUD-WP-409 已完成任务不可重复提交');
  if (!cmd.opinion.trim()) throw new Error('AUD-WP-400 复核意见不能为空');
  t.score = cmd.score;
  t.conclusion = cmd.conclusion;
  t.opinion = cmd.opinion.trim();
  t.points = cmd.points;
  t.status = 'DONE';
  t.reviewDate = dayjs().format('YYYY-MM-DD');
}

export function qaApprove(id: string, opinion: string): void {
  const t = workpaperState.qaTasks.find(x => x.id === id);
  if (!t) throw new Error('AUD-WP-404 复核任务不存在');
  if (t.status !== 'REVIEWING') throw new Error('AUD-WP-409 仅复核中任务可通过');
  if (!opinion.trim()) throw new Error('AUD-WP-400 处理意见不能为空');
  t.conclusion = 'PASS';
  t.opinion = opinion.trim();
  t.status = 'DONE';
  t.reviewDate = dayjs().format('YYYY-MM-DD');
}

export function qaReject(id: string, opinion: string): void {
  const t = workpaperState.qaTasks.find(x => x.id === id);
  if (!t) throw new Error('AUD-WP-404 复核任务不存在');
  if (t.status !== 'REVIEWING') throw new Error('AUD-WP-409 仅复核中任务可退回');
  if (!opinion.trim()) throw new Error('AUD-WP-400 退回意见不能为空');
  t.conclusion = 'FAIL';
  t.opinion = opinion.trim();
  t.status = 'DONE';
  t.reviewDate = dayjs().format('YYYY-MM-DD');
}

/** C04 r3：待发起（PENDING）QA 任务可编辑复核类型与复核人；进入复核后锁定 */
export function qaUpdate(id: string, cmd: { reviewType: QaReviewType; reviewer: string }): void {
  const t = workpaperState.qaTasks.find(x => x.id === id);
  if (!t) throw new Error('AUD-WP-404 复核任务不存在');
  if (t.status !== 'PENDING') throw new Error('AUD-WP-409 仅待处理 QA 任务可编辑，复核记录已留痕');
  if (!cmd.reviewer.trim()) throw new Error('AUD-WP-400 复核人不能为空');
  t.reviewType = cmd.reviewType;
  t.reviewer = cmd.reviewer.trim();
}

/** C04 r3：仅待处理 QA 任务可撤销删除；已打分/通过/退回任务作为复核轨迹保留 */
export function qaRemove(id: string): void {
  const i = workpaperState.qaTasks.findIndex(x => x.id === id);
  if (i < 0) throw new Error('AUD-WP-404 复核任务不存在');
  if (workpaperState.qaTasks[i].status !== 'PENDING')
    throw new Error('AUD-WP-409 仅待处理 QA 任务可删除，已复核任务保留检查轨迹');
  workpaperState.qaTasks.splice(i, 1);
}

// ---------------- 借阅调阅 ----------------

export function borrowPage(query: {
  status?: string | null;
  purpose?: string | null;
  keyword?: string;
  pageNum?: number;
  pageSize?: number;
}): PageData<BorrowOrder> {
  const text = kw(query.keyword);
  const list = workpaperState.borrows.filter(b => {
    if (query.status && b.status !== query.status) return false;
    if (query.purpose && b.purpose !== query.purpose) return false;
    if (text && ![b.id, b.workpaperCode, b.borrower, b.dept, b.workpaperName].some(v => kw(v).includes(text)))
      return false;
    return true;
  });
  return paginate(list, query.pageNum, query.pageSize);
}

export interface BorrowCmd {
  workpaperId: string;
  borrower: string;
  dept: string;
  purpose: BorrowPurpose;
  method: BorrowMethod;
  deadline: string;
  reason: string;
}

export function borrowApply(cmd: BorrowCmd): string {
  if (!cmd.workpaperId) throw new Error('AUD-WP-400 请选择借阅底稿');
  const wp = workpaperState.workpapers.find(w => w.id === cmd.workpaperId);
  if (!wp) throw new Error('AUD-WP-404 底稿不存在');
  if (!cmd.borrower.trim()) throw new Error('AUD-WP-400 借阅人不能为空');
  const id = uid('WP-BRW');
  const code = `WP-BRW-${String(workpaperState.borrows.length + 1).padStart(3, '0')}`;
  workpaperState.borrows.unshift({
    id,
    workpaperId: wp.id,
    workpaperCode: wp.code,
    workpaperName: wp.name,
    borrower: cmd.borrower.trim(),
    dept: cmd.dept || '-',
    purpose: cmd.purpose,
    method: cmd.method,
    applyDate: dayjs().format('YYYY-MM-DD'),
    deadline: cmd.deadline || dayjs().add(15, 'day').format('YYYY-MM-DD'),
    status: 'PENDING',
    opinion: cmd.reason || ''
  });
  return code;
}

export function borrowApprove(id: string, opinion: string): void {
  const b = workpaperState.borrows.find(x => x.id === id);
  if (!b) throw new Error('AUD-WP-404 借阅单不存在');
  if (b.status !== 'PENDING') throw new Error('AUD-WP-409 仅待审批借阅单可批准');
  b.status = 'APPROVED';
  b.opinion = opinion.trim() || '同意借阅。';
}

export function borrowReject(id: string, opinion: string): void {
  const b = workpaperState.borrows.find(x => x.id === id);
  if (!b) throw new Error('AUD-WP-404 借阅单不存在');
  if (b.status !== 'PENDING') throw new Error('AUD-WP-409 仅待审批借阅单可驳回');
  if (!opinion.trim()) throw new Error('AUD-WP-400 驳回意见不能为空');
  b.status = 'REJECTED';
  b.opinion = opinion.trim();
}

export function borrowReturn(id: string): void {
  const b = workpaperState.borrows.find(x => x.id === id);
  if (!b) throw new Error('AUD-WP-404 借阅单不存在');
  if (b.status !== 'APPROVED' && b.status !== 'OVERDUE') throw new Error('AUD-WP-409 仅已批准或逾期借阅单可登记归还');
  b.status = 'RETURNED';
  b.opinion = '已归还登记。';
}

/** C04 r3：待审批借阅单可由申请人修改申请要素；审批后锁定，变更需重新申请 */
export function borrowUpdate(
  id: string,
  cmd: { borrower: string; dept: string; purpose: BorrowPurpose; method: BorrowMethod; deadline: string; reason: string }
): void {
  const b = workpaperState.borrows.find(x => x.id === id);
  if (!b) throw new Error('AUD-WP-404 借阅单不存在');
  if (b.status !== 'PENDING') throw new Error('AUD-WP-409 仅待审批借阅单可编辑，审批后要素锁定');
  if (!cmd.borrower.trim()) throw new Error('AUD-WP-400 借阅人不能为空');
  b.borrower = cmd.borrower.trim();
  b.dept = cmd.dept.trim() || '-';
  b.purpose = cmd.purpose;
  b.method = cmd.method;
  b.deadline = cmd.deadline;
  b.opinion = cmd.reason || '';
}

/** C04 r3：仅待审批借阅单可由申请人撤回；已批准/归还单据作为调阅留痕保留 */
export function borrowRemove(id: string): void {
  const i = workpaperState.borrows.findIndex(x => x.id === id);
  if (i < 0) throw new Error('AUD-WP-404 借阅单不存在');
  if (workpaperState.borrows[i].status !== 'PENDING')
    throw new Error('AUD-WP-409 仅待审批借阅单可撤回删除，已处理单据保留调阅轨迹');
  workpaperState.borrows.splice(i, 1);
}

// ---------------- 审计证据 ----------------

export function evidencePage(query: {
  type?: string | null;
  projectId?: string;
  status?: string | null;
  level?: string | null;
  keyword?: string;
  pageNum?: number;
  pageSize?: number;
}): PageData<Evidence> {
  const text = kw(query.keyword);
  const list = workpaperState.evidences.filter(e => {
    if (query.type && e.type !== query.type) return false;
    if (query.projectId && e.projectId !== query.projectId) return false;
    if (query.status && e.status !== query.status) return false;
    if (query.level && e.level !== query.level) return false;
    if (text && ![e.name, e.code, e.sourceUnit, e.collector].some(v => kw(v).includes(text))) return false;
    return true;
  });
  return paginate(list, query.pageNum, query.pageSize);
}

export function evidenceGet(id: string): Evidence {
  const e = workpaperState.evidences.find(x => x.id === id);
  if (!e) throw new Error('AUD-EVD-404 审计证据不存在');
  return JSON.parse(JSON.stringify(e)) as Evidence;
}

export interface EvidenceCmd {
  name: string;
  type: EvidenceType;
  projectId: string;
  workpaperId: string;
  sourceUnit: string;
  collector: string;
  level: EvidenceLevel;
  description: string;
  matter: string;
}

export function evidenceCreate(cmd: EvidenceCmd): string {
  const name = (cmd.name || '').trim();
  if (!name) throw new Error('AUD-EVD-400 证据名称不能为空');
  if (!cmd.projectId) throw new Error('AUD-EVD-400 所属项目不能为空');
  const id = uid('EVD-2026');
  const code = `EVD-2026-${String(workpaperState.evidences.length + 1).padStart(2, '0')}`;
  const project = workpaperState.workpapers.find(w => w.projectId === cmd.projectId);
  const collectDate = dayjs().format('YYYY-MM-DD');
  const collector = cmd.collector || '当前审计人员';
  // R-EVD-001：登记即生成内容指纹并写入证据链
  const hash = evidenceHash([code, name, cmd.type, cmd.sourceUnit || '-', collector, collectDate]);
  workpaperState.evidences.unshift({
    id,
    code,
    name,
    type: cmd.type,
    projectId: cmd.projectId,
    projectName: project?.projectName || cmd.projectId,
    workpaperId: cmd.workpaperId || '',
    sourceUnit: cmd.sourceUnit || '-',
    collector,
    collectDate,
    level: cmd.level,
    scores: { sufficiency: 70, relevance: 70, reliability: 70 },
    status: 'PENDING',
    sourceMethod: '现场收集 / 部门提供',
    description: cmd.description || '',
    matter: cmd.matter || '',
    findingIds: [],
    attachments: [],
    hash,
    chain: [
      { time: now(), actor: '当前审计人员', action: '证据收集登记' },
      { time: now(), actor: '系统', action: `哈希存证 ${hash}` }
    ],
    custody: `审计档案柜 A 区 · 项目 ${cmd.projectId}`
  });
  return id;
}

export function evidenceUpdate(id: string, cmd: { description: string; matter: string; sourceMethod: string }): void {
  const e = workpaperState.evidences.find(x => x.id === id);
  if (!e) throw new Error('AUD-EVD-404 审计证据不存在');
  if (e.status === 'ARCHIVED') throw new Error('AUD-EVD-409 已归档证据不可编辑');
  e.description = cmd.description;
  e.matter = cmd.matter;
  e.sourceMethod = cmd.sourceMethod;
}

export function evidenceConfirm(id: string): void {
  const e = workpaperState.evidences.find(x => x.id === id);
  if (!e) throw new Error('AUD-EVD-404 审计证据不存在');
  if (e.status !== 'PENDING') throw new Error('AUD-EVD-409 仅待整理证据可确认入库');
  // R-EVD-001：确认入库前重算指纹，与登记时的哈希比对，不一致判为被篡改
  if (e.hash && evidenceHash([e.code, e.name, e.type, e.sourceUnit, e.collector, e.collectDate]) !== e.hash) {
    throw new Error(`R-EVD-001 证据 ${e.code} 哈希校验不一致，证据内容可能被篡改，不能确认入库`);
  }
  e.status = 'STORED';
  e.chain.push({ time: now(), actor: '审计组长', action: '确认入库' });
}

/** R-EVD-001：重算证据指纹并返回核对结果（供证据详情与规则扫描调用） */
export function evidenceVerifyHash(id: string): { ok: boolean; stored: string; actual: string } {
  const e = workpaperState.evidences.find(x => x.id === id);
  if (!e) throw new Error('AUD-EVD-404 审计证据不存在');
  const actual = evidenceHash([e.code, e.name, e.type, e.sourceUnit, e.collector, e.collectDate]);
  return { ok: !e.hash || e.hash === actual, stored: e.hash || '', actual };
}

export function evidenceReturn(id: string, opinion: string): void {
  const e = workpaperState.evidences.find(x => x.id === id);
  if (!e) throw new Error('AUD-EVD-404 审计证据不存在');
  if (e.status === 'ARCHIVED') throw new Error('AUD-EVD-409 已归档证据不可退回');
  if (!opinion.trim()) throw new Error('AUD-EVD-400 退回原因不能为空');
  e.status = 'RETURNED';
  e.chain.push({ time: now(), actor: '审计组长', action: '证据退回', opinion: opinion.trim() });
}

export function evidenceAddAttachment(id: string, name: string): void {
  const e = workpaperState.evidences.find(x => x.id === id);
  if (!e) throw new Error('AUD-EVD-404 审计证据不存在');
  const file = (name || '').trim();
  if (!file) throw new Error('AUD-EVD-400 附件文件名不能为空');
  e.attachments.push({ name: file, size: '256 KB', time: now() });
  e.chain.push({ time: now(), actor: '当前审计人员', action: '补充附件', opinion: file });
}

/** C04：移除误传附件（仅清理附件登记，证据链保留操作痕迹），归档证据锁定 */
export function evidenceRemoveAttachment(id: string, index: number): void {
  const e = workpaperState.evidences.find(x => x.id === id);
  if (!e) throw new Error('AUD-EVD-404 审计证据不存在');
  if (e.status === 'ARCHIVED') throw new Error('AUD-EVD-409 已归档证据不可调整附件');
  const att = e.attachments[index];
  if (!att) throw new Error('AUD-EVD-404 附件不存在');
  e.attachments.splice(index, 1);
  e.chain.push({ time: now(), actor: '当前审计人员', action: '移除附件', opinion: att.name });
}

// ---------------- 访谈记录 ----------------

export function interviewPage(query: {
  method?: string | null;
  confirmStatus?: string | null;
  projectId?: string;
  keyword?: string;
  pageNum?: number;
  pageSize?: number;
}): PageData<Interview> {
  const text = kw(query.keyword);
  const list = workpaperState.interviews.filter(i => {
    if (query.method && i.method !== query.method) return false;
    if (query.confirmStatus && i.confirmStatus !== query.confirmStatus) return false;
    if (query.projectId && i.projectId !== query.projectId) return false;
    if (text && ![i.topic, i.code, i.interviewee, i.unit, i.interviewer].some(v => kw(v).includes(text))) return false;
    return true;
  });
  return paginate(list, query.pageNum, query.pageSize);
}

export function interviewGet(id: string): Interview {
  const i = workpaperState.interviews.find(x => x.id === id);
  if (!i) throw new Error('AUD-ITV-404 访谈记录不存在');
  return JSON.parse(JSON.stringify(i)) as Interview;
}

export interface InterviewCmd {
  topic: string;
  projectId: string;
  interviewee: string;
  title: string;
  unit: string;
  interviewer: string;
  method: InterviewMethod;
  durationMin: number;
  points: string[];
}

export function interviewCreate(cmd: InterviewCmd): string {
  const topic = (cmd.topic || '').trim();
  if (!topic) throw new Error('AUD-ITV-400 访谈主题不能为空');
  if (!cmd.projectId) throw new Error('AUD-ITV-400 所属项目不能为空');
  if (!cmd.interviewee.trim()) throw new Error('AUD-ITV-400 被访谈人不能为空');
  const id = uid('ITV-2026');
  const code = `ITV-2026-${String(workpaperState.interviews.length + 1).padStart(2, '0')}`;
  const project = workpaperState.workpapers.find(w => w.projectId === cmd.projectId);
  workpaperState.interviews.unshift({
    id,
    code,
    topic,
    projectId: cmd.projectId,
    projectName: project?.projectName || cmd.projectId,
    interviewee: cmd.interviewee.trim(),
    title: cmd.title || '-',
    unit: cmd.unit || '-',
    interviewer: cmd.interviewer || '当前审计人员',
    date: dayjs().format('YYYY-MM-DD'),
    method: cmd.method,
    durationMin: Number(cmd.durationMin) || 30,
    points: cmd.points,
    confirmStatus: 'PENDING',
    confirmNote: '',
    records: [{ id: uid('ITVR'), time: now(), actor: cmd.interviewer || '当前审计人员', note: '新建访谈记录。' }]
  });
  return id;
}

export function interviewUpdatePoints(id: string, points: string[], topic: string): void {
  const i = workpaperState.interviews.find(x => x.id === id);
  if (!i) throw new Error('AUD-ITV-404 访谈记录不存在');
  if (i.confirmStatus === 'ARCHIVED') throw new Error('AUD-ITV-409 已归档访谈不可编辑');
  i.points = points;
  i.topic = topic || i.topic;
}

export function interviewConfirm(id: string, note: string): void {
  const i = workpaperState.interviews.find(x => x.id === id);
  if (!i) throw new Error('AUD-ITV-404 访谈记录不存在');
  if (i.confirmStatus === 'ARCHIVED') throw new Error('AUD-ITV-409 已归档访谈不可变更确认状态');
  i.confirmStatus = 'CONFIRMED';
  i.confirmNote = note.trim() || '被访谈人确认纪要内容。';
  i.records.push({ id: uid('ITVR'), time: now(), actor: i.interviewee, note: i.confirmNote });
}

export function interviewObject(id: string, note: string): void {
  const i = workpaperState.interviews.find(x => x.id === id);
  if (!i) throw new Error('AUD-ITV-404 访谈记录不存在');
  if (i.confirmStatus === 'ARCHIVED') throw new Error('AUD-ITV-409 已归档访谈不可变更确认状态');
  if (!note.trim()) throw new Error('AUD-ITV-400 异议说明不能为空');
  i.confirmStatus = 'OBJECTED';
  i.confirmNote = note.trim();
  i.records.push({ id: uid('ITVR'), time: now(), actor: i.interviewee, note: note.trim() });
}
