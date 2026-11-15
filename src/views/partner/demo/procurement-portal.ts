// 20261115-mavis：对外采购网站与角色工作台的只读投影层。
// 依赖：demo/procurement(pdb/字典)、demo/identity(idb/权限)、demo/procurement-metrics(指标)。
// 被依赖：/procurement/** 对外页面与四类角色工作台。
// 约束：① 本层只做「按角色裁剪的只读投影」，不改任何状态；状态推进一律走 demo/procurement 的动作函数；
//       ② 外部身份不得拿到内部字段（预算/限价/其他投标人报价/专家身份/废标原因），裁剪逻辑只写在这一处；
//       ③ 既有伙伴门户已覆盖的能力（目录询价、订单、对账、返利、资质、培训、通知）一律跳转，不在这里重做。
import {
  awardOf,
  bidsOf,
  depositOf,
  evaluationOf,
  lotOf,
  noticeTypeLabel,
  noticesOf,
  pdb,
  projectOf
} from './procurement';
import type { NoticeType, ProjectCategory, TenderNotice, TenderProject } from './procurement';
import { idb } from './identity';
import type { PendingTodo, PortalRole } from './identity';

// ============================================================
// 对外：公告与公示
// ============================================================

/** 评标办法中文名 */
export function evaluationMethodLabel(method: string): string {
  if (method === 'comprehensive') return '综合评分法';
  if (method === 'evaluated_lowest') return '经评审的最低投标价法';
  return '最低价法';
}

export interface PublicNoticeFilter {
  keyword?: string;
  category?: ProjectCategory | '';
  type?: NoticeType | '';
  /** 多类型并集筛选（首页「招标中标公告」tab = candidate + result） */
  types?: NoticeType[];
  /** 只看结果公示 */
  resultOnly?: boolean;
  limit?: number;
}

/** 对外公告：只暴露公开范围内的信息，不含预算/限价等内部字段 */
export interface PublicNotice {
  id: string;
  type: NoticeType;
  typeName: string;
  title: string;
  body: string;
  publishAt: string;
  publicityUntil?: string;
  /** 报名截止（有标段取标段口径，无标段取公告自带口径；结果类公告无此字段） */
  registerDeadline?: string;
  projectName: string;
  projectCode: string;
  category: ProjectCategory;
  categoryName: string;
  lotTitle: string;
  attachments: { name: string; size: string }[];
  relatedNoticeId?: string;
}

export function publicNotices(filter?: PublicNoticeFilter): PublicNotice[] {
  const f = filter ?? {};
  const keyword = (f.keyword ?? '').trim();
  const list = pdb.notices
    .filter(n => n.status === 'published')
    .filter(n => (f.resultOnly ? n.type === 'candidate' || n.type === 'result' : true))
    .filter(n => (f.type ? n.type === f.type : true))
    .filter(n => (f.types && f.types.length ? f.types.includes(n.type) : true))
    .filter(n => {
      if (!keyword) return true;
      const project = projectOf(n.projectId);
      const haystack = `${n.title}${n.body}${project ? project.name : ''}`;
      return haystack.includes(keyword);
    })
    .filter(n => {
      if (!f.category) return true;
      const project = projectOf(n.projectId);
      return project ? project.category === f.category : false;
    })
    .map(toPublicNotice)
    .sort((a, b) => b.publishAt.localeCompare(a.publishAt));
  return f.limit ? list.slice(0, f.limit) : list;
}

function toPublicNotice(n: TenderNotice): PublicNotice {
  const project = projectOf(n.projectId);
  const lot = n.lotId ? lotOf(n.lotId) : undefined;
  return {
    id: n.id,
    type: n.type,
    typeName: noticeTypeLabel[n.type],
    title: n.title,
    body: n.body,
    publishAt: n.publishAt,
    publicityUntil: n.publicityUntil,
    registerDeadline: lot ? lot.registerDeadline : n.registerDeadline,
    projectName: project ? project.name : '',
    projectCode: project ? project.code : '',
    category: project ? project.category : 'goods_operating',
    categoryName: project ? projectCategoryName(project.category) : '',
    lotTitle: lot ? lot.title : '',
    attachments: n.attachments,
    relatedNoticeId: n.relatedNoticeId
  };
}

function projectCategoryName(category: ProjectCategory): string {
  const map: Record<ProjectCategory, string> = {
    goods_operating: '经营货物',
    service_operating: '经营服务',
    goods_engineering: '工程货物',
    service_engineering: '工程服务',
    construction_engineering: '工程施工'
  };
  return map[category];
}

export function publicNoticeDetail(id: string): PublicNotice | undefined {
  const notice = pdb.notices.find(n => n.id === id);
  if (!notice) return undefined;
  return toPublicNotice(notice);
}

/** 结果公示：含公示期与候选人（外部只看到公示内容，不含废标原因等内部信息） */
export interface PublicResult {
  awardId: string;
  lotId: string;
  projectName: string;
  lotTitle: string;
  candidateName: string;
  awardAmount: number;
  publicityStart?: string;
  publicityEnd?: string;
  status: string;
  daysLeft: number;
  objectionCount: number;
}

export function publicResults(): PublicResult[] {
  return pdb.awards.map(a => {
    const project = projectOf(a.projectId);
    const lot = lotOf(a.lotId);
    const left = a.publicityEnd ? Math.ceil((new Date(a.publicityEnd).getTime() - Date.now()) / 86400000) : 0;
    return {
      awardId: a.id,
      lotId: a.lotId,
      projectName: project ? project.name : '',
      lotTitle: lot ? lot.title : '',
      candidateName: a.supplierName,
      awardAmount: a.awardAmount,
      publicityStart: a.publicityStart,
      publicityEnd: a.publicityEnd,
      status: a.status,
      daysLeft: Math.max(0, left),
      objectionCount: a.objections.length
    };
  });
}

// ============================================================
// 供应商视角
// ============================================================

export interface SupplierRegistrationView {
  registrationId: string;
  lotId: string;
  projectName: string;
  lotTitle: string;
  status: string;
  appliedAt: string;
  channel: string;
  /** 资格不通过时可见的理由（仅与自己相关） */
  rejectReason?: string;
  depositStatus: string;
  depositAmount: number;
  depositCapRatio: number;
}

export function supplierRegistrations(supplierId: string): SupplierRegistrationView[] {
  return pdb.registrations
    .filter(r => r.supplierId === supplierId)
    .map(r => {
      const project = projectOf(r.projectId);
      const lot = lotOf(r.lotId);
      const dep = depositOf(r.id);
      return {
        registrationId: r.id,
        lotId: r.lotId,
        projectName: project ? project.name : '',
        lotTitle: lot ? lot.title : '',
        status: r.status,
        appliedAt: r.appliedAt,
        channel: r.channel === 'invited' ? '定向邀请' : '公开报名',
        rejectReason: r.rejectReason,
        depositStatus: dep ? dep.status : 'unpaid',
        depositAmount: dep ? dep.amount : 0,
        depositCapRatio: dep ? dep.capRatio : 0
      };
    });
}

export interface SupplierBidView {
  bidId: string;
  lotId: string;
  projectName: string;
  lotTitle: string;
  status: string;
  version: number;
  techFile: string;
  bizFile: string;
  submittedAt?: string;
  quoteAmount: number;
  clarifications: { round: number; question: string; answer?: string; at: string; deadline?: string }[];
  /** 废标原因只对本人可见 */
  rejectReason?: string;
}

export function supplierBids(supplierId: string): SupplierBidView[] {
  return pdb.bids
    .filter(b => b.supplierId === supplierId)
    .map(b => {
      const project = projectOf(b.projectId);
      const lot = lotOf(b.lotId);
      return {
        bidId: b.id,
        lotId: b.lotId,
        projectName: project ? project.name : '',
        lotTitle: lot ? lot.title : '',
        status: b.status,
        version: b.version,
        techFile: b.techFile,
        bizFile: b.bizFile,
        submittedAt: b.submittedAt,
        quoteAmount: b.quoteAmount,
        clarifications: b.clarifications,
        rejectReason: b.rejectReason
      };
    });
}

export function supplierDeposits(supplierId: string): SupplierDepositView[] {
  const regIds = pdb.registrations.filter(r => r.supplierId === supplierId).map(r => r.id);
  return pdb.deposits
    .filter(d => regIds.includes(d.registrationId))
    .map(d => {
      const reg = pdb.registrations.find(r => r.id === d.registrationId);
      const project = reg ? projectOf(reg.projectId) : undefined;
      return {
        depositId: d.id,
        registrationId: d.registrationId,
        lotId: reg ? reg.lotId : '',
        projectName: project ? project.name : '',
        method: d.method,
        amount: d.amount,
        capRatio: d.capRatio,
        status: d.status,
        paidAt: d.paidAt,
        refundDueAt: d.refundDueAt,
        refundedAt: d.refundedAt,
        interest: d.interest
      };
    });
}

export interface SupplierDepositView {
  depositId: string;
  registrationId: string;
  lotId: string;
  projectName: string;
  method: string;
  amount: number;
  capRatio: number;
  status: string;
  paidAt?: string;
  refundDueAt?: string;
  refundedAt?: string;
  interest: number;
}

/** 供应商待办：报名 / 保证金 / 投标 / 澄清 */
export function supplierTodos(supplierId: string): PendingTodo[] {
  return idb.todos.filter(t => t.role === 'supplier' && t.partyId === supplierId);
}

/** 供应商可参与的标段（按品类准入 + 未被拉黑过滤） */
export interface OpenLotView {
  lotId: string;
  projectId: string;
  projectName: string;
  lotNo: string;
  lotTitle: string;
  category: ProjectCategory;
  categoryName: string;
  registerDeadline: string;
  bidDeadline: string;
  /** 仅公开信息：最高限价不外露，只给「预算区间」提示 */
  budgetHint: string;
  registered: boolean;
  eligible: boolean;
  ineligibleReason?: string;
}

export function openLotsFor(supplierId: string): OpenLotView[] {
  const supplier = pdb.suppliers.find(s => s.id === supplierId);
  return pdb.lots.map(lot => {
    const project = projectOf(lot.projectId);
    const registered = pdb.registrations.some(r => r.lotId === lot.id && r.supplierId === supplierId);
    const eligible = supplier
      ? !supplier.blacklisted && supplier.categories.includes(project?.category ?? 'goods_operating')
      : false;
    let reason: string | undefined;
    if (supplier?.blacklisted) {
      reason = '该供应商在风险黑名单内';
    } else if (!eligible) {
      reason = '不覆盖该项目的品类准入范围';
    }
    return {
      lotId: lot.id,
      projectId: lot.projectId,
      projectName: project ? project.name : '',
      lotNo: lot.lotNo,
      lotTitle: lot.title,
      category: project ? project.category : 'goods_operating',
      categoryName: project ? projectCategoryName(project.category) : '',
      registerDeadline: lot.registerDeadline,
      bidDeadline: lot.bidDeadline,
      budgetHint: budgetHintOf(lot.budget),
      registered,
      eligible,
      ineligibleReason: reason
    };
  });
}

function budgetHintOf(budget: number): string {
  if (budget >= 1000) return '1000 万元以上';
  if (budget >= 300) return '300–1000 万元';
  if (budget >= 100) return '100–300 万元';
  return '100 万元以下';
}

// ============================================================
// 专家 / 评委视角
// ============================================================

export interface ExpertAssignment {
  evaluationId: string;
  projectName: string;
  lotTitle: string;
  method: string;
  role: string;
  status: string;
  scored: number;
  totalBids: number;
  report: string;
  deviations: number;
  /** 回避提示：命中关联的供应商不展示具体信息，只提示需回避 */
  avoidHint: string;
}

export function expertAssignments(expertId: string): ExpertAssignment[] {
  return pdb.evaluations
    .filter(e => e.committee.some(c => c.expertId === expertId))
    .map(e => {
      const project = projectOf(e.projectId);
      const lot = lotOf(e.lotId);
      const member = e.committee.find(c => c.expertId === expertId);
      const scored = e.scores.filter(s => s.expertId === expertId).length;
      const totalBids = bidsOf(e.lotId).length;
      const deviations = e.deviations.filter(d => d.expertId === expertId).length;
      return {
        evaluationId: e.id,
        projectName: project ? project.name : '',
        lotTitle: lot ? lot.title : '',
        method: evaluationMethodLabel(e.method),
        role: member && member.role === 'chair' ? '主任委员' : '评委',
        status: e.status,
        scored,
        totalBids,
        report: e.report ?? '',
        deviations,
        avoidHint: member && member.avoided ? '该标段存在与投标人关联，需回避' : ''
      };
    });
}

export function expertTodos(expertId: string): PendingTodo[] {
  return idb.todos.filter(t => (t.role === 'expert' || t.role === 'judge') && t.partyId === expertId);
}

// ============================================================
// 渠道商 / 生态伙伴视角（做全：授权、库存、POS、报备、联合、分润）
// ============================================================

export interface DealerWorkspaceView {
  partnerId: string;
  partnerName: string;
  grade: string;
  /** 授权状态 */
  authStatus: string;
  authNo: string;
  /** 库存上报 */
  stockReportCount: number;
  lastStockAt: string;
  /** POS 提报 */
  posImportCount: number;
  /** 促销/联合营销申请 */
  campaignCount: number;
  /** 返利与对账（既有门户能力，这里只给入口与摘要） */
  rebatePending: number;
  statementCount: number;
  /** 待办 */
  todos: PendingTodo[];
}

export function dealerWorkspace(partnerId: string): DealerWorkspaceView | undefined {
  const partner = pdb.suppliers.find(s => s.id === partnerId);
  if (!partner) return undefined;
  const auth = pdb.authorizations?.find(a => a.partnerId === partnerId);
  const stock = pdb.stockReports?.filter(s => s.partnerId === partnerId) ?? [];
  const pos = pdb.posImports?.filter(p => p.partnerId === partnerId) ?? [];
  const campaigns = pdb.campaigns?.filter(c => c.partnerId === partnerId) ?? [];
  const rebates = pdb.rebateSettlements?.filter(r => r.partnerId === partnerId) ?? [];
  const statements = pdb.reconciliations?.filter(r => r.partnerId === partnerId) ?? [];
  return {
    partnerId,
    partnerName: partner.name,
    grade: partner.grade,
    authStatus: auth ? auth.status : '未申请',
    authNo: auth ? auth.no : '',
    stockReportCount: stock.length,
    lastStockAt: stock.length ? stock[0].reportDate : '',
    posImportCount: pos.length,
    campaignCount: campaigns.length,
    rebatePending: rebates.filter(r => r.status === 'pending').length,
    statementCount: statements.length,
    todos: idb.todos.filter(t => t.role === 'dealer' && t.partyId === partnerId)
  };
}

export interface PartnerWorkspaceView {
  partnerId: string;
  partnerName: string;
  grade: string;
  /** 商机报备 */
  dealCount: number;
  lastDealAt: string;
  /** 联合营销 */
  campaignCount: number;
  /** 分润进度 */
  commissionCount: number;
  commissionPending: number;
  /** 工单与培训 */
  ticketOpen: number;
  trainingDone: number;
  todos: PendingTodo[];
}

export function partnerWorkspace(partnerId: string): PartnerWorkspaceView | undefined {
  const partner = pdb.suppliers.find(s => s.id === partnerId);
  if (!partner) return undefined;
  const deals = pdb.dealRegs?.filter(d => d.partnerId === partnerId) ?? [];
  const campaigns = pdb.campaigns?.filter(c => c.partnerId === partnerId) ?? [];
  const commissions = pdb.commissions?.filter(c => c.partnerId === partnerId) ?? [];
  const tickets = pdb.tickets?.filter(t => t.partnerId === partnerId) ?? [];
  const trainings = pdb.trainings?.filter(t => t.partnerId === partnerId) ?? [];
  return {
    partnerId,
    partnerName: partner.name,
    grade: partner.grade,
    dealCount: deals.length,
    lastDealAt: deals.length ? deals[0].createdAt : '',
    campaignCount: campaigns.length,
    commissionCount: commissions.length,
    commissionPending: commissions.filter(c => c.status === 'pending').length,
    ticketOpen: tickets.filter(t => t.status !== 'closed').length,
    trainingDone: trainings.filter(t => t.status === 'completed').length,
    todos: idb.todos.filter(t => t.role === 'partner' && t.partyId === partnerId)
  };
}

// ============================================================
// 角色可见性工具（页面用它决定显示哪些面板）
// ============================================================

/** 角色对应的工作台分区 */
export function workspaceMenus(role: PortalRole): { key: string; label: string; link: string }[] {
  if (role === 'supplier') {
    return [
      { key: 'todo', label: '我的待办', link: '/procurement/workbench/bid' },
      { key: 'bid', label: '我的投标', link: '/procurement/workbench/bid' },
      { key: 'deposit', label: '保证金', link: '/procurement/workbench/bid' },
      { key: 'catalog', label: '目录与订单', link: '/partner/partner-portal' }
    ];
  }
  if (role === 'dealer') {
    return [
      { key: 'todo', label: '我的待办', link: '/procurement/workbench/dealer' },
      { key: 'auth', label: '授权与库存', link: '/procurement/workbench/dealer' },
      { key: 'pos', label: 'POS 与促销', link: '/procurement/workbench/dealer' },
      { key: 'rebate', label: '返利与对账', link: '/partner/partner-portal' }
    ];
  }
  if (role === 'partner') {
    return [
      { key: 'todo', label: '我的待办', link: '/procurement/workbench/partner' },
      { key: 'deal', label: '商机报备', link: '/procurement/workbench/partner' },
      { key: 'campaign', label: '联合营销', link: '/procurement/workbench/partner' },
      { key: 'commission', label: '分润进度', link: '/procurement/workbench/partner' }
    ];
  }
  if (role === 'expert' || role === 'judge') {
    return [
      { key: 'todo', label: '我的待办', link: '/procurement/workbench/expert' },
      { key: 'assignment', label: '评审任务', link: '/procurement/workbench/expert' },
      { key: 'score', label: '打分与报告', link: '/procurement/workbench/expert' },
      { key: 'avoid', label: '回避声明', link: '/procurement/workbench/expert' }
    ];
  }
  return [];
}

/** 项目下标段的可投信息（供公告详情页展示） */
export function lotPublicInfo(lotId: string):
  | {
      lotNo: string;
      title: string;
      itemCount: number;
      registerDeadline: string;
      bidDeadline: string;
      budgetHint: string;
    }
  | undefined {
  const lot = lotOf(lotId);
  if (!lot) return undefined;
  return {
    lotNo: lot.lotNo,
    title: lot.title,
    itemCount: lot.itemCount,
    registerDeadline: lot.registerDeadline,
    bidDeadline: lot.bidDeadline,
    budgetHint: budgetHintOf(lot.budget)
  };
}

/** 公告所属项目的公开信息 */
export function projectPublicInfo(projectId: string): { code: string; name: string; categoryName: string } | undefined {
  const project: TenderProject | undefined = projectOf(projectId);
  if (!project) return undefined;
  return {
    code: project.code,
    name: project.name,
    categoryName: projectCategoryName(project.category)
  };
}

/** 项目下的全部公告（含变更与澄清），供详情页时间线使用 */
export function projectNoticeTimeline(projectId: string): PublicNotice[] {
  return noticesOf(projectId)
    .filter(n => n.status === 'published')
    .map(toPublicNotice)
    .sort((a, b) => b.publishAt.localeCompare(a.publishAt));
}

/** 标段评审概览（专家侧可见的最小集：不含其他投标人名单） */
export interface EvalOverview {
  evaluationId: string;
  bidCount: number;
  method: string;
  weightsLabel: string;
  scoredCount: number;
  myScores: { bidLabel: string; total: number }[];
  report: string;
}

export function evaluationOverview(evaluationId: string, expertId?: string): EvalOverview | undefined {
  const evaluation = evaluationOf(evaluationId);
  if (!evaluation) return undefined;
  const lotBids = bidsOf(evaluation.lotId);
  const weights = evaluation.weights;
  const weightsLabel = `价格 ${(weights.price * 100).toFixed(0)}% / 技术 ${(weights.tech * 100).toFixed(0)}% / 商务 ${(
    weights.commercial * 100
  ).toFixed(0)}% / 交期 ${(weights.delivery * 100).toFixed(0)}%`;
  const myScores = evaluation.scores
    .filter(s => !expertId || s.expertId === expertId)
    .map(s => {
      const bid = lotBids.find(b => b.id === s.bidId);
      return { bidLabel: bid ? `投标人 ${bid.id.slice(-3)}` : s.bidId, total: s.total };
    });
  return {
    evaluationId,
    bidCount: lotBids.length,
    method: evaluationMethodLabel(evaluation.method),
    weightsLabel,
    scoredCount: evaluation.scores.length,
    myScores,
    report: evaluation.report ?? ''
  };
}

/** 专家打分用的匿名投标人选项：不暴露供应商名称，只给编号尾号 */
export function expertBidOptions(evaluationId: string): { label: string; value: string }[] {
  const evaluation = evaluationOf(evaluationId);
  if (!evaluation) return [];
  return bidsOf(evaluation.lotId).map(bid => ({ label: `投标人 ${bid.id.slice(-3)}`, value: bid.id }));
}

/** 定标结果（外部只给中标人、金额与公示期） */
export function awardPublicInfo(lotId: string):
  | {
      supplierName: string;
      awardAmount: number;
      publicityEnd?: string;
      status: string;
    }
  | undefined {
  const award = awardOf(lotId);
  if (!award) return undefined;
  return {
    supplierName: award.supplierName,
    awardAmount: award.awardAmount,
    publicityEnd: award.publicityEnd,
    status: award.status
  };
}
