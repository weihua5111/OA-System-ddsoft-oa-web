/**
 * 第 2 批：伙伴档案 / 准入与合规域语义意图。
 * 依赖：../demo/store、../demo/governance、../demo/admission-score、./types。
 * 被依赖：./contract。约束：均取既有数据层口径，不自建统计。
 */
import { adb as scoreDb } from '../demo/admission-score';
import { gdb } from '../demo/governance';
import { db, stats } from '../demo/store';
import { type PartnerIntent, stat } from './types';

export const ADMISSION_INTENTS: readonly PartnerIntent[] = [
  {
    id: 'archive.status',
    label: '伙伴档案状态分布',
    utterance: '伙伴主数据各状态有多少家',
    keywords: ['档案', '主数据', '状态分布'],
    caliber: '口径：按主数据档案状态分组计数，与伙伴主数据页状态筛选同源。',
    classicRoute: '/partner/list',
    body: () => ({
      stats: [
        stat('档案总数', stats.value.total, 'total'),
        stat('合格', stats.value.qualified, 'qualified'),
        stat('审核中', db.partners.filter(p => p.status === 'auditing').length, 'auditing'),
        stat('已注册', db.partners.filter(p => p.status === 'registered').length, 'registered'),
        stat('冻结', db.partners.filter(p => p.status === 'frozen').length, 'frozen'),
        stat(
          '黑名单/退出',
          db.partners.filter(p => p.status === 'blacklisted' || p.status === 'exited').length,
          'exited'
        )
      ]
    })
  },
  {
    id: 'contract.overview',
    label: '合同履约概况',
    utterance: '合同有多少份、哪些即将到期',
    keywords: ['合同', '履约中', '待签署'],
    caliber: '口径：合同关联表按状态计数，到期日升序排列履行中合同。',
    classicRoute: '/partner/contract',
    body: () => ({
      stats: [
        stat('合同总数', db.contracts.length, 'total'),
        stat('履行中', db.contracts.filter(c => c.status === '履行中').length, 'performing'),
        stat('待签署', db.contracts.filter(c => c.status === '待签署').length, 'toSign'),
        stat('已到期', db.contracts.filter(c => c.status === '已到期').length, 'expired')
      ],
      table: {
        component: 'table',
        title: '履行中合同（按到期日）',
        columns: ['合同', '金额(万)', '到期日'],
        rows: db.contracts
          .filter(c => c.status === '履行中')
          .sort((a, b) => a.expireDate.localeCompare(b.expireDate))
          .slice(0, 5)
          .map(c => ({ 合同: c.contractName, '金额(万)': c.amount, 到期日: c.expireDate }))
      }
    })
  },
  {
    id: 'admission.scorecard',
    label: '准入评分卡',
    utterance: '准入评分卡结果怎么样',
    keywords: ['评分卡', '准入评分', '阻断项'],
    caliber: '口径：准入评分卡已出具的加权总分与等级，阻断项非空表示需在审核时点名。',
    classicRoute: '/partner/admission',
    body: () => ({
      stats: [
        stat('已出评分卡', scoreDb.scorecards.length, 'scored'),
        stat('有阻断项', scoreDb.scorecards.filter(s => s.blockers.length > 0).length, 'blocked')
      ],
      table: {
        component: 'table',
        title: '评分卡明细',
        columns: ['伙伴', '总分', '等级'],
        rows: scoreDb.scorecards.slice(0, 5).map(s => ({
          伙伴: db.partners.find(p => p.id === s.partnerId)?.shortName ?? '—',
          总分: s.total,
          等级: s.grade
        }))
      }
    })
  },
  {
    id: 'invitation.pending',
    label: '邀请待受理',
    utterance: '哪些伙伴邀请还没接受',
    keywords: ['邀请', '待受理', '邀约'],
    caliber: '口径：状态为 pending 的邀请记录，与邀请管理页待受理口径一致。',
    classicRoute: '/partner/invitation',
    body: () => ({
      stats: [
        stat('邀请总数', db.invitations.length, 'total'),
        stat('待受理', db.invitations.filter(i => i.status === 'pending').length, 'pending'),
        stat('已接受', db.invitations.filter(i => i.status === 'accepted').length, 'accepted'),
        stat('已过期', db.invitations.filter(i => i.status === 'expired').length, 'expired')
      ],
      table: {
        component: 'table',
        title: '待受理邀请',
        columns: ['伙伴', '角色', '邀请人'],
        rows: db.invitations
          .filter(i => i.status === 'pending')
          .slice(0, 5)
          .map(i => ({ 伙伴: i.partnerName, 角色: i.roleType, 邀请人: i.inviterName }))
      }
    })
  },
  {
    id: 'compliance.kyb',
    label: '合规复审与 KYB',
    utterance: '合规复审和外部核验有哪些风险',
    keywords: ['合规', '复审', 'KYB', '外部核验'],
    caliber: '口径：复审计划逾期 + KYB 未通过 + 敏感信息待审，与合规与复审页告警同源。',
    classicRoute: '/partner/compliance',
    body: () => ({
      stats: [
        stat('复审计划', gdb.reviews.length, 'reviews'),
        stat('KYB 未通过', gdb.kyb.filter(k => k.result === 'fail').length, 'kybFail'),
        stat('KYB 待核验', gdb.kyb.filter(k => k.result === 'pending').length, 'kybPending'),
        stat('敏感变更待审', gdb.sensitive.filter(s => s.status === 'pending').length, 'sensitive')
      ]
    })
  },
  {
    id: 'tier.governance',
    label: '分层治理分布',
    utterance: '伙伴分层治理的层级分布',
    keywords: ['分层', '治理层级', '战略层'],
    caliber: '口径：按分层治理表的治理强度（L1–L4）统计角色数，与分层治理页同源。',
    classicRoute: '/partner/tier',
    body: () => {
      const levels = ['L1', 'L2', 'L3', 'L4'] as const;
      return {
        stats: levels.map(lv =>
          stat(`治理强度 ${lv}`, gdb.tiers.filter(t => t.governanceLevel === lv).length, `tier${lv}`)
        )
      };
    }
  }
];
