/**
 * 20261227-chenweihua：审计项目与程序能力 —— project.list/get/overview、procedure.list/checklist。
 */
import type { AuditCapability } from '../types';
import { resolveRepo } from '../repository';
import { emptyResult, kpiBlock, kpiItem, makeRef, makeResult, tableBlock } from '../shared/blocks';
import { EMPTY_OUTPUT_SCHEMA, ROUTES, asObject, objectSchema, str } from '../shared/capability';

const projectRef = makeRef('project', 'project-list', '审计项目台账', ROUTES.projectList, 'project.total');

export const projectCapabilities: AuditCapability[] = [
  {
    id: 'audit.project.list',
    title: '审计项目清单',
    description: '按状态/关键词返回审计项目台账（含专项与核心审计项目）。',
    kind: 'READ',
    domain: 'project',
    quick: true,
    requiresApproval: false,
    inputSchema: objectSchema({ status: { type: 'string' }, keyword: { type: 'string' } }),
    outputSchema: EMPTY_OUTPUT_SCHEMA,
    async execute(input, ctx) {
      const a = asObject(input);
      const repo = resolveRepo(ctx);
      const rows = await repo.listProjects({ status: str(a.status), keyword: str(a.keyword) });
      const refs = [projectRef];
      if (!rows.length) return emptyResult('当前筛选条件下没有审计项目。', refs, ROUTES.projectList);
      const table = tableBlock(
        `审计项目（${rows.length}）`,
        [
          { key: 'code', label: '项目编号', width: '120px' },
          { key: 'name', label: '项目名称' },
          { key: 'auditedOrg', label: '被审计单位', width: '180px' },
          { key: 'leader', label: '项目负责人', width: '110px' },
          { key: 'period', label: '审计期间', width: '170px' },
          { key: 'status', label: '状态', width: '100px', format: 'status' },
          { key: 'progress', label: '进度', width: '80px', align: 'right', format: 'percent' },
          { key: 'amountWan', label: '涉及金额(万元)', width: '130px', align: 'right', format: 'wan' },
          { key: 'riskLevel', label: '风险', width: '80px', format: 'status' }
        ],
        rows.map(p => ({ ...p })),
        { refs, fallbackRoute: ROUTES.projectList, drillRoute: ROUTES.projectList }
      );
      return makeResult([table], refs);
    }
  },
  {
    id: 'audit.project.get',
    title: '审计项目详情',
    description: '按项目 ID/编号返回项目基本信息。',
    kind: 'READ',
    domain: 'project',
    requiresApproval: false,
    inputSchema: objectSchema({ id: { type: 'string', required: true } }, ['id']),
    outputSchema: EMPTY_OUTPUT_SCHEMA,
    async execute(input, ctx) {
      const a = asObject(input);
      const id = str(a.id);
      const repo = resolveRepo(ctx);
      const p = await repo.getProject(id);
      const refs = [makeRef('project', id || 'unknown', p?.name, ROUTES.projectList, 'project.total')];
      if (!p) return emptyResult(`未找到项目 ${id}。`, refs, ROUTES.projectList);
      const table = tableBlock(
        p.name,
        [
          { key: 'field', label: '字段', width: '150px' },
          { key: 'value', label: '内容' }
        ],
        [
          { field: '项目编号', value: p.code },
          { field: '被审计单位', value: p.auditedOrg },
          { field: '项目负责人', value: p.leader },
          { field: '审计期间', value: p.period },
          { field: '状态/进度', value: `${p.status} / ${p.progress}%` },
          { field: '涉及金额(万元)', value: p.amountWan },
          { field: '风险等级', value: p.riskLevel },
          { field: '专项类型', value: p.typeKey }
        ],
        { refs, fallbackRoute: ROUTES.projectList }
      );
      return makeResult([table], refs);
    }
  },
  {
    id: 'audit.project.overview',
    title: '项目概览',
    description: '返回单个项目的问题、程序、底稿数量与问题金额汇总；不传 projectId 时返回全局汇总。',
    kind: 'READ',
    domain: 'project',
    quick: true,
    requiresApproval: false,
    inputSchema: objectSchema({ projectId: { type: 'string' } }),
    outputSchema: EMPTY_OUTPUT_SCHEMA,
    async execute(input, ctx) {
      const a = asObject(input);
      const projectId = str(a.projectId);
      const repo = resolveRepo(ctx);
      const data = await repo.projectOverview(projectId || undefined);
      const project = data.project as { id: string; name: string } | null;
      const counts = data.counts as Record<string, number>;
      const refs = [
        makeRef('project', project?.id || 'all', project?.name || '全部项目', ROUTES.projectList, 'project.overview')
      ];
      const kpi = kpiBlock(
        project ? project.name : '全部审计项目概览',
        [
          kpiItem('findings', '问题数', counts.findings, refs[0], '项'),
          kpiItem('openFindings', '未闭环问题', counts.openFindings, refs[0], '项', 'warning'),
          kpiItem('highFindings', '高风险问题', counts.highFindings, refs[0], '项', 'danger'),
          kpiItem('procedures', '审计程序', counts.procedures, refs[0], '项'),
          kpiItem('proceduresDone', '已完成程序', counts.proceduresDone, refs[0], '项', 'success'),
          kpiItem('workpapers', '底稿', counts.workpapers, refs[0], '份'),
          kpiItem('amountWan', '问题金额', Number(data.amountWan) || 0, refs[0], '万元', 'danger')
        ],
        { refs, fallbackRoute: ROUTES.projectList }
      );
      return makeResult([kpi], refs);
    }
  },
  {
    id: 'audit.procedure.list',
    title: '审计程序清单',
    description: '按项目/状态返回审计程序执行清单。',
    kind: 'READ',
    domain: 'procedure',
    requiresApproval: false,
    inputSchema: objectSchema({ projectId: { type: 'string' }, status: { type: 'string' } }),
    outputSchema: EMPTY_OUTPUT_SCHEMA,
    async execute(input, ctx) {
      const a = asObject(input);
      const repo = resolveRepo(ctx);
      const rows = await repo.listProcedures({ projectId: str(a.projectId), status: str(a.status) });
      const refs = [makeRef('procedure', 'procedure-list', '审计程序', ROUTES.projectList, 'procedure.total')];
      if (!rows.length) return emptyResult('当前筛选条件下没有审计程序。', refs, ROUTES.projectList);
      const table = tableBlock(
        `审计程序（${rows.length}）`,
        [
          { key: 'code', label: '程序编码', width: '120px' },
          { key: 'objective', label: '审计目标' },
          { key: 'steps', label: '程序步骤' },
          { key: 'evidenceRequirement', label: '证据要求' },
          { key: 'executor', label: '执行人', width: '100px' },
          { key: 'status', label: '状态', width: '100px', format: 'status' }
        ],
        rows.map(p => ({ ...p })),
        { refs, fallbackRoute: ROUTES.projectList }
      );
      return makeResult([table], refs);
    }
  },
  {
    id: 'audit.procedure.checklist',
    title: '审计程序检查表',
    description: '按项目返回可执行的审计程序检查清单（含证据要求与执行状态）。',
    kind: 'READ',
    domain: 'procedure',
    quick: true,
    requiresApproval: false,
    inputSchema: objectSchema({ projectId: { type: 'string' } }),
    outputSchema: EMPTY_OUTPUT_SCHEMA,
    async execute(input, ctx) {
      const a = asObject(input);
      const repo = resolveRepo(ctx);
      const rows = await repo.procedureChecklist(str(a.projectId) || undefined);
      const refs = [
        makeRef('procedure', 'procedure-checklist', '程序检查表', ROUTES.projectList, 'procedure.checklist')
      ];
      const table = tableBlock(
        '审计程序检查表',
        [
          { key: 'code', label: '编码', width: '110px' },
          { key: 'objective', label: '目标' },
          { key: 'evidenceRequirement', label: '应获取证据' },
          { key: 'status', label: '执行状态', width: '110px', format: 'status' },
          { key: 'executor', label: '执行人', width: '100px' }
        ],
        rows.map(p => ({ ...p })),
        { refs, fallbackRoute: ROUTES.projectList, emptyText: '暂无程序检查项' }
      );
      return makeResult([table], refs);
    }
  }
];
