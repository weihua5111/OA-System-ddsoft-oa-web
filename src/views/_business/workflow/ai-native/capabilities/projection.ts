/**
 * 流程域 Action 结果 → 受控 Blocks 投影（纯 TS，不依赖 Vue/DOM）。
 * 数量/状态一律来自后端 Action 返回；前端不做业务口径二次计算、不编造业务 ID。
 * 所有块带 sourceRefs / fallbackRoute，文本经 safeText 安全化。
 */
import {
  WORKFLOW_CLASSIC_ROUTES,
  type WorkflowObjectRef,
  type WorkflowObjectType,
  normalizeSourceRefs,
  withHandoffQuery
} from '../semantic/objects';
import type {
  DraftSection,
  KpiGridItem,
  NextActionItem,
  ObjectCardItem,
  TableColumn,
  TableRow,
  TimelineItem,
  WorkflowBlock
} from '../blocks/types';
import type { ActionProposal, CapabilityResult, WorkflowCapability } from './types';

export function safeText(value: unknown, maxLen = 200): string {
  if (value === null || value === undefined) return '';
  let text: string;
  if (typeof value === 'object') {
    try {
      text = JSON.stringify(value);
    } catch {
      text = String(value);
    }
  } else {
    text = String(value);
  }
  text = text
    .replace(/<[^>]*>/g, ' ')
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u001F\u007F]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  text = text
    .replace(/https?:\/\/\S+/gi, '[链接]')
    .replace(/javascript:/gi, '')
    .replace(/\bon[a-z]+\s*=/gi, '');
  return text.length > maxLen ? `${text.slice(0, maxLen)}…` : text;
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function asRecordList(value: unknown): Record<string, unknown>[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is Record<string, unknown> => asRecord(item) !== null);
}

function makeRef(
  type: WorkflowObjectType,
  id: unknown,
  options: { title?: unknown; route?: string } = {}
): WorkflowObjectRef | null {
  const idText = safeText(id, 120);
  if (!idText) return null;
  const ref: WorkflowObjectRef = { type, id: idText };
  const title = safeText(options.title, 120);
  if (title) ref.title = title;
  if (options.route) ref.route = options.route;
  return ref;
}

function mergeRefs(base: WorkflowObjectRef[], extra: Array<WorkflowObjectRef | null>): WorkflowObjectRef[] {
  const result = [...base];
  for (const ref of extra) {
    if (ref && !result.some(item => item.type === ref.type && item.id === ref.id)) result.push(ref);
  }
  return result;
}

function baseRefs(rawResult: Record<string, unknown>): WorkflowObjectRef[] {
  return normalizeSourceRefs(rawResult.sourceRefs);
}

function readNotice(rawResult: Record<string, unknown>): string | undefined {
  const notice = safeText(rawResult.notice, 300);
  return notice || undefined;
}

function makeKpiBlock(options: {
  id: string;
  title: string;
  items: KpiGridItem[];
  sourceRefs: WorkflowObjectRef[];
  fallbackRoute: string;
  dataReady?: boolean;
  notice?: string;
}): WorkflowBlock {
  return {
    id: options.id,
    type: 'kpiGrid',
    version: '1',
    title: options.title,
    dataReady: options.dataReady !== false,
    notice: options.notice,
    sourceRefs: options.sourceRefs,
    fallbackRoute: options.fallbackRoute,
    data: { items: options.items }
  };
}

function makeTableBlock(options: {
  id: string;
  title: string;
  columns: TableColumn[];
  rows: TableRow[];
  sourceRefs: WorkflowObjectRef[];
  fallbackRoute: string;
  dataReady: boolean;
  notice?: string;
  pagination?: { page: number; pageSize: number; total: number };
  rowActions?: Array<{ id: string; label: string; askPrefix: string; field: string }>;
}): WorkflowBlock {
  const data: Record<string, unknown> = {
    columns: options.columns,
    rows: options.rows,
    pagination: options.pagination ?? { page: 1, pageSize: options.rows.length || 10, total: options.rows.length },
    drillRoute: options.fallbackRoute
  };
  if (options.rowActions?.length) data.rowActions = options.rowActions;
  return {
    id: options.id,
    type: 'dataTable',
    version: '1',
    title: options.title,
    dataReady: options.dataReady,
    notice: options.notice,
    sourceRefs: options.sourceRefs,
    fallbackRoute: options.fallbackRoute,
    actions: [{ id: `${options.id}-classic`, label: '打开经典页面', kind: 'ROUTE', route: options.fallbackRoute }],
    data
  };
}

function makeNoticeBlock(options: {
  id: string;
  text: string;
  level: 'info' | 'warn' | 'error' | 'success';
  sourceRefs: WorkflowObjectRef[];
  fallbackRoute: string;
}): WorkflowBlock {
  const text = safeText(options.text, 300) || '暂无提示';
  return {
    id: options.id,
    type: 'notice',
    version: '1',
    dataReady: options.level !== 'error',
    notice: text,
    sourceRefs: options.sourceRefs,
    fallbackRoute: options.fallbackRoute,
    data: { level: options.level, text }
  };
}

function makeNextActionsBlock(options: {
  id: string;
  title: string;
  items: NextActionItem[];
  sourceRefs: WorkflowObjectRef[];
  fallbackRoute: string;
}): WorkflowBlock {
  return {
    id: options.id,
    type: 'nextActions',
    version: '1',
    title: options.title,
    dataReady: true,
    sourceRefs: options.sourceRefs,
    fallbackRoute: options.fallbackRoute,
    data: { items: options.items }
  };
}

function makeTimelineBlock(options: {
  id: string;
  title: string;
  items: TimelineItem[];
  sourceRefs: WorkflowObjectRef[];
  fallbackRoute: string;
  dataReady?: boolean;
  notice?: string;
}): WorkflowBlock {
  return {
    id: options.id,
    type: 'timeline',
    version: '1',
    title: options.title,
    dataReady: options.dataReady !== false,
    notice: options.notice,
    sourceRefs: options.sourceRefs,
    fallbackRoute: options.fallbackRoute,
    data: { items: options.items }
  };
}

function makeDraftBlock(options: {
  id: string;
  title: string;
  sections: DraftSection[];
  sourceRefs: WorkflowObjectRef[];
  fallbackRoute: string;
  dataReady?: boolean;
  notice?: string;
}): WorkflowBlock {
  return {
    id: options.id,
    type: 'draftDocument',
    version: '1',
    title: options.title,
    dataReady: options.dataReady !== false,
    notice: options.notice,
    sourceRefs: options.sourceRefs,
    fallbackRoute: options.fallbackRoute,
    data: { title: options.title, sections: options.sections, exportFormats: ['CSV', 'WORD', 'PRINT'] }
  };
}

function formatCellValue(value: unknown): string | number | boolean | null {
  if (value === null || value === undefined) return null;
  if (typeof value === 'number' || typeof value === 'boolean') return value;
  return safeText(value, 240);
}

function projectToRows(records: Record<string, unknown>[], columns: TableColumn[]): TableRow[] {
  return records.map(record => {
    const row: TableRow = {};
    for (const column of columns) row[column.key] = formatCellValue(record[column.key]);
    return row;
  });
}

function readCount(rawResult: Record<string, unknown>, rows: Record<string, unknown>[]): number | string {
  const count = rawResult.count;
  if (typeof count === 'number' && Number.isFinite(count)) return count;
  if (typeof count === 'string' && /^\d+$/.test(count.trim())) return Number(count.trim());
  // 后端未给出 count 时不以行数伪造业务总数，仅展示占位符并保留行数据
  return rows.length > 0 ? rows.length : '—';
}

/* ---------------- READ 投影 ---------------- */

function projectTodoList(rawResult: Record<string, unknown>, notice?: string): CapabilityResult {
  const todos = asRecordList(rawResult.todos);
  const dataReady = rawResult.dataReady !== false;
  const columns: TableColumn[] = [
    { key: 'taskId', label: '任务 ID' },
    { key: 'taskName', label: '任务名称' },
    { key: 'processInstanceId', label: '流程实例' },
    { key: 'businessType', label: '业务类型' },
    { key: 'businessKey', label: '业务编号' },
    { key: 'createTime', label: '到达时间' }
  ];
  const rows = projectToRows(todos, columns);
  const derivedRefs = todos.map(todo => {
    const taskId = safeText(todo.taskId, 120);
    return taskId
      ? makeRef('workflowTask', taskId, {
          title: todo.taskName,
          route: withHandoffQuery(WORKFLOW_CLASSIC_ROUTES.task, { taskId })
        })
      : null;
  });
  const sourceRefs = mergeRefs(baseRefs(rawResult), derivedRefs);
  const fallbackRoute = WORKFLOW_CLASSIC_ROUTES.task;
  const blocks: WorkflowBlock[] = [];
  if (dataReady) {
    blocks.push(
      makeKpiBlock({
        id: 'blk-wf-todo-kpi',
        title: '待办概览',
        items: [
          {
            key: 'todoCount',
            label: '待办任务数',
            value: readCount(rawResult, todos),
            unit: '条',
            tone: todos.length > 0 ? 'warn' : 'default',
            sourceRef: sourceRefs[0]
          }
        ],
        sourceRefs,
        fallbackRoute,
        dataReady,
        notice
      })
    );
  }
  blocks.push(
    makeTableBlock({
      id: 'blk-wf-todo-table',
      title: '我的待办任务',
      columns,
      rows,
      sourceRefs,
      fallbackRoute,
      dataReady,
      notice,
      rowActions: [{ id: 'detail', label: '查看详情', askPrefix: '查看流程详情 instId=', field: 'processInstanceId' }]
    })
  );
  if (!dataReady || notice) {
    blocks.push(
      makeNoticeBlock({
        id: 'blk-wf-todo-notice',
        text: notice || '未查询到待办数据，可前往经典页查看更多。',
        level: dataReady ? 'info' : 'warn',
        sourceRefs,
        fallbackRoute
      })
    );
  }
  blocks.push(
    makeNextActionsBlock({
      id: 'blk-wf-todo-next',
      title: '下一步',
      items: [
        { label: '去待办页办理', kind: 'ROUTE', route: fallbackRoute },
        { label: '查看我已办流程', kind: 'CAPABILITY', capabilityId: 'workflow.done.list' }
      ],
      sourceRefs,
      fallbackRoute
    })
  );
  return { blocks, sourceRefs, dataReady, notice, actionProposal: null, demo: false };
}

function projectDoneList(rawResult: Record<string, unknown>, notice?: string): CapabilityResult {
  const items = asRecordList(rawResult.items);
  const dataReady = rawResult.dataReady !== false;
  const columns: TableColumn[] = [
    { key: 'taskId', label: '任务 ID' },
    { key: 'taskName', label: '任务名称' },
    { key: 'processInstanceId', label: '流程实例' },
    { key: 'status', label: '状态' },
    { key: 'endTime', label: '办理时间' }
  ];
  const rows = projectToRows(items, columns);
  const derivedRefs = items.map(item =>
    makeRef('workflowTask', item.taskId, {
      title: item.taskName,
      route: withHandoffQuery(WORKFLOW_CLASSIC_ROUTES.task, { taskId: safeText(item.taskId, 120) })
    })
  );
  const sourceRefs = mergeRefs(baseRefs(rawResult), derivedRefs);
  const fallbackRoute = WORKFLOW_CLASSIC_ROUTES.task;
  const blocks: WorkflowBlock[] = [];
  if (dataReady) {
    blocks.push(
      makeKpiBlock({
        id: 'blk-wf-done-kpi',
        title: '已办概览',
        items: [
          {
            key: 'doneCount',
            label: '已办任务数',
            value: readCount(rawResult, items),
            unit: '条',
            tone: 'default',
            sourceRef: sourceRefs[0]
          }
        ],
        sourceRefs,
        fallbackRoute,
        dataReady,
        notice
      })
    );
  }
  blocks.push(
    makeTableBlock({
      id: 'blk-wf-done-table',
      title: '我已办流程',
      columns,
      rows,
      sourceRefs,
      fallbackRoute,
      dataReady,
      notice,
      rowActions: [{ id: 'detail', label: '查看详情', askPrefix: '查看流程详情 instId=', field: 'processInstanceId' }]
    })
  );
  if (!dataReady || notice) {
    blocks.push(
      makeNoticeBlock({
        id: 'blk-wf-done-notice',
        text: notice || '未查询到已办数据，可前往经典页查看更多。',
        level: dataReady ? 'info' : 'warn',
        sourceRefs,
        fallbackRoute
      })
    );
  }
  blocks.push(
    makeNextActionsBlock({
      id: 'blk-wf-done-next',
      title: '下一步',
      items: [
        { label: '打开待办/已办页面', kind: 'ROUTE', route: fallbackRoute },
        { label: '查看我的待办', kind: 'CAPABILITY', capabilityId: 'workflow.todo.list' }
      ],
      sourceRefs,
      fallbackRoute
    })
  );
  return { blocks, sourceRefs, dataReady, notice, actionProposal: null, demo: false };
}

function projectInitiatedList(rawResult: Record<string, unknown>, notice?: string): CapabilityResult {
  const items = asRecordList(rawResult.items);
  const dataReady = rawResult.dataReady !== false;
  const columns: TableColumn[] = [
    { key: 'instId', label: '实例 ID' },
    { key: 'name', label: '标题' },
    { key: 'processName', label: '流程名称' },
    { key: 'sn', label: '流程编号' },
    { key: 'status', label: '状态' },
    { key: 'currentStepName', label: '当前步骤' },
    { key: 'businessType', label: '业务类型' },
    { key: 'startTime', label: '发起时间' }
  ];
  const rows = projectToRows(items, columns);
  const derivedRefs = items.map(item => {
    const instId = safeText(item.instId, 120);
    return instId
      ? makeRef('workflowInstance', instId, {
          title: item.name || item.processName,
          route: withHandoffQuery(WORKFLOW_CLASSIC_ROUTES.mine, { instId })
        })
      : null;
  });
  const sourceRefs = mergeRefs(baseRefs(rawResult), derivedRefs);
  const fallbackRoute = WORKFLOW_CLASSIC_ROUTES.mine;
  const blocks: WorkflowBlock[] = [];
  if (dataReady) {
    blocks.push(
      makeKpiBlock({
        id: 'blk-wf-initiated-kpi',
        title: '我发起的流程概览',
        items: [
          {
            key: 'initiatedCount',
            label: '我发起的流程',
            value: readCount(rawResult, items),
            unit: '条',
            tone: 'default',
            sourceRef: sourceRefs[0]
          }
        ],
        sourceRefs,
        fallbackRoute,
        dataReady,
        notice
      })
    );
  }
  blocks.push(
    makeTableBlock({
      id: 'blk-wf-initiated-table',
      title: '我发起的流程',
      columns,
      rows,
      sourceRefs,
      fallbackRoute,
      dataReady,
      notice,
      rowActions: [{ id: 'detail', label: '查看详情', askPrefix: '查看流程详情 instId=', field: 'instId' }]
    })
  );
  if (!dataReady || notice) {
    blocks.push(
      makeNoticeBlock({
        id: 'blk-wf-initiated-notice',
        text: notice || '未查询到本人发起的流程，可前往经典页发起。',
        level: dataReady ? 'info' : 'warn',
        sourceRefs,
        fallbackRoute
      })
    );
  }
  blocks.push(
    makeNextActionsBlock({
      id: 'blk-wf-initiated-next',
      title: '下一步',
      items: [
        { label: '打开我发起的页面', kind: 'ROUTE', route: fallbackRoute },
        { label: '去发起流程', kind: 'ROUTE', route: WORKFLOW_CLASSIC_ROUTES.start }
      ],
      sourceRefs,
      fallbackRoute
    })
  );
  return { blocks, sourceRefs, dataReady, notice, actionProposal: null, demo: false };
}

function buildDetailKpiItems(instance: Record<string, unknown>, sourceRefs: WorkflowObjectRef[]): KpiGridItem[] {
  return [
    {
      key: 'status',
      label: '流程状态',
      value: safeText(instance.status, 40) || '—',
      tone: 'default',
      sourceRef: sourceRefs[0]
    },
    { key: 'currentStepName', label: '当前步骤', value: safeText(instance.currentStepName, 60) || '—' },
    { key: 'sn', label: '流程编号', value: safeText(instance.sn, 60) || '—' },
    { key: 'starter', label: '发起人', value: safeText(instance.starter, 60) || '—' },
    { key: 'processName', label: '流程名称', value: safeText(instance.processName, 80) || '—' },
    { key: 'startTime', label: '发起时间', value: safeText(instance.startTime, 40) || '—' }
  ];
}

function buildStepTimelineItems(steps: Record<string, unknown>[]): TimelineItem[] {
  const items: TimelineItem[] = [];
  for (const step of steps) {
    const receiveTime = safeText(step.receiveTime, 40);
    const dealTime = safeText(step.dealTime, 40);
    const hasTime = Boolean(receiveTime || dealTime);
    items.push({
      at: dealTime || receiveTime || '—',
      actor: safeText(step.dealUser, 60) || '未办理',
      action: `步骤：${safeText(step.stepName, 60) || '步骤'}`,
      detail: hasTime ? `接收：${receiveTime || '—'}；办理：${dealTime || '—'}` : '暂无办理时间记录'
    });
  }
  return items;
}

function buildOpinionTimelineItems(opinions: Record<string, unknown>[]): TimelineItem[] {
  const items: TimelineItem[] = [];
  for (const opinion of opinions) {
    const stepName = safeText(opinion.stepName, 60);
    const result = safeText(opinion.approvalResult, 40);
    items.push({
      at: safeText(opinion.postTime, 40) || '—',
      actor: safeText(opinion.userName, 60) || '—',
      action: `${stepName || '审批意见'}${result ? ` · ${result}` : ''}`,
      detail: safeText(opinion.content, 240) || '（无意见内容）'
    });
  }
  return items;
}

function projectInstanceDetail(
  rawResult: Record<string, unknown>,
  args: Record<string, unknown>,
  notice?: string
): CapabilityResult {
  const instance = asRecord(rawResult.instance) ?? {};
  const instId = safeText(instance.instId, 120) || safeText(args.instId, 120);
  const dataReady = rawResult.dataReady !== false && Object.keys(instance).length > 0;
  const steps = asRecordList(rawResult.steps);
  const opinions = asRecordList(rawResult.opinions);
  const route = instId ? withHandoffQuery(WORKFLOW_CLASSIC_ROUTES.mine, { instId }) : WORKFLOW_CLASSIC_ROUTES.mine;
  const sourceRefs = mergeRefs(baseRefs(rawResult), [
    makeRef('workflowInstance', instId, { title: instance.name || instance.processName, route })
  ]);
  const fallbackRoute = route;
  const kpiItems = buildDetailKpiItems(instance, sourceRefs);
  const timelineItems = [...buildStepTimelineItems(steps), ...buildOpinionTimelineItems(opinions)];
  const blocks = buildDetailBlocks({
    instance,
    dataReady,
    kpiItems,
    timelineItems,
    sourceRefs,
    route,
    fallbackRoute,
    notice
  });
  return { blocks, sourceRefs, dataReady, notice, actionProposal: null, demo: false };
}

function buildDetailBlocks(options: {
  instance: Record<string, unknown>;
  dataReady: boolean;
  kpiItems: KpiGridItem[];
  timelineItems: TimelineItem[];
  sourceRefs: WorkflowObjectRef[];
  route: string;
  fallbackRoute: string;
  notice?: string;
}): WorkflowBlock[] {
  const { instance, dataReady, kpiItems, timelineItems, sourceRefs, route, fallbackRoute, notice } = options;
  const blocks: WorkflowBlock[] = [];
  if (dataReady) {
    blocks.push(
      makeKpiBlock({
        id: 'blk-wf-detail-kpi',
        title: instance.name ? `流程详情 · ${safeText(instance.name, 60)}` : '流程详情概览',
        items: kpiItems,
        sourceRefs,
        fallbackRoute,
        dataReady,
        notice
      })
    );
  }
  blocks.push(
    makeTimelineBlock({
      id: 'blk-wf-detail-timeline',
      title: '流程步骤与审批意见',
      items: timelineItems,
      sourceRefs,
      fallbackRoute,
      dataReady: dataReady || timelineItems.length > 0,
      notice: dataReady ? notice : notice || '未查询到流程详情，可能实例不存在或无权查看。'
    })
  );
  if (!dataReady) {
    blocks.push(
      makeNoticeBlock({
        id: 'blk-wf-detail-notice',
        text: notice || '未查询到流程详情，可能实例不存在或无权查看。',
        level: 'warn',
        sourceRefs,
        fallbackRoute
      })
    );
  }
  blocks.push(
    makeNextActionsBlock({
      id: 'blk-wf-detail-next',
      title: '下一步',
      items: [
        { label: '在经典页查看流程', kind: 'ROUTE', route },
        { label: '查看我的待办', kind: 'CAPABILITY', capabilityId: 'workflow.todo.list' }
      ],
      sourceRefs,
      fallbackRoute
    })
  );
  return blocks;
}

/** 只读能力结果投影：按能力 ID 路由到对应白名单块集合。 */
export function projectReadResult(
  capabilityId: string,
  rawResult: unknown,
  args: Record<string, unknown> = {}
): CapabilityResult {
  const result = asRecord(rawResult);
  if (!result) {
    const notice = '后端返回格式异常，未取得可展示数据。';
    return {
      blocks: [
        makeNoticeBlock({
          id: `blk-wf-${capabilityId}-error`,
          text: notice,
          level: 'error',
          sourceRefs: [],
          fallbackRoute: WORKFLOW_CLASSIC_ROUTES.task
        })
      ],
      sourceRefs: [],
      dataReady: false,
      notice,
      actionProposal: null,
      demo: false
    };
  }
  const notice = readNotice(result);
  switch (capabilityId) {
    case 'workflow.todo.list':
      return projectTodoList(result, notice);
    case 'workflow.done.list':
      return projectDoneList(result, notice);
    case 'workflow.initiated.list':
      return projectInitiatedList(result, notice);
    case 'workflow.inst.detail':
      return projectInstanceDetail(result, args, notice);
    default:
      return {
        blocks: [
          makeNoticeBlock({
            id: `blk-wf-${capabilityId}-unsupported`,
            text: `能力 ${capabilityId} 暂无块投影。`,
            level: 'warn',
            sourceRefs: baseRefs(result),
            fallbackRoute: WORKFLOW_CLASSIC_ROUTES.task
          })
        ],
        sourceRefs: baseRefs(result),
        dataReady: false,
        notice: notice || `能力 ${capabilityId} 暂无块投影`,
        actionProposal: null,
        demo: false
      };
  }
}

/* ---------------- WRITE 成功回执投影 ---------------- */

function paramsPreviewOf(capability: WorkflowCapability, args: Record<string, unknown>): Record<string, string> {
  const preview: Record<string, string> = {};
  for (const input of capability.inputs) {
    const raw = args[input.name];
    const empty = raw === undefined || raw === null || raw === '';
    if (!empty) {
      const text = safeText(raw, 200);
      preview[input.label] = text || '—';
    }
  }
  return preview;
}

/** 写能力执行成功后的块投影（只呈现实回执，不伪造成功）。 */
export function projectWriteResult(
  capability: WorkflowCapability,
  args: Record<string, unknown>,
  rawResult: unknown
): CapabilityResult {
  const result = asRecord(rawResult) ?? {};
  const sourceRefs = baseRefs(result);
  const fallbackRoute = capability.fallbackRoute;
  switch (capability.id) {
    case 'workflow.instance.start':
      return projectStartSuccess(result, args, { sourceRefs, fallbackRoute });
    case 'workflow.ai.step':
      return projectAiStepSuccess(result, sourceRefs, fallbackRoute);
    case 'd30101.save':
      return projectModelSaveSuccess(result, sourceRefs, fallbackRoute);
    case 'd30102.start':
      return projectRuntimeStartSuccess(result, sourceRefs, fallbackRoute);
    case 'd30103.save':
      return projectBizSaveSuccess(result, args, { sourceRefs, fallbackRoute });
    default: {
      const blocks = [
        makeNoticeBlock({
          id: `blk-wf-${capability.id}-success`,
          text: `动作 ${capability.id} 执行成功。`,
          level: 'success',
          sourceRefs,
          fallbackRoute
        })
      ];
      return { blocks, sourceRefs, dataReady: true, actionProposal: null, demo: false };
    }
  }
}

function projectStartSuccess(
  result: Record<string, unknown>,
  args: Record<string, unknown>,
  context: { sourceRefs: WorkflowObjectRef[]; fallbackRoute: string }
): CapabilityResult {
  const { sourceRefs, fallbackRoute } = context;
  const blocks: WorkflowBlock[] = [];
  const instId = safeText(result.instId, 120);
  const sn = safeText(result.sn, 80);
  const status = safeText(result.status, 60);
  const route = instId ? withHandoffQuery(WORKFLOW_CLASSIC_ROUTES.mine, { instId }) : fallbackRoute;
  const merged = mergeRefs(sourceRefs, [makeRef('workflowInstance', instId, { title: args.title, route })]);
  blocks.push(
    makeKpiBlock({
      id: 'blk-wf-start-kpi',
      title: '流程发起回执',
      items: [
        { key: 'instId', label: '流程实例', value: instId || '—', tone: 'success', sourceRef: merged[0] },
        { key: 'sn', label: '流程编号', value: sn || '—' },
        { key: 'status', label: '状态', value: status || '—' },
        { key: 'success', label: '回执', value: result.success === true ? '成功' : String(result.success ?? '—') }
      ],
      sourceRefs: merged,
      fallbackRoute: route
    })
  );
  if (instId) {
    const createdCard: ObjectCardItem = {
      type: 'workflowInstance',
      id: instId,
      title: safeText(args.title, 80) || instId,
      status: status || undefined,
      metrics: [
        { label: '流程编号', value: sn || '—' },
        { label: '状态', value: status || '—' }
      ],
      route
    };
    blocks.push({
      id: 'blk-wf-start-card',
      type: 'objectCards',
      version: '1',
      title: '已发起的流程实例',
      dataReady: true,
      sourceRefs: merged,
      fallbackRoute: route,
      data: { items: [createdCard] }
    });
  }
  blocks.push(
    makeNoticeBlock({
      id: 'blk-wf-start-notice',
      text: `流程已发起${instId ? `，实例 ${instId}` : ''}${sn ? `，编号 ${sn}` : ''}。`,
      level: 'success',
      sourceRefs: merged,
      fallbackRoute: route
    })
  );
  return { blocks, sourceRefs: merged, dataReady: true, actionProposal: null, demo: false };
}

function projectAiStepSuccess(
  result: Record<string, unknown>,
  sourceRefs: WorkflowObjectRef[],
  fallbackRoute: string
): CapabilityResult {
  const status = safeText(result.status, 80) || '—';
  const payload = asRecord(result.result);
  const sections: DraftSection[] = [
    { heading: '返回状态', points: [status] },
    {
      heading: '返回结果',
      points: payload ? [safeText(payload, 1200) || '（空对象）'] : ['（无附加结果）']
    }
  ];
  const blocks = [
    makeDraftBlock({
      id: 'blk-wf-ai-step-draft',
      title: 'AI 步骤委派结果',
      sections,
      sourceRefs,
      fallbackRoute,
      dataReady: true
    })
  ];
  return { blocks, sourceRefs, dataReady: true, actionProposal: null, demo: false };
}

function projectModelSaveSuccess(
  result: Record<string, unknown>,
  sourceRefs: WorkflowObjectRef[],
  fallbackRoute: string
): CapabilityResult {
  const blocks: WorkflowBlock[] = [];
  const modelKey = safeText(result.modelKey, 120);
  const merged = mergeRefs(sourceRefs, [makeRef('workflowModel', modelKey, { route: fallbackRoute })]);
  blocks.push(
    makeKpiBlock({
      id: 'blk-wf-d30101-save-kpi',
      title: '流程模型保存回执',
      items: [
        { key: 'modelKey', label: '模型 Key', value: modelKey || '—', tone: 'success', sourceRef: merged[0] },
        { key: 'status', label: '状态', value: safeText(result.status, 60) || '—' },
        { key: 'origin', label: '来源', value: safeText(result.origin, 60) || '—' },
        { key: 'idempotent', label: '幂等命中', value: result.idempotent === true ? '是' : '否' }
      ],
      sourceRefs: merged,
      fallbackRoute
    })
  );
  blocks.push(
    makeNoticeBlock({
      id: 'blk-wf-d30101-save-notice',
      text: modelKey
        ? `模型草案已保存（${modelKey}）；发布需人工到流程定义页面确认。`
        : '模型草案已保存；发布需人工到流程定义页面确认。',
      level: 'success',
      sourceRefs: merged,
      fallbackRoute
    })
  );
  return { blocks, sourceRefs: merged, dataReady: true, actionProposal: null, demo: false };
}

function projectRuntimeStartSuccess(
  result: Record<string, unknown>,
  sourceRefs: WorkflowObjectRef[],
  fallbackRoute: string
): CapabilityResult {
  const blocks: WorkflowBlock[] = [];
  const assignee = result.currentAssignee;
  const assigneeText = typeof assignee === 'number' || typeof assignee === 'string' ? assignee : '—';
  blocks.push(
    makeKpiBlock({
      id: 'blk-wf-d30102-start-kpi',
      title: '流程运行实例启动回执',
      items: [
        {
          key: 'status',
          label: '状态',
          value: safeText(result.status, 60) || '—',
          tone: 'success',
          sourceRef: sourceRefs[0]
        },
        { key: 'currentAssignee', label: '当前办理人', value: assigneeText },
        { key: 'idempotent', label: '幂等命中', value: result.idempotent === true ? '是' : '否' }
      ],
      sourceRefs,
      fallbackRoute
    })
  );
  blocks.push(
    makeNoticeBlock({
      id: 'blk-wf-d30102-start-notice',
      text: '流程运行实例已启动，办理请前往经典待办页面。',
      level: 'success',
      sourceRefs,
      fallbackRoute
    })
  );
  return { blocks, sourceRefs, dataReady: true, actionProposal: null, demo: false };
}

function projectBizSaveSuccess(
  result: Record<string, unknown>,
  args: Record<string, unknown>,
  context: { sourceRefs: WorkflowObjectRef[]; fallbackRoute: string }
): CapabilityResult {
  const { sourceRefs, fallbackRoute } = context;
  const blocks: WorkflowBlock[] = [];
  const merged = mergeRefs(sourceRefs, [makeRef('aiOrchDraft', args.bizKey, { route: fallbackRoute })]);
  blocks.push(
    makeKpiBlock({
      id: 'blk-wf-d30103-save-kpi',
      title: 'AI 编排方案保存回执',
      items: [
        {
          key: 'status',
          label: '状态',
          value: safeText(result.status, 60) || '—',
          tone: 'success',
          sourceRef: merged[0]
        },
        { key: 'idempotent', label: '幂等命中', value: result.idempotent === true ? '是' : '否' }
      ],
      sourceRefs: merged,
      fallbackRoute
    })
  );
  blocks.push(
    makeNoticeBlock({
      id: 'blk-wf-d30103-save-notice',
      text: 'AI 编排方案已保存；生效需人工到 AI 流程编排页面确认。',
      level: 'success',
      sourceRefs: merged,
      fallbackRoute
    })
  );
  return { blocks, sourceRefs: merged, dataReady: true, actionProposal: null, demo: false };
}

/* ---------------- L3 handoffOnly 投影（不调用 /action/invoke） ---------------- */

export function handoffRouteFor(capability: WorkflowCapability, args: Record<string, unknown>): string {
  const params: Record<string, string> = {};
  if (typeof args.taskId === 'string' && args.taskId) params.taskId = args.taskId;
  if (typeof args.instId === 'string' && args.instId) params.instId = args.instId;
  if (args.id !== undefined && args.id !== null && args.id !== '') params.id = String(args.id);
  return withHandoffQuery(capability.fallbackRoute, params);
}

export function buildHandoffResult(
  capability: WorkflowCapability,
  rawArgs: Record<string, unknown> = {}
): CapabilityResult {
  const args = rawArgs && typeof rawArgs === 'object' ? rawArgs : {};
  const approvalRoute = handoffRouteFor(capability, args);
  const paramsPreview = paramsPreviewOf(capability, args);
  const sourceRefs = mergeRefs(
    [],
    [
      makeRef('workflowTask', args.taskId, { route: approvalRoute }),
      makeRef('workflowInstance', args.instId, { route: approvalRoute }),
      makeRef(
        'workflowModel',
        typeof args.id === 'number' && capability.id.startsWith('d30101') ? String(args.id) : '',
        {
          route: approvalRoute
        }
      ),
      makeRef('aiOrchDraft', capability.id.startsWith('d30103') ? args.bizKey : '', { route: approvalRoute })
    ]
  );
  const reason = capability.handoffReason || '该操作需在经典页面人工确认办理。';
  const idempotencyKey = `handoff:${capability.id}:${safeText(args.taskId || args.instId || args.id || args.bizKey || 'manual', 80)}`;
  const proposal: ActionProposal = {
    id: `prop-${capability.id}-handoff`,
    capabilityId: capability.id,
    actionLabel: capability.title,
    params: { ...args },
    paramsPreview,
    riskLevel: 'HIGH',
    approvalRoute,
    idempotencyKey,
    state: 'pending_confirmation',
    sourceRefs,
    reason,
    handoff: true
  };
  const approvalCard: WorkflowBlock = {
    id: `blk-wf-${capability.id}-handoff`,
    type: 'approvalCard',
    version: '1',
    title: `${capability.title} · 需人工办理`,
    dataReady: true,
    notice: reason,
    sourceRefs,
    fallbackRoute: approvalRoute,
    actions: [{ id: `${capability.id}-open-classic`, label: '去经典页面办理', kind: 'ROUTE', route: approvalRoute }],
    data: {
      capabilityId: capability.id,
      actionLabel: capability.title,
      paramsPreview,
      riskLevel: 'HIGH',
      approvalRoute,
      idempotencyKey,
      state: 'handoff',
      handoff: true,
      handoffReason: reason,
      reason
    }
  };
  const nextActions = makeNextActionsBlock({
    id: `blk-wf-${capability.id}-handoff-next`,
    title: '下一步',
    items: [
      { label: '去经典页面办理', kind: 'ROUTE', route: approvalRoute, requiresApproval: true },
      { label: '查看我的待办', kind: 'CAPABILITY', capabilityId: 'workflow.todo.list' }
    ],
    sourceRefs,
    fallbackRoute: approvalRoute
  });
  const noticeBlock = makeNoticeBlock({
    id: `blk-wf-${capability.id}-handoff-notice`,
    text: `${capability.title} 属于 L3 且后端 agent_allowed=false，工作台不会调用 /action/invoke，${reason}`,
    level: 'warn',
    sourceRefs,
    fallbackRoute: approvalRoute
  });
  return {
    blocks: [approvalCard, noticeBlock, nextActions],
    sourceRefs,
    dataReady: true,
    notice: reason,
    actionProposal: proposal,
    demo: false
  };
}
