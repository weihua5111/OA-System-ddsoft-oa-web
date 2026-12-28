/**
 * 20261227-chenweihua：审计发现能力 —— audit.finding.list / get（analyze 见 analyze/domain.ts）。
 */
import type { AuditCapability } from '../types';
import { resolveRepo } from '../repository';
import { emptyResult, makeRef, makeResult, nextActionsBlock, tableBlock } from '../shared/blocks';
import { EMPTY_OUTPUT_SCHEMA, ROUTES, asObject, bool, num, objectSchema, str } from '../shared/capability';

const findingRef = makeRef('finding', 'finding-list', '审计问题台账', ROUTES.findingList, 'finding.total');

export const findingCapabilities: AuditCapability[] = [
  {
    id: 'audit.finding.list',
    title: '审计问题清单',
    description: '按状态/严重程度/未闭环/高风险筛选问题，支持 limit；返回表格与整改下一步动作（S5 主入口）。',
    kind: 'READ',
    domain: 'finding',
    quick: true,
    requiresApproval: false,
    inputSchema: objectSchema({
      status: { type: 'string', enum: ['OPEN', 'RECTIFYING', 'CLOSED'] },
      severity: { type: 'string', enum: ['HIGH', 'MID', 'LOW'] },
      unclosedOnly: { type: 'boolean', default: false },
      highRiskOnly: { type: 'boolean', default: false },
      limit: { type: 'number', default: 50 }
    }),
    outputSchema: EMPTY_OUTPUT_SCHEMA,
    async execute(input, ctx) {
      const a = asObject(input);
      const repo = resolveRepo(ctx);
      const rows = await repo.listFindings({
        status: str(a.status),
        severity: str(a.severity),
        unclosedOnly: bool(a.unclosedOnly),
        highRiskOnly: bool(a.highRiskOnly),
        limit: num(a.limit, 50)
      });
      const refs = [findingRef];
      if (!rows.length) {
        return emptyResult('当前筛选条件下没有审计问题（可能已全部闭环）。可放宽筛选条件。', refs, ROUTES.findingList);
      }
      const table = tableBlock(
        `审计问题（${rows.length}）`,
        [
          { key: 'id', label: '问题编号', width: '130px' },
          { key: 'title', label: '问题标题' },
          { key: 'category', label: '类别', width: '100px' },
          { key: 'severity', label: '严重程度', width: '90px', format: 'status' },
          { key: 'amountWan', label: '金额(万元)', width: '110px', align: 'right', format: 'wan' },
          { key: 'status', label: '整改状态', width: '100px', format: 'status' },
          { key: 'owner', label: '责任单位', width: '180px' },
          { key: 'dueAt', label: '整改期限', width: '110px' },
          { key: 'projectName', label: '所属项目' }
        ],
        rows.map(f => ({ ...f })),
        {
          refs,
          fallbackRoute: ROUTES.findingList,
          drillRoute: ROUTES.findingList,
          pageSize: num(a.limit, 20) || 20,
          total: rows.length,
          rowActions: [
            {
              id: 'finding-suggest-remediation',
              label: '生成整改建议',
              kind: 'CAPABILITY',
              capabilityId: 'audit.remediation.suggest',
              params: { unclosedOnly: true, highRiskOnly: bool(a.highRiskOnly) }
            }
          ]
        }
      );
      const next = nextActionsBlock(
        '下一步',
        [
          {
            label: '为上述问题生成整改建议',
            kind: 'CAPABILITY',
            capabilityId: 'audit.remediation.suggest',
            params: { unclosedOnly: bool(a.unclosedOnly, true), highRiskOnly: bool(a.highRiskOnly, true) }
          },
          {
            label: '发起整改任务（需审批）',
            kind: 'CAPABILITY',
            capabilityId: 'audit.remediation.create',
            requiresApproval: true,
            params: { findingId: rows[0]?.id }
          },
          { label: '进入问题台账', kind: 'ROUTE', route: ROUTES.findingList }
        ],
        { refs, fallbackRoute: ROUTES.findingList }
      );
      return makeResult([table, next], refs);
    }
  },
  {
    id: 'audit.finding.get',
    title: '问题详情',
    description: '按问题 ID 返回问题描述、依据、金额、责任与整改状态。',
    kind: 'READ',
    domain: 'finding',
    requiresApproval: false,
    inputSchema: objectSchema({ id: { type: 'string', required: true } }, ['id']),
    outputSchema: EMPTY_OUTPUT_SCHEMA,
    async execute(input, ctx) {
      const a = asObject(input);
      const id = str(a.id);
      const repo = resolveRepo(ctx);
      const f = await repo.getFinding(id);
      const refs = [makeRef('finding', id || 'unknown', f?.title, ROUTES.findingList, 'finding.total')];
      if (!f) return emptyResult(`未找到问题 ${id}。`, refs, ROUTES.findingList);
      const table = tableBlock(
        f.title,
        [
          { key: 'field', label: '字段', width: '140px' },
          { key: 'value', label: '内容' }
        ],
        [
          { field: '问题编号', value: f.id },
          { field: '问题类别', value: f.category },
          { field: '严重程度', value: f.severity },
          { field: '涉及金额(万元)', value: f.amountWan },
          { field: '整改状态', value: f.status },
          { field: '责任单位', value: f.owner },
          { field: '整改期限', value: f.dueAt },
          { field: '所属项目', value: f.projectName },
          { field: '问题描述', value: f.description },
          { field: '定性依据', value: f.basis }
        ],
        { refs, fallbackRoute: ROUTES.findingList }
      );
      return makeResult([table], refs);
    }
  }
];
