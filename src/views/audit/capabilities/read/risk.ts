/**
 * 20261227-chenweihua：风险能力 —— audit.risk.list / get / analyze。
 */
import type { AuditCapability } from '../types';
import { resolveRepo } from '../repository';
import {
  chartBlock,
  emptyResult,
  kpiBlock,
  kpiItem,
  makeRef,
  makeResult,
  riskBlock,
  tableBlock
} from '../shared/blocks';
import { EMPTY_OUTPUT_SCHEMA, ROUTES, asObject, objectSchema, str } from '../shared/capability';

const riskRef = makeRef('risk', 'risk-register', '风险登记册', ROUTES.riskList, 'risk.total');

export const riskCapabilities: AuditCapability[] = [
  {
    id: 'audit.risk.list',
    title: '风险清单',
    description: '按等级/状态/关键词返回风险登记册演示数据。',
    kind: 'READ',
    domain: 'risk',
    quick: true,
    requiresApproval: false,
    inputSchema: objectSchema({
      severity: { type: 'string', enum: ['HIGH', 'MID', 'LOW'] },
      status: { type: 'string' },
      keyword: { type: 'string' }
    }),
    outputSchema: EMPTY_OUTPUT_SCHEMA,
    async execute(input, ctx) {
      const a = asObject(input);
      const repo = resolveRepo(ctx);
      const rows = await repo.listRisks({ severity: str(a.severity), status: str(a.status), keyword: str(a.keyword) });
      const refs = [riskRef];
      if (!rows.length) return emptyResult('当前筛选条件下没有风险记录。', refs, ROUTES.riskList);
      const table = tableBlock(
        `风险清单（${rows.length}）`,
        [
          { key: 'id', label: '编号', width: '130px' },
          { key: 'title', label: '风险描述' },
          { key: 'dimension', label: '维度', width: '90px' },
          { key: 'level', label: '等级', width: '80px', format: 'status' },
          { key: 'inherentScore', label: '固有分值', width: '90px', align: 'right', format: 'number' },
          { key: 'residualScore', label: '剩余分值', width: '90px', align: 'right', format: 'number' },
          { key: 'owner', label: '责任人', width: '110px' },
          { key: 'status', label: '状态', width: '110px', format: 'status' }
        ],
        rows.map(r => ({ ...r })),
        { refs, fallbackRoute: ROUTES.riskList, drillRoute: ROUTES.riskHeatmap }
      );
      return makeResult([table], refs);
    }
  },
  {
    id: 'audit.risk.get',
    title: '风险详情',
    description: '按风险 ID 获取单条风险详情与描述。',
    kind: 'READ',
    domain: 'risk',
    requiresApproval: false,
    inputSchema: objectSchema({ id: { type: 'string', required: true } }, ['id']),
    outputSchema: EMPTY_OUTPUT_SCHEMA,
    async execute(input, ctx) {
      const a = asObject(input);
      const id = str(a.id);
      const repo = resolveRepo(ctx);
      const risk = await repo.getRisk(id);
      const refs = [makeRef('risk', id || 'unknown', risk?.title, ROUTES.riskList, 'risk.total')];
      if (!risk) return emptyResult(`未找到风险 ${id}。`, refs, ROUTES.riskList);
      const table = tableBlock(
        risk.title,
        [
          { key: 'field', label: '字段', width: '140px' },
          { key: 'value', label: '内容' }
        ],
        [
          { field: '风险编号', value: risk.id },
          { field: '风险维度', value: risk.dimension },
          { field: '风险等级', value: risk.level },
          { field: '固有/剩余分值', value: `${risk.inherentScore} / ${risk.residualScore}` },
          { field: '责任人', value: risk.owner },
          { field: '状态', value: risk.status },
          { field: '风险描述', value: risk.description }
        ],
        { refs, fallbackRoute: ROUTES.riskList }
      );
      return makeResult([table], refs);
    }
  },
  {
    id: 'audit.risk.analyze',
    title: '风险分析',
    description: '汇总风险等级分布与维度分布，输出 KPI、柱状图与高风险清单。',
    kind: 'ANALYZE',
    domain: 'risk',
    quick: true,
    requiresApproval: false,
    inputSchema: objectSchema({ dimension: { type: 'string' } }),
    outputSchema: EMPTY_OUTPUT_SCHEMA,
    async execute(input, ctx) {
      const a = asObject(input);
      const repo = resolveRepo(ctx);
      const stats = await repo.riskAnalysis();
      const rows = await repo.listRisks({ keyword: str(a.dimension) });
      const refs = [riskRef, makeRef('risk', 'risk-heatmap', '风险热力图', ROUTES.riskHeatmap, 'risk.byDimension')];
      const kpi = kpiBlock(
        '风险画像',
        [
          kpiItem('total', '风险总数', stats.total, refs[0], '项', 'primary'),
          kpiItem('high', '高风险', stats.high, refs[0], '项', 'danger'),
          kpiItem('mid', '中风险', stats.mid, refs[0], '项', 'warning'),
          kpiItem('low', '低风险', stats.low, refs[0], '项', 'success')
        ],
        { refs, fallbackRoute: ROUTES.riskHeatmap }
      );
      const chart = chartBlock(
        '各维度风险数量（含高风险）',
        {
          chartType: 'bar',
          categories: stats.byDimension.map(d => d.dimension),
          series: [
            { name: '风险数', data: stats.byDimension.map(d => d.count) },
            { name: '高风险', data: stats.byDimension.map(d => d.high) }
          ],
          unit: '项'
        },
        { refs, fallbackRoute: ROUTES.riskHeatmap }
      );
      const risks = riskBlock(
        '高风险提示',
        rows
          .filter(r => r.level === 'HIGH')
          .slice(0, 8)
          .map(r => ({
            level: r.level,
            title: r.title,
            evidence: `维度 ${r.dimension}；固有 ${r.inherentScore} / 剩余 ${r.residualScore}；责任人 ${r.owner}。${r.description}`,
            suggestion: '落实风险责任人与缓释措施，关联控制测试与审计发现，跟踪至整改闭环。',
            sourceRef: makeRef('risk', r.id, r.title, ROUTES.riskList, 'risk.high')
          })),
        { refs, fallbackRoute: ROUTES.riskHeatmap }
      );
      return makeResult([kpi, chart, risks], refs);
    }
  }
];
