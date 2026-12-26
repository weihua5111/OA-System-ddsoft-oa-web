/**
 * 第 4 批：渠道商务 / 服务赋能 / 分析与平台域语义意图。
 * 依赖：../demo/* 各域 *Metrics()、./types。被依赖：./contract。
 * 约束：指标全部取自对应域既有 *Metrics()，与经典页指标卡同源。
 */
import { analyticsMetrics } from '../demo/analytics';
import { auditMetrics } from '../demo/audit';
import { authorizationMetrics } from '../demo/authorization';
import { changeMetrics } from '../demo/change';
import { channelMetrics } from '../demo/channel';
import { cockpitMetrics } from '../demo/cockpit';
import { exitMetrics } from '../demo/exit';
import { integrationMetrics } from '../demo/integration';
import { notifyMetrics } from '../demo/notify';
import { opportunityMetrics } from '../demo/opportunity';
import { pricebookMetrics } from '../demo/pricebook';
import { quotaMetrics } from '../demo/quota';
import { serviceMetrics } from '../demo/service';
import { trainingMetrics } from '../demo/training';
import { approvalMetrics } from '../demo/workflow';
import { type PartnerIntent, pct, stat } from './types';

export const CHANNEL_INTENTS: readonly PartnerIntent[] = [
  {
    id: 'pricebook.policy',
    label: '价格与政策概况',
    utterance: '价盘有多少 SKU、多少待审批变更',
    keywords: ['价格', '价盘', '政策', 'SKU', '价格变更'],
    caliber: '口径：直接复用 pricebookMetrics()，与价格与政策页指标卡同源。',
    classicRoute: '/partner/pricebook',
    body: () => {
      const m = pricebookMetrics();
      return {
        stats: [
          stat('SKU 总数', m.skuCount, 'skuCount'),
          stat('生效价', m.activeCount, 'activeCount'),
          stat('临期价', m.expiringCount, 'expiringCount'),
          stat('待审批变更', m.pendingChanges, 'pendingChanges'),
          stat('价差异常', m.issueSkuCount, 'issueSkuCount')
        ]
      };
    }
  },
  {
    id: 'authorization.dealer',
    label: '经销商授权概况',
    utterance: '经销商授权有多少临期和待续期',
    keywords: ['授权', '经销商', '续期', '授信'],
    caliber: '口径：直接复用 authorizationMetrics()，与经销商授权页指标卡同源。',
    classicRoute: '/partner/authorization',
    body: () => {
      const m = authorizationMetrics();
      return {
        stats: [
          stat('授权总数', m.total, 'total'),
          stat('生效授权', m.activeCount, 'activeCount'),
          stat('临期授权', m.expiringCount, 'expiringCount'),
          stat('待审续期', m.pendingRenewals, 'pendingRenewals'),
          stat('越权订单', m.violationOrders, 'violationOrders')
        ]
      };
    }
  },
  {
    id: 'quota.limit',
    label: '提货配额概况',
    utterance: '提货配额有没有超额或接近上限',
    keywords: ['配额', '超额', '提货'],
    caliber: '口径：直接复用 quotaMetrics()，与提货配额页指标卡同源。',
    classicRoute: '/partner/quota',
    body: () => {
      const m = quotaMetrics();
      return {
        stats: [
          stat('配额总数', m.total, 'total'),
          stat('已超额', m.overCount, 'overCount'),
          stat('接近上限', m.warnCount, 'warnCount'),
          stat('整体使用率', pct(m.usedRatio), 'usedRatio')
        ]
      };
    }
  },
  {
    id: 'channel.sellout',
    label: '渠道终端动销',
    utterance: '渠道动销和静默门店情况如何',
    keywords: ['动销', '门店', '渠道', '铺货'],
    caliber: '口径：直接复用 channelMetrics()，与渠道终端动销页指标卡同源。',
    classicRoute: '/partner/channel-orders',
    body: () => {
      const m = channelMetrics();
      return {
        stats: [
          stat('本月动销(万)', m.monthSellOut, 'monthSellOut'),
          stat('活跃门店', m.activeStores, 'activeStores'),
          stat('静默门店', m.silentCount, 'silentCount'),
          stat('越铺货订单', m.violationOrders, 'violationOrders'),
          stat('发货超时', m.pendingOverdue, 'pendingOverdue')
        ]
      };
    }
  },
  {
    id: 'opportunity.joint',
    label: '联合商机概况',
    utterance: '联合商机有多少待审批方案',
    keywords: ['商机', '联合方案', '报备', '线索'],
    caliber: '口径：直接复用 opportunityMetrics()，与联合商机页指标卡同源。',
    classicRoute: '/partner/joint-opportunity',
    body: () => {
      const m = opportunityMetrics();
      return {
        stats: [
          stat('商机总数', m.total, 'total'),
          stat('进行中', m.active, 'active'),
          stat('加权管道(万)', m.pipeline, 'pipeline'),
          stat('待审方案', m.pendingSolutions, 'pendingSolutions'),
          stat('赢单率', pct(m.winRate), 'winRate')
        ]
      };
    }
  },
  {
    id: 'service.ticket',
    label: '服务工单概况',
    utterance: '服务工单有哪些响应或解决超时',
    keywords: ['工单', '服务', '响应超时', '解决超时'],
    caliber: '口径：直接复用 serviceMetrics()，与服务工单页超时卡同源。',
    classicRoute: '/partner/tickets',
    body: () => {
      const m = serviceMetrics();
      return {
        stats: [
          stat('待处理', m.open, 'open'),
          stat('处理中', m.processing, 'processing'),
          stat('响应超时', m.responseOverdue, 'responseOverdue'),
          stat('解决超时', m.resolveOverdue, 'resolveOverdue'),
          stat('平均满意度', m.avgSatisfaction, 'avgSatisfaction')
        ]
      };
    }
  },
  {
    id: 'training.cert',
    label: '培训认证概况',
    utterance: '培训计划逾期和合规风险伙伴有多少',
    keywords: ['培训', '认证', '考试', '逾期计划'],
    caliber: '口径：直接复用 trainingMetrics()，与培训认证页逾期卡/合规风险卡同源。',
    classicRoute: '/partner/training',
    body: () => {
      const m = trainingMetrics();
      return {
        stats: [
          stat('计划总数', m.totalPlans, 'totalPlans'),
          stat('逾期计划', m.overduePlans, 'overduePlans'),
          stat('考试通过率', pct(m.examPassRate), 'examPassRate'),
          stat('合规风险伙伴', m.complianceRisk, 'complianceRisk')
        ]
      };
    }
  },
  {
    id: 'change.manage',
    label: '变更管理概况',
    utterance: '变更管理有多少待审批和高风险变更',
    keywords: ['变更', '待审批变更', 'ecn'],
    caliber: '口径：直接复用 changeMetrics()，与变更管理页待审批卡同源。',
    classicRoute: '/partner/change',
    body: () => {
      const m = changeMetrics();
      return {
        stats: [
          stat('变更总数', m.total, 'total'),
          stat('待审批', m.pending, 'pending'),
          stat('高风险待审', m.pendingHigh, 'pendingHigh'),
          stat('待实施', m.toImplement, 'toImplement')
        ]
      };
    }
  },
  {
    id: 'audit.field',
    label: '现场审核概况',
    utterance: '现场审核有多少逾期整改和高危告警',
    keywords: ['现场审核', '整改', '告警', '审核发现'],
    caliber: '口径：直接复用 auditMetrics()，与现场审核页逾期整改卡/高危告警卡同源。',
    classicRoute: '/partner/audit',
    body: () => {
      const m = auditMetrics();
      return {
        stats: [
          stat('审核总数', m.totalAudits, 'totalAudits'),
          stat('逾期整改', m.overdueFindings, 'overdueFindings'),
          stat('高危告警', m.highOpenAlerts, 'highOpenAlerts'),
          stat('KYB 风险', m.kybRisk, 'kybRisk')
        ]
      };
    }
  },
  {
    id: 'exit.succession',
    label: '退出承接概况',
    utterance: '退出承接有多少执行中和受阻案例',
    keywords: ['退出', '承接', '受阻'],
    caliber: '口径：直接复用 exitMetrics()，与退出承接页执行中卡/受阻卡同源。',
    classicRoute: '/partner/exit',
    body: () => {
      const m = exitMetrics();
      return {
        stats: [
          stat('案例总数', m.total, 'total'),
          stat('执行中', m.executing, 'executing'),
          stat('清单受阻', m.blockedCases, 'blockedCases'),
          stat('已完成', m.completed, 'completed'),
          stat('未结清回收(万)', m.recoveryOpenAmount, 'recoveryOpenAmount')
        ]
      };
    }
  },
  {
    id: 'analytics.360',
    label: '伙伴 360 分析',
    utterance: '伙伴 360 的集中度和毛利率情况',
    keywords: ['360', '集中度', '毛利率', '关系强度'],
    caliber: '口径：直接复用 analyticsMetrics()，与伙伴 360 分析页集中度卡同源。',
    classicRoute: '/partner/analytics',
    body: () => {
      const m = analyticsMetrics();
      return {
        stats: [
          stat('分析伙伴数', m.partnerCount, 'partnerCount'),
          stat('综合毛利率', pct(m.grossMargin), 'grossMargin'),
          stat('集中度预警', m.concentrationAlerts, 'concentrationAlerts'),
          stat('平均关系强度', m.avgStrength, 'avgStrength')
        ]
      };
    }
  },
  {
    id: 'approval.workflow',
    label: '审批工作流概况',
    utterance: '审批工作流有多少待办和超时',
    keywords: ['审批', '待办审批', '超时审批'],
    caliber: '口径：直接复用 approvalMetrics()，与审批工作流页待办/超时卡同源。',
    classicRoute: '/partner/approvals',
    body: () => {
      const m = approvalMetrics();
      return {
        stats: [
          stat('待办审批', m.open, 'open'),
          stat('超时', m.overdue, 'overdue'),
          stat('临期', m.dueSoon, 'dueSoon'),
          stat('按时办结率', pct(m.onTimeRate), 'onTimeRate')
        ]
      };
    }
  },
  {
    id: 'notify.center',
    label: '通知消息概况',
    utterance: '消息中心有多少未读和到期提醒',
    keywords: ['消息', '通知', '未读', '到期提醒'],
    caliber: '口径：直接复用 notifyMetrics()，与通知消息中心未读卡同源。',
    classicRoute: '/partner/notifications',
    body: () => {
      const m = notifyMetrics();
      return {
        stats: [
          stat('消息总数', m.total, 'total'),
          stat('未读', m.unread, 'unread'),
          stat('紧急未读', m.urgent, 'urgent'),
          stat('到期提醒', m.expiryAlerts, 'expiryAlerts')
        ]
      };
    }
  },
  {
    id: 'integration.sync',
    label: '数据同步集成',
    utterance: '数据同步接口有哪些断开或降级',
    keywords: ['集成', '同步', '接口', '降级'],
    caliber: '口径：直接复用 integrationMetrics()，与数据同步集成页状态卡同源。',
    classicRoute: '/partner/integration',
    body: () => {
      const m = integrationMetrics();
      return {
        stats: [
          stat('接口总数', m.total, 'total'),
          stat('已连接', m.connected, 'connected'),
          stat('降级', m.degraded, 'degraded'),
          stat('断开', m.disconnected, 'disconnected'),
          stat('映射问题', m.mappingIssues, 'mappingIssues')
        ]
      };
    }
  },
  {
    id: 'cockpit.business',
    label: '经营驾驶舱',
    utterance: '经营驾驶舱的采购额和告警情况',
    keywords: ['经营驾驶舱', '采购额', '目标达成'],
    caliber: '口径：直接复用 cockpitMetrics()，与经营驾驶舱页指标同源。',
    classicRoute: '/partner/cockpit',
    body: () => {
      const m = cockpitMetrics();
      return {
        stats: [
          stat('采购额(万)', m.purchaseAmount, 'purchaseAmount'),
          stat('待办审批', m.openApprovals, 'openApprovals'),
          stat('关键告警', m.criticalAlerts, 'criticalAlerts'),
          stat('目标达成率', pct(m.goalAchievementRate), 'goalAchievementRate')
        ]
      };
    }
  }
];
