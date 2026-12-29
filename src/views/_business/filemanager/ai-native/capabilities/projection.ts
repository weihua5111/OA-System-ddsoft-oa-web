/**
 * 文件域 Action 结果 → 受控 Blocks 投影（20261228-chenweihua）。
 * 数量、状态与来源引用一律来自后端 Action 返回；前端不重算业务口径、不编造业务 ID。
 */
import {
  FILEMANAGER_DEFAULT_CLASSIC_ROUTE,
  FILEMANAGER_METRICS,
  type FileObjectRef,
  normalizeSourceRefs,
  withHandoffQuery
} from '../semantic/objects';
import type {
  DraftSection,
  FilemanagerBlock,
  KpiGridItem,
  NextActionItem,
  TableColumn,
  TableRow
} from '../blocks/types';
import type { ActionProposal, CapabilityResult, FileCapability } from './types';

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

function baseRefs(raw: Record<string, unknown>): FileObjectRef[] {
  return normalizeSourceRefs(raw.sourceRefs);
}

function mergeRefs(base: FileObjectRef[], extra: Array<FileObjectRef | null>): FileObjectRef[] {
  const result = [...base];
  for (const ref of extra) {
    if (ref && !result.some(item => item.type === ref.type && item.id === ref.id)) result.push(ref);
  }
  return result;
}

function makeRef(options: {
  id: unknown;
  title?: unknown;
  route?: string;
  metricKey?: string;
}): FileObjectRef | null {
  const idText = safeText(options.id, 120);
  if (!idText) return null;
  const ref: FileObjectRef = { type: 'FileRecord', id: idText };
  const titleText = safeText(options.title, 120);
  if (titleText) ref.title = titleText;
  if (options.route) ref.route = options.route;
  if (options.metricKey) ref.metricKey = options.metricKey;
  return ref;
}

function readCount(raw: Record<string, unknown>, rows: Record<string, unknown>[]): number | string {
  const count = raw.count;
  if (typeof count === 'number' && Number.isFinite(count)) return count;
  if (typeof count === 'string' && /^\d+$/.test(count.trim())) return Number(count.trim());
  // 后端未给 count 时不以行数冒充业务总数
  return rows.length > 0 ? rows.length : '—';
}

function makeKpiBlock(options: {
  id: string;
  title: string;
  items: KpiGridItem[];
  sourceRefs: FileObjectRef[];
  fallbackRoute: string;
  dataReady?: boolean;
  notice?: string;
}): FilemanagerBlock {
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
  sourceRefs: FileObjectRef[];
  fallbackRoute: string;
  dataReady: boolean;
  notice?: string;
  rowActions?: Array<{ id: string; label: string; askPrefix: string; field: string }>;
}): FilemanagerBlock {
  const data: Record<string, unknown> = {
    columns: options.columns,
    rows: options.rows,
    pagination: { page: 1, pageSize: options.rows.length || 10, total: options.rows.length },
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
    actions: [{ id: `${options.id}-classic`, label: '打开传统视图', kind: 'ROUTE', route: options.fallbackRoute }],
    data
  };
}

function makeNoticeBlock(options: {
  id: string;
  text: string;
  level: 'info' | 'warn' | 'error' | 'success';
  sourceRefs: FileObjectRef[];
  fallbackRoute: string;
}): FilemanagerBlock {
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
  sourceRefs: FileObjectRef[];
  fallbackRoute: string;
}): FilemanagerBlock {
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

function makeDraftBlock(options: {
  id: string;
  title: string;
  sections: DraftSection[];
  sourceRefs: FileObjectRef[];
  fallbackRoute: string;
}): FilemanagerBlock {
  return {
    id: options.id,
    type: 'draftDocument',
    version: '1',
    title: options.title,
    dataReady: true,
    sourceRefs: options.sourceRefs,
    fallbackRoute: options.fallbackRoute,
    data: { title: options.title, sections: options.sections, exportFormats: ['CSV', 'PRINT'] }
  };
}

function formatCell(value: unknown): string | number | boolean | null {
  if (value === null || value === undefined) return null;
  if (typeof value === 'number' || typeof value === 'boolean') return value;
  return safeText(value, 240);
}

function projectToRows(records: Record<string, unknown>[], columns: TableColumn[]): TableRow[] {
  return records.map(record => {
    const row: TableRow = {};
    for (const column of columns) row[column.key] = formatCell(record[column.key]);
    return row;
  });
}

function projectFileList(raw: Record<string, unknown>, notice?: string): CapabilityResult {
  const items = asRecordList(raw.items);
  const dataReady = raw.dataReady !== false && items.length > 0;
  const columns: TableColumn[] = [
    { key: 'fileId', label: '文件 ID' },
    { key: 'fileName', label: '文件名' },
    { key: 'fileType', label: '类型' },
    { key: 'fileSize', label: '大小' },
    { key: 'path', label: '所在目录' },
    { key: 'updateTime', label: '更新时间' }
  ];
  const rows = projectToRows(items, columns);
  const fallbackRoute = FILEMANAGER_DEFAULT_CLASSIC_ROUTE;
  const derivedRefs = items.map(item =>
    makeRef({
      id: item.fileId,
      title: item.fileName,
      route: item.fileId ? withHandoffQuery(fallbackRoute, { fileId: safeText(item.fileId, 120) }) : undefined,
      metricKey: FILEMANAGER_METRICS.fileCount
    })
  );
  const sourceRefs = mergeRefs(baseRefs(raw), derivedRefs);
  const blocks: FilemanagerBlock[] = [];
  if (dataReady) {
    blocks.push(
      makeKpiBlock({
        id: 'blk-fm-list-kpi',
        title: '可见文件概览',
        items: [
          {
            key: 'visibleFileCount',
            label: '可见文件数',
            value: readCount(raw, items),
            unit: '个',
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
      id: 'blk-fm-list-table',
      title: '可见文件列表',
      columns,
      rows,
      sourceRefs,
      fallbackRoute,
      dataReady,
      notice,
      rowActions: [{ id: 'detail', label: '查看详情', askPrefix: '查看文件详情 id=', field: 'fileId' }]
    })
  );
  if (!dataReady || notice) {
    blocks.push(
      makeNoticeBlock({
        id: 'blk-fm-list-notice',
        text: notice || '未查询到可见文件，可前往传统视图上传或新建文件夹。',
        level: dataReady ? 'info' : 'warn',
        sourceRefs,
        fallbackRoute
      })
    );
  }
  blocks.push(
    makeNextActionsBlock({
      id: 'blk-fm-list-next',
      title: '下一步',
      items: [
        { label: '打开传统视图（上传/分享/权限）', kind: 'ROUTE', route: fallbackRoute },
        { label: '新建文件夹', kind: 'CAPABILITY', capabilityId: 'file.folder.create' }
      ],
      sourceRefs,
      fallbackRoute
    })
  );
  return { blocks, sourceRefs, dataReady, notice, actionProposal: null, demo: false };
}

function projectFileDetail(raw: Record<string, unknown>, args: Record<string, unknown>, notice?: string): CapabilityResult {
  const fileId = safeText(raw.fileId, 120) || safeText(args.id, 120);
  const dataReady = raw.dataReady !== false && Boolean(fileId);
  const fallbackRoute = fileId
    ? withHandoffQuery(FILEMANAGER_DEFAULT_CLASSIC_ROUTE, { fileId })
    : FILEMANAGER_DEFAULT_CLASSIC_ROUTE;
  const sourceRefs = mergeRefs(baseRefs(raw), [makeRef({ id: fileId, title: raw.fileName, route: fallbackRoute })]);
  const blocks: FilemanagerBlock[] = [];
  if (dataReady) {
    blocks.push(
      makeKpiBlock({
        id: 'blk-fm-detail-kpi',
        title: `文件详情 · ${safeText(raw.fileName, 60) || fileId}`,
        items: [
          { key: 'fileId', label: '文件 ID', value: fileId, sourceRef: sourceRefs[0] },
          { key: 'fileType', label: '文件类型', value: safeText(raw.fileType, 60) || '—' },
          { key: 'fileSize', label: '文件大小', value: safeText(raw.fileSize, 60) || '—' },
          { key: 'public', label: '是否公开', value: raw.public === true ? '是' : '否' },
          { key: 'createBy', label: '创建人', value: safeText(raw.createBy, 60) || '—' },
          { key: 'createTime', label: '创建时间', value: safeText(raw.createTime, 40) || '—' }
        ],
        sourceRefs,
        fallbackRoute,
        dataReady,
        notice
      })
    );
    const sections: DraftSection[] = [
      { heading: '元数据', points: [`所在目录：${safeText(raw.path, 160) || '—'}`, `标签：${safeText(raw.tags, 160) || '—'}`] },
      { heading: '说明', points: [safeText(raw.description, 600) || '（无说明）'] },
      {
        heading: '访问统计',
        points: [`下载次数：${safeText(raw.downloads, 40) || '—'}`, `浏览次数：${safeText(raw.browseCount, 40) || '—'}`]
      }
    ];
    blocks.push(makeDraftBlock({ id: 'blk-fm-detail-doc', title: '文件元数据摘要', sections, sourceRefs, fallbackRoute }));
  }
  if (!dataReady || notice) {
    blocks.push(
      makeNoticeBlock({
        id: 'blk-fm-detail-notice',
        text: notice || '未查询到文件详情，可能文件不存在或无权查看。',
        level: 'warn',
        sourceRefs,
        fallbackRoute
      })
    );
  }
  blocks.push(
    makeNextActionsBlock({
      id: 'blk-fm-detail-next',
      title: '下一步',
      items: [
        { label: '在传统视图打开该文件', kind: 'ROUTE', route: fallbackRoute },
        { label: '查询文件列表', kind: 'CAPABILITY', capabilityId: 'file.list' }
      ],
      sourceRefs,
      fallbackRoute
    })
  );
  return { blocks, sourceRefs, dataReady, notice, actionProposal: null, demo: false };
}

function paramsPreviewOf(capability: FileCapability, args: Record<string, unknown>): Record<string, string> {
  const preview: Record<string, string> = {};
  for (const input of capability.inputs) {
    const value = args[input.name];
    if (value !== undefined && value !== null && value !== '') {
      preview[input.label] = safeText(value, 200) || '—';
    }
  }
  return preview;
}

function riskLabel(level: number): ActionProposal['riskLevel'] {
  if (level >= 4) return 'CRITICAL';
  if (level === 3) return 'HIGH';
  if (level === 2) return 'MEDIUM';
  return 'LOW';
}

/** 写能力成功回执投影：只呈现实回执，不伪造业务变更。 */
export function projectWriteResult(
  capability: FileCapability,
  _args: Record<string, unknown>,
  rawResult: unknown
): CapabilityResult {
  const result = asRecord(rawResult) ?? {};
  const sourceRefs = mergeRefs(baseRefs(result), [
    makeRef({ id: result.fileId, title: result.fileName, route: capability.fallbackRoute })
  ]);
  const fallbackRoute = capability.fallbackRoute;
  const success = result.success !== false && result.deleted !== false;
  const blocks: FilemanagerBlock[] = [
    makeKpiBlock({
      id: `blk-fm-${capability.id}-receipt`,
      title: `${capability.title} · 执行回执`,
      items: [
        { key: 'status', label: '执行结果', value: success ? '成功' : '未变更', tone: success ? 'success' : 'warn', sourceRef: sourceRefs[0] },
        { key: 'fileId', label: '文件 ID', value: safeText(result.fileId, 120) || '—' },
        { key: 'fileName', label: '文件名', value: safeText(result.fileName, 120) || '—' },
        { key: 'idempotent', label: '幂等命中', value: result.idempotentReplay === true ? '是' : '否' }
      ],
      sourceRefs,
      fallbackRoute,
      dataReady: success,
      notice: safeText(result.message, 300) || undefined
    }),
    makeNoticeBlock({
      id: `blk-fm-${capability.id}-notice`,
      text: success
        ? `${capability.title}已通过网关完成；完整目录与权限请到传统视图核对。`
        : '动作未产生业务变更，请到传统视图核对后重试。',
      level: success ? 'success' : 'warn',
      sourceRefs,
      fallbackRoute
    }),
    makeNextActionsBlock({
      id: `blk-fm-${capability.id}-next`,
      title: '下一步',
      items: [
        { label: '打开传统视图核对', kind: 'ROUTE', route: fallbackRoute },
        { label: '查询文件列表', kind: 'CAPABILITY', capabilityId: 'file.list' }
      ],
      sourceRefs,
      fallbackRoute
    })
  ];
  return { blocks, sourceRefs, dataReady: success, actionProposal: null, demo: false };
}

/** L4 handoffOnly 投影：只给确认卡与经典页深链，绝不调用 /action/invoke。 */
export function buildHandoffResult(
  capability: FileCapability,
  rawArgs: Record<string, unknown> = {}
): CapabilityResult {
  const args = rawArgs && typeof rawArgs === 'object' ? rawArgs : {};
  const fileId = safeText(args.id, 120);
  const approvalRoute = withHandoffQuery(capability.fallbackRoute, fileId ? { fileId } : {});
  const paramsPreview = paramsPreviewOf(capability, args);
  const sourceRefs = mergeRefs([], [makeRef({ id: fileId, route: approvalRoute })]);
  const reason = capability.handoffReason || '该操作需在传统视图人工确认办理。';
  const idempotencyKey = `handoff:${capability.id}:${fileId || 'manual'}`;
  const proposal: ActionProposal = {
    id: `prop-${capability.id}-handoff`,
    capabilityId: capability.id,
    actionLabel: capability.title,
    params: { ...args },
    paramsPreview,
    riskLevel: riskLabel(capability.riskLevel),
    approvalRoute,
    idempotencyKey,
    state: 'handoff',
    sourceRefs,
    reason,
    handoff: true
  };
  const approvalCard: FilemanagerBlock = {
    id: `blk-fm-${capability.id}-handoff`,
    type: 'approvalCard',
    version: '1',
    title: `${capability.title} · 需人工办理`,
    dataReady: true,
    notice: reason,
    sourceRefs,
    fallbackRoute: approvalRoute,
    actions: [{ id: `${capability.id}-open-classic`, label: '去传统视图办理', kind: 'ROUTE', route: approvalRoute }],
    data: {
      capabilityId: capability.id,
      actionLabel: capability.title,
      paramsPreview,
      riskLevel: proposal.riskLevel,
      approvalRoute,
      idempotencyKey,
      state: 'handoff',
      handoff: true,
      handoffReason: reason,
      reason
    }
  };
  const noticeBlock = makeNoticeBlock({
    id: `blk-fm-${capability.id}-handoff-notice`,
    text: `${capability.title} 属于 L4 且后端 agent_allowed=false，工作台不会调用 /action/invoke，请到传统视图人工核对。`,
    level: 'warn',
    sourceRefs,
    fallbackRoute: approvalRoute
  });
  const nextActions = makeNextActionsBlock({
    id: `blk-fm-${capability.id}-handoff-next`,
    title: '下一步',
    items: [
      { label: '去传统视图办理', kind: 'ROUTE', route: approvalRoute, requiresApproval: true },
      { label: '查询文件列表', kind: 'CAPABILITY', capabilityId: 'file.list' }
    ],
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
          id: `blk-fm-${capabilityId}-error`,
          text: notice,
          level: 'error',
          sourceRefs: [],
          fallbackRoute: FILEMANAGER_DEFAULT_CLASSIC_ROUTE
        })
      ],
      sourceRefs: [],
      dataReady: false,
      notice,
      actionProposal: null,
      demo: false
    };
  }
  const notice = safeText(result.notice, 300) || undefined;
  if (capabilityId === 'file.list') return projectFileList(result, notice);
  if (capabilityId === 'file.detail') return projectFileDetail(result, args, notice);
  return {
    blocks: [
      makeNoticeBlock({
        id: `blk-fm-${capabilityId}-unsupported`,
        text: `能力 ${capabilityId} 暂无块投影，请到传统视图办理。`,
        level: 'warn',
        sourceRefs: baseRefs(result),
        fallbackRoute: FILEMANAGER_DEFAULT_CLASSIC_ROUTE
      })
    ],
    sourceRefs: baseRefs(result),
    dataReady: false,
    notice: notice || `能力 ${capabilityId} 暂无块投影`,
    actionProposal: null,
    demo: false
  };
}

/** 构造确认卡的提案：批准/拒绝由 runtime 驱动网关，确认前零业务写入。 */
export function buildWriteProposal(options: {
  capability: FileCapability;
  args: Record<string, unknown>;
  requestKey: string;
  confirmCard?: Record<string, unknown>;
}): ActionProposal {
  const { capability, args, requestKey, confirmCard } = options;
  const paramsPreview = paramsPreviewOf(capability, args);
  const sourceRefs = mergeRefs([], [
    makeRef({ id: args.id, route: capability.fallbackRoute }),
    makeRef({ id: args.parentId, route: capability.fallbackRoute })
  ]);
  return {
    id: `prop-${capability.id}-${requestKey}`,
    capabilityId: capability.id,
    actionLabel: capability.title,
    params: { ...args },
    paramsPreview,
    riskLevel: riskLabel(capability.riskLevel),
    approvalRoute: capability.fallbackRoute,
    idempotencyKey: requestKey,
    state: 'pending_confirmation',
    sourceRefs,
    confirmCard
  };
}
