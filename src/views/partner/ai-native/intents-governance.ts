/**
 * 第 3 批：治理与风险 / 采购执行与结算域语义意图。
 * 依赖：../demo/* 各域 *Metrics()、../demo/store、./types。被依赖：./contract。
 * 约束：指标全部取自对应域既有 *Metrics()/数据层，与经典页指标卡同源。
 */
import { healthCounts } from '../demo/governance';
import { performanceMetrics } from '../demo/performance';
import { sampleMetrics } from '../demo/sample';
import { settlementMetrics } from '../demo/settlement';
import { fulfillmentMetrics } from '../demo/fulfillment';
import { sourcingMetrics } from '../demo/sourcing';
import { db, stats } from '../demo/store';
import { type PartnerIntent, pct, stat } from './types';

export const GOVERNANCE_INTENTS: readonly PartnerIntent[] = [
  {
    id: 'category.tree',
    label: '分类分级概况',
    utterance: '分类分级有多少类目和标签',
    keywords: ['分类分级', '类目', '标签'],
    caliber: '口径：类目按采购/渠道两类统计，标签取主数据标签表，与分类分级页同源。',
    classicRoute: '/partner/category',
    body: () => ({
      stats: [
        stat('采购类目', db.categories.filter(c => c.type === 'purchase').length, 'purchaseCat'),
        stat('渠道类目', db.categories.filter(c => c.type === 'channel').length, 'channelCat'),
        stat('标签总数', db.tags.length, 'tags')
      ]
    })
  },
  {
    id: 'blacklist.active',
    label: '风险黑名单',
    utterance: '黑名单上有哪些生效记录',
    keywords: ['黑名单', '灰名单', '拉黑'],
    caliber: '口径：status=active 的黑/灰名单记录，与风险黑名单页生效口径一致。',
    classicRoute: '/partner/blacklist',
    body: () => ({
      stats: [
        stat('生效记录', stats.value.blackActive, 'active'),
        stat('黑名单', db.blacklist.filter(b => b.status === 'active' && b.type === 'black').length, 'black'),
        stat('灰名单', db.blacklist.filter(b => b.status === 'active' && b.type === 'gray').length, 'gray')
      ],
      table: {
        component: 'table',
        title: '生效名单',
        columns: ['伙伴', '类型', '原因'],
        rows: db.blacklist
          .filter(b => b.status === 'active')
          .slice(0, 5)
          .map(b => ({ 伙伴: b.partnerName, 类型: b.type === 'black' ? '黑' : '灰', 原因: b.reason }))
      }
    })
  },
  {
    id: 'health.distribution',
    label: '伙伴健康度分布',
    utterance: '伙伴健康度各象限分布如何',
    keywords: ['健康度', '象限', '优质伙伴', '风险伙伴'],
    caliber: '口径：健康度四象限计数，直接复用治理域 healthCounts()，与健康度页风险卡同源。',
    classicRoute: '/partner/health',
    body: () => {
      const h = healthCounts();
      return {
        stats: [
          stat('卓越', h.excellent, 'excellent'),
          stat('良好', h.good, 'good'),
          stat('观察', h.watch, 'watch'),
          stat('风险', h.risk, 'risk')
        ]
      };
    }
  },
  {
    id: 'sourcing.rfq',
    label: '寻源比价概况',
    utterance: '寻源比价有多少 RFQ、节约了多少',
    keywords: ['寻源', '比价', 'RFQ', '定标'],
    caliber: '口径：直接复用 sourcingMetrics()，与寻源比价页指标卡同源。',
    classicRoute: '/partner/sourcing',
    body: () => {
      const m = sourcingMetrics();
      return {
        stats: [
          stat('RFQ 数量', m.rfqCount, 'rfqCount'),
          stat('已定标', m.awardedCount, 'awardedCount'),
          stat('节约金额(万)', m.savedAmount, 'savedAmount'),
          stat('平均定标天数', m.avgAwardDays, 'avgAwardDays')
        ]
      };
    }
  },
  {
    id: 'fulfillment.order',
    label: '订单履约概况',
    utterance: '采购订单履约有没有延期',
    keywords: ['订单', '履约', '延期', '交付'],
    caliber: '口径：直接复用 fulfillmentMetrics()，与采购订单履约页指标卡同源。',
    classicRoute: '/partner/orders',
    body: () => {
      const m = fulfillmentMetrics();
      return {
        stats: [
          stat('执行中订单', m.activeOrderCount, 'activeOrderCount'),
          stat('延期订单', m.delayedOrderCount, 'delayedOrderCount'),
          stat('准时交付率', pct(m.otif), 'otif'),
          stat('待审变更', m.pendingChangeCount, 'pendingChangeCount')
        ]
      };
    }
  },
  {
    id: 'settlement.invoice',
    label: '发票对账与付款',
    utterance: '发票对账有多少待匹配和差异',
    keywords: ['发票', '对账', '付款', '匹配'],
    caliber: '口径：直接复用 settlementMetrics()，与发票对账付款页指标卡同源。',
    classicRoute: '/partner/reconciliation',
    body: () => {
      const m = settlementMetrics();
      return {
        stats: [
          stat('发票总数', m.invoiceCount, 'invoiceCount'),
          stat('待匹配', m.pendingMatchCount, 'pendingMatchCount'),
          stat('差异发票', m.diffCount, 'diffCount'),
          stat('差异率', pct(m.diffRate), 'diffRate'),
          stat('待付款(万)', m.pendingPayAmount, 'pendingPayAmount')
        ]
      };
    }
  },
  {
    id: 'scorecard.performance',
    label: '绩效记分卡',
    utterance: '绩效记分卡待复核和不及格情况',
    keywords: ['绩效', '记分卡', '待复核'],
    caliber: '口径：直接复用 performanceMetrics()，与绩效记分卡页指标卡同源。',
    classicRoute: '/partner/scorecard',
    body: () => {
      const m = performanceMetrics();
      return {
        stats: [
          stat('已评估伙伴', m.evaluatedPartners, 'evaluatedPartners'),
          stat('已发布卡', m.publishedCount, 'publishedCount'),
          stat('平均分', m.avgTotal, 'avgTotal'),
          stat('待复核', m.pendingReviewCount, 'pendingReviewCount'),
          stat('未达标', m.unqualifiedCount, 'unqualifiedCount')
        ]
      };
    }
  },
  {
    id: 'sample.verification',
    label: '样品验证概况',
    utterance: '样品验证有多少待验收和通过率',
    keywords: ['样品', '验证', '合格率', '送样'],
    caliber: '口径：直接复用 sampleMetrics()，与样品验证页指标卡同源。',
    classicRoute: '/partner/samples',
    body: () => {
      const m = sampleMetrics();
      return {
        stats: [
          stat('样品总数', m.total, 'total'),
          stat('待验收', m.pending, 'pending'),
          stat('验证中', m.testing, 'testing'),
          stat('通过率', pct(m.passRate), 'passRate')
        ]
      };
    }
  }
];
