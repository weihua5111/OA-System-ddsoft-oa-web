/**
 * 20261227-chenweihua：整改能力 —— audit.remediation.list（suggest/create 见 analyze 与 write）。
 */
import type { AuditCapability } from '../types';
import { resolveRepo } from '../repository';
import { emptyResult, makeRef, makeResult, tableBlock } from '../shared/blocks';
import { EMPTY_OUTPUT_SCHEMA, ROUTES, asObject, objectSchema, str, strArray } from '../shared/capability';

export const remediationListCapabilities: AuditCapability[] = [
  {
    id: 'audit.remediation.list',
    title: '整改任务清单',
    description: '返回整改台账；审批执行器新建的整改记录以 created=true 标记并可在此查询（内存态）。',
    kind: 'READ',
    domain: 'remediation',
    quick: true,
    requiresApproval: false,
    inputSchema: objectSchema({
      status: { type: 'string' },
      findingIds: { type: 'array', items: { type: 'string' } },
      keyword: { type: 'string' }
    }),
    outputSchema: EMPTY_OUTPUT_SCHEMA,
    async execute(input, ctx) {
      const a = asObject(input);
      const repo = resolveRepo(ctx);
      const rows = await repo.listRemediations({
        status: str(a.status),
        findingIds: strArray(a.findingIds),
        keyword: str(a.keyword)
      });
      const refs = [
        makeRef('remediation', 'remediation-dashboard', '整改看板', ROUTES.remediationDashboard, 'remediation.total')
      ];
      if (!rows.length)
        return emptyResult('当前没有整改任务，可从高风险问题发起整改建议。', refs, ROUTES.remediationDashboard);
      const table = tableBlock(
        `整改任务（${rows.length}，含本次新建 ${rows.filter(r => r.created).length} 条）`,
        [
          { key: 'id', label: '整改编号', width: '130px' },
          { key: 'findingId', label: '问题编号', width: '130px' },
          { key: 'findingTitle', label: '问题/整改事项' },
          { key: 'owner', label: '责任人/单位', width: '200px' },
          { key: 'dueAt', label: '期限', width: '110px' },
          { key: 'status', label: '状态', width: '110px', format: 'status' },
          { key: 'created', label: '本次新建', width: '90px', format: 'status' },
          { key: 'createdAt', label: '创建时间', width: '170px' }
        ],
        rows.map(r => ({
          id: r.id,
          findingId: r.findingId,
          findingTitle: r.findingTitle,
          owner: r.owner,
          dueAt: r.dueAt,
          status: r.status,
          created: r.created ? '是' : '否',
          createdAt: r.createdAt
        })),
        { refs, fallbackRoute: ROUTES.remediationDashboard }
      );
      return makeResult([table], refs);
    }
  }
];
