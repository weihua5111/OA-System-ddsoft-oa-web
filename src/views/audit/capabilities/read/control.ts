/**
 * 20261227-chenweihua：控制与 RCM 能力 —— audit.control.list/get、audit.rcm.summary。
 */
import type { AuditCapability } from '../types';
import { resolveRepo } from '../repository';
import { chartBlock, emptyResult, kpiBlock, kpiItem, makeRef, makeResult, tableBlock } from '../shared/blocks';
import { EMPTY_OUTPUT_SCHEMA, ROUTES, asObject, objectSchema, str } from '../shared/capability';

const controlRef = makeRef('control', 'control-register', '控制矩阵', ROUTES.controlList, 'control.total');

export const controlCapabilities: AuditCapability[] = [
  {
    id: 'audit.control.list',
    title: '控制清单',
    description: '按域/有效性/关键词返回内控控制与 RCM 映射清单。',
    kind: 'READ',
    domain: 'control',
    quick: true,
    requiresApproval: false,
    inputSchema: objectSchema({
      domain: { type: 'string' },
      status: { type: 'string', enum: ['EFFECTIVE', 'PARTIAL', 'EXCEPTION', 'NA'] },
      keyword: { type: 'string' }
    }),
    outputSchema: EMPTY_OUTPUT_SCHEMA,
    async execute(input, ctx) {
      const a = asObject(input);
      const repo = resolveRepo(ctx);
      const rows = await repo.listControls({ domain: str(a.domain), status: str(a.status), keyword: str(a.keyword) });
      const refs = [controlRef];
      if (!rows.length) return emptyResult('当前筛选条件下没有控制记录。', refs, ROUTES.controlList);
      const table = tableBlock(
        `控制清单（${rows.length}）`,
        [
          { key: 'id', label: '控制编号', width: '130px' },
          { key: 'title', label: '控制活动' },
          { key: 'domain', label: '域', width: '90px' },
          { key: 'executionMode', label: '执行方式', width: '90px' },
          { key: 'effectiveness', label: '有效性', width: '100px', format: 'status' },
          { key: 'rcmMapping', label: 'RCM 映射', width: '140px' },
          { key: 'owner', label: '责任部门', width: '140px' },
          { key: 'process', label: '流程', width: '110px' }
        ],
        rows.map(c => ({ ...c })),
        { refs, fallbackRoute: ROUTES.controlList, drillRoute: ROUTES.rcmMatrix }
      );
      return makeResult([table], refs);
    }
  },
  {
    id: 'audit.control.get',
    title: '控制详情',
    description: '按控制 ID 返回控制活动、RCM 映射与有效性信息。',
    kind: 'READ',
    domain: 'control',
    requiresApproval: false,
    inputSchema: objectSchema({ id: { type: 'string', required: true } }, ['id']),
    outputSchema: EMPTY_OUTPUT_SCHEMA,
    async execute(input, ctx) {
      const a = asObject(input);
      const id = str(a.id);
      const repo = resolveRepo(ctx);
      const control = await repo.getControl(id);
      const refs = [makeRef('control', id || 'unknown', control?.title, ROUTES.controlList, 'control.total')];
      if (!control) return emptyResult(`未找到控制 ${id}。`, refs, ROUTES.controlList);
      const table = tableBlock(
        control.title,
        [
          { key: 'field', label: '字段', width: '140px' },
          { key: 'value', label: '内容' }
        ],
        [
          { field: '控制编号', value: control.id },
          { field: '所属域', value: control.domain },
          { field: '执行方式', value: control.executionMode },
          { field: '有效性结论', value: control.effectiveness },
          { field: 'RCM 映射', value: control.rcmMapping },
          { field: '责任部门', value: control.owner },
          { field: '所属流程', value: control.process }
        ],
        { refs, fallbackRoute: ROUTES.controlList }
      );
      return makeResult([table], refs);
    }
  },
  {
    id: 'audit.rcm.summary',
    title: 'RCM 控制矩阵汇总',
    description: '汇总控制总数、有效/例外/不适用、覆盖率与分域例外分布。',
    kind: 'READ',
    domain: 'control',
    quick: true,
    requiresApproval: false,
    inputSchema: objectSchema({}),
    outputSchema: EMPTY_OUTPUT_SCHEMA,
    async execute(_input, ctx) {
      const repo = resolveRepo(ctx);
      const s = await repo.rcmSummary();
      const refs = [makeRef('control', 'rcm-matrix', 'RCM 矩阵', ROUTES.rcmMatrix, 'rcm.coverage')];
      const kpi = kpiBlock(
        'RCM 控制有效性汇总（demo-data.json：3 套矩阵 / 405 条明细）',
        [
          kpiItem('matrices', 'RCM 矩阵', s.matrices, refs[0], '套', 'primary'),
          kpiItem('items', 'RCM 明细项', s.items, refs[0], '项'),
          kpiItem('total', '控制总数', s.total, refs[0], '项', 'primary'),
          kpiItem('effective', '有效', s.effective, refs[0], '项', 'success'),
          kpiItem('partial', '部分有效', s.partial, refs[0], '项', 'warning'),
          kpiItem('exception', '例外/无效', s.exception, refs[0], '项', 'danger'),
          kpiItem('na', '未评价/不适用', s.na, refs[0], '项'),
          kpiItem('coverage', '有效覆盖率', s.coverage, refs[0], '%', 'warning')
        ],
        { refs, fallbackRoute: ROUTES.rcmMatrix }
      );
      const chart = chartBlock(
        '分域控制与例外',
        {
          chartType: 'bar',
          categories: s.byDomain.map(d => d.domain),
          series: [
            { name: '控制数', data: s.byDomain.map(d => d.total) },
            { name: '例外数', data: s.byDomain.map(d => d.exception) }
          ],
          unit: '项'
        },
        { refs, fallbackRoute: ROUTES.rcmMatrix }
      );
      const table = tableBlock(
        '分域明细',
        [
          { key: 'domain', label: '控制域' },
          { key: 'total', label: '控制数', align: 'right', format: 'number' },
          { key: 'exception', label: '例外数', align: 'right', format: 'number' }
        ],
        s.byDomain.map(d => ({ ...d })),
        { refs, fallbackRoute: ROUTES.rcmMatrix }
      );
      return makeResult([kpi, chart, table], refs);
    }
  }
];
