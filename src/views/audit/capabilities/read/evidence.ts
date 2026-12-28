/**
 * 20261227-chenweihua：证据能力 —— audit.evidence.checklist / gap。
 * domain='it' 时返回 ITGC 证据核验清单（READY/PARTIAL/MISSING，来源 ITGC 控制测试数据）。
 */
import type { AuditCapability } from '../types';
import { resolveRepo } from '../repository';
import { emptyResult, evidenceBlock, kpiBlock, kpiItem, makeRef, makeResult } from '../shared/blocks';
import { EMPTY_OUTPUT_SCHEMA, ROUTES, asObject, objectSchema, str, strArray } from '../shared/capability';

export const evidenceCapabilities: AuditCapability[] = [
  {
    id: 'audit.evidence.checklist',
    title: '证据核验清单',
    description: '按领域/控制返回证据清单与 READY/PARTIAL/MISSING 汇总；domain=it 返回 ITGC 证据核验清单。',
    kind: 'READ',
    domain: 'evidence',
    quick: true,
    requiresApproval: false,
    inputSchema: objectSchema({
      domain: { type: 'string', description: '领域，如 it；缺省返回核心审计证据' },
      controlIds: { type: 'array', items: { type: 'string' } },
      projectId: { type: 'string' },
      findingIds: { type: 'array', items: { type: 'string' } }
    }),
    outputSchema: EMPTY_OUTPUT_SCHEMA,
    async execute(input, ctx) {
      const a = asObject(input);
      const domain = str(a.domain);
      const controlIds = strArray(a.controlIds);
      const repo = resolveRepo(ctx);
      const data = await repo.evidenceChecklist({
        domain,
        controlIds,
        projectId: str(a.projectId),
        findingIds: strArray(a.findingIds)
      });
      const isIt = domain === 'it' || controlIds.length > 0;
      const route = isIt ? ROUTES.specialIt : ROUTES.evidenceList;
      const refs = [
        makeRef(
          'evidence',
          isIt ? 'itgc-evidence' : 'evidence-checklist',
          isIt ? 'ITGC 证据核验' : '审计证据清单',
          route,
          isIt ? 'itgc.evidence' : 'evidence.ready'
        )
      ];
      if (!data.items.length) return emptyResult('当前条件下没有证据核验项。', refs, route);
      const kpi = kpiBlock(
        '证据状态汇总',
        [
          kpiItem('ready', '已具备 READY', data.summary.READY, refs[0], '项', 'success'),
          kpiItem('partial', '部分具备 PARTIAL', data.summary.PARTIAL, refs[0], '项', 'warning'),
          kpiItem('missing', '缺失 MISSING', data.summary.MISSING, refs[0], '项', 'danger')
        ],
        { refs, fallbackRoute: route }
      );
      const block = evidenceBlock(
        isIt ? 'ITGC 证据核验清单（来自控制测试与证据份数规则）' : '审计证据核验清单',
        data.items,
        { refs, fallbackRoute: route }
      );
      return makeResult([kpi, block], refs);
    }
  },
  {
    id: 'audit.evidence.gap',
    title: '证据缺口分析',
    description: '返回缺失与部分具备的证据清单，提示补证方向。',
    kind: 'ANALYZE',
    domain: 'evidence',
    requiresApproval: false,
    inputSchema: objectSchema({ projectId: { type: 'string' } }),
    outputSchema: EMPTY_OUTPUT_SCHEMA,
    async execute(input, ctx) {
      const a = asObject(input);
      const repo = resolveRepo(ctx);
      const gap = await repo.evidenceGap({ projectId: str(a.projectId) });
      const refs = [makeRef('evidence', 'evidence-gap', '证据缺口', ROUTES.evidenceList, 'evidence.missing')];
      const items = [
        ...gap.missing.map(e => ({
          item: e.item,
          status: 'MISSING' as const,
          source: `${e.source}（${e.id}）${e.note ? `；${e.note}` : ''}`,
          objectRef: makeRef('evidence', e.id, e.item, ROUTES.evidenceList)
        })),
        ...gap.partial.map(e => ({
          item: e.item,
          status: 'PARTIAL' as const,
          source: `${e.source}（${e.id}）${e.note ? `；${e.note}` : ''}`,
          objectRef: makeRef('evidence', e.id, e.item, ROUTES.evidenceList)
        }))
      ];
      if (!items.length) return emptyResult('当前项目证据链完整，未发现缺口。', refs, ROUTES.evidenceList);
      const kpi = kpiBlock(
        '证据缺口',
        [
          kpiItem('missing', '缺失证据', gap.missing.length, refs[0], '项', 'danger'),
          kpiItem('partial', '部分具备', gap.partial.length, refs[0], '项', 'warning')
        ],
        { refs, fallbackRoute: ROUTES.evidenceList }
      );
      const block = evidenceBlock('待补证据清单', items, { refs, fallbackRoute: ROUTES.evidenceList });
      return makeResult([kpi, block], refs);
    }
  }
];
