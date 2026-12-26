/**
 * 业务引擎自检 —— 只断言引擎规则本身，不依赖演示数据具体数值
 *
 * 依赖：engines/*
 * 被依赖：无
 * 约束：每个分水岭能力至少一条断言；后端接入后引擎规则仍应成立。
 */

import { describe, expect, it } from 'vitest';
import {
  computeObligationStats,
  escalationTarget,
  expandOccurrences,
  rollupStatus
} from '../model/engines/obligation-engine';
import type { Obligation, ObligationOccurrence } from '../model/engines/obligation-engine';
import { computeActionRequiredBy, renewalDecision, renewalPipeline } from '../model/engines/renewal-engine';
import type { RenewalProfile } from '../model/engines/renewal-engine';
import { detectDeviation, deviationRate, topDeviatingClauses } from '../model/engines/playbook-engine';
import type { PlaybookClause } from '../model/engines/playbook-engine';
import { routeApproval } from '../model/engines/approval-engine';
import { buildAuditChain, verifyAuditChain } from '../model/engines/audit-chain';
import { matchDocuments } from '../model/engines/matching-engine';
import type { MatchDocument } from '../model/engines/matching-engine';
import { buildFamilyTree, cumulativeDelta, versionPath } from '../model/engines/family-engine';
import type { FamilyMember } from '../model/engines/family-engine';
import { computeProfessionalKpis } from '../model/engines/kpi-engine';
import { demoContractRepository } from '../adapters/demoContractRepository';

const today = new Date('2026-12-21T00:00:00');

function sampleObligation(overrides: Partial<Obligation> = {}): Obligation {
  return {
    id: 'OB1',
    contractId: 'C1',
    title: '月度交付',
    type: '交付',
    trigger: 'ONE_TIME',
    owner: '张三',
    backup: '李四',
    sourceClause: '第3条',
    dueDate: '2026-12-01',
    status: 'done',
    evidence: '交付签收单',
    escalationChain: ['部门经理', '分管副总'],
    ...overrides
  };
}

describe('义务引擎', () => {
  it('周期义务展开成带日期的子实例', () => {
    const parent = sampleObligation({
      trigger: 'RECURRING',
      dueDate: '2026-01-31',
      recurrence: { everyMonths: 1, count: 3 }
    });
    const occurrences = expandOccurrences(parent);
    expect(occurrences).toHaveLength(3);
    expect(occurrences[0].dueDate).toBe('2026-01-31');
    expect(occurrences[1].dueDate).toBe('2026-02-28');
    expect(occurrences[2].seq).toBe(3);
  });

  it('完成率只按已到期子实例算，且必须有证据', () => {
    const occurrences: ObligationOccurrence[] = [
      { id: 'a', parentId: 'p', seq: 1, dueDate: '2026-01-01', status: 'done', evidence: '凭证' },
      { id: 'b', parentId: 'p', seq: 2, dueDate: '2026-01-02', status: 'done', evidence: '' },
      { id: 'c', parentId: 'p', seq: 3, dueDate: '2027-01-01', status: 'pending', evidence: '' }
    ];
    const stats = computeObligationStats(occurrences, today);
    expect(stats.total).toBe(2);
    expect(stats.onTime).toBe(1);
    expect(stats.complianceRate).toBe(50);
  });

  it('父状态由子实例汇总，逾期升级到对应责任人', () => {
    const occurrences: ObligationOccurrence[] = [
      { id: 'a', parentId: 'p', seq: 1, dueDate: '2026-01-01', status: 'done', evidence: '凭证' },
      { id: 'b', parentId: 'p', seq: 2, dueDate: '2026-01-01', status: 'pending', evidence: '' }
    ];
    expect(rollupStatus(occurrences, today)).toBe('overdue');
    const overdue = sampleObligation({ status: 'overdue', dueDate: '2026-11-01' });
    expect(escalationTarget(overdue, today)).toBe('分管副总');
  });
});

describe('续签引擎', () => {
  it('最晚决策日 = 到期日 - 通知期', () => {
    expect(computeActionRequiredBy('2026-03-01', 60)).toBe('2025-12-31');
  });

  it('临近通知窗口进入 CRITICAL 并建议续签', () => {
    const profile: RenewalProfile = {
      contractId: 'C1',
      contractNo: 'HT-001',
      name: '年度服务',
      // 决策日 = 到期日 - 30 天 = 2027-01-10，距今天(12-21) 20 天 → CRITICAL
      endDate: '2027-02-09',
      noticeDays: 30,
      renewalType: 'MANUAL',
      renewalTermMonths: 12,
      owner: '王五',
      amount: 1000000
    };
    const decision = renewalDecision(profile, today);
    expect(decision.actionRequiredBy).toBe('2027-01-10');
    expect(decision.window).toBe('CRITICAL');
    expect(decision.recommended).toBe('renew');
  });

  it('续签管道按紧急度排序并过滤无需动作的', () => {
    const profiles: RenewalProfile[] = [
      // C1 决策日 = 2027-02-26，距今天 67 天 → ACTION 窗口，应保留
      {
        contractId: 'C1',
        contractNo: 'HT-1',
        name: 'A',
        endDate: '2027-03-28',
        noticeDays: 30,
        renewalType: 'MANUAL',
        renewalTermMonths: 12,
        owner: 'X',
        amount: 1
      },
      // C2 决策日 = 2026-12-02，距今天 -19 天 → EXPIRED，最紧急排第一
      {
        contractId: 'C2',
        contractNo: 'HT-2',
        name: 'B',
        endDate: '2027-01-01',
        noticeDays: 30,
        renewalType: 'AUTO',
        renewalTermMonths: 12,
        owner: 'Y',
        amount: 1
      },
      {
        contractId: 'C3',
        contractNo: 'HT-3',
        name: 'C',
        endDate: '2027-01-15',
        noticeDays: 30,
        renewalType: 'NONE',
        renewalTermMonths: 0,
        owner: 'Z',
        amount: 1
      }
    ];
    const pipeline = renewalPipeline(profiles, today);
    expect(pipeline.length).toBe(2);
    expect(pipeline[0].contractId).toBe('C2');
  });
});

describe('条款策略引擎', () => {
  const clause: PlaybookClause = {
    id: 'CL1',
    title: '违约责任',
    category: '风险',
    tier: 'NEGOTIABLE',
    standardText: '违约金为合同金额的百分之十',
    fallback: '违约金为合同金额的百分之二十',
    guidance: '超过百分之二十需法务审批'
  };

  it('标准立场与 fallback 都不算偏差，越界算偏差', () => {
    expect(detectDeviation(clause, '违约金为合同金额的百分之十', 'C1').isDeviation).toBe(false);
    expect(detectDeviation(clause, '违约金为合同金额的百分之二十', 'C1').isDeviation).toBe(false);
    expect(detectDeviation(clause, '违约金为合同金额的百分之五十', 'C1').isDeviation).toBe(true);
  });

  it('偏差率按合同去重，TOP 偏差条款可排序', () => {
    const deviations = [
      detectDeviation(clause, '违约金百分之五十', 'C1'),
      detectDeviation(clause, '违约金百分之六十', 'C1'),
      detectDeviation(clause, '违约金百分之七十', 'C2')
    ];
    expect(deviationRate(deviations)).toBe(100);
    expect(topDeviatingClauses(deviations)[0]).toEqual({ title: '违约责任', count: 3 });
  });
});

describe('审批权责引擎', () => {
  it('偏差触发法务加签，超高额触发总裁办', () => {
    const deviations = [
      {
        contractId: 'C1',
        clauseId: 'CL1',
        title: '违约责任',
        tier: 'LEGAL_REVIEW' as const,
        isDeviation: true,
        reason: '',
        matchedFallback: ''
      }
    ];
    const route = routeApproval({ contractId: 'C1', type: 'PURCHASE', amount: 60000000, deviations });
    expect(route.legalEscalated).toBe(true);
    expect(route.highValue).toBe(true);
    expect(route.nodes.map(n => n.role)).toContain('executive');
    expect(route.nodes.map(n => n.role)).toContain('finance');
  });

  it('无偏差的小额合同只走业务负责人', () => {
    const route = routeApproval({ contractId: 'C2', type: 'SERVICE', amount: 100000, deviations: [] });
    expect(route.nodes).toHaveLength(1);
    expect(route.legalEscalated).toBe(false);
  });
});

describe('审计哈希链', () => {
  it('篡改任一记录都能被定位', async () => {
    const chain = await buildAuditChain([
      { timestamp: '2026-01-01', actor: '张三', action: '创建', detail: '新建合同' },
      {
        timestamp: '2026-01-02',
        actor: '李四',
        action: '修改',
        detail: '修改金额',
        field: 'amount',
        before: '100',
        after: '200'
      }
    ]);
    expect((await verifyAuditChain(chain)).valid).toBe(true);
    const tampered = chain.map((e, i) => (i === 0 ? { ...e, detail: '被篡改' } : e));
    const result = await verifyAuditChain(tampered);
    expect(result.valid).toBe(false);
    expect(result.brokenAt).toBe(1);
  });
});

describe('三单匹配引擎', () => {
  const contract: MatchDocument = {
    id: 'C1',
    type: 'contract',
    amount: 100000,
    quantity: 10,
    date: '2026-01-01',
    reference: 'HT-1'
  };

  it('发票超合同金额被拦截', () => {
    const invoice: MatchDocument = {
      id: 'I1',
      type: 'invoice',
      amount: 120000,
      quantity: 10,
      date: '2026-01-02',
      reference: 'FP-1'
    };
    const result = matchDocuments(contract, [invoice]);
    expect(result.passed).toBe(false);
    expect(result.discrepancies.some(d => d.severity === 'block')).toBe(true);
  });

  it('容差内金额放行且可付金额取较小值', () => {
    const invoice: MatchDocument = {
      id: 'I2',
      type: 'invoice',
      amount: 99000,
      quantity: 10,
      date: '2026-01-02',
      reference: 'FP-2'
    };
    const result = matchDocuments(contract, [invoice]);
    expect(result.passed).toBe(true);
    expect(result.payableAmount).toBe(99000);
  });
});

describe('合同族谱引擎', () => {
  const members: FamilyMember[] = [
    {
      id: 'M',
      contractNo: 'HT-001',
      name: '主协议',
      relation: 'master',
      parentId: null,
      version: 1,
      effectiveDate: '2026-01-01',
      amountDelta: 1000000
    },
    {
      id: 'S1',
      contractNo: 'HT-001-补1',
      name: '补充协议一',
      relation: 'supplement',
      parentId: 'M',
      version: 2,
      effectiveDate: '2026-06-01',
      amountDelta: 200000
    },
    {
      id: 'S2',
      contractNo: 'HT-001-补2',
      name: '补充协议二',
      relation: 'supplement',
      parentId: 'S1',
      version: 3,
      effectiveDate: '2026-09-01',
      amountDelta: -50000
    }
  ];

  it('按 parentId 构建版本树并串出版本链', () => {
    const tree = buildFamilyTree(members);
    expect(tree).toHaveLength(1);
    expect(tree[0].children[0].children[0].id).toBe('S2');
    expect(versionPath(members, 'S2')).toEqual(['M', 'S1', 'S2']);
  });

  it('变更累计金额正确', () => {
    expect(cumulativeDelta(members)).toBe(1150000);
  });
});

describe('引擎数据工厂集成', () => {
  it('从合同主列表派生出全部引擎结果且审计链自洽', async () => {
    const snap = await demoContractRepository.load();
    const data = await demoContractRepository.loadEngineData();

    expect(data.obligations.length).toBeGreaterThan(0);
    expect(data.occurrences.length).toBeGreaterThanOrEqual(data.obligations.length);
    expect(data.renewals.length).toBeGreaterThan(0);
    expect(data.renewalPipeline.length).toBeGreaterThan(0);
    expect(data.deviations.length).toBe(snap.contracts.length);
    expect(data.approvalRoutes.length).toBeGreaterThan(0);
    expect(data.matches.length).toBeGreaterThan(0);
    expect(data.family.tree.length).toBe(1);
    expect(data.audit.events.length).toBeGreaterThan(0);
    // 自建的审计链必须自洽，否则页面会显示"链损坏"
    expect(data.audit.verified).toBe(true);
    expect(data.audit.brokenAt).toBeNull();
    expect(data.kpis.deviationPercent).toBeGreaterThanOrEqual(0);
  });
});

describe('专业 KPI 引擎', () => {
  it('从各引擎汇总出可下钻的 KPI', () => {
    const kpis = computeProfessionalKpis({
      contracts: [
        {
          id: 'C1',
          contractNo: 'HT-1',
          name: 'A',
          type: 'PURCHASE',
          status: 'EXECUTING',
          signEntity: '',
          partyIds: ['P1'],
          partyName: '甲',
          amount: 1000000,
          receivedAmount: 0,
          paidAmount: 0,
          progress: 50,
          principalId: 'U1',
          principalName: '张三',
          deptId: '',
          orgId: '',
          signDate: '2026-01-15',
          startDate: '2026-01-01',
          endDate: '2027-01-01',
          marks: ['overdue'],
          createdAt: '2026-01-01',
          updatedAt: '2026-01-15',
          version: 1
        }
      ],
      obligations: [{ id: 'a', parentId: 'p', seq: 1, dueDate: '2026-01-01', status: 'done', evidence: '凭证' }],
      deviations: [
        {
          contractId: 'C1',
          clauseId: 'CL1',
          title: '违约责任',
          tier: 'NEGOTIABLE' as const,
          isDeviation: true,
          reason: '',
          matchedFallback: ''
        }
      ],
      renewals: [
        {
          contractId: 'C1',
          contractNo: 'HT-1',
          name: 'A',
          endDate: '2027-01-10',
          noticeDays: 30,
          renewalType: 'MANUAL',
          renewalTermMonths: 12,
          owner: '王五',
          amount: 1000000
        }
      ],
      today
    });
    expect(kpis.obligationOnTimeRate).toBe(100);
    expect(kpis.deviationPercent).toBe(100);
    expect(kpis.overdueAmount).toBe(1000000);
    expect(kpis.cycleTimeDays).toBe(14);
  });
});
