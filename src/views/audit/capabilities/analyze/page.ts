/**
 * 20261228 任务 B：页面级 AI 原生能力 —— audit.page.analyze（ANALYZE）。
 *
 * 契约 §3.2：
 * - riskList ≥3 条（来自真实风险/问题/整改台账并带 sourceRef）；
 * - evidenceChecklist ≥3 项（READY/PARTIAL/MISSING 来自真实证据/底稿/程序状态）；
 * - kpiGrid 可选（本实现附带 4~6 个真实指标）；nextActions ≥2 项（含 draft 与写链）；
 * - dataReady:true、sourceRefs 非空；只读，不写业务数据。
 */
import type { AuditCapability, CapabilityContext, CapabilityResult } from '../types';
import type { AuditObjectRef } from '../../semantic/objects';
import type { EvidenceChecklistItem, RiskListItem } from '../../blocks/types';
import { resolveRepo } from '../repository';
import { evidenceBlock, makeRef, makeResult, riskBlock } from '../shared/blocks';
import { EMPTY_OUTPUT_SCHEMA, ROUTES, objectSchema } from '../shared/capability';
import {
  buildPageKpiBlock,
  buildPageNextActions,
  dedupeRefs,
  loadPageEvidenceItems,
  loadPageRiskItems,
  loadPageTable,
  pageSourceRef,
  resolvePageDescriptor
} from '../read/page';

/** 兜底保证 riskList ≥3：从全局高风险问题/风险库补足（均为 ctx.repo 真实行）。 */
async function ensureRiskItems(
  repo: ReturnType<typeof resolveRepo>,
  items: RiskListItem[],
  limit = 6
): Promise<RiskListItem[]> {
  const out = [...items];
  if (out.length >= 3) return out.slice(0, limit);
  const existIds = new Set(out.map(i => i.sourceRef.id));
  const [findings, risks] = await Promise.all([repo.listFindings({ highRiskOnly: true }), repo.listRisks()]);
  for (const f of findings) {
    if (out.length >= limit) break;
    if (!existIds.has(f.id)) {
      existIds.add(f.id);
      out.push({
        level: f.severity,
        title: f.title,
        evidence: `${f.category}｜${f.projectName}｜金额 ${f.amountWan} 万元｜状态 ${f.status}`,
        suggestion: '优先核查高严重度问题的整改措施、证据链与责任落实，必要时发起整改任务。',
        sourceRef: makeRef('finding', f.id, f.title, ROUTES.findingList, 'finding.total')
      });
    }
  }
  for (const r of risks.filter(x => x.level === 'HIGH')) {
    if (out.length >= limit) break;
    if (!existIds.has(r.id)) {
      existIds.add(r.id);
      out.push({
        level: 'HIGH',
        title: r.title,
        evidence: `${r.dimension} 维度｜责任人 ${r.owner}｜剩余分 ${r.residualScore}｜状态 ${r.status}`,
        suggestion: '复核高风险控制设计与运行有效性，补充应对措施并指定责任人。',
        sourceRef: makeRef('risk', r.id, r.title, ROUTES.riskList, 'risk.total')
      });
    }
  }
  return out.slice(0, limit);
}

/** 兜底保证 evidenceChecklist ≥3：主清单为空时改取 ITGC 证据清单（仓储动态构造）。 */
async function ensureEvidenceItems(
  repo: ReturnType<typeof resolveRepo>,
  items: EvidenceChecklistItem[]
): Promise<EvidenceChecklistItem[]> {
  if (items.length >= 3) return items;
  const itData = await repo.evidenceChecklist({ domain: 'it' });
  const merged = [...items];
  for (const item of itData.items || []) {
    if (merged.length >= 8) break;
    merged.push(item);
  }
  return merged;
}

export const pageAnalyzeCapabilities: AuditCapability[] = [
  {
    id: 'audit.page.analyze',
    title: 'AI 页面风险分析',
    description:
      '按当前 /audit 页面聚合真实风险/问题/整改条目与证据核验状态，输出风险清单、证据清单、关键指标与下一步动作；只读分析。',
    kind: 'ANALYZE',
    domain: 'page',
    requiresApproval: false,
    inputSchema: objectSchema({
      path: { type: 'string', description: '页面路径，支持 /audit/... 或缺省 /audit/dashboard' },
      focus: { type: 'string', description: '可选分析重点' }
    }),
    outputSchema: EMPTY_OUTPUT_SCHEMA,
    async execute(input: unknown, ctx: CapabilityContext): Promise<CapabilityResult> {
      const { descriptor: d } = await resolvePageDescriptor(input);
      const repo = resolveRepo(ctx);
      const refs: AuditObjectRef[] = [pageSourceRef(d)];
      const blocks = [];

      const kpi = buildPageKpiBlock(d, `本页分析指标（${d.title}）`);
      blocks.push(kpi.block);
      refs.push(...kpi.refs);

      const spec = await loadPageTable(repo, d);

      const riskItems = await ensureRiskItems(repo, await loadPageRiskItems(repo, spec, 6), 6);
      const riskRefs = riskItems.map(i => i.sourceRef);
      blocks.push(
        riskBlock('本页风险分析（真实风险/问题/整改台账，按等级与页面上下文排序）', riskItems, {
          refs: riskRefs,
          fallbackRoute: d.fullPath || ROUTES.dashboard
        })
      );
      refs.push(...riskRefs);

      const evidenceItems = await ensureEvidenceItems(repo, await loadPageEvidenceItems(repo, 8));
      const evidenceRef = makeRef(
        'evidence',
        'evidence-checklist',
        '审计证据核验清单（ctx.repo）',
        ROUTES.evidenceList,
        'evidence.ready'
      );
      blocks.push(
        evidenceBlock('证据链核验清单（READY / PARTIAL / MISSING）', evidenceItems, {
          refs: [evidenceRef],
          fallbackRoute: d.fullPath || ROUTES.evidenceList
        })
      );
      refs.push(evidenceRef);
      evidenceItems.forEach(i => {
        if (i.objectRef) refs.push(i.objectRef);
      });

      const next = buildPageNextActions(d, 'analyze');
      blocks.push(next);
      refs.push(...next.sourceRefs);

      return makeResult(blocks, dedupeRefs(refs), true);
    }
  }
];
