/**
 * 20261227-chenweihua：专项审计读能力 —— catalog / overview / project.list / finding.list。
 * 专项 analyze 见 analyze/bench.ts 与 analyze/domain.ts；draft 见 draft/special.ts。
 */
import type { AuditCapability } from '../types';
import { resolveRepo } from '../repository';
import { metricsCategoryStats } from '../../demo/ext/special-metrics';
import { chartBlock, emptyResult, kpiBlock, kpiItem, makeRef, makeResult, nextActionsBlock, tableBlock } from '../shared/blocks';
import { EMPTY_OUTPUT_SCHEMA, ROUTES, asObject, bool, num, objectSchema, str } from '../shared/capability';

const specialRef = makeRef('special_type', 'special-center', '专项审计中心', ROUTES.specialCenter, 'special.types');

export const specialReadCapabilities: AuditCapability[] = [
  {
    id: 'audit.special.catalog',
    title: '专项审计目录',
    description: '返回 11 大类 46 类专项审计目录（编码、分类、优先级、页面路由）。',
    kind: 'READ',
    domain: 'special',
    quick: true,
    requiresApproval: false,
    inputSchema: objectSchema({ category: { type: 'string' }, keyword: { type: 'string' } }),
    outputSchema: EMPTY_OUTPUT_SCHEMA,
    async execute(input, ctx) {
      const a = asObject(input);
      const repo = resolveRepo(ctx);
      let rows = await repo.specialTypes();
      if (a.category) rows = rows.filter(t => t.category === a.category);
      const kw = str(a.keyword).toLowerCase();
      if (kw) rows = rows.filter(t => `${t.name}${t.code}${t.tagline}${t.categoryName}`.toLowerCase().includes(kw));
      const refs = [specialRef];
      const kpi = kpiBlock(
        '专项审计目录',
        [
          kpiItem('types', '专项类型', rows.length, refs[0], '类', 'primary'),
          kpiItem('categories', '覆盖大类', new Set(rows.map(r => r.category)).size, refs[0], '类')
        ],
        { refs, fallbackRoute: ROUTES.specialCenter }
      );
      const table = tableBlock(
        `专项审计类型（${rows.length}）`,
        [
          { key: 'code', label: '目录编号', width: '120px' },
          { key: 'name', label: '专项名称' },
          { key: 'categoryName', label: '大类', width: '140px' },
          { key: 'priority', label: '优先级', width: '100px', format: 'status' },
          { key: 'tagline', label: '定位' },
          { key: 'route', label: '页面路径', width: '220px' }
        ],
        rows.map(r => ({ ...r })),
        { refs, fallbackRoute: ROUTES.specialCenter, pageSize: 50, total: rows.length }
      );
      return makeResult([kpi, table], refs);
    }
  },
  {
    id: 'audit.special.overview',
    title: '专项审计总览',
    description: '汇总 46 类专项的项目、问题、金额、程序执行率与评分，并给出大类分布。',
    kind: 'READ',
    domain: 'special',
    quick: true,
    requiresApproval: false,
    inputSchema: objectSchema({}),
    outputSchema: EMPTY_OUTPUT_SCHEMA,
    async execute(_input, ctx) {
      const repo = resolveRepo(ctx);
      const o = await repo.specialOverview();
      const refs = [specialRef];
      const kpi = kpiBlock(
        '专项审计指标总览（special-metrics 口径）',
        [
          kpiItem('types', '专项类型', o.types, refs[0], '类', 'primary'),
          kpiItem('projectsTotal', '项目总数', o.projectsTotal, refs[0], '个'),
          kpiItem('projectsActive', '在办项目', o.projectsActive, refs[0], '个', 'warning'),
          kpiItem('findingsTotal', '问题总数', o.findingsTotal, refs[0], '项'),
          kpiItem('findingsOpen', '未闭环问题', o.findingsOpen, refs[0], '项', 'danger'),
          kpiItem('projectAmountWan', '项目涉及金额', o.projectAmountWan, refs[0], '万元'),
          kpiItem('findingAmountWan', '问题金额', o.findingAmountWan, refs[0], '万元', 'danger'),
          kpiItem('programRate', '程序执行率', o.programRate, refs[0], '%', 'success'),
          kpiItem('avgScore', '平均评分', o.avgScore, refs[0], '分')
        ],
        { refs, fallbackRoute: ROUTES.specialCenter }
      );
      const cats = metricsCategoryStats();
      const chart = chartBlock(
        '各大类项目/问题分布',
        {
          chartType: 'bar',
          categories: cats.map(c => c.name),
          series: [
            { name: '项目数', data: cats.map(c => c.projectsTotal) },
            { name: '问题数', data: cats.map(c => c.findingsTotal) }
          ],
          unit: '个/项'
        },
        { refs, fallbackRoute: ROUTES.specialCenter }
      );
      const next = nextActionsBlock(
        '专项分析入口',
        [
          { label: '工程超概分析', kind: 'CAPABILITY', capabilityId: 'audit.special.eng.overrun.analyze' },
          {
            label: '经责画像分析（赵洪斌）',
            kind: 'CAPABILITY',
            capabilityId: 'audit.special.econ.profile.analyze',
            params: { leaderName: '赵洪斌' }
          },
          { label: 'ITGC 控制分析', kind: 'CAPABILITY', capabilityId: 'audit.special.it.itgc.analyze' },
          { label: '境外敞口分析', kind: 'CAPABILITY', capabilityId: 'audit.special.overseas.exposure.analyze' }
        ],
        { refs, fallbackRoute: ROUTES.specialCenter }
      );
      return makeResult([kpi, chart, next], refs);
    }
  },
  {
    id: 'audit.special.project.list',
    title: '专项项目台账',
    description: '返回 46 类专项的项目台账（来自 special-metrics 聚合，含状态/进度/金额/整改率）。',
    kind: 'READ',
    domain: 'special',
    requiresApproval: false,
    inputSchema: objectSchema({
      domain: { type: 'string', description: '专项 key，如 special/eng' },
      status: { type: 'string' },
      keyword: { type: 'string' },
      limit: { type: 'number' }
    }),
    outputSchema: EMPTY_OUTPUT_SCHEMA,
    async execute(input, ctx) {
      const a = asObject(input);
      const repo = resolveRepo(ctx);
      const rows = await repo.specialProjects({
        domain: str(a.domain),
        status: str(a.status),
        keyword: str(a.keyword),
        limit: num(a.limit, 100)
      });
      const refs = [
        makeRef(
          'special_type',
          str(a.domain) || 'special-projects',
          '专项项目台账',
          ROUTES.specialCenter,
          'special.projectsTotal'
        )
      ];
      if (!rows.length) return emptyResult('当前筛选条件下没有专项项目。', refs, ROUTES.specialCenter);
      const table = tableBlock(
        `专项项目（${rows.length}）`,
        [
          { key: 'code', label: '项目编号', width: '130px' },
          { key: 'name', label: '项目名称' },
          { key: 'org', label: '被审计单位', width: '180px' },
          { key: 'leader', label: '负责人', width: '100px' },
          { key: 'status', label: '状态', width: '100px', format: 'status' },
          { key: 'progress', label: '进度', width: '80px', align: 'right', format: 'percent' },
          { key: 'amountWan', label: '金额(万元)', width: '110px', align: 'right', format: 'wan' },
          { key: 'findings', label: '问题数', width: '80px', align: 'right', format: 'number' },
          { key: 'rectRate', label: '整改率', width: '80px', align: 'right', format: 'percent' }
        ],
        rows as never[],
        { refs, fallbackRoute: ROUTES.specialCenter, pageSize: 20, total: rows.length }
      );
      return makeResult([table], refs);
    }
  },
  {
    id: 'audit.special.finding.list',
    title: '专项问题台账',
    description: '返回专项审计问题清单，支持状态/严重程度/未闭环/高风险过滤。',
    kind: 'READ',
    domain: 'special',
    requiresApproval: false,
    inputSchema: objectSchema({
      domain: { type: 'string' },
      status: { type: 'string' },
      severity: { type: 'string' },
      unclosedOnly: { type: 'boolean' },
      highRiskOnly: { type: 'boolean' },
      limit: { type: 'number' }
    }),
    outputSchema: EMPTY_OUTPUT_SCHEMA,
    async execute(input, ctx) {
      const a = asObject(input);
      const repo = resolveRepo(ctx);
      const rows = await repo.specialFindings({
        domain: str(a.domain),
        status: str(a.status),
        severity: str(a.severity),
        unclosedOnly: bool(a.unclosedOnly),
        highRiskOnly: bool(a.highRiskOnly),
        limit: num(a.limit, 100)
      });
      const refs = [
        makeRef(
          'special_type',
          str(a.domain) || 'special-findings',
          '专项问题台账',
          ROUTES.specialCenter,
          'special.findingsTotal'
        )
      ];
      if (!rows.length) return emptyResult('当前筛选条件下没有专项问题。', refs, ROUTES.specialCenter);
      const table = tableBlock(
        `专项问题（${rows.length}）`,
        [
          { key: 'code', label: '问题编号', width: '130px' },
          { key: 'title', label: '问题标题' },
          { key: 'projectName', label: '所属项目', width: '200px' },
          { key: 'severity', label: '严重程度', width: '90px', format: 'status' },
          { key: 'amountWan', label: '金额(万元)', width: '110px', align: 'right', format: 'wan' },
          { key: 'owner', label: '责任人', width: '120px' },
          { key: 'dueDate', label: '期限', width: '110px' },
          { key: 'status', label: '状态', width: '100px', format: 'status' }
        ],
        rows as never[],
        { refs, fallbackRoute: ROUTES.specialCenter, pageSize: 20, total: rows.length }
      );
      const next = nextActionsBlock(
        '下一步',
        [
          {
            label: '生成整改建议',
            kind: 'CAPABILITY',
            capabilityId: 'audit.remediation.suggest',
            params: { unclosedOnly: true }
          },
          { label: '进入问题台账', kind: 'ROUTE', route: ROUTES.findingList }
        ],
        { refs, fallbackRoute: ROUTES.specialCenter }
      );
      return makeResult([table, next], refs);
    }
  }
];
