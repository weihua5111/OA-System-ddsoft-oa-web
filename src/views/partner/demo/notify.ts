// 20261115-chenweihua：通知与消息中心数据层（规格书 §12.2 D 域「通知与消息中心」）。
// 依赖：vue、demo/store（db / pushToast）。被依赖：notifications.vue、cockpit.vue。
// 约束：
//   1) 提醒提前天数（证书/资质/合同/复审）只在本文定义，页面不硬编码；
//   2) 站内信只追加不修改；已读状态只翻转不删除；
//   3) 订阅规则决定「到期提醒」类消息是否生成，页面只读结果；
//   4) 比率（已读率）返回 0–1，页面 ×100。
import { reactive } from 'vue';
import { db, pushToast } from './store';
import { blockSpecializedWrite } from './source';

// ============================================================
// 类型与字典
// ============================================================

/** 消息分类 */
export type MessageCategory = 'system' | 'approval' | 'expiry' | 'risk' | 'performance' | 'biz';

export const messageCategoryLabel: Record<MessageCategory, string> = {
  system: '系统公告',
  approval: '审批提醒',
  expiry: '到期提醒',
  risk: '风险预警',
  performance: '绩效提醒',
  biz: '业务动态'
};

export const messageCategoryTagType: Record<MessageCategory, 'default' | 'info' | 'warning' | 'success' | 'error'> = {
  system: 'default',
  approval: 'info',
  expiry: 'warning',
  risk: 'error',
  performance: 'success',
  biz: 'default'
};

/** 消息级别 */
export type MessageLevel = 'normal' | 'important' | 'urgent';

export const messageLevelLabel: Record<MessageLevel, string> = {
  normal: '普通',
  important: '重要',
  urgent: '紧急'
};

export const messageLevelTagType: Record<MessageLevel, 'default' | 'warning' | 'error'> = {
  normal: 'default',
  important: 'warning',
  urgent: 'error'
};

/** 订阅规则覆盖的到期类型 */
export type SubscriptionScope = 'certificate' | 'qualification' | 'contract' | 'review' | 'all';

export const subscriptionScopeLabel: Record<SubscriptionScope, string> = {
  certificate: '证书到期',
  qualification: '资质到期',
  contract: '合同到期',
  review: '复审到期',
  all: '全部类型'
};

export interface Message {
  id: string;
  category: MessageCategory;
  level: MessageLevel;
  title: string;
  content: string;
  /** 关联伙伴（系统公告可为空） */
  partnerId?: string;
  /** 关联单据 */
  bizNo?: string;
  /** 跳转路由 */
  route?: string;
  createdAt: string;
  read: boolean;
}

export interface SubscriptionRule {
  id: string;
  scope: SubscriptionScope;
  /** 提前天数 */
  aheadDays: number;
  /** 是否启用 */
  enabled: boolean;
  /** 接收人角色（演示只记录） */
  receiver: string;
}

/** 到期提醒项（从既有域聚合，不另造到期数据） */
export interface ExpiryItem {
  id: string;
  kind: ExpiryScopeKind;
  partnerId: string;
  title: string;
  /** 到期日 */
  expireDate: string;
  /** 距到期天数（负数＝已过期） */
  daysLeft: number;
  /** 命中的订阅规则 */
  matchedRule?: SubscriptionRule;
}

export type ExpiryScopeKind = 'certificate' | 'qualification' | 'contract' | 'review';

// ============================================================
// 阈值与种子
// ============================================================

/** 默认提醒提前天数（各类型）；订阅规则可覆盖 */
export const DEFAULT_AHEAD_DAYS: Record<ExpiryScopeKind, number> = {
  certificate: 30,
  qualification: 30,
  contract: 60,
  review: 15
};

/** 到期提醒的订阅规则种子（5 条：覆盖 4 类 + 1 条关闭的对照） */
export const subscriptionSeed: SubscriptionRule[] = [
  { id: 'sub01', scope: 'certificate', aheadDays: 30, enabled: true, receiver: '采购部·周敏' },
  { id: 'sub02', scope: 'qualification', aheadDays: 30, enabled: true, receiver: '采购部·周敏' },
  { id: 'sub03', scope: 'contract', aheadDays: 60, enabled: true, receiver: '法务部·钱律' },
  { id: 'sub04', scope: 'review', aheadDays: 15, enabled: true, receiver: '采购部·周敏' },
  { id: 'sub05', scope: 'certificate', aheadDays: 7, enabled: false, receiver: '采购部·林川' }
];

/** 站内信种子（20 条，覆盖 6 个分类 + 已读/未读 + 紧急级别） */
const MESSAGE_ROWS: [string, MessageCategory, MessageLevel, string, string, string, string, string, string][] = [
  [
    'ms01',
    'system',
    'normal',
    '伙伴模块演示数据已就绪',
    '当前为静态演示层，后端接口对接后整层移除。',
    '',
    '',
    '2026-11-01',
    '2026-11-01'
  ],
  [
    'ms02',
    'approval',
    'important',
    '准入评审待处理：宏远汽配',
    'ADM20261101 已提交，等待采购总监审批（时限 T+3）。',
    'p013',
    '/partner/approvals',
    '2026-11-08',
    '2026-11-08'
  ],
  [
    'ms03',
    'approval',
    'important',
    '询比价待处理：东方宏业防腐涂料',
    'RFQ2026-018 等待采购经理审批（时限 T+5~10）。',
    'p006',
    '/partner/approvals',
    '2026-11-02',
    '2026-11-02'
  ],
  [
    'ms04',
    'approval',
    'urgent',
    '价格保护审批已超时',
    'PP2026-0075 西部天成价保护申请已超过 T+5 时限，自动升级给财务总监。',
    'p010',
    '/partner/approvals',
    '2026-11-05',
    ''
  ],
  [
    'ms05',
    'expiry',
    'important',
    '营业执照即将到期：盛达包装',
    '盛达包装材料有限公司的营业执照将于 15 天后到期，请提醒及时续证。',
    'p019',
    '/partner/qualification',
    '2026-11-10',
    ''
  ],
  [
    'ms06',
    'expiry',
    'urgent',
    '环保资质已过期：盛达包装',
    '环保资质已过期，该伙伴处于灰名单，新订单需人工放行。',
    'p019',
    '/partner/qualification',
    '2026-11-12',
    ''
  ],
  [
    'ms07',
    'expiry',
    'important',
    '年度框架合同即将到期：天工智能',
    'CT2026-0088 年度框架合同将于 60 天内到期，请评估续签。',
    'p015',
    '/partner/contract',
    '2026-11-11',
    ''
  ],
  [
    'ms08',
    'expiry',
    'important',
    '周期性复审临近：华鼎精密',
    '华鼎精密供应商复审将于 15 天内到期，请安排复审。',
    'p001',
    '/partner/compliance',
    '2026-11-09',
    ''
  ],
  [
    'ms09',
    'risk',
    'urgent',
    'KYB 核验未通过：中原失信',
    '该伙伴 KYB 核验未通过且已列入黑名单，禁止发起任何新交易。',
    'p021',
    '/partner/compliance',
    '2026-11-07',
    ''
  ],
  [
    'ms10',
    'risk',
    'important',
    '财务健康度预警：西部天成',
    '资产负债率 90.0%，经营现金流为负，建议改用预付结算。',
    'p010',
    '/partner/admission',
    '2026-11-13',
    ''
  ],
  [
    'ms11',
    'risk',
    'important',
    '集中度预警：供应商口径',
    '华鼎精密在供应商口径占比超过预警线，建议引入备选供应商。',
    'p001',
    '/partner/analytics',
    '2026-11-13',
    ''
  ],
  [
    'ms12',
    'performance',
    'normal',
    'Q3 绩效记分卡待复核',
    '2026-Q3 记分卡已评分完成，等待复核人确认。',
    'p002',
    '/partner/scorecard',
    '2026-11-06',
    '2026-11-07'
  ],
  [
    'ms13',
    'performance',
    'important',
    '绩效不合格需整改：中原失信',
    '本期绩效总分低于合格线，请制定整改计划。',
    'p021',
    '/partner/scorecard',
    '2026-11-04',
    ''
  ],
  [
    'ms14',
    'biz',
    'normal',
    '样品验证待验收',
    '金桥跨境提交的出口木箱样品已待验收 5 天，超过验收时限。',
    'p020',
    '/partner/samples',
    '2026-11-11',
    ''
  ],
  [
    'ms15',
    'biz',
    'normal',
    '新订单已确认',
    'PO2026-0431 晶科新能源模组订单已确认，进入生产。',
    'p012',
    '/partner/orders',
    '2026-11-12',
    '2026-11-12'
  ],
  [
    'ms16',
    'biz',
    'normal',
    '对账单待确认',
    '本月对账单已生成，请供应商在 5 天内完成三单匹配确认。',
    'p003',
    '/partner/reconciliation',
    '2026-11-13',
    ''
  ],
  ['ms17', 'system', 'normal', '演示数据已重置', '伙伴主档已恢复初始种子数据。', '', '', '2026-11-14', '2026-11-14'],
  [
    'ms18',
    'approval',
    'normal',
    '分层调整已通过：华鼎精密',
    'TIER2026-0031 已审批通过，调整为战略供应商。',
    'p001',
    '/partner/tier',
    '2026-11-03',
    '2026-11-03'
  ],
  [
    'ms19',
    'expiry',
    'normal',
    '授权证书即将到期：广联达渠道',
    '渠道授权证书将在 30 天内到期，请关注续签。',
    'p007',
    '/partner/authorization',
    '2026-11-08',
    ''
  ],
  [
    'ms20',
    'biz',
    'important',
    '退出案件待承接方案：云启信息',
    'EX2026-0003 已批准，请登记承接方案与资产回收计划。',
    'p005',
    '/partner/exit',
    '2026-11-03',
    ''
  ]
];

export const ndb = reactive({
  messages: MESSAGE_ROWS.map(([id, category, level, title, content, partnerId, route, createdAt, readAt]) => ({
    id,
    category,
    level,
    title,
    content,
    partnerId: partnerId || undefined,
    route: route || undefined,
    createdAt,
    read: Boolean(readAt)
  })) as Message[],
  subscriptions: subscriptionSeed.map(s => ({ ...s }))
});

export function resetNotify(): void {
  ndb.messages = MESSAGE_ROWS.map(([id, category, level, title, content, partnerId, route, createdAt, readAt]) => ({
    id,
    category,
    level,
    title,
    content,
    partnerId: partnerId || undefined,
    route: route || undefined,
    createdAt,
    read: Boolean(readAt)
  })) as Message[];
  ndb.subscriptions = subscriptionSeed.map(s => ({ ...s }));
}

// ============================================================
// 派生
// ============================================================

/** 距今天数（正数＝还有 N 天到期，负数＝已过期 N 天） */
export function daysLeftOf(date: string): number {
  const now = new Date();
  const target = new Date(`${date}T00:00:00`);
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  // 20261115-chenweihua：剩余天数＝到期日−今天。此前写成 today−target，
  // 与页面「负数＝已过期」的口径相反，导致未来证书被判成「已过期 467 天」。
  return Math.round((target.getTime() - today.getTime()) / 86400000);
}

/** 伙伴简称 */
export function partnerName(id?: string): string {
  if (!id) return '—';
  return db.partners.find(p => p.id === id)?.shortName ?? id;
}

/**
 * 命中的订阅规则：scope 匹配且已启用，且「尚未过期且剩余天数 ≤ 提前天数」。
 * 20261115-chenweihua：已过期项不再命中提醒规则（过期由 expired 指标单独统计），
 * 否则每条过期证件都会重复计入到期提醒。
 */
function matchedRuleOf(kind: ExpiryScopeKind, daysLeft: number): SubscriptionRule | undefined {
  if (daysLeft < 0) return undefined;
  return ndb.subscriptions.find(s => s.enabled && (s.scope === kind || s.scope === 'all') && daysLeft <= s.aheadDays);
}

/**
 * 20261115-chenweihua：到期提醒聚合——从资质/合同/复审三个既有域取到期日，
 * 再按订阅规则判定是否需要提醒。这样提醒口径跟着真实数据走，不会两套数据打架。
 */
export function expiryItems(): ExpiryItem[] {
  const items: ExpiryItem[] = [];
  db.qualifications.forEach(q => {
    const daysLeft = daysLeftOf(q.expireDate);
    items.push({
      id: `ex-q-${q.id}`,
      kind: 'qualification',
      partnerId: q.partnerId,
      title: `资质「${q.qualName}」到期`,
      expireDate: q.expireDate,
      daysLeft,
      matchedRule: matchedRuleOf('qualification', daysLeft)
    });
  });
  db.contracts.forEach(c => {
    const daysLeft = daysLeftOf(c.expireDate);
    items.push({
      id: `ex-c-${c.id}`,
      kind: 'contract',
      partnerId: c.partnerId,
      title: `合同「${c.contractName}」到期`,
      expireDate: c.expireDate,
      daysLeft,
      matchedRule: matchedRuleOf('contract', daysLeft)
    });
  });
  return items.sort((a, b) => a.daysLeft - b.daysLeft);
}

/** 消息列表（未读优先 → 按创建时间倒序） */
export function messagesOf(options?: {
  category?: MessageCategory | null;
  keyword?: string;
  onlyUnread?: boolean;
}): Message[] {
  const kw = options?.keyword?.trim() ?? '';
  return ndb.messages
    .filter(m => (!options?.category || m.category === options.category) && (!options?.onlyUnread || !m.read))
    .filter(m => !kw || `${m.title}${m.content}${partnerName(m.partnerId)}`.includes(kw))
    .slice()
    .sort((a, b) => {
      if (a.read !== b.read) return a.read ? 1 : -1;
      return b.createdAt.localeCompare(a.createdAt);
    });
}

export interface NotifyMetrics {
  total: number;
  unread: number;
  /** 已读率 0–1 */
  readRate: number;
  urgent: number;
  /** 命中订阅规则的到期项数 */
  expiryAlerts: number;
  /** 已过期项数 */
  expired: number;
}

/** 消息中心指标 */
export function notifyMetrics(): NotifyMetrics {
  const total = ndb.messages.length;
  const unread = ndb.messages.filter(m => !m.read).length;
  const expiries = expiryItems();
  return {
    total,
    unread,
    readRate: total ? (total - unread) / total : 1,
    urgent: ndb.messages.filter(m => !m.read && m.level === 'urgent').length,
    expiryAlerts: expiries.filter(e => e.matchedRule).length,
    expired: expiries.filter(e => e.daysLeft < 0).length
  };
}

// ============================================================
// 动作
// ============================================================

/** 标记已读 */
export function markRead(id: string): void {
  // 20261115-mavis：后台态写守卫（审计 F2）——专项接口未接后台前一律拦截
  if (blockSpecializedWrite()) return;
  const m = ndb.messages.find(x => x.id === id);
  if (!m || m.read) return;
  m.read = true;
}

/** 全部标记已读 */
export function markAllRead(): void {
  // 20261115-mavis：后台态写守卫（审计 F2）——专项接口未接后台前一律拦截
  if (blockSpecializedWrite()) return;
  let count = 0;
  ndb.messages.forEach(m => {
    if (!m.read) {
      m.read = true;
      count += 1;
    }
  });
  pushToast('success', `已标记 ${count} 条消息为已读`);
}

/** 切换订阅规则启用状态 */
export function toggleSubscription(id: string): void {
  // 20261115-mavis：后台态写守卫（审计 F2）——专项接口未接后台前一律拦截
  if (blockSpecializedWrite()) return;
  const rule = ndb.subscriptions.find(s => s.id === id);
  if (!rule) return;
  rule.enabled = !rule.enabled;
  pushToast(
    'success',
    rule.enabled
      ? `已开启「${subscriptionScopeLabel[rule.scope]}」提醒`
      : `已关闭「${subscriptionScopeLabel[rule.scope]}」提醒`
  );
}

/** 更新订阅规则的提前天数 */
export function updateAheadDays(input: { id: string; aheadDays: number }): void {
  // 20261115-mavis：后台态写守卫（审计 F2）——专项接口未接后台前一律拦截
  if (blockSpecializedWrite()) return;
  const rule = ndb.subscriptions.find(s => s.id === input.id);
  if (!rule) return;
  rule.aheadDays = input.aheadDays;
  pushToast('success', '提醒提前天数已更新');
}

/** 订阅规则清单（页面只读） */
export function subscriptionList(): SubscriptionRule[] {
  return ndb.subscriptions;
}
