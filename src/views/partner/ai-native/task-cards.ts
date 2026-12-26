/**
 * 伙伴域任务卡片（v5 A.14 界面层级第二层 / §3.8 语义登记）。
 * 依赖：./contract（classicComponentOf、PARTNER_PROJECTION_ACTION）、./types。
 * 被依赖：./gateway.ts、PvAiNativeEntry.vue、__tests__/v5-contract.spec.ts。
 * 约束：卡片只做「分组 → 已登记意图 / 已注册 Action / 同源经典路由」的确定性映射，
 *       不承载业务规则、状态机与权限判定；fallback 与经典页同源，任一投影失败均可回退。
 */
import { PARTNER_PROJECTION_ACTION, classicComponentOf } from './contract';
import type { PartnerSemanticRefs } from './types';

export interface PartnerTaskCard {
  taskId: string;
  uiSchemaId: string;
  title: string;
  group: string;
  intentIds: readonly string[];
  fallback: { classicRoute: string; component: string };
  actions: readonly string[];
  semanticRefs: PartnerSemanticRefs;
}

/** 与 PvPartnerSidebar.vue 的 10 个分组一一对应，intentIds 全部取自五批已登记意图。 */
export const PARTNER_TASK_CARDS: readonly PartnerTaskCard[] = [
  {
    taskId: 'PV-T00',
    uiSchemaId: 'partner.taskcard.overview',
    title: '工作台总览',
    group: '总览',
    intentIds: ['admission.pending', 'qualification.expiring', 'risk.high', 'partner.overview', 'amount.year'],
    fallback: { classicRoute: '/partner/dashboard', component: classicComponentOf('/partner/dashboard') },
    actions: [PARTNER_PROJECTION_ACTION],
    semanticRefs: {
      objectType: 'Partner',
      metrics: ['pending', 'expiring', 'highRisk', 'total', 'qualified', 'amount'],
      terms: ['待审核准入', '资质临期与过期', '高风险伙伴', '伙伴总量与结构', '年度合作额']
    }
  },
  {
    taskId: 'PV-T01',
    uiSchemaId: 'partner.taskcard.archive',
    title: '伙伴档案',
    group: '伙伴档案',
    intentIds: ['archive.status', 'contract.overview'],
    fallback: { classicRoute: '/partner/list', component: classicComponentOf('/partner/list') },
    actions: [PARTNER_PROJECTION_ACTION],
    semanticRefs: { objectType: 'Partner', metrics: ['total', 'qualified'], terms: ['档案状态', '合同总览'] }
  },
  {
    taskId: 'PV-T02',
    uiSchemaId: 'partner.taskcard.admission',
    title: '准入与合规',
    group: '准入与合规',
    intentIds: ['admission.scorecard', 'invitation.pending', 'compliance.kyb', 'tier.governance'],
    fallback: { classicRoute: '/partner/admission', component: classicComponentOf('/partner/admission') },
    actions: [PARTNER_PROJECTION_ACTION],
    semanticRefs: {
      objectType: 'PartnerAdmission',
      metrics: ['pending'],
      terms: ['准入评分卡', '邀请管理', '合规 KYB', '分层治理']
    }
  },
  {
    taskId: 'PV-T03',
    uiSchemaId: 'partner.taskcard.governance',
    title: '治理与风险',
    group: '治理与风险',
    intentIds: ['category.tree', 'blacklist.active', 'health.distribution'],
    fallback: { classicRoute: '/partner/blacklist', component: classicComponentOf('/partner/blacklist') },
    actions: [PARTNER_PROJECTION_ACTION],
    semanticRefs: { objectType: 'PartnerRisk', metrics: ['highRisk'], terms: ['分类分级', '风险黑名单', '伙伴健康度'] }
  },
  {
    taskId: 'PV-T04',
    uiSchemaId: 'partner.taskcard.fulfillment',
    title: '采购执行与结算',
    group: '采购执行与结算',
    intentIds: [
      'sourcing.rfq',
      'fulfillment.order',
      'settlement.invoice',
      'scorecard.performance',
      'sample.verification'
    ],
    fallback: { classicRoute: '/partner/sourcing', component: classicComponentOf('/partner/sourcing') },
    actions: [PARTNER_PROJECTION_ACTION],
    semanticRefs: {
      objectType: 'PartnerFulfillment',
      metrics: [],
      terms: ['寻源比价', '订单履约', '发票对账', '绩效记分卡', '样品验证']
    }
  },
  {
    taskId: 'PV-T05',
    uiSchemaId: 'partner.taskcard.channel',
    title: '渠道商务与生态',
    group: '渠道商务与生态',
    intentIds: ['pricebook.policy', 'authorization.dealer', 'quota.limit', 'channel.sellout', 'opportunity.joint'],
    fallback: { classicRoute: '/partner/pricebook', component: classicComponentOf('/partner/pricebook') },
    actions: [PARTNER_PROJECTION_ACTION],
    semanticRefs: {
      objectType: 'PartnerChannel',
      metrics: [],
      terms: ['价格与政策', '经销商授权', '提货配额', '渠道终端动销', '联合商机']
    }
  },
  {
    taskId: 'PV-T06',
    uiSchemaId: 'partner.taskcard.procurement',
    title: '采购门户（招标）',
    group: '采购门户（招标）',
    intentIds: ['procurement.overview', 'procurement.risk'],
    fallback: {
      classicRoute: '/partner/procurement/dashboard',
      component: classicComponentOf('/partner/procurement/dashboard')
    },
    actions: [PARTNER_PROJECTION_ACTION],
    semanticRefs: { objectType: 'ProcurementProject', metrics: [], terms: ['采购总览', '采购风险'] }
  },
  {
    taskId: 'PV-T07',
    uiSchemaId: 'partner.taskcard.service',
    title: '服务赋能与风险合规',
    group: '服务赋能与风险合规',
    intentIds: ['service.ticket', 'training.cert', 'change.manage', 'audit.field', 'exit.succession'],
    fallback: { classicRoute: '/partner/tickets', component: classicComponentOf('/partner/tickets') },
    actions: [PARTNER_PROJECTION_ACTION],
    semanticRefs: {
      objectType: 'PartnerService',
      metrics: [],
      terms: ['服务工单', '培训认证', '变更管理', '现场审核', '退出承接']
    }
  },
  {
    taskId: 'PV-T08',
    uiSchemaId: 'partner.taskcard.analytics',
    title: '分析与平台',
    group: '分析与平台',
    intentIds: ['analytics.360', 'approval.workflow', 'notify.center', 'integration.sync', 'cockpit.business'],
    fallback: { classicRoute: '/partner/analytics', component: classicComponentOf('/partner/analytics') },
    actions: [PARTNER_PROJECTION_ACTION],
    semanticRefs: {
      objectType: 'PartnerAnalytics',
      metrics: [],
      terms: ['伙伴 360 分析', '审批工作流', '通知消息中心', '数据同步集成', '经营驾驶舱']
    }
  },
  {
    taskId: 'PV-T09',
    uiSchemaId: 'partner.taskcard.collaboration',
    title: '业务协同',
    group: '业务协同',
    intentIds: [
      'incentive.ledger',
      'protection.price',
      'channel.stock',
      'marketing.deals',
      'qbr.review',
      'portal.self'
    ],
    fallback: { classicRoute: '/partner/srm', component: classicComponentOf('/partner/srm') },
    actions: [PARTNER_PROJECTION_ACTION],
    semanticRefs: {
      objectType: 'PartnerCollaboration',
      metrics: [],
      terms: ['统一激励台账', '价格保护', '渠道库存与 POS', '联合营销与报备', 'QBR 业务评审', '伙伴门户']
    }
  }
];

/** 按任务卡 ID / uiSchemaId / 标题查找；命中不了返回 undefined，不猜测。 */
export function getPartnerTaskCard(key: string): PartnerTaskCard | undefined {
  const q = key.trim().toLowerCase();
  return PARTNER_TASK_CARDS.find(
    c => c.taskId.toLowerCase() === q || c.uiSchemaId.toLowerCase() === q || c.title === key.trim()
  );
}

/** 当前路由落在哪张任务卡的经典页域内；用于外壳入口高亮与上下文接手。 */
export function getPartnerTaskCardByRoute(route: string): PartnerTaskCard | undefined {
  if (!route.startsWith('/partner/')) return undefined;
  return (
    PARTNER_TASK_CARDS.find(
      c => route === c.fallback.classicRoute || route.startsWith(`${c.fallback.classicRoute}/`)
    ) ?? PARTNER_TASK_CARDS[0]
  );
}
