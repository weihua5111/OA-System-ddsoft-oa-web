/**
 * 第 5 批：采购门户（招标）与业务协同域语义意图。
 * 依赖：../demo/procurement-metrics、../demo/portal、../demo/incentive、../demo/governance、./types。
 * 被依赖：./contract。约束：指标全部取自对应域既有 *Metrics()/数据层，与经典页同源。
 */
import { idb } from '../demo/incentive';
import { portalMetrics, ptdb } from '../demo/portal';
import { overviewMetrics, riskMetrics } from '../demo/procurement-metrics';
import { gdb } from '../demo/governance';
import { type PartnerIntent, pct, stat } from './types';

export const PORTAL_INTENTS: readonly PartnerIntent[] = [
  {
    id: 'procurement.overview',
    label: '招标采购总览',
    utterance: '招标项目有多少在招和定标',
    keywords: ['招标', '在招', '定标', '采购总览'],
    caliber: '口径：直接复用 overviewMetrics()，与采购总览页指标同源。',
    classicRoute: '/partner/procurement/dashboard',
    body: () => {
      const m = overviewMetrics();
      return {
        stats: [
          stat('在线项目', m.onlineCount, 'onlineCount'),
          stat('定标项目', m.dealCount, 'dealCount'),
          stat('报名供应商', m.supplierCount, 'supplierCount'),
          stat('专家数', m.expertCount, 'expertCount')
        ]
      };
    }
  },
  {
    id: 'procurement.risk',
    label: '采购风险监控',
    utterance: '采购流程有哪些回避冲突和阻断动作',
    keywords: ['采购风险', '回避', '阻断', '异议'],
    caliber: '口径：直接复用 riskMetrics()，与采购驾驶舱风险面板同源。',
    classicRoute: '/partner/procurement/cockpit',
    body: () => {
      const m = riskMetrics();
      return {
        stats: [
          stat('回避命中', m.conflictHits, 'conflictHits'),
          stat('回避率', pct(m.conflictRate), 'conflictRate'),
          stat('评分偏离', m.deviationCount, 'deviationCount'),
          stat('阻断动作', m.blockedActions, 'blockedActions'),
          stat('异议数', m.objectionCount, 'objectionCount')
        ]
      };
    }
  },
  {
    id: 'incentive.ledger',
    label: '统一激励台账',
    utterance: '激励计提有多少待确认和已支付',
    keywords: ['激励', '计提', '返利', '台账'],
    caliber: '口径：按计提台账 payoutStatus 分组计数，与统一激励台账页口径一致。',
    classicRoute: '/partner/incentive',
    body: () => ({
      stats: [
        stat('计提记录', idb.accruals.length, 'total'),
        stat('待确认', idb.accruals.filter(a => a.payoutStatus === 'accrued').length, 'accrued'),
        stat('已确认', idb.accruals.filter(a => a.payoutStatus === 'confirmed').length, 'confirmed'),
        stat('已支付', idb.accruals.filter(a => a.payoutStatus === 'paid').length, 'paid')
      ]
    })
  },
  {
    id: 'protection.price',
    label: '价格保护申请',
    utterance: '价格保护有多少待处理申请',
    keywords: ['价保', '价格保护', '保价'],
    caliber: '口径：按价格保护表状态分组计数，与价格保护页同源。',
    classicRoute: '/partner/price-protection',
    body: () => ({
      stats: [
        stat('申请总数', idb.protections.length, 'total'),
        stat('待处理', idb.protections.filter(p => p.status === 'submitted').length, 'submitted'),
        stat(
          '差额合计(万)',
          idb.protections.reduce((s, p) => s + p.diffAmount, 0),
          'diffAmount'
        )
      ]
    })
  },
  {
    id: 'channel.stock',
    label: '渠道库存与 POS',
    utterance: '渠道库存和 POS 导入情况如何',
    keywords: ['库存', 'POS', '库龄', '铺货'],
    caliber: '口径：库存快照与 POS 导入记录按状态统计，与渠道库存与 POS 页同源。',
    classicRoute: '/partner/channel-stock',
    body: () => ({
      stats: [
        stat('库存快照', idb.stocks.length, 'stocks'),
        stat('POS 导入', idb.posImports.length, 'posImports'),
        stat('待解析', idb.posImports.filter(p => p.status !== 'parsed').length, 'pendingPos'),
        stat(
          '库存金额(万)',
          idb.stocks.reduce((s, r) => s + r.value, 0),
          'stockValue'
        )
      ]
    })
  },
  {
    id: 'marketing.deals',
    label: '联合营销与报备',
    utterance: '联合营销活动和免登录报备有多少',
    keywords: ['营销', '活动', '报备', 'MDF'],
    caliber: '口径：活动预算与待受理报备按状态统计，与联合营销与报备页同源。',
    classicRoute: '/partner/marketing',
    body: () => ({
      stats: [
        stat('在办活动', idb.campaigns.length, 'campaigns'),
        stat(
          '活动预算(万)',
          idb.campaigns.reduce((s, c) => s + c.budget, 0),
          'budget'
        ),
        stat('待受理报备', idb.deals.filter(d => d.status === 'submitted').length, 'pendingDeals')
      ]
    })
  },
  {
    id: 'qbr.review',
    label: 'QBR 业务评审',
    utterance: 'QBR 业务评审有多少未闭环改进项',
    keywords: ['QBR', '业务评审', '改进项'],
    caliber: '口径：QBR 评审记录与未闭环改进项（open + doing）计数，与 QBR 页同源。',
    classicRoute: '/partner/qbr',
    body: () => {
      const items = gdb.qbrs.flatMap(q => q.items);
      return {
        stats: [
          stat('评审场次', gdb.qbrs.length, 'qbrs'),
          stat('改进项总数', items.length, 'items'),
          stat('未闭环', items.filter(i => i.status === 'open' || i.status === 'doing').length, 'unclosed')
        ]
      };
    }
  },
  {
    id: 'portal.self',
    label: '伙伴自助门户',
    utterance: '伙伴门户有多少未读消息和待确认订单',
    keywords: ['门户', '自助', '待确认', '询价'],
    caliber: '口径：直接复用 portalMetrics(ptdb.partnerId)，与伙伴自助门户健康巡检同源。',
    classicRoute: '/partner/partner-portal',
    body: () => {
      const m = portalMetrics(ptdb.partnerId);
      return {
        stats: [
          stat('进行中询价', m.openInquiries, 'openInquiries'),
          stat('待处理订单', m.pendingOrders, 'pendingOrders'),
          stat('确认超时', m.confirmOverdue, 'confirmOverdue'),
          stat('未读消息', m.unread, 'unread')
        ]
      };
    }
  }
];
