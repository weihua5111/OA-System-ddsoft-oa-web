/**
 * 20261228 任务 B：页面级 AI 原生能力 —— audit.page.draft（DRAFT）。
 *
 * 契约 §3.2：
 * - draftDocument 至少 3 节，内容基于本页指标/KPI 与真实台账行；
 * - exportFormats 固定 CSV/WORD/PRINT，footer 注明 AI 草稿与数据来源；
 * - 可选 nextActions；dataReady:true、sourceRefs 非空；只生成结构化草稿，不写业务数据。
 */
import type { AuditCapability, CapabilityContext, CapabilityResult } from '../types';
import type { AuditObjectRef } from '../../semantic/objects';
import type { DraftSectionData } from '../../blocks/types';
import { resolveRepo } from '../repository';
import { draftBlock, makeRef, makeResult } from '../shared/blocks';
import { EMPTY_OUTPUT_SCHEMA, ROUTES, asObject, objectSchema, str } from '../shared/capability';
import {
  buildPageKpiBlock,
  buildPageNextActions,
  dedupeRefs,
  loadPageRiskItems,
  loadPageTable,
  pageSourceRef,
  resolvePageDescriptor,
  statusLabel
} from '../read/page';

const ALL_FORMATS = ['CSV', 'WORD', 'PRINT'] as const;

function clip(text: string, max = 180): string {
  const s = String(text || '')
    .replace(/\s+/g, ' ')
    .trim();
  return s.length > max ? `${s.slice(0, max)}…` : s;
}

export const pageDraftCapabilities: AuditCapability[] = [
  {
    id: 'audit.page.draft',
    title: 'AI 页面报告草稿',
    description:
      '基于当前 /audit 页面的统一指标、真实台账行、风险与整改状态生成结构化报告草稿（≥3 节，支持 CSV/WORD/PRINT 导出）；不写业务数据。',
    kind: 'DRAFT',
    domain: 'page',
    requiresApproval: false,
    inputSchema: objectSchema({
      path: { type: 'string', description: '页面路径，支持 /audit/... 或缺省 /audit/dashboard' },
      topic: { type: 'string', description: '可选报告主题/关注重点' }
    }),
    outputSchema: EMPTY_OUTPUT_SCHEMA,
    async execute(input: unknown, ctx: CapabilityContext): Promise<CapabilityResult> {
      const a = asObject(input);
      const topic = str(a.topic);
      const { descriptor: d } = await resolvePageDescriptor(input);
      const repo = resolveRepo(ctx);
      const refs: AuditObjectRef[] = [pageSourceRef(d)];

      const kpi = buildPageKpiBlock(d, `草稿指标口径（${d.title}）`);
      refs.push(...kpi.refs);
      const metricItems = kpi.block.data.items;

      const spec = await loadPageTable(repo, d);
      refs.push(spec.ref);
      const riskItems = await loadPageRiskItems(repo, spec, 5);
      riskItems.forEach(i => refs.push(i.sourceRef));

      // 整改域实时口径：直接读当前仓储，保证运行时新建 REC 进入草稿
      const remediations = await Promise.resolve(repo.listRemediations()).catch(
        () => [] as Awaited<ReturnType<typeof repo.listRemediations>>
      );
      const openRemediations = remediations.filter(r => r.status !== 'CLOSED' && r.status !== 'VERIFIED');
      const remediationRef = makeRef(
        'remediation',
        'remediation-dashboard',
        '整改看板（含运行时新建整改单）',
        ROUTES.remediationDashboard,
        'remediation.total'
      );
      refs.push(remediationRef);

      const sections: DraftSectionData[] = [];

      // 第一节：页面概览与指标
      const overviewPoints: string[] = [
        `页面标题：${d.title}（${d.fullPath || `/audit/${d.routePath}`}）`,
        `所属分组：${d.group || '未分组'}；业务大类：${d.category || '未分类'}；页面域：${d.domain}`,
        `页面解析口径：path=${d.path || d.routePath}，动态参数=${Object.keys(d.params || {}).length ? JSON.stringify(d.params) : '无'}。`
      ];
      metricItems.forEach(item => {
        overviewPoints.push(
          `• ${item.label}：${item.value === null || item.value === undefined ? '—' : item.value}${item.unit ? ` ${item.unit}` : ''}（来源：${item.sourceRef.metricKey || item.sourceRef.id}）`
        );
      });
      if (topic) overviewPoints.push(`本次报告主题/关注重点：${topic}（AI 按该重点组织草稿，需审计人员复核）。`);
      sections.push({ heading: '一、页面概览与关键指标', points: overviewPoints });

      // 第二节：台账数据与分布
      const tablePoints: string[] = [
        `本页主台账：${spec.title}；仓储实时总数 ${spec.total} 条，下表/草稿列示前 ${spec.rows.length} 条（分页口径 page=1/pageSize=8）。`
      ];
      spec.rows.slice(0, 6).forEach((row, idx) => {
        const name = str(row.title ?? row.name ?? row.findingTitle ?? row.item ?? row.id, '未命名记录');
        const id = str(row.id ?? row.findingId ?? row.code, '');
        const status = row.status !== undefined ? `；状态：${statusLabel(row.status)}` : '';
        tablePoints.push(`• ${idx + 1}. ${id ? `[${id}] ` : ''}${clip(name, 80)}${status}`);
      });
      if (spec.chart) {
        const chartData = spec.chart.data;
        const series = chartData.series[0]?.data || [];
        const dist = chartData.categories.map((c, i) => `${c} ${series[i] ?? 0}`).join('，');
        tablePoints.push(
          `分布统计（${chartData.chartType}）：${dist}${chartData.unit ? `（单位：${chartData.unit}）` : ''}。`
        );
      }
      if (spec.notice) tablePoints.push(`数据说明：${spec.notice}`);
      sections.push({ heading: '二、台账数据与分布分析', points: tablePoints });

      // 第三节：主要风险与关注事项
      const riskPoints: string[] = [];
      if (riskItems.length) {
        riskItems.forEach((item, idx) => {
          riskPoints.push(
            `• ${idx + 1}. [${item.level}] ${clip(item.title, 90)}；事实/证据：${clip(item.evidence, 200)}；建议：${clip(item.suggestion, 140)}`
          );
        });
      } else {
        riskPoints.push('当前页面台账未直接返回风险条目，建议结合风险登记册与问题台账复核（未编造风险事实）。');
      }
      sections.push({ heading: '三、主要风险与关注事项', points: riskPoints });

      // 第四节：整改与下一步建议
      const actionPoints: string[] = [
        `整改台账实时口径：共 ${remediations.length} 单，其中未闭环 ${openRemediations.length} 单；S5 写链审批执行后新建的整改单会即时计入本统计与整改看板。`,
        '对未闭环高风险问题优先发起整改建议，明确责任人、整改措施、完成期限与验收标准，整改证据按问题编号归档。',
        '可在 AI 原生工作台继续执行「AI 分析本页」「AI 生成本页草稿」，或使用固定写链 prompt「给未闭环高风险问题生成整改建议并发起整改任务」。',
        '整改完成后提交佐证材料并申请销号验收，重大问题纳入审计报告与后续跟踪审计。'
      ];
      if (openRemediations.length) {
        openRemediations.slice(0, 3).forEach(r => {
          actionPoints.push(
            `• 跟踪项 ${r.id}：${clip(r.findingTitle, 70)}（${r.owner}，期限 ${r.dueAt}，状态 ${statusLabel(r.status)}）`
          );
        });
      }
      sections.push({ heading: '四、整改跟踪与下一步建议', points: actionPoints });

      // 第五节：复核与导出说明
      const now = typeof ctx.now === 'function' ? ctx.now() : new Date().toISOString();
      sections.push({
        heading: '五、复核、导出与数据来源',
        points: [
          `本草稿由 AI 原生能力 audit.page.draft 基于当前演示仓储（ctx.repo）与 semantic/metrics 统一指标生成，生成时间：${now}。`,
          '草稿中的数量、状态与台账行均来自真实演示数据；AI 文本仅供审计人员参考，事实认定、法规适用与定性以审计证据和复核结论为准。',
          '支持导出格式：CSV（台账数据）、WORD（报告文稿）、PRINT（打印/PDF）；导出动作由块渲染层消费，能力层不触发下载。',
          `主要来源引用：${d.title} 页面描述器、${spec.ref.title || spec.ref.id}、${remediationRef.title || remediationRef.id} 及统一指标引用。`
        ]
      });

      const doc = draftBlock(
        `${d.title} · AI 页面报告草稿`,
        {
          title: `${d.title}（${d.fullPath || `/audit/${d.routePath}`}）AI 原生报告草稿`,
          sections,
          exportFormats: [...ALL_FORMATS],
          footer:
            'AI 生成草稿，仅供审计人员复核；数据来自当前审计演示仓储与统一指标层，刷新后运行时新建记录复位。导出格式：CSV / WORD / PRINT。'
        },
        { refs: dedupeRefs(refs), fallbackRoute: d.fullPath || ROUTES.dashboard }
      );

      const next = buildPageNextActions(d, 'draft');
      const finalRefs = dedupeRefs([...refs, ...next.sourceRefs]);
      return makeResult([doc, next], finalRefs, true);
    }
  }
];
