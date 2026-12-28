/**
 * 20261227-chenweihua：合规义务与法规检索 —— audit.compliance.obligation.list / audit.regulation.search。
 */
import type { AuditCapability } from '../types';
import { resolveRepo } from '../repository';
import { emptyResult, kpiBlock, kpiItem, makeRef, makeResult, tableBlock } from '../shared/blocks';
import { EMPTY_OUTPUT_SCHEMA, ROUTES, asObject, objectSchema, str } from '../shared/capability';

export const complianceCapabilities: AuditCapability[] = [
  {
    id: 'audit.compliance.obligation.list',
    title: '合规义务清单',
    description: '返回合规义务库：法规条款、适用场景、责任组织、期限与状态。',
    kind: 'READ',
    domain: 'compliance',
    quick: true,
    requiresApproval: false,
    inputSchema: objectSchema({ domain: { type: 'string' }, status: { type: 'string' } }),
    outputSchema: EMPTY_OUTPUT_SCHEMA,
    async execute(input, ctx) {
      const a = asObject(input);
      const repo = resolveRepo(ctx);
      const rows = await repo.listObligations({ domain: str(a.domain), status: str(a.status) });
      const refs = [
        makeRef(
          'regulation',
          'obligation-list',
          '合规义务库',
          ROUTES.complianceObligation,
          'compliance.obligationTotal'
        )
      ];
      if (!rows.length) return emptyResult('当前筛选条件下没有合规义务。', refs, ROUTES.complianceObligation);
      const kpi = kpiBlock(
        '合规义务概览',
        [
          kpiItem('total', '义务总数', rows.length, refs[0], '项', 'primary'),
          kpiItem('effective', '现行有效', rows.filter(o => o.status === 'EFFECTIVE').length, refs[0], '项', 'success'),
          kpiItem('review', '待复核', rows.filter(o => o.status === 'PENDING_REVIEW').length, refs[0], '项', 'warning')
        ],
        { refs, fallbackRoute: ROUTES.complianceObligation }
      );
      const table = tableBlock(
        '合规义务清单',
        [
          { key: 'id', label: '编号', width: '120px' },
          { key: 'title', label: '义务要求' },
          { key: 'regulation', label: '法规依据' },
          { key: 'clause', label: '条款', width: '110px' },
          { key: 'scenario', label: '适用场景' },
          { key: 'ownerOrg', label: '责任组织', width: '170px' },
          { key: 'dueDate', label: '期限', width: '110px' },
          { key: 'status', label: '状态', width: '100px', format: 'status' }
        ],
        rows.map(o => ({ ...o })),
        { refs, fallbackRoute: ROUTES.complianceObligation }
      );
      return makeResult([kpi, table], refs);
    }
  },
  {
    id: 'audit.regulation.search',
    title: '法规制度检索',
    description: '按关键词检索法律法规与制度条款（标题/文号/发布机关/场景/标签）。',
    kind: 'READ',
    domain: 'compliance',
    quick: true,
    requiresApproval: false,
    inputSchema: objectSchema({ keyword: { type: 'string' }, query: { type: 'string' } }),
    outputSchema: EMPTY_OUTPUT_SCHEMA,
    async execute(input, ctx) {
      const a = asObject(input);
      const keyword = str(a.keyword || a.query);
      const repo = resolveRepo(ctx);
      const rows = await repo.searchRegulations(keyword);
      const refs = [makeRef('regulation', 'regulation-search', '法规制度库', ROUTES.rulebookList, 'regulation.total')];
      if (!rows.length)
        return emptyResult(`未检索到与“${keyword}”相关的法规制度，请更换关键词。`, refs, ROUTES.rulebookList);
      const table = tableBlock(
        `法规制度（${rows.length}）`,
        [
          { key: 'id', label: '编号', width: '90px' },
          { key: 'title', label: '名称' },
          { key: 'code', label: '文号', width: '200px' },
          { key: 'issuer', label: '发布机关', width: '170px' },
          { key: 'clause', label: '相关条款', width: '160px' },
          { key: 'scenario', label: '适用场景' },
          { key: 'effectiveness', label: '效力状态', width: '100px', format: 'status' }
        ],
        rows.map(r => ({ ...r, keywords: r.keywords.join('、') })),
        { refs, fallbackRoute: ROUTES.rulebookList }
      );
      return makeResult([table], refs);
    }
  }
];
