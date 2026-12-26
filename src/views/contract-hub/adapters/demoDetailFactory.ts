/**
 * 演示数据：合同详情子对象生成器
 *
 * 依赖：model/types（ContractDetail 及全部子对象）、传入的 ContractVM
 * 被依赖：demoContractRepository.getContractDetail
 * 约束：子对象由主合同的金额/状态/进度/标记确定性推导，保证任何一天打开口径一致；
 *       不写"开发中/占位"，每个分区都有可核对的结构化数据。真实接口阶段本文件整体移除。
 */

import type {
  Activity,
  ArchiveInfo,
  Attachment,
  BorrowRecord,
  ChangeOrder,
  Clause,
  ContractDetail,
  ContractVM,
  CreditRecord,
  Deliverable,
  Dispute,
  Invoice,
  Milestone,
  PaymentPlan,
  PaymentRecord,
  Qualification,
  RiskRecord,
  Seal,
  Settlement,
  Signatory,
  StampUsage,
  Template,
  WarningRule
} from '../model/types';
import { DEMO_TODAY } from './demoClock';

const BASE = DEMO_TODAY;

function pad(n: number): string {
  return String(n).padStart(2, '0');
}

function day(offset: number): string {
  const d = new Date(BASE.getFullYear(), BASE.getMonth(), BASE.getDate() + offset);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function money(amount: number): string {
  return amount >= 100000000 ? `${(amount / 100000000).toFixed(2)} 亿` : `${(amount / 10000).toFixed(1)} 万`;
}

/** 按进度阈值取档位数量（避免串联三元） */
function countByProgress(progress: number, thresholds: number[], counts: number[]): number {
  for (let i = 0; i < thresholds.length; i += 1) {
    if (progress >= thresholds[i]) return counts[i];
  }
  return 0;
}

/** 付款计划：按收/付两侧各拆 3-4 期，比例合计 100 */
function buildPaymentPlans(c: ContractVM): PaymentPlan[] {
  const isPurchase = c.type === 'PURCHASE' || c.type === 'ENGINEERING' || c.type === 'LABOR';
  const direction = isPurchase ? 'pay' : 'receive';
  const schema = [
    { name: '预付款', ratio: 0.3, condition: '合同生效后 15 日' },
    { name: '进度款', ratio: 0.4, condition: '里程碑验收通过' },
    { name: '尾款', ratio: 0.25, condition: '最终验收合格' },
    { name: '质保金', ratio: 0.05, condition: '质保期满无异议' }
  ];
  const total = c.status === 'EXECUTING' || c.status === 'COMPLETED' ? c.progress : 0;
  return schema.map((s, i) => {
    const done = total >= [15, 55, 90, 100][i];
    const partial = !done && total > [0, 15, 55, 90][i];
    const planAmount = Math.round(c.amount * s.ratio);
    let settledRatio = 0;
    if (done) settledRatio = 1;
    else if (partial) settledRatio = 0.5;
    let planStatus: PaymentPlan['status'] = 'pending';
    if (c.marks.includes('overdue') && i === 1) planStatus = 'overdue';
    else if (done) planStatus = 'done';
    else if (partial) planStatus = 'partial';
    return {
      id: `${c.id}-PP${i + 1}`,
      seq: i + 1,
      direction,
      name: s.name,
      ratio: s.ratio,
      amount: planAmount,
      dueDate: day(-200 + i * 120),
      condition: s.condition,
      status: planStatus,
      receivedAmount: direction === 'receive' ? Math.round(planAmount * settledRatio) : 0,
      paidAmount: direction === 'pay' ? Math.round(planAmount * settledRatio) : 0
    };
  });
}

function buildPayments(c: ContractVM): PaymentRecord[] {
  const isPurchase = c.type === 'PURCHASE' || c.type === 'ENGINEERING' || c.type === 'LABOR';
  const direction = isPurchase ? 'pay' : 'receive';
  const count = countByProgress(c.progress, [90, 50, 15], [3, 2, 1]);
  return Array.from({ length: count }, (_, i) => ({
    id: `${c.id}-PR${i + 1}`,
    direction,
    amount: Math.round(c.amount * [0.3, 0.4, 0.25][i]),
    date: day(-180 + i * 100),
    method: i === 0 ? '银行转账' : '银行承兑',
    reference: `凭证${pad(i + 1)}-${c.contractNo.slice(-4)}`
  }));
}

function buildInvoices(c: ContractVM): Invoice[] {
  const direction = c.type === 'SALES' || c.type === 'SERVICE' ? 'receive' : 'pay';
  const count = countByProgress(c.progress, [50, 15], [2, 1]);
  return Array.from({ length: count }, (_, i) => ({
    id: `${c.id}-INV${i + 1}`,
    direction,
    code: '044032300111',
    no: `${String(10000000 + Number(c.id.slice(1)) * 100 + i)}`,
    type: '增值税专用发票',
    amount: Math.round(c.amount * [0.3, 0.4][i]),
    taxRate: 6,
    date: day(-160 + i * 100),
    verifyStatus: i === 0 ? 'verified' : 'pending'
  }));
}

function buildSettlements(c: ContractVM): Settlement[] {
  if (c.progress < 80) return [];
  return [
    {
      id: `${c.id}-SET1`,
      no: `JS-${c.contractNo.slice(-4)}`,
      amount: c.amount,
      date: day(-10),
      status: c.status === 'COMPLETED' ? 'done' : 'confirming',
      note: '按合同约定一次性结算，含质保金预留'
    }
  ];
}

function buildMilestones(c: ContractVM): Milestone[] {
  const schema = [
    { name: '启动与方案确认', weight: 20, at: 15 },
    { name: '中期交付', weight: 35, at: 55 },
    { name: '最终交付', weight: 35, at: 90 },
    { name: '质保与归档', weight: 10, at: 100 }
  ];
  return schema.map((s, i) => {
    const done = c.progress >= s.at;
    const doing = !done && c.progress >= [0, 15, 55, 90][i];
    const delayed = c.marks.includes('overdue') && i === 1;
    let status: Milestone['status'] = 'pending';
    if (delayed) status = 'delayed';
    else if (done) status = 'done';
    else if (doing) status = 'doing';
    let progress = 0;
    if (done) progress = 100;
    else if (doing) progress = 40;
    return {
      id: `${c.id}-MS${i + 1}`,
      name: s.name,
      weight: s.weight,
      progress,
      planStart: day(-260 + i * 90),
      planEnd: day(-260 + i * 90 + 80),
      actualEnd: done ? day(-250 + i * 90 + 78) : '',
      status
    };
  });
}

function buildDeliverables(c: ContractVM, milestones: Milestone[]): Deliverable[] {
  return milestones.slice(0, 3).map((m, i) => {
    let acceptance: Deliverable['acceptance'] = 'pending';
    if (m.status === 'done') acceptance = 'accepted';
    else if (m.status === 'delayed') acceptance = 'rejected';
    return {
      id: `${c.id}-DL${i + 1}`,
      name: ['需求确认书与实施方案', '阶段交付成果清单', '最终交付验收报告'][i],
      milestoneId: m.id,
      submitDate: m.status === 'done' ? m.actualEnd : '',
      acceptance,
      acceptanceDate: m.status === 'done' ? m.actualEnd : '',
      note: m.status === 'delayed' ? '交付物与约定规格不符，待整改后复验' : ''
    };
  });
}

function buildChanges(c: ContractVM): ChangeOrder[] {
  if (!c.marks.includes('changed')) return [];
  return [
    {
      id: `${c.id}-CH1`,
      no: `BG-${c.contractNo.slice(-4)}-01`,
      changeType: 'amount',
      field: '合同金额',
      before: money(Math.round(c.amount / 1.08)),
      after: money(c.amount),
      amountDelta: c.amount - Math.round(c.amount / 1.08),
      reason: '工程量清单调整，经双方确认后追加',
      date: day(-45),
      status: 'approved'
    },
    {
      id: `${c.id}-CH2`,
      no: `BG-${c.contractNo.slice(-4)}-02`,
      changeType: 'term',
      field: '履约截止日',
      before: day(-60),
      after: c.endDate,
      amountDelta: 0,
      reason: '交付窗口顺延，不影响总价',
      date: day(-20),
      status: 'approved'
    }
  ];
}

function buildRisks(c: ContractVM): RiskRecord[] {
  const seeds: { title: string; category: string; p: number; i: number; owner: string; response: string }[] = [
    {
      title: '关键交付资源不足',
      category: '履约',
      p: 4,
      i: 4,
      owner: c.principalName,
      response: '增派资源并每周跟踪里程碑'
    },
    {
      title: '相对方履约能力下降',
      category: '相对方',
      p: 3,
      i: 5,
      owner: '法务部',
      response: '要求提供履约保函，启动备用供应商评估'
    },
    { title: '价格与汇率波动', category: '财务', p: 2, i: 3, owner: '财务部', response: '锁定汇率，设置价格调整触发线' }
  ];
  let count = 1;
  if (c.marks.includes('risky')) count = 3;
  else if (c.marks.includes('blocked')) count = 2;
  return seeds.slice(0, count).map((s, idx) => {
    const value = s.p * s.i;
    let level: RiskRecord['level'] = 'low';
    if (value >= 16) level = 'high';
    else if (value >= 9) level = 'medium';
    return {
      id: `${c.id}-RK${idx + 1}`,
      title: s.title,
      category: s.category,
      level,
      probability: s.p,
      impact: s.i,
      riskValue: s.p * s.i,
      owner: s.owner,
      response: s.response,
      status: idx === 0 ? 'tracking' : 'open',
      foundDate: day(-90 + idx * 15)
    };
  });
}

function buildDisputes(c: ContractVM): Dispute[] {
  if (!c.marks.includes('disputed')) return [];
  return [
    {
      id: `${c.id}-DP1`,
      caseNo: `纠-${c.contractNo.slice(-4)}`,
      disputeType: '价款争议',
      amount: Math.round(c.amount * 0.12),
      stage: 'negotiation',
      opponent: c.partyName,
      lawyer: '恒信律师事务所',
      openDate: day(-30),
      note: '对增量工作量计价存在分歧，已进入协商阶段'
    }
  ];
}

function buildArchive(c: ContractVM): ArchiveInfo | null {
  if (c.status !== 'ARCHIVED' && c.status !== 'COMPLETED') return null;
  return {
    archiveNo: `GD-${c.contractNo.slice(-4)}`,
    method: 'both',
    location: `档案室 A 区 ${c.contractNo.slice(-2)} 柜`,
    archiveDate: day(-5),
    keeper: '档案管理员',
    retention: '10 年'
  };
}

function buildBorrows(c: ContractVM, archive: ArchiveInfo | null): BorrowRecord[] {
  if (!archive) return [];
  return [
    {
      id: `${c.id}-BR1`,
      borrower: '审计部 张倩',
      borrowDate: day(-3),
      dueDate: day(4),
      returnDate: '',
      status: 'borrowed'
    }
  ];
}

function buildStamps(c: ContractVM): StampUsage[] {
  if (c.status === 'DRAFT' || c.status === 'PENDING_APPROVAL') return [];
  return [
    {
      id: `${c.id}-ST1`,
      sealName: '合同专用章（01）',
      useDate: c.signDate,
      copies: 4,
      purpose: '合同正本签署',
      registrant: c.principalName
    }
  ];
}

function buildSignatories(c: ContractVM): Signatory[] {
  if (c.status === 'DRAFT' || c.status === 'PENDING_APPROVAL') return [];
  return [
    {
      id: `${c.id}-SG1`,
      partyName: c.signEntity,
      role: c.type === 'PURCHASE' ? '甲方' : '乙方',
      signer: '授权代表',
      signDate: c.signDate,
      method: '线下签署'
    },
    {
      id: `${c.id}-SG2`,
      partyName: c.partyName,
      role: c.type === 'PURCHASE' ? '乙方' : '甲方',
      signer: '法定代表人',
      signDate: c.signDate,
      method: '线下签署'
    }
  ];
}

function buildAttachments(c: ContractVM): Attachment[] {
  return [
    {
      id: `${c.id}-AT1`,
      name: `${c.name}——正文.pdf`,
      category: '合同正文',
      size: '2.4 MB',
      uploader: c.principalName,
      uploadDate: c.signDate
    },
    {
      id: `${c.id}-AT2`,
      name: '补充技术规格书.pdf',
      category: '附件',
      size: '1.1 MB',
      uploader: c.principalName,
      uploadDate: c.signDate
    },
    {
      id: `${c.id}-AT3`,
      name: '签署页扫描件.pdf',
      category: '签署件',
      size: '860 KB',
      uploader: c.principalName,
      uploadDate: c.signDate
    }
  ];
}

function buildActivities(c: ContractVM): Activity[] {
  const list: Activity[] = [
    {
      id: `${c.id}-AC1`,
      date: c.createdAt,
      actor: c.principalName,
      action: '创建合同',
      detail: `由空白创建，合同编号 ${c.contractNo}`
    },
    {
      id: `${c.id}-AC2`,
      date: c.updatedAt,
      actor: c.principalName,
      action: '提交审批',
      detail: '提交至部门负责人审批（审批模块待接入）'
    }
  ];
  if (c.marks.includes('changed')) {
    list.push({
      id: `${c.id}-AC3`,
      date: day(-45),
      actor: '法务部 陈静',
      action: '金额变更',
      detail: '合同金额调整并重新备案',
      field: '合同金额',
      before: money(Math.round(c.amount / 1.08)),
      after: money(c.amount),
      audited: true
    });
  }
  if (c.marks.includes('risky')) {
    list.push({
      id: `${c.id}-AC4`,
      date: day(-20),
      actor: '风控专员',
      action: '标记高风险',
      detail: '相对方履约能力预警，纳入重点关注',
      audited: true
    });
  }
  return list.sort((a, b) => b.date.localeCompare(a.date));
}

/** 由主合同确定性生成完整档案 */
export function buildContractDetail(c: ContractVM): ContractDetail {
  const milestones = buildMilestones(c);
  const archive = buildArchive(c);
  return {
    ...c,
    partyRels: (['甲方', '乙方'] as const).map((role, i) => ({
      role,
      partyId: i === 0 ? 'SELF' : `P${String(Number(c.partyIds[0]?.slice(1) ?? 1)).padStart(2, '0')}`
    })),
    paymentPlans: buildPaymentPlans(c),
    payments: buildPayments(c),
    invoices: buildInvoices(c),
    settlements: buildSettlements(c),
    milestones,
    deliverables: buildDeliverables(c, milestones),
    changes: buildChanges(c),
    risks: buildRisks(c),
    disputes: buildDisputes(c),
    archive,
    borrows: buildBorrows(c, archive),
    stamps: buildStamps(c),
    signatories: buildSignatories(c),
    attachments: buildAttachments(c),
    activities: buildActivities(c),
    warrantyMonths: c.type === 'ENGINEERING' || c.type === 'PURCHASE' ? 24 : 12
  };
}

/* ===== 集团主数据演示集 ===== */

export const demoTemplates: Template[] = [
  {
    id: 'T01',
    name: '建设工程施工总承包合同',
    category: '工程',
    version: 'v3.2',
    usageCount: 86,
    owner: '集团法务部',
    updatedAt: day(-40),
    status: 'active'
  },
  {
    id: 'T02',
    name: '设备采购合同',
    category: '采购',
    version: 'v2.5',
    usageCount: 154,
    owner: '采购中心',
    updatedAt: day(-25),
    status: 'active'
  },
  {
    id: 'T03',
    name: '技术服务合同',
    category: '服务',
    version: 'v2.1',
    usageCount: 203,
    owner: '集团法务部',
    updatedAt: day(-12),
    status: 'active'
  },
  {
    id: 'T04',
    name: '房屋租赁合同',
    category: '租赁',
    version: 'v1.8',
    usageCount: 47,
    owner: '集团法务部',
    updatedAt: day(-90),
    status: 'active'
  },
  {
    id: 'T05',
    name: '年度框架合作协议',
    category: '框架',
    version: 'v1.3',
    usageCount: 31,
    owner: '战略投资部',
    updatedAt: day(-15),
    status: 'draft'
  }
];

export const demoClauses: Clause[] = [
  {
    id: 'CL01',
    title: '违约责任',
    category: '通用',
    riskLevel: 'high',
    text: '一方违约应按合同总价的 20% 支付违约金，并赔偿由此造成的全部损失。'
  },
  {
    id: 'CL02',
    title: '争议解决',
    category: '通用',
    riskLevel: 'medium',
    text: '因本合同产生的争议，双方应协商解决；协商不成的，提交签约地有管辖权的人民法院。'
  },
  {
    id: 'CL03',
    title: '付款条件',
    category: '财务',
    riskLevel: 'medium',
    text: '付款以验收合格且收到合规增值税专用发票为前提，账期不超过 60 日。'
  },
  {
    id: 'CL04',
    title: '质保条款',
    category: '履约',
    riskLevel: 'low',
    text: '质保期自最终验收合格之日起算，质保期内免费维修更换。'
  },
  {
    id: 'CL05',
    title: '单方解除权',
    category: '通用',
    riskLevel: 'high',
    text: '相对方有权单方解除合同的约定，须经集团法务部专项审批后方可保留。'
  }
];

export const demoSeals: Seal[] = [
  {
    id: 'SL01',
    name: '合同专用章（01）',
    type: '合同专用章',
    keeper: '行政部 王敏',
    status: 'active',
    usageCount: 328
  },
  {
    id: 'SL02',
    name: '合同专用章（02）',
    type: '合同专用章',
    keeper: '建设板块 李芳',
    status: 'active',
    usageCount: 176
  },
  { id: 'SL03', name: '集团公章', type: '公章', keeper: '集团办公室', status: 'active', usageCount: 92 },
  { id: 'SL04', name: '旧版合同章（已停用）', type: '合同专用章', keeper: '行政部', status: 'sealed', usageCount: 64 }
];

export function demoQualifications(partyId?: string): Qualification[] {
  const all: Qualification[] = [
    {
      id: 'QF01',
      partyId: 'P01',
      name: '建筑工程施工总承包特级资质',
      no: 'D1-****-0128',
      expireDate: day(420),
      status: 'valid'
    },
    {
      id: 'QF02',
      partyId: 'P02',
      name: '软件企业认定证书',
      no: 'R-****-3391',
      expireDate: day(18),
      status: 'expiring'
    },
    {
      id: 'QF03',
      partyId: 'P07',
      name: '环保工程专项资质',
      no: 'E-****-2204',
      expireDate: day(-30),
      status: 'expired'
    },
    { id: 'QF04', partyId: 'P09', name: '医疗器械经营许可证', no: 'Y-****-7782', expireDate: day(360), status: 'valid' }
  ];
  return partyId ? all.filter(q => q.partyId === partyId) : all;
}

export function demoCreditRecords(partyId?: string): CreditRecord[] {
  const all: CreditRecord[] = [
    { id: 'CR01', partyId: 'P02', from: 'A', to: 'AA', date: day(-180), reason: '连续两年履约评价优秀' },
    { id: 'CR02', partyId: 'P07', from: 'B', to: 'C', date: day(-60), reason: '两起履约纠纷，降级并列入关注名单' },
    { id: 'CR03', partyId: 'P01', from: 'AA', to: 'AAA', date: day(-300), reason: '资质升级，无不良记录' }
  ];
  return partyId ? all.filter(r => r.partyId === partyId) : all;
}

export const demoWarningRules: WarningRule[] = [
  {
    id: 'WR01',
    name: '合同临期预警',
    trigger: '每日 09:00',
    condition: '到期日在 30 天内且未终态',
    action: '标记临期并推送负责人',
    enabled: true
  },
  {
    id: 'WR02',
    name: '履约逾期预警',
    trigger: '每日 09:00',
    condition: '到期日已过且状态未终结',
    action: '标记逾期并升级至部门负责人',
    enabled: true
  },
  {
    id: 'WR03',
    name: '金额红线校验',
    trigger: '提交审批时',
    condition: '金额 ≥ 5000 万',
    action: '强制走集团范本与法务复核',
    enabled: true
  },
  {
    id: 'WR04',
    name: '黑名单相对方拦截',
    trigger: '新建/提交时',
    condition: '相对方在集团黑名单',
    action: '阻断提交并提示风控',
    enabled: true
  },
  {
    id: 'WR05',
    name: '高风险合同复核',
    trigger: '风险值变更时',
    condition: 'probability × impact ≥ 16',
    action: '加入风险清单并通知风控',
    enabled: false
  }
];
