/**
 * 引擎演示数据工厂 —— 从合同主列表派生出各业务引擎的输入/输出
 *
 * 依赖：types、engines/*、engine-utils
 * 被依赖：义务中心/续签管道/三单匹配/族谱/审计等页面
 * 约束：演示数据按当天偏移生成，保证"临期/逾期/升级"在任何一天打开都能复现；
 *       所有派生结论调用引擎函数，不在本文件另写一套口径。
 *       后端接入后替换本工厂，引擎规则与页面均不动。
 */

import type { ContractVM } from '../model/types';
import { addDays, addMonths, toISO } from '../model/engines/engine-utils';
import {
  computeObligationStats,
  escalationTarget,
  expandOccurrences,
  rollupStatus
} from '../model/engines/obligation-engine';
import type { Obligation } from '../model/engines/obligation-engine';
import { renewalDecision, renewalPipeline } from '../model/engines/renewal-engine';
import type { RenewalProfile } from '../model/engines/renewal-engine';
import { detectDeviation, deviationRate, topDeviatingClauses } from '../model/engines/playbook-engine';
import type { ClauseDeviation, PlaybookClause } from '../model/engines/playbook-engine';
import { routeApproval } from '../model/engines/approval-engine';
import { buildAuditChain, verifyAuditChain } from '../model/engines/audit-chain';
import type { AuditEvent, AuditEventInput } from '../model/engines/audit-chain';
import { matchDocuments } from '../model/engines/matching-engine';
import type { MatchDocument, MatchResult } from '../model/engines/matching-engine';
import { buildFamilyTree, cumulativeDelta } from '../model/engines/family-engine';
import type { FamilyMember, FamilyNode } from '../model/engines/family-engine';
import { computeProfessionalKpis } from '../model/engines/kpi-engine';
import { DEMO_TODAY } from './demoClock';
import type { EngineData } from './contractRepository';

const TODAY = DEMO_TODAY;

/** 义务演示数据：每份履行中合同生成 2-3 条，覆盖一次性/周期/条件三类 */
function buildObligations(contracts: ContractVM[]): Obligation[] {
  const list: Obligation[] = [];
  contracts
    .filter(c => c.status === 'EXECUTING' || c.status === 'SUSPENDED')
    .forEach((c, idx) => {
      const overdue = c.marks.includes('overdue');
      list.push({
        id: `${c.id}-OB1`,
        contractId: c.id,
        title: '阶段成果交付',
        type: '交付',
        trigger: 'RECURRING',
        owner: c.principalName,
        backup: '履约管理岗',
        sourceClause: '第 4 条 交付与验收',
        dueDate: addDays(toISO(TODAY), overdue ? -40 : 12),
        status: overdue ? 'overdue' : 'in_progress',
        evidence: overdue ? '' : '阶段交付清单已上传',
        escalationChain: ['部门负责人', '分管副总', '总经理'],
        recurrence: { everyMonths: 2, count: 3 }
      });
      list.push({
        id: `${c.id}-OB2`,
        contractId: c.id,
        title: '对账与开票确认',
        type: '财务',
        trigger: 'ONE_TIME',
        owner: '财务共享中心',
        backup: c.principalName,
        sourceClause: '第 7 条 结算与发票',
        dueDate: addDays(toISO(TODAY), -8 + idx),
        status: idx % 2 === 0 ? 'done' : 'pending',
        evidence: idx % 2 === 0 ? '发票签收记录' : '',
        escalationChain: ['财务经理', '财务总监']
      });
      if (idx % 3 === 0) {
        list.push({
          id: `${c.id}-OB3`,
          contractId: c.id,
          title: '质保期巡检',
          type: '履约',
          trigger: 'CONDITIONAL',
          owner: '售后运维部',
          backup: '质量管理员',
          sourceClause: '第 11 条 质保服务',
          dueDate: addDays(toISO(TODAY), 45),
          status: 'pending',
          evidence: '',
          escalationChain: ['售后经理']
        });
      }
    });
  return list;
}

/** 续签档案：履行中/已完成合同生成，通知期按合同类型差异化 */
function buildRenewals(contracts: ContractVM[]): RenewalProfile[] {
  return contracts
    .filter(c => c.status === 'EXECUTING' || c.status === 'COMPLETED')
    .map((c, idx) => ({
      contractId: c.id,
      contractNo: c.contractNo,
      name: c.name,
      endDate: c.endDate,
      noticeDays: [30, 60, 90][idx % 3],
      renewalType: (['MANUAL', 'AUTO', 'EVERGREEN', 'NONE'] as const)[idx % 4],
      renewalTermMonths: 12,
      owner: c.principalName,
      amount: c.amount
    }));
}

/** 条款偏差演示：以标准条款为基准，按合同索引制造标准/fallback/越界三种情形 */
function buildDeviations(contracts: ContractVM[]): { playbook: PlaybookClause[]; deviations: ClauseDeviation[] } {
  const playbook: PlaybookClause[] = [
    {
      id: 'PB01',
      title: '违约责任',
      category: '通用',
      tier: 'NEGOTIABLE',
      standardText: '违约金为合同金额的百分之十',
      fallback: '违约金为合同金额的百分之二十',
      guidance: '超过百分之二十须法务专项审批'
    },
    {
      id: 'PB02',
      title: '争议解决',
      category: '通用',
      tier: 'STANDARD',
      standardText: '提交签约地有管辖权的人民法院',
      fallback: '提交集团所在地仲裁委员会',
      guidance: '不得约定境外仲裁'
    },
    {
      id: 'PB03',
      title: '单方解除权',
      category: '通用',
      tier: 'LEGAL_REVIEW',
      standardText: '任何一方不得单方解除合同',
      fallback: '经双方书面同意可解除',
      guidance: '保留相对方单方解除权须法务必审'
    }
  ];
  const actuals = [
    '违约金为合同金额的百分之十',
    '违约金为合同金额的百分之二十',
    '违约金为合同金额的百分之五十',
    '提交签约地有管辖权的人民法院',
    '提交境外仲裁机构裁决'
  ];
  const deviations: ClauseDeviation[] = [];
  contracts.forEach((c, i) => {
    const clause = playbook[i % playbook.length];
    const actual = actuals[i % actuals.length];
    deviations.push(detectDeviation(clause, actual, c.id));
  });
  return { playbook, deviations };
}

/** 三单匹配演示：按合同生成订单/入库/发票，部分合同制造超额以展示拦截 */
function buildMatches(
  contracts: ContractVM[]
): { contract: MatchDocument; others: MatchDocument[]; result: MatchResult }[] {
  return contracts
    .filter(c => c.status === 'EXECUTING' && c.amount > 0)
    .slice(0, 6)
    .map((c, idx) => {
      const contract: MatchDocument = {
        id: c.id,
        type: 'contract',
        amount: c.amount,
        quantity: 10 + idx,
        date: c.signDate,
        reference: c.contractNo
      };
      const over = idx % 3 === 0;
      const others: MatchDocument[] = [
        {
          id: `${c.id}-PO`,
          type: 'order',
          amount: over ? Math.round(c.amount * 1.3) : c.amount,
          quantity: 10 + idx,
          date: addDays(c.signDate, 3),
          reference: `PO-${c.contractNo}`
        },
        {
          id: `${c.id}-RC`,
          type: 'receipt',
          amount: c.amount,
          quantity: 10 + idx,
          date: addDays(c.signDate, 20),
          reference: `RC-${c.contractNo}`
        },
        {
          id: `${c.id}-IN`,
          type: 'invoice',
          amount: over ? Math.round(c.amount * 1.3) : Math.round(c.amount * 0.9),
          quantity: 10 + idx,
          date: addDays(c.signDate, 25),
          reference: `FP-${c.contractNo}`
        }
      ];
      return { contract, others, result: matchDocuments(contract, others) };
    });
}

/** 合同族谱演示：从履行中合同抽 3 份构成主协议→补充→补充的血缘链 */
function buildFamily(contracts: ContractVM[]): { members: FamilyMember[]; tree: FamilyNode[]; delta: number } {
  const base = contracts.find(c => c.status === 'EXECUTING');
  if (!base) return { members: [], tree: [], delta: 0 };
  const members: FamilyMember[] = [
    {
      id: `${base.id}-M`,
      contractNo: base.contractNo,
      name: `${base.name}（主协议）`,
      relation: 'master',
      parentId: null,
      version: 1,
      effectiveDate: base.startDate,
      amountDelta: base.amount
    },
    {
      id: `${base.id}-S1`,
      contractNo: `${base.contractNo}-补1`,
      name: '补充协议一（增补服务范围）',
      relation: 'supplement',
      parentId: `${base.id}-M`,
      version: 2,
      effectiveDate: addMonths(base.startDate, 6),
      amountDelta: Math.round(base.amount * 0.2)
    },
    {
      id: `${base.id}-S2`,
      contractNo: `${base.contractNo}-补2`,
      name: '补充协议二（价格调整）',
      relation: 'supplement',
      parentId: `${base.id}-S1`,
      version: 3,
      effectiveDate: addMonths(base.startDate, 9),
      amountDelta: -Math.round(base.amount * 0.05)
    }
  ];
  return { members, tree: buildFamilyTree(members), delta: cumulativeDelta(members) };
}

/** 审计链演示：为每份合同生成创建→修改→审批→签署四类事件并成链校验 */
async function buildAudit(
  contracts: ContractVM[]
): Promise<{ events: AuditEvent[]; verified: boolean; brokenAt: number | null }> {
  const inputs: AuditEventInput[] = [];
  contracts.slice(0, 5).forEach((c, i) => {
    inputs.push({ timestamp: c.createdAt, actor: c.principalName, action: '创建合同', detail: `新建 ${c.name}` });
    inputs.push({
      timestamp: c.updatedAt,
      actor: '合同管理员',
      action: '修改金额',
      detail: `合同金额调整为 ${c.amount}`,
      field: 'amount',
      before: String(Math.round(c.amount * 0.9)),
      after: String(c.amount)
    });
    if (i % 2 === 0) {
      inputs.push({
        timestamp: addDays(c.signDate, -2),
        actor: '法务复核',
        action: '审批通过',
        detail: '条款合规性复核通过'
      });
    }
  });
  const events = await buildAuditChain(inputs);
  const verify = await verifyAuditChain(events);
  return { events, verified: verify.valid, brokenAt: verify.brokenAt };
}

/** 统一构建所有引擎数据：页面只调用这一个函数，避免各处各自派生 */
export async function buildEngineData(contracts: ContractVM[]): Promise<EngineData> {
  const obligations = buildObligations(contracts);
  const occurrences = obligations.flatMap(expandOccurrences);
  const renewals = buildRenewals(contracts);
  const { playbook, deviations } = buildDeviations(contracts);
  const audit = await buildAudit(contracts);

  return {
    obligations,
    occurrences,
    obligationStats: computeObligationStats(occurrences, TODAY),
    renewals,
    renewalDecisions: renewals.map(profile => ({ profile, decision: renewalDecision(profile, TODAY) })),
    renewalPipeline: renewalPipeline(renewals, TODAY),
    playbook,
    deviations,
    deviationPercent: deviationRate(deviations),
    topDeviationTitles: topDeviatingClauses(deviations),
    approvalRoutes: contracts.slice(0, 8).map(c => ({
      contractId: c.id,
      name: c.name,
      route: routeApproval({
        contractId: c.id,
        type: c.type,
        amount: c.amount,
        deviations: deviations.filter(d => d.contractId === c.id)
      })
    })),
    matches: buildMatches(contracts),
    family: buildFamily(contracts),
    audit,
    kpis: computeProfessionalKpis({
      contracts,
      obligations: occurrences,
      deviations,
      renewals,
      today: TODAY
    })
  };
}

/** 导出 rollupStatus 供页面显示父义务汇总状态 */
export { rollupStatus, escalationTarget };
