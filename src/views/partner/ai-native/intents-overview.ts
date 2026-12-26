/**
 * 第 1 批：总览域语义意图（工作台首屏高频查询）。
 * 依赖：../demo/store、./types。被依赖：./contract。
 * 约束：指标与明细全部取自 demo/store（与 PvDashboardKpis / PvDashboardLists 同源），不另建口径。
 */
import { db, stats } from '../demo/store';
import { type PartnerIntent, stat } from './types';

export const OVERVIEW_INTENTS: readonly PartnerIntent[] = [
  {
    id: 'admission.pending',
    label: '待审核准入',
    utterance: '有哪些待审核的准入申请',
    keywords: ['准入', '待审核', '审核中'],
    caliber: '口径：状态为 submitted 的准入申请单；草稿单不计入待审核。',
    classicRoute: '/partner/admission',
    body: () => ({
      stats: [
        stat('待审核准入', stats.value.pending, 'pending'),
        stat('草稿未提交', db.admissions.filter(a => a.status === 'draft').length, 'draft')
      ],
      table: {
        component: 'table',
        title: '待审核队列',
        columns: ['伙伴', '评分', '提交日'],
        rows: db.admissions
          .filter(a => a.status === 'submitted')
          .map(a => ({ 伙伴: a.partnerName, 评分: a.score ?? '—', 提交日: a.submitDate }))
      }
    })
  },
  {
    id: 'qualification.expiring',
    label: '资质临期与过期',
    utterance: '哪些资质证照临期或已过期',
    keywords: ['资质', '证照', '临期', '过期'],
    caliber: '口径：expiring / expired 状态的证照记录，按到期日升序排列。',
    classicRoute: '/partner/qualification',
    body: () => ({
      stats: [
        stat('临期 / 过期合计', stats.value.expiring, 'expiring'),
        stat('临期', db.qualifications.filter(q => q.status === 'expiring').length, 'qualExpiring'),
        stat('已过期', db.qualifications.filter(q => q.status === 'expired').length, 'qualExpired')
      ],
      table: {
        component: 'table',
        title: '临期与过期证照',
        columns: ['证照', '到期日', '状态'],
        rows: db.qualifications
          .filter(q => q.status === 'expiring' || q.status === 'expired')
          .sort((a, b) => a.expireDate.localeCompare(b.expireDate))
          .map(q => ({ 证照: q.qualName, 到期日: q.expireDate, 状态: q.status === 'expired' ? '已过期' : '临期' }))
      }
    })
  },
  {
    id: 'risk.high',
    label: '高风险伙伴',
    utterance: '哪些伙伴风险分偏高',
    keywords: ['风险', '高风险', '风险分'],
    caliber: '口径：风险分 ≥ 60 的伙伴，按风险分降序排列；阈值与风险台一致。',
    classicRoute: '/partner/blacklist',
    body: () => ({
      stats: [stat('高风险伙伴', db.partners.filter(p => p.riskScore >= 60).length, 'highRisk')],
      table: {
        component: 'table',
        title: '风险分 ≥ 60 的伙伴',
        columns: ['伙伴', '行业', '城市', '风险分'],
        rows: [...db.partners]
          .filter(p => p.riskScore >= 60)
          .sort((a, b) => b.riskScore - a.riskScore)
          .map(p => ({ 伙伴: p.shortName, 行业: p.industry, 城市: p.city, 风险分: p.riskScore }))
      }
    })
  },
  {
    id: 'partner.overview',
    label: '伙伴总量与结构',
    utterance: '伙伴总数和合格情况怎么样',
    keywords: ['总数', '合格', '伙伴', '供应商', '经销商'],
    caliber: '口径：主数据档案总数与合格状态数；供应商、经销商按角色计，同一伙伴可多角色。',
    classicRoute: '/partner/list',
    body: () => ({
      stats: [
        stat('伙伴总数', stats.value.total, 'total'),
        stat('合格伙伴', stats.value.qualified, 'qualified'),
        stat('供应商角色', stats.value.suppliers, 'suppliers'),
        stat('经销商角色', stats.value.dealers, 'dealers')
      ]
    })
  },
  {
    id: 'amount.year',
    label: '年度合作额',
    utterance: '年度合作额和均额是多少',
    keywords: ['合作额', '金额', '均额'],
    caliber: '口径：全部伙伴年度合作额合计与按伙伴总数的均额，单位万元。',
    classicRoute: '/partner/list',
    body: () => ({
      stats: [
        stat('年度合作额(万)', stats.value.amount, 'amount'),
        stat('均额(万/家)', stats.value.total > 0 ? Math.round(stats.value.amount / stats.value.total) : 0, 'avgAmount')
      ]
    })
  }
];
