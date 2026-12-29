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
import { describeChainText, stepStatusLabel } from '../agent/chain';
import type { AgentPlanStep, AgentRunMeta, AgentStepState } from '../agent/types';
import { getCapability } from './registry';
import type {
  ActionProposal,
  CapabilityResult,
  LlmAdvisoryState,
  LlmReview,
  ModelSuggestion,
  WorkflowCapability
} from './types';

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

/* ---------------- 枚举值中文展示字典（仅展示层；未收录值原样返回，绝不返回 undefined） ---------------- */

type LabelKind =
  | 'verdict'
  | 'checkResult'
  | 'riskLevel'
  | 'routeMode'
  | 'suggest'
  | 'actionType'
  | 'ledgerStatus'
  | 'status'
  | 'prefillSource'
  | 'boolean'
  | 'approvalResult'
  | 'evidenceValue';

const ZH_LABELS: Record<LabelKind, Record<string, string>> = {
  verdict: {
    PASS: '通过',
    WARN: '警告',
    BLOCK: '阻断',
    INCOMPLETE: '未完成评估',
    UNKNOWN: '未评估'
  },
  checkResult: {
    PASS: '通过',
    WARN: '警告',
    FAIL: '不通过',
    BLOCK: '阻断',
    UNAVAILABLE: '不可用',
    SKIP: '跳过',
    INFO: '提示'
  },
  riskLevel: {
    LOW: '低风险',
    // MID 为审批卡/网关历史 code（与 MEDIUM 同义），显式登记避免芯片直出英文。
    MID: '中风险',
    MEDIUM: '中风险',
    HIGH: '高风险',
    UNKNOWN: '未评估'
  },
  routeMode: {
    AUTO: '自动审批',
    SINGLE: '单级审批',
    COUNTERSIGN: '会签',
    PARALLEL: '并行审批',
    SEQUENTIAL: '逐级审批'
  },
  suggest: {
    APPROVE: '建议通过',
    REJECT: '建议驳回',
    REVIEW: '需人工复核'
  },
  actionType: {
    LEDGER_ENTRY: '台账分录',
    CONTRACT_DRAFT: '合同草稿',
    NOTIFICATION: '通知发送',
    RETURN_NOTE: '退回备注',
    LEDGER: '台账记录',
    AUTO_APPROVE: '自动直通',
    ROLLBACK: '回滚登记',
    DISPATCH: '执行派发'
  },
  ledgerStatus: {
    DONE: '已完成',
    FAILED: '失败',
    PENDING: '待处理',
    SUCCESS: '成功',
    RUNNING: '执行中',
    PROCESSING: '处理中',
    WAITING: '等待处理',
    SKIPPED: '已跳过'
  },
  status: {
    APPROVED: '已通过',
    REJECTED: '已驳回',
    RUNNING: '审批中',
    PENDING: '待处理',
    DONE: '已完成',
    SUCCESS: '成功',
    FAILED: '失败',
    CANCELLED: '已取消',
    CANCELED: '已取消',
    WITHDRAWN: '已撤回',
    FINISHED: '已办结',
    COMPLETED: '已完成',
    APPROVING: '审批中',
    NOT_STARTED: '未开始',
    DRAFT: '草稿',
    ACTIVE: '生效中',
    DEPRECATED: '已停用'
  },
  prefillSource: {
    text: '文本抽取',
    rule: '规则匹配',
    missing: '缺失',
    LLM: '智能抽取',
    MANUAL: '人工填写',
    FORM: '表单字段'
  },
  boolean: {
    true: '是',
    false: '否',
    '1': '是',
    '0': '否'
  },
  approvalResult: {
    APPROVED: '已通过',
    REJECTED: '已驳回',
    PASS: '通过',
    FAIL: '不通过',
    TRANSFERRED: '已转办',
    CANCELLED: '已取消'
  },
  evidenceValue: {
    PASS: '通过',
    WARN: '警告',
    FAIL: '不通过',
    BLOCK: '阻断',
    APPROVED: '已通过',
    REJECTED: '已驳回',
    SUCCESS: '成功',
    FAILED: '失败'
  }
};

/** 枚举 code → 中文展示文案；null/空值展示占位符，未收录 code 原样返回。 */
export function zhLabel(kind: LabelKind | string, value: unknown): string {
  if (value === null || value === undefined || value === '') return '—';
  const key = safeText(value, 60);
  if (!key) return '—';
  const table = ZH_LABELS[kind as LabelKind];
  return table?.[key] ?? key;
}

/**
 * 审批卡风险芯片专用文案（T-06 / S-07 遗留）：
 * LOW=低风险 / MID|MEDIUM=中风险 / HIGH=高风险；
 * UNKNOWN、空值或无法识别时显式“未知（数据未就绪）”，绝不直出英文 code。
 * 复用 zhLabel 字典，仅对 UNKNOWN 采用芯片语境更强的“数据未就绪”措辞
 * （KPI 等既有场景仍使用 zhLabel('riskLevel','UNKNOWN')=“未评估”，互不影响）。
 */
export function riskLevelLabel(value: unknown): string {
  if (value === null || value === undefined || value === '') return '未知（数据未就绪）';
  const key = safeText(value, 60).toUpperCase();
  if (!key || key === 'UNKNOWN' || key === 'NA' || key === 'NONE') return '未知（数据未就绪）';
  if (key === 'MID' || key === 'MEDIUM') return zhLabel('riskLevel', 'MEDIUM');
  if (key === 'LOW' || key === 'HIGH') return zhLabel('riskLevel', key);
  // 未收录 code 不伪造中文语义，但也不把英文裸 code 放到风险芯片：按未知处理。
  return '未知（数据未就绪）';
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
  if (typeof value === 'boolean') return zhLabel('boolean', value);
  if (typeof value === 'number') return value;
  return safeText(value, 240);
}

/**
 * 记录 → 表格行。labelKinds 声明枚举列的中文映射；
 * 映射列同时在 `<key>Code` 保留原始 code 供块数据追溯（渲染器只渲染 columns，额外键不展示）。
 */
function projectToRows(
  records: Record<string, unknown>[],
  columns: TableColumn[],
  labelKinds: Record<string, LabelKind> = {}
): TableRow[] {
  return records.map(record => {
    const row: TableRow = {};
    for (const column of columns) {
      const raw = record[column.key];
      const kind = labelKinds[column.key];
      if (kind) {
        row[column.key] = zhLabel(kind, raw);
        if (raw !== null && raw !== undefined && raw !== '') {
          row[`${column.key}Code`] = safeText(raw, 60);
        }
      } else {
        row[column.key] = formatCellValue(raw);
      }
    }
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
  // R3（2026-12-30）：processInstanceId 是数字孤儿号（如 110057），不是 workflow.inst.detail 接受的 hex instId；
  // 「查看详情」必须携带 instId，且表格展示 instId 列，否则详情动作必失败。
  const columns: TableColumn[] = [
    { key: 'taskId', label: '任务 ID' },
    { key: 'taskName', label: '任务名称' },
    { key: 'instId', label: '实例 ID' },
    { key: 'processInstanceId', label: '流程实例号' },
    { key: 'currentStepName', label: '当前步骤' },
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
      rowActions: [{ id: 'detail', label: '查看详情', askPrefix: '查看流程详情 instId=', field: 'instId' }]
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
  // R3（2026-12-30）：同 todo —— 详情动作取 hex instId（已办行可能为 null：按钮置灰不可点，不发送 instId=null）。
  const columns: TableColumn[] = [
    { key: 'taskId', label: '任务 ID' },
    { key: 'taskName', label: '任务名称' },
    { key: 'instId', label: '实例 ID' },
    { key: 'processInstanceId', label: '流程实例号' },
    { key: 'status', label: '状态' },
    { key: 'endTime', label: '办理时间' }
  ];
  const rows = projectToRows(items, columns, { status: 'status' });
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
      rowActions: [{ id: 'detail', label: '查看详情', askPrefix: '查看流程详情 instId=', field: 'instId' }]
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
  const rows = projectToRows(items, columns, { status: 'status' });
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
      value: zhLabel('status', instance.status),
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
    const result =
      opinion.approvalResult === null || opinion.approvalResult === undefined || opinion.approvalResult === ''
        ? ''
        : zhLabel('approvalResult', opinion.approvalResult);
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

/* ---------------- W5 流程超级智能化 READ 投影 ---------------- */

function formatConfidence(value: unknown): string {
  if (value === null || value === undefined || value === '') return '—';
  const num = Number(value);
  if (!Number.isFinite(num)) return safeText(value, 20);
  return num <= 1 ? `${Math.round(num * 100)}%` : `${Math.round(num)}`;
}

function verdictToneOf(verdict: string): KpiGridItem['tone'] {
  // 显式三态映射：只有 PASS 才是 success；UNKNOWN/缺失/脏值等不确定语义一律中性 default。
  switch (verdict) {
    case 'BLOCK':
      return 'danger';
    case 'WARN':
      return 'warn';
    case 'PASS':
      return 'success';
    case 'INCOMPLETE':
      // 评估未完成（后端新口径，riskLevel=UNKNOWN、riskScore=0）：警示但不得渲染成通过。
      return 'warn';
    default:
      return 'default';
  }
}

function riskLevelToneOf(level: string): KpiGridItem['tone'] {
  if (level === 'HIGH') return 'danger';
  if (level === 'MEDIUM') return 'warn';
  if (level === 'LOW') return 'success';
  return 'default';
}

function precheckNoticeLevel(verdict: string, dataReady: boolean): 'info' | 'warn' | 'error' | 'success' {
  if (!dataReady) return 'warn';
  if (verdict === 'BLOCK') return 'error';
  if (verdict === 'WARN' || verdict === 'INCOMPLETE') return 'warn';
  if (verdict === 'PASS') return 'success';
  return 'info';
}

function routeNoticeLevel(
  eligibleState: 'eligible' | 'ineligible' | 'unknown',
  dataReady: boolean
): 'info' | 'warn' | 'success' {
  if (!dataReady || eligibleState === 'unknown') return 'warn';
  return eligibleState === 'eligible' ? 'success' : 'info';
}

function projectFormPrefill(rawResult: Record<string, unknown>, notice?: string): CapabilityResult {
  const dataReady = rawResult.dataReady !== false;
  const fallbackRoute = WORKFLOW_CLASSIC_ROUTES.start;
  const sourceRefs = baseRefs(rawResult);
  const recommended = asRecord(rawResult.recommendedTemplate);
  const candidates = asRecordList(rawResult.candidates);

  const templateCards: ObjectCardItem[] = [];
  if (recommended) {
    const formKey = safeText(recommended.formKey, 120);
    templateCards.push({
      type: 'workflowForm',
      id: formKey || 'recommended-template',
      title: safeText(recommended.formName, 120) || formKey || '推荐模板',
      status: `置信度 ${formatConfidence(recommended.confidence)}`,
      metrics: [
        { label: '模板 Key', value: formKey || '—' },
        { label: '推荐理由', value: safeText(recommended.reason, 200) || '—' }
      ],
      route: fallbackRoute
    });
  }
  candidates.forEach(candidate => {
    const formKey = safeText(candidate.formKey, 120);
    if (!formKey) return;
    templateCards.push({
      type: 'workflowForm',
      id: formKey,
      title: safeText(candidate.formName, 120) || formKey,
      status: `匹配分 ${safeText(candidate.score, 20) || '—'}`,
      metrics: [{ label: '匹配理由', value: safeText(candidate.reason, 200) || '—' }],
      route: fallbackRoute
    });
  });

  const fields = asRecordList(rawResult.fields);
  const fieldColumns: TableColumn[] = [
    { key: 'key', label: '字段 Key' },
    { key: 'label', label: '字段' },
    { key: 'value', label: '预填值' },
    { key: 'confidence', label: '置信度' },
    { key: 'source', label: '来源' },
    { key: 'required', label: '必填' },
    { key: 'needsConfirm', label: '待确认' }
  ];
  const fieldRows = projectToRows(fields, fieldColumns, { source: 'prefillSource' });
  const notices = Array.isArray(rawResult.notices)
    ? rawResult.notices.map(item => safeText(item, 300)).filter(Boolean)
    : [];
  const effectiveNotice = notice || notices[0];

  const blocks: WorkflowBlock[] = [
    {
      id: 'blk-wf-prefill-cards',
      type: 'objectCards',
      version: '1',
      title: '推荐表单模板',
      dataReady,
      notice: effectiveNotice,
      sourceRefs,
      fallbackRoute,
      data: { items: templateCards }
    },
    makeTableBlock({
      id: 'blk-wf-prefill-fields',
      title: '智能预填字段（需人工确认）',
      columns: fieldColumns,
      rows: fieldRows,
      sourceRefs,
      fallbackRoute,
      dataReady,
      notice: effectiveNotice
    })
  ];
  if (!dataReady || effectiveNotice || notices.length > 0) {
    blocks.push(
      makeNoticeBlock({
        id: 'blk-wf-prefill-notice',
        text: effectiveNotice || '未能匹配真实流程模板或缺少可抽取内容，可前往经典发起页手动填写。',
        level: dataReady ? 'info' : 'warn',
        sourceRefs,
        fallbackRoute
      })
    );
  }
  blocks.push(
    makeNextActionsBlock({
      id: 'blk-wf-prefill-next',
      title: '下一步',
      items: [
        { label: '去经典发起页填写', kind: 'ROUTE', route: fallbackRoute },
        { label: '流程预审', kind: 'CAPABILITY', capabilityId: 'workflow.precheck' }
      ],
      sourceRefs,
      fallbackRoute
    })
  );
  return { blocks, sourceRefs, dataReady, notice: effectiveNotice, actionProposal: null, demo: false };
}

function projectPrecheck(rawResult: Record<string, unknown>, notice?: string): CapabilityResult {
  const dataReady = rawResult.dataReady !== false;
  const fallbackRoute = WORKFLOW_CLASSIC_ROUTES.start;
  const sourceRefs = baseRefs(rawResult);
  const verdict = safeText(rawResult.verdict, 16) || 'UNKNOWN';
  const riskLevel = safeText(rawResult.riskLevel, 16) || 'UNKNOWN';
  const riskScore =
    typeof rawResult.riskScore === 'number' && Number.isFinite(rawResult.riskScore) ? rawResult.riskScore : '—';
  // dataReady=false 时结论/风险分不得呈现为确定评估结果：统一中性 tone 并显式标注未就绪。
  const verdictTone: KpiGridItem['tone'] = dataReady ? verdictToneOf(verdict) : 'default';
  const levelTone: KpiGridItem['tone'] = dataReady ? riskLevelToneOf(riskLevel) : 'default';
  const verdictValue = dataReady ? zhLabel('verdict', verdict) : '数据未就绪';
  const riskLevelValue = dataReady ? zhLabel('riskLevel', riskLevel) : '—';
  const riskScoreValue = dataReady ? riskScore : '—';

  const checks = asRecordList(rawResult.checks);
  const checkColumns: TableColumn[] = [
    { key: 'code', label: '规则码' },
    { key: 'name', label: '检查项' },
    { key: 'result', label: '结果' },
    { key: 'detail', label: '说明' },
    { key: 'ruleRef', label: '规则引用' }
  ];
  const checkRows = projectToRows(checks, checkColumns, { result: 'checkResult' });
  const summary = safeText(rawResult.summary, 500);
  const effectiveNotice = notice || summary || undefined;
  const noticeLevel = precheckNoticeLevel(verdict, dataReady);

  const blocks: WorkflowBlock[] = [
    makeKpiBlock({
      id: 'blk-wf-precheck-kpi',
      title: '预审结论',
      items: [
        { key: 'verdict', label: '预审结论', value: verdictValue, tone: verdictTone, sourceRef: sourceRefs[0] },
        { key: 'riskScore', label: '风险分', value: riskScoreValue, tone: verdictTone },
        { key: 'riskLevel', label: '风险等级', value: riskLevelValue, tone: levelTone }
      ],
      sourceRefs,
      fallbackRoute,
      dataReady,
      notice: effectiveNotice
    }),
    makeTableBlock({
      id: 'blk-wf-precheck-table',
      title: '确定性规则检查明细',
      columns: checkColumns,
      rows: checkRows,
      sourceRefs,
      fallbackRoute,
      dataReady,
      notice: effectiveNotice
    })
  ];
  if (!dataReady || effectiveNotice) {
    blocks.push(
      makeNoticeBlock({
        id: 'blk-wf-precheck-notice',
        text: effectiveNotice || '核心检查数据缺失（如金额），暂无法给出预审结论，请补全后重试或前往经典页办理。',
        level: noticeLevel,
        sourceRefs,
        fallbackRoute
      })
    );
  }
  blocks.push(
    makeNextActionsBlock({
      id: 'blk-wf-precheck-next',
      title: '下一步',
      items: [
        { label: '去经典发起页办理', kind: 'ROUTE', route: fallbackRoute },
        { label: '路由预演', kind: 'CAPABILITY', capabilityId: 'workflow.route.evaluate' }
      ],
      sourceRefs,
      fallbackRoute
    })
  );
  return { blocks, sourceRefs, dataReady, notice: effectiveNotice, actionProposal: null, demo: false };
}

const BRIEF_EVIDENCE_COLUMNS: TableColumn[] = [
  { key: 'type', label: '类型' },
  { key: 'ref', label: '引用' },
  { key: 'label', label: '说明' },
  { key: 'value', label: '值' }
];

function buildBriefCards(context: {
  task: Record<string, unknown>;
  brief: Record<string, unknown>;
  taskId: string;
  route: string;
}): ObjectCardItem[] {
  const { task, brief, taskId, route } = context;
  const cards: ObjectCardItem[] = [];
  if (taskId) {
    const amountText = brief.amount === undefined || brief.amount === null ? '—' : safeText(brief.amount, 40);
    cards.push({
      type: 'workflowTask',
      id: taskId,
      title: safeText(task.taskName, 120) || taskId,
      status: safeText(task.businessType, 40) || undefined,
      metrics: [
        { label: '流程实例', value: safeText(task.processInstanceId, 120) || '—' },
        { label: '申请人', value: safeText(task.applicant, 60) || '—' },
        { label: '金额', value: amountText },
        { label: '到达时间', value: safeText(task.createTime, 40) || '—' }
      ],
      route
    });
  }
  const recommendation = asRecord(brief.recommendation);
  if (recommendation) {
    const suggestRaw = recommendation.suggest;
    const suggestText =
      suggestRaw === null || suggestRaw === undefined || suggestRaw === ''
        ? '需人工复核'
        : zhLabel('suggest', suggestRaw);
    cards.push({
      type: 'workflowTask',
      id: taskId || 'brief-recommendation',
      title: `审批建议：${suggestText}`,
      status: `置信度 ${formatConfidence(recommendation.confidence)}`,
      metrics: [{ label: '建议理由', value: safeText(recommendation.reason, 240) || '—' }],
      route
    });
  }
  return cards;
}

function buildBriefTimeline(brief: Record<string, unknown>): TimelineItem[] {
  return asRecordList(brief.riskPoints).map(point => {
    const levelRaw = safeText(point.level, 16);
    return {
      at: levelRaw ? zhLabel('riskLevel', levelRaw) : '风险',
      actor: safeText(point.evidenceRef, 120) || '证据',
      action: safeText(point.title, 160) || '风险点',
      detail: `证据引用：${safeText(point.evidenceRef, 200) || '—'}`
    };
  });
}

const BRIEF_HISTORY_COLUMNS: TableColumn[] = [
  { key: 'title', label: '相似任务' },
  { key: 'amount', label: '金额' },
  { key: 'result', label: '审批结果' },
  { key: 'time', label: '办理时间' }
];

/** 构建 brief.historySimilar 的表格块与近似声明块；history 缺失时两者均为 null。 */
function buildBriefHistoryBlocks(options: {
  history: Record<string, unknown> | null;
  sourceRefs: WorkflowObjectRef[];
  route: string;
  dataReady: boolean;
}): { tableBlock: WorkflowBlock | null; approxBlock: WorkflowBlock | null } {
  const { history, sourceRefs, route, dataReady } = options;
  if (!history) return { tableBlock: null, approxBlock: null };
  const samples = asRecordList(history.samples).map(sample => {
    const amountRaw = sample.amount;
    const amount = amountRaw === null || amountRaw === undefined || amountRaw === '' ? '—' : safeText(amountRaw, 40);
    return {
      title: safeText(sample.title ?? sample.taskName ?? sample.name, 120),
      amount,
      result: sample.result ?? sample.status ?? sample.approvalResult ?? '',
      time: safeText(sample.time ?? sample.endTime ?? sample.createTime, 40)
    };
  });
  const rows = projectToRows(samples, BRIEF_HISTORY_COLUMNS, { result: 'approvalResult' });
  const count = typeof history.count === 'number' && Number.isFinite(history.count) ? history.count : undefined;
  const emptyNotice = samples.length === 0 ? '近 30 天无相似历史' : undefined;
  const tableBlock = makeTableBlock({
    id: 'blk-wf-brief-history',
    title: `相似历史审批（近 30 天${count !== undefined ? ` · ${count} 条` : ''}）`,
    columns: BRIEF_HISTORY_COLUMNS,
    rows,
    sourceRefs,
    fallbackRoute: route,
    dataReady,
    notice: emptyNotice
  });
  let approxBlock: WorkflowBlock | null = null;
  if (history.approximate === true) {
    approxBlock = makeNoticeBlock({
      id: 'blk-wf-brief-history-approx',
      text: safeText(history.notice, 300) || '基于实例状态近似统计，非审批结论',
      level: 'warn',
      sourceRefs,
      fallbackRoute: route
    });
  }
  return { tableBlock, approxBlock };
}

function projectTaskBrief(
  rawResult: Record<string, unknown>,
  args: Record<string, unknown>,
  notice?: string
): CapabilityResult {
  const fallbackRoute = WORKFLOW_CLASSIC_ROUTES.approval;
  const task = asRecord(rawResult.task) ?? {};
  const brief = asRecord(rawResult.brief) ?? {};
  const taskId = safeText(task.taskId, 120) || safeText(args.taskId, 120);
  const route = taskId ? withHandoffQuery(fallbackRoute, { taskId }) : fallbackRoute;
  const sourceRefs = mergeRefs(baseRefs(rawResult), [
    makeRef('workflowTask', taskId, { title: task.taskName || taskId, route })
  ]);
  const dataReady = rawResult.dataReady !== false && Boolean(taskId);

  const cards = buildBriefCards({ task, brief, taskId, route });
  const timelineItems = buildBriefTimeline(brief);
  const evidenceRows = projectToRows(asRecordList(brief.evidenceRefs), BRIEF_EVIDENCE_COLUMNS, {
    value: 'evidenceValue'
  });
  const oneLine = safeText(brief.oneLine, 300);
  const what = safeText(brief.what, 600);
  const effectiveNotice = notice || oneLine || undefined;

  // historySimilar：相似历史（count/samples/approximate/notice），缺失时不渲染该块、不抛错。
  const historyBlocks = buildBriefHistoryBlocks({
    history: asRecord(brief.historySimilar),
    sourceRefs,
    route,
    dataReady
  });

  const blocks: WorkflowBlock[] = [
    {
      id: 'blk-wf-brief-cards',
      type: 'objectCards',
      version: '1',
      title: '任务摘要与审批建议',
      dataReady,
      notice: effectiveNotice,
      sourceRefs,
      fallbackRoute: route,
      data: { items: cards }
    }
  ];
  if (what) {
    blocks.push(
      makeDraftBlock({
        id: 'blk-wf-brief-what',
        title: '任务说明',
        sections: [{ heading: '任务说明', points: [what] }],
        sourceRefs,
        fallbackRoute: route,
        dataReady,
        notice: effectiveNotice
      })
    );
  }
  blocks.push(
    makeTimelineBlock({
      id: 'blk-wf-brief-risks',
      title: '风险点',
      items: timelineItems,
      sourceRefs,
      fallbackRoute: route,
      dataReady: dataReady || timelineItems.length > 0,
      notice: timelineItems.length ? undefined : '暂无结构化风险点，结论以预审与证据表为准。'
    })
  );
  if (historyBlocks.tableBlock) blocks.push(historyBlocks.tableBlock);
  if (historyBlocks.approxBlock) blocks.push(historyBlocks.approxBlock);
  blocks.push(
    makeTableBlock({
      id: 'blk-wf-brief-evidence',
      title: '证据链',
      columns: BRIEF_EVIDENCE_COLUMNS,
      rows: evidenceRows,
      sourceRefs,
      fallbackRoute: route,
      dataReady,
      notice: effectiveNotice
    })
  );
  if (!dataReady || effectiveNotice) {
    blocks.push(
      makeNoticeBlock({
        id: 'blk-wf-brief-notice',
        text: effectiveNotice || '未查询到该任务（可能不存在或无权查看），可前往经典审批中心核对。',
        level: dataReady ? 'info' : 'warn',
        sourceRefs,
        fallbackRoute: route
      })
    );
  }
  blocks.push(
    makeNextActionsBlock({
      id: 'blk-wf-brief-next',
      title: '下一步',
      items: [
        { label: '去审批中心办理', kind: 'ROUTE', route },
        { label: '流程预审', kind: 'CAPABILITY', capabilityId: 'workflow.precheck' }
      ],
      sourceRefs,
      fallbackRoute: route
    })
  );
  return { blocks, sourceRefs, dataReady, notice: effectiveNotice, actionProposal: null, demo: false };
}

const ROUTE_BREAKDOWN_COLUMNS: TableColumn[] = [
  { key: 'item', label: '评分项' },
  { key: 'score', label: '分值' }
];

type EligibleState = 'eligible' | 'ineligible' | 'unknown';

/** eligible 三态：true→符合；显式 false 且数据就绪→不符合；其余（缺失/dataReady=false）→未知。 */
function resolveEligibleState(rawResult: Record<string, unknown>, dataReady: boolean): EligibleState {
  if (rawResult.autoApproveEligible === true) return 'eligible';
  if (rawResult.autoApproveEligible === false && dataReady) return 'ineligible';
  return 'unknown';
}

function eligibleViewOf(state: EligibleState): { value: string; tone: KpiGridItem['tone'] } {
  if (state === 'eligible') return { value: '符合', tone: 'success' };
  if (state === 'ineligible') return { value: '不符合', tone: 'warn' };
  return { value: '未知（数据未就绪）', tone: 'default' };
}

/** breakdown 评分明细行：仅在后端返回对象时调用，缺字段以 — 占位，不伪造分值。 */
function buildBreakdownRows(breakdown: Record<string, unknown>): TableRow[] {
  const scoreFields: Array<{ key: string; label: string }> = [
    { key: 'amountScore', label: '金额分' },
    { key: 'riskScore', label: '风险分' },
    { key: 'historyScore', label: '历史分' }
  ];
  const rows: TableRow[] = [];
  for (const field of scoreFields) {
    const rawScore = breakdown[field.key];
    let score: string | number = '—';
    if (typeof rawScore === 'number' && Number.isFinite(rawScore)) {
      score = rawScore;
    } else if (rawScore !== null && rawScore !== undefined && rawScore !== '') {
      score = safeText(rawScore, 40);
    }
    rows.push({ item: field.label, score });
  }
  return rows;
}

function buildRouteTimeline(path: Record<string, unknown>[]): TimelineItem[] {
  return path.map(step => {
    const modeRaw = safeText(step.mode, 20);
    const modeLabel = modeRaw ? zhLabel('routeMode', modeRaw) : '单级审批';
    const at =
      step.slaHours === undefined || step.slaHours === null
        ? `步骤 ${safeText(step.step, 8) || '—'}`
        : `SLA ${safeText(step.slaHours, 8)}h`;
    return {
      at,
      actor: safeText(step.assigneeRole, 60) || '—',
      action: `${safeText(step.node, 80) || '审批节点'}（${modeLabel}）`,
      detail: safeText(step.reason, 300) || '—'
    };
  });
}

function projectRouteEvaluate(rawResult: Record<string, unknown>, notice?: string): CapabilityResult {
  const dataReady = rawResult.dataReady !== false;
  const fallbackRoute = WORKFLOW_CLASSIC_ROUTES.approval;
  const sourceRefs = baseRefs(rawResult);
  const riskLevel = safeText(rawResult.riskLevel, 16) || 'UNKNOWN';
  const riskScore =
    typeof rawResult.riskScore === 'number' && Number.isFinite(rawResult.riskScore) ? rawResult.riskScore : '—';
  const eligibleState = resolveEligibleState(rawResult, dataReady);
  const eligibleView = eligibleViewOf(eligibleState);
  const levelTone: KpiGridItem['tone'] = dataReady ? riskLevelToneOf(riskLevel) : 'default';
  const riskLevelValue = dataReady ? zhLabel('riskLevel', riskLevel) : '—';
  const riskScoreValue = dataReady ? riskScore : '—';
  const policyVersion = safeText(rawResult.policyVersion, 80);

  const breakdown = asRecord(rawResult.breakdown);
  const breakdownRows = breakdown ? buildBreakdownRows(breakdown) : [];
  const timelineItems = buildRouteTimeline(asRecordList(rawResult.path));
  const blockReasons = Array.isArray(rawResult.autoApproveBlockReasons)
    ? rawResult.autoApproveBlockReasons.map(item => safeText(item, 120)).filter(Boolean)
    : [];
  const effectiveNotice =
    notice || (blockReasons.length > 0 ? `低风险直通未满足：${blockReasons.join('；')}` : undefined);

  const routeKpiItems: KpiGridItem[] = [
    { key: 'riskLevel', label: '风险等级', value: riskLevelValue, tone: levelTone, sourceRef: sourceRefs[0] },
    { key: 'riskScore', label: '风险分', value: riskScoreValue, tone: levelTone },
    {
      key: 'eligible',
      label: '低风险直通资格',
      value: eligibleView.value,
      tone: eligibleView.tone
    }
  ];
  if (policyVersion) {
    routeKpiItems.push({ key: 'policyVersion', label: '策略版本', value: policyVersion, tone: 'default' });
  }

  const blocks: WorkflowBlock[] = [
    makeKpiBlock({
      id: 'blk-wf-route-kpi',
      title: '路由风险评估',
      items: routeKpiItems,
      sourceRefs,
      fallbackRoute,
      dataReady,
      notice: effectiveNotice
    })
  ];
  if (breakdown) {
    blocks.push(
      makeTableBlock({
        id: 'blk-wf-route-breakdown',
        title: '评分明细（金额分 / 风险分 / 历史分）',
        columns: ROUTE_BREAKDOWN_COLUMNS,
        rows: breakdownRows,
        sourceRefs,
        fallbackRoute,
        dataReady,
        notice: effectiveNotice
      })
    );
  }
  blocks.push(
    makeTimelineBlock({
      id: 'blk-wf-route-path',
      title: '确定性审批路径预演',
      items: timelineItems,
      sourceRefs,
      fallbackRoute,
      dataReady: dataReady || timelineItems.length > 0,
      notice: timelineItems.length ? undefined : '未返回审批路径，可前往经典审批页查看实际流转。'
    })
  );
  if (!dataReady || effectiveNotice) {
    blocks.push(
      makeNoticeBlock({
        id: 'blk-wf-route-notice',
        text: effectiveNotice || '路由评估数据未就绪，可前往经典审批页查看实际审批人。',
        level: routeNoticeLevel(eligibleState, dataReady),
        sourceRefs,
        fallbackRoute
      })
    );
  }
  blocks.push(
    makeNextActionsBlock({
      id: 'blk-wf-route-next',
      title: '下一步',
      items: [
        { label: '去审批中心核对', kind: 'ROUTE', route: fallbackRoute },
        { label: '审批摘要', kind: 'CAPABILITY', capabilityId: 'workflow.task.brief' }
      ],
      sourceRefs,
      fallbackRoute
    })
  );
  return { blocks, sourceRefs, dataReady, notice: effectiveNotice, actionProposal: null, demo: false };
}

function projectPostStatus(rawResult: Record<string, unknown>, notice?: string): CapabilityResult {
  const dataReady = rawResult.dataReady !== false;
  const fallbackRoute = WORKFLOW_CLASSIC_ROUTES.monitor;
  const items = asRecordList(rawResult.items);
  const columns: TableColumn[] = [
    { key: 'instanceId', label: '流程实例' },
    { key: 'actionType', label: '执行类型' },
    { key: 'status', label: '状态' },
    { key: 'retries', label: '重试次数' },
    { key: 'detail', label: '执行明细' },
    { key: 'idempotencyKey', label: '幂等键' },
    { key: 'updatedAt', label: '更新时间' }
  ];
  const rows = projectToRows(items, columns, { actionType: 'actionType', status: 'ledgerStatus' });
  const derivedRefs = items.map(item => {
    const instanceId = safeText(item.instanceId, 120);
    const actionTypeText = safeText(item.actionType, 60);
    return instanceId
      ? makeRef('workflowInstance', instanceId, {
          title: (actionTypeText ? zhLabel('actionType', actionTypeText) : '') || instanceId,
          route: withHandoffQuery(fallbackRoute, { instanceId })
        })
      : null;
  });
  const sourceRefs = mergeRefs(baseRefs(rawResult), derivedRefs);
  const effectiveNotice = notice || (dataReady && items.length === 0 ? '暂无审批后执行台账记录。' : undefined);

  const blocks: WorkflowBlock[] = [
    makeKpiBlock({
      id: 'blk-wf-post-kpi',
      title: '执行台账概览',
      items: [
        {
          key: 'postCount',
          label: '台账记录数',
          value: readCount(rawResult, items),
          unit: '条',
          tone: items.length > 0 ? 'warn' : 'default',
          sourceRef: sourceRefs[0]
        }
      ],
      sourceRefs,
      fallbackRoute,
      dataReady,
      notice: effectiveNotice
    }),
    makeTableBlock({
      id: 'blk-wf-post-table',
      title: '审批后执行台账',
      columns,
      rows,
      sourceRefs,
      fallbackRoute,
      dataReady,
      notice: effectiveNotice
    })
  ];
  if (!dataReady || effectiveNotice) {
    blocks.push(
      makeNoticeBlock({
        id: 'blk-wf-post-notice',
        text: effectiveNotice || '暂无审批后执行台账数据，可前往经典流程监控页查看。',
        level: dataReady ? 'info' : 'warn',
        sourceRefs,
        fallbackRoute
      })
    );
  }
  blocks.push(
    makeNextActionsBlock({
      id: 'blk-wf-post-next',
      title: '下一步',
      items: [
        { label: '打开流程监控', kind: 'ROUTE', route: fallbackRoute },
        { label: '查看我的待办', kind: 'CAPABILITY', capabilityId: 'workflow.todo.list' }
      ],
      sourceRefs,
      fallbackRoute
    })
  );
  return { blocks, sourceRefs, dataReady, notice: effectiveNotice, actionProposal: null, demo: false };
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
    case 'workflow.form.prefill':
      return projectFormPrefill(result, notice);
    case 'workflow.precheck':
      return projectPrecheck(result, notice);
    case 'workflow.task.brief':
      return projectTaskBrief(result, args, notice);
    case 'workflow.route.evaluate':
      return projectRouteEvaluate(result, notice);
    case 'workflow.post.status':
      return projectPostStatus(result, notice);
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
  // rollback 直通记录 ID、dispatch 流程实例 ID 同样透传（URLSearchParams 负责编码）。
  if (args.recordId !== undefined && args.recordId !== null && args.recordId !== '') {
    params.recordId = String(args.recordId);
  }
  if (args.instanceId !== undefined && args.instanceId !== null && args.instanceId !== '') {
    params.instanceId = String(args.instanceId);
  }
  if (args.id !== undefined && args.id !== null && args.id !== '') params.id = String(args.id);
  return withHandoffQuery(capability.fallbackRoute, params);
}

/** capability.riskLevel 数字等级（0~3）→ 审批卡协议 code 与中文 L 级文案。 */
function handoffRiskOf(capability: WorkflowCapability): {
  code: 'LOW' | 'MID' | 'HIGH';
  level: number;
  levelText: string;
  levelLabel: string;
} {
  const level = capability.riskLevel;
  let code: 'LOW' | 'MID' | 'HIGH' = 'LOW';
  if (level >= 3) code = 'HIGH';
  else if (level === 2) code = 'MID';
  const labelMap: Record<number, string> = {
    0: 'L0 只读',
    1: 'L1 低风险',
    2: 'L2 中风险',
    3: 'L3 高风险'
  };
  return { code, level, levelText: `L${level}`, levelLabel: labelMap[level] ?? `L${level}` };
}

/** 按经典回退路由给出人工办理地点文案。 */
function classicPlaceOf(route: string): string {
  if (route.includes('/monitor')) return '经典流程监控/执行台账页';
  if (route.includes('/approval')) return '经典审批中心';
  if (route.includes('/ai/workflow') || route.includes('/designer') || route.includes('/definition')) {
    return '经典流程编排/定义页面';
  }
  if (route.includes('/task')) return '经典待办页面';
  if (route.includes('/mine')) return '经典“我发起的”页面';
  return '经典页面';
}

export function buildHandoffResult(
  capability: WorkflowCapability,
  rawArgs: Record<string, unknown> = {}
): CapabilityResult {
  const args = rawArgs && typeof rawArgs === 'object' ? rawArgs : {};
  const approvalRoute = handoffRouteFor(capability, args);
  const paramsPreview = paramsPreviewOf(capability, args);
  const handoffRisk = handoffRiskOf(capability);
  const sourceRefs = mergeRefs(
    [],
    [
      makeRef('workflowTask', args.taskId, { route: approvalRoute }),
      makeRef('workflowInstance', args.instId, { route: approvalRoute }),
      makeRef('workflowInstance', args.instanceId, { route: approvalRoute }),
      // 块协议暂无“直通记录”对象类型，recordId 关联审批任务，仅用于来源追溯与深链透传。
      makeRef('workflowTask', args.recordId, { title: '直通记录', route: approvalRoute }),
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
  const idempotencyKey = `handoff:${capability.id}:${safeText(
    args.taskId || args.instId || args.recordId || args.instanceId || args.id || args.bizKey || 'manual',
    80
  )}`;
  const proposal: ActionProposal = {
    id: `prop-${capability.id}-handoff`,
    capabilityId: capability.id,
    actionLabel: capability.title,
    params: { ...args },
    paramsPreview,
    riskLevel: handoffRisk.code,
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
      riskLevel: handoffRisk.code,
      riskLevelText: handoffRisk.levelText,
      riskLevelLabel: handoffRisk.levelLabel,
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
    text: `${capability.title} 属于 ${handoffRisk.levelText}（${handoffRisk.levelLabel}），后端 agent_allowed=false，工作台不会调用 /action/invoke，需人工在${classicPlaceOf(
      capability.fallbackRoute
    )}确认执行。${reason}`,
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

/* ---------------- 链式步骤视图（PLAN §1.1 展示层，纯投影） ---------------- */

export interface ChainStepViewRow {
  stepId: string;
  capabilityId: string;
  title: string;
  status: string;
  statusLabel: string;
  dependsOnText: string;
  argsText: string;
  errorCode?: string;
  errorMessage?: string;
  retryable?: boolean;
}

function describeChainArgs(args: Record<string, unknown> | undefined): string {
  if (!args || typeof args !== 'object') return '';
  return Object.entries(args)
    .filter(([, value]) => value !== undefined && value !== null && value !== '')
    .map(([key, value]) => `${key}=${describeChainText(value)}`)
    .join('；')
    .slice(0, 300);
}

/**
 * 把 run.plan + stepStates 投影为步骤视图行：
 * 状态缺失按 pending 展示；args 中占位符一律转可读文案，绝不裸显 `{{...}}`。
 */
export function projectChainStepsView(
  plan: AgentPlanStep[] | undefined,
  stepStates?: Record<string, AgentStepState> | null,
  _stepResults?: Record<string, unknown> | null
): ChainStepViewRow[] {
  return (plan ?? []).map(step => {
    const state = stepStates?.[step.stepId];
    const status = state?.status ?? 'pending';
    const capabilityTitle = getCapability(step.capabilityId)?.title ?? step.capabilityId;
    const deps = Array.isArray(step.dependsOn) ? step.dependsOn : [];
    return {
      stepId: step.stepId,
      capabilityId: step.capabilityId,
      title: capabilityTitle,
      status,
      statusLabel: stepStatusLabel(status),
      dependsOnText: deps.length ? `依赖步骤 ${deps.join('、')}` : '',
      argsText: describeChainArgs(step.args),
      errorCode: state?.errorCode,
      errorMessage: state?.errorMessage,
      retryable: state?.retryable
    };
  });
}

/** 链式步骤状态时间线块（复用 8 类白名单中的 timeline，不新增块类型）。 */
export function buildChainTimelineBlock(runId: string, rows: ChainStepViewRow[]): WorkflowBlock {
  const items: TimelineItem[] = rows.map(row => {
    const detailParts = [row.dependsOnText, row.argsText].filter(Boolean).map(text => safeText(text, 300));
    if (row.errorCode || row.errorMessage) {
      detailParts.push(safeText(`失败码 ${row.errorCode ?? 'UNKNOWN'}：${row.errorMessage ?? ''}`, 300));
    }
    return {
      at: '',
      actor: row.capabilityId,
      action: `${row.stepId} · ${row.title} · ${row.statusLabel}`,
      detail: detailParts.join('；') || '暂无参数摘要。'
    };
  });
  return makeTimelineBlock({
    id: `blk-wf-chain-steps-${runId}`,
    title: '链式步骤执行状态',
    items,
    sourceRefs: [],
    fallbackRoute: WORKFLOW_CLASSIC_ROUTES.task,
    dataReady: true,
    notice: '步骤状态来自本次运行；未执行/已跳过步骤不会显示为完成。'
  });
}

/* ---------------- LLM advisory 独立建议区（PLAN §1.2，不改变规则结论） ---------------- */

/** 归一化步骤/meta 中的 llm 状态；字段缺失或非法时返回 null（调用方按“无模型信息”安全处理）。 */
export function normalizeLlmState(raw: unknown): LlmAdvisoryState | null {
  if (!raw || typeof raw !== 'object') return null;
  const record = raw as Record<string, unknown>;
  const status = safeText(record.status, 20).toUpperCase();
  if (!status) return null;
  return {
    status,
    code: record.code === null || record.code === undefined ? null : safeText(record.code, 60),
    notice: typeof record.notice === 'string' ? safeText(record.notice, 300) : undefined
  };
}

function metaLlmState(meta: AgentRunMeta | undefined | null): LlmAdvisoryState | null {
  if (!meta) return null;
  if (meta.llmDegraded) {
    return {
      status: 'DEGRADED',
      code: meta.llmError?.code ?? null,
      notice: meta.llmError?.message
    };
  }
  if (meta.llmSkipped) {
    return { status: 'SKIPPED', code: meta.llmSkipped, notice: undefined };
  }
  return null;
}

/** 降级/跳过诚实中文提示；USED 仅提示“建议不改变结论”。后端 notice 作为补充说明追加，不得覆盖诚实模板。 */
export function llmAdvisoryNotice(state: LlmAdvisoryState | null | undefined): string {
  if (!state) return '';
  if (state.status === 'DEGRADED') {
    const base = `AI 模型未参与或调用失败${state.code ? `（${state.code}）` : ''}，以下为确定性结果。`;
    return state.notice ? `${base}后端说明：${state.notice}` : base;
  }
  if (state.status === 'SKIPPED') {
    const base = `AI 模型未参与（${state.code || '未配置可用模型'}），以下为确定性结果。`;
    return state.notice ? `${base}后端说明：${state.notice}` : base;
  }
  if (state.status === 'USED') {
    return state.notice || 'AI 模型已参与，仅提供建议，不改变规则结论。';
  }
  return state.notice || '';
}

function normalizeReviewPoints(points: LlmReview['riskPoints']): string[] {
  if (!Array.isArray(points)) return [];
  return points
    .map(point => {
      if (typeof point === 'string') return safeText(point, 300);
      if (point && typeof point === 'object') {
        const level = safeText((point as { level?: unknown }).level, 20);
        const title = safeText((point as { title?: unknown }).title, 120);
        const detail = safeText((point as { detail?: unknown }).detail, 300);
        return [level ? `[${level}]` : '', title, detail].filter(Boolean).join(' ');
      }
      return '';
    })
    .filter(Boolean);
}

function normalizeSuggestions(list: ModelSuggestion[] | undefined): ModelSuggestion[] {
  if (!Array.isArray(list)) return [];
  return list
    .filter(item => item && typeof item === 'object')
    .map(item => ({
      ...item,
      field: safeText(item.field ?? item.label, 80),
      suggestedValue: item.suggestedValue !== undefined ? item.suggestedValue : item.value,
      origin: safeText(item.origin, 20) || 'MODEL',
      confidence: typeof item.confidence === 'number' ? item.confidence : undefined,
      advisory: true
    }));
}

export interface LlmAdvisoryInput {
  runId?: string;
  stepId?: string;
  llm?: LlmAdvisoryState | null;
  llmReview?: LlmReview | null;
  modelSuggestions?: ModelSuggestion[] | null;
  meta?: AgentRunMeta | null;
}

/**
 * 生成独立的 LLM 建议块（复用 notice/draftDocument/dataTable 三类白名单块）：
 * 1) 降级/跳过提示 notice（warn）；2) llmReview 建议文档；3) modelSuggestions 建议表。
 * 所有块 data.advisory=true 并带“AI 建议，不改变规则结论”横幅，与确定性规则块视觉/语义分离。
 */
export function projectLlmAdvisoryBlocks(input: LlmAdvisoryInput): WorkflowBlock[] {
  const key = input.stepId || input.runId || 'run';
  const blocks: WorkflowBlock[] = [];
  const stepState = input.llm ?? null;
  const effectiveState = stepState ?? metaLlmState(input.meta);
  const degradationText = llmAdvisoryNotice(effectiveState);

  if (effectiveState && (effectiveState.status === 'DEGRADED' || effectiveState.status === 'SKIPPED')) {
    blocks.push(
      makeNoticeBlock({
        id: `blk-wf-llm-degraded-${key}`,
        text: degradationText,
        level: 'warn',
        sourceRefs: [],
        fallbackRoute: WORKFLOW_CLASSIC_ROUTES.task
      })
    );
  }

  const review = input.llmReview && typeof input.llmReview === 'object' ? input.llmReview : null;
  if (review) {
    const sections: DraftSection[] = [];
    const summary = safeText(review.summary, 600);
    if (summary) sections.push({ heading: 'AI 评审概述（仅供参考）', points: [summary] });
    const riskPoints = normalizeReviewPoints(review.riskPoints);
    if (riskPoints.length) sections.push({ heading: 'AI 识别的风险提示（不改变规则风险等级）', points: riskPoints });
    const suggestions = Array.isArray(review.suggestions)
      ? review.suggestions.map(item => safeText(item, 300)).filter(Boolean)
      : [];
    if (suggestions.length) sections.push({ heading: 'AI 改进建议（不自动执行）', points: suggestions });
    if (!sections.length) {
      sections.push({ heading: 'AI 评审建议', points: ['AI 评审未返回可展示的具体内容；确定性规则结论不受影响。'] });
    }
    const reviewBlock = makeDraftBlock({
      id: `blk-wf-llm-review-${key}`,
      title: 'AI 评审建议（不改变规则结论）',
      sections,
      sourceRefs: [],
      fallbackRoute: WORKFLOW_CLASSIC_ROUTES.task,
      notice: 'AI 建议，不改变规则结论；verdict/风险等级/是否可自动审批等以确定性结果为准。'
    });
    reviewBlock.data = {
      ...reviewBlock.data,
      kind: 'llmReview',
      advisory: true,
      model: safeText(review.model, 80) || undefined,
      latencyMs: typeof review.latencyMs === 'number' ? review.latencyMs : undefined
    };
    blocks.push(reviewBlock);
  }

  const suggestions = normalizeSuggestions(input.modelSuggestions ?? undefined);
  if (suggestions.length) {
    const columns: TableColumn[] = [
      { key: 'field', label: '字段' },
      { key: 'suggestedValue', label: 'AI 建议值' },
      { key: 'confidenceText', label: '置信度' },
      { key: 'originText', label: '来源' }
    ];
    const rows: TableRow[] = suggestions.map(item => ({
      field: item.field || '—',
      suggestedValue:
        item.suggestedValue === null || item.suggestedValue === undefined
          ? '—'
          : safeText(
              typeof item.suggestedValue === 'object' ? JSON.stringify(item.suggestedValue) : item.suggestedValue,
              200
            ),
      confidenceText:
        typeof item.confidence === 'number' && Number.isFinite(item.confidence)
          ? `${Math.round(Math.min(1, Math.max(0, item.confidence)) * 100)}%`
          : '—',
      originText: item.origin === 'MODEL' ? 'AI 模型（建议）' : safeText(item.origin, 40) || '—'
    }));
    const tableBlock = makeTableBlock({
      id: `blk-wf-llm-suggestions-${key}`,
      title: 'AI 抽取建议（不覆盖确定性抽取）',
      columns,
      rows,
      sourceRefs: [],
      fallbackRoute: WORKFLOW_CLASSIC_ROUTES.task,
      dataReady: true,
      notice: 'AI 抽取建议，不覆盖确定性抽取；仅供人工核对，同名字段以确定性抽取结果为准，模型建议不产生副作用。'
    });
    tableBlock.data = { ...tableBlock.data, kind: 'modelSuggestions', advisory: true };
    blocks.push(tableBlock);
  }

  return blocks;
}
