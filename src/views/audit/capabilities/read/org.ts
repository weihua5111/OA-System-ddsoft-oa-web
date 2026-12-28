/**
 * 20261227-chenweihua：组织能力 —— audit.org.list（对象中心必需）。
 */
import type { AuditCapability } from '../types';
import { resolveRepo } from '../repository';
import { cardsBlock, makeRef, makeResult } from '../shared/blocks';
import { EMPTY_OUTPUT_SCHEMA, ROUTES, objectSchema } from '../shared/capability';

export const orgCapabilities: AuditCapability[] = [
  {
    id: 'audit.org.list',
    title: '审计组织清单',
    description: '返回集团—板块—子公司组织对象，供对象中心与按组织筛选使用。',
    kind: 'READ',
    domain: 'org',
    quick: true,
    requiresApproval: false,
    inputSchema: objectSchema({}),
    outputSchema: EMPTY_OUTPUT_SCHEMA,
    async execute(_input, ctx) {
      const repo = resolveRepo(ctx);
      const rows = await repo.listOrgs();
      const refs = [makeRef('org', 'org-list', '内控组织与职责', ROUTES.orgGrc, 'org.total')];
      const cards = cardsBlock(
        `审计相关组织（${rows.length}）`,
        rows.map(o => ({
          type: 'org' as const,
          id: o.id,
          title: o.name,
          status: o.level,
          route: ROUTES.orgGrc,
          description: `${o.sector}；负责人 ${o.leader}${o.parent ? `；上级 ${o.parent}` : ''}`,
          metrics: [
            { label: '板块', value: o.sector },
            { label: '层级', value: o.level },
            { label: '负责人', value: o.leader }
          ]
        })),
        { refs, fallbackRoute: ROUTES.orgGrc }
      );
      return makeResult([cards], refs);
    }
  }
];
