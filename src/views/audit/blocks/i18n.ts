/**
 * 20261227-chenweihua：AUDIT AI-NATIVE 4.0 W4 Blocks 层块 chrome 文案（zh-CN / en-US）。
 * 仅覆盖块框架级文案；业务数据文本（title/evidence/label 等）一律由能力结果注入并以 {{ }} 插值，
 * 不在本文件维护业务事实。locale 由 AuditBlockRenderer 的 locale prop 选择，默认 zh-CN。
 */

export type BlockLocale = 'zh-CN' | 'en-US';

export interface BlockMessages {
  /** 块框架 */
  block: {
    unsupportedTitle: string;
    unsupportedHint: string;
    unknownType: string;
    /** 未知块在标题/类型标签处的本地化名称（不得外露协议枚举） */
    unknownBlockName: string;
    blockId: string;
    blockTitle: string;
    dataKeys: string;
    noData: string;
    dataNotReady: string;
    notice: string;
    source: string;
    sourceRefs: string;
    caliber: string;
    fallbackRoute: string;
    viewLegacy: string;
    drill: string;
    actions: string;
    export: string;
    exportCsv: string;
    exportWord: string;
    print: string;
    prevPage: string;
    nextPage: string;
    pageOf: string;
    pageSize: string;
    total: string;
    search: string;
    searchPlaceholder: string;
    emptyTable: string;
    rowActions: string;
    chartNoData: string;
    chartLegend: string;
    value: string;
    summaryAuto: string;
    viewDetail: string;
    cardOpen: string;
    exportFailed: string;
    sourceMissing: string;
    emptyNotice: string;
    timelineApplicant: string;
    timelineApprover: string;
    timelineResult: string;
  };
  evidence: {
    READY: string;
    PARTIAL: string;
    MISSING: string;
  };
  risk: {
    HIGH: string;
    MID: string;
    LOW: string;
  };
  approval: {
    confirmSubmit: string;
    approve: string;
    reject: string;
    cancel: string;
    pending: string;
    awaitingApproval: string;
    approved: string;
    executed: string;
    rejected: string;
    cancelled: string;
    failed: string;
    statusLabel: string;
    riskLevel: string;
    params: string;
    approvalRoute: string;
    idempotencyKey: string;
    applicant: string;
    viewApproval: string;
    actionLabel: string;
    terminalHint: string;
  };
  common: {
    requiresApproval: string;
    ask: string;
    route: string;
    capability: string;
    nextActions: string;
    timeline: string;
    levelInfo: string;
    levelWarn: string;
    levelError: string;
    yes: string;
    no: string;
    nullValue: string;
  };
  objectTypeEn: Record<string, string>;
  statusMap: Record<string, string>;
}

const zhCN: BlockMessages = {
  block: {
    unsupportedTitle: '当前版本不支持该块',
    unsupportedHint: '该块类型可能来自更新版本的能力输出。以下为安全摘要，可通过本页 AI 原生入口继续核对。',
    unknownType: '块类型',
    unknownBlockName: '未知内容块',
    blockId: '块 ID',
    blockTitle: '块标题',
    dataKeys: '数据字段',
    noData: '暂无数据',
    dataNotReady: '数据尚未就绪',
    notice: '提示',
    source: '来源',
    sourceRefs: '来源引用',
    caliber: '口径',
    fallbackRoute: '打开 AI 原生页面',
    viewLegacy: 'AI 原生页面',
    drill: '查看详情',
    actions: '操作',
    export: '导出',
    exportCsv: '导出 CSV',
    exportWord: '导出 Word',
    print: '打印',
    prevPage: '上一页',
    nextPage: '下一页',
    pageOf: '第 {page} / {total} 页',
    pageSize: '每页条数',
    total: '共 {total} 条',
    search: '搜索',
    searchPlaceholder: '搜索本表…',
    emptyTable: '暂无数据',
    rowActions: '行操作',
    chartNoData: '暂无图表数据',
    chartLegend: '图例',
    value: '数值',
    summaryAuto: '未提供汇总，数量由当前清单实时统计',
    viewDetail: '查看',
    cardOpen: '打开对象',
    exportFailed: '导出失败，请稍后重试或改用打印',
    sourceMissing: '来源未提供',
    emptyNotice: '通知内容为空',
    timelineApplicant: '申请人',
    timelineApprover: '审批人',
    timelineResult: '结果'
  },
  evidence: { READY: '已具备', PARTIAL: '部分具备', MISSING: '缺失' },
  risk: { HIGH: '高风险', MID: '中风险', LOW: '低风险' },
  approval: {
    confirmSubmit: '确认提交',
    approve: '审批通过',
    reject: '拒绝',
    cancel: '取消',
    pending: '待确认',
    awaitingApproval: '待审批',
    approved: '审批通过',
    executed: '已执行',
    rejected: '已拒绝',
    cancelled: '已取消',
    failed: '执行失败',
    statusLabel: '审批状态',
    riskLevel: '风险等级',
    params: '提交参数',
    approvalRoute: '审批单',
    idempotencyKey: '幂等键',
    applicant: '申请人',
    viewApproval: '查看审批单',
    actionLabel: '操作',
    terminalHint: '该审批单已处于终态，不再提供执行操作。'
  },
  common: {
    requiresApproval: '需审批',
    ask: '追问',
    route: '跳转',
    capability: '能力',
    nextActions: '下一步建议',
    timeline: '处理轨迹',
    levelInfo: '信息',
    levelWarn: '警告',
    levelError: '错误',
    yes: '是',
    no: '否',
    nullValue: '无数据'
  },
  objectTypeEn: {
    risk: 'Risk',
    control: 'Control',
    project: 'Project',
    procedure: 'Procedure',
    finding: 'Finding',
    evidence: 'Evidence',
    workpaper: 'Workpaper',
    remediation: 'Remediation',
    regulation: 'Regulation',
    org: 'Organization',
    special_type: 'Special Audit Type',
    report: 'Report',
    task: 'Task',
    approval: 'Approval'
  },
  statusMap: {
    OPEN: '未关闭',
    ASSESSING: '评估中',
    MITIGATING: '缓释中',
    CLOSED: '已关闭',
    EFFECTIVE: '有效',
    EXCEPTION: '存在例外',
    NA: '不适用',
    PLANNED: '已计划',
    ONGOING: '进行中',
    REPORTING: '报告中',
    RECTIFYING: '整改中',
    SUSPENDED: '已暂停',
    NOT_STARTED: '未开始',
    IN_PROGRESS: '进行中',
    DONE: '已完成',
    READY: '已具备',
    PARTIAL: '部分具备',
    MISSING: '缺失',
    DRAFT: '草稿',
    REVIEWING: '复核中',
    REVIEWED: '已复核',
    ARCHIVED: '已归档',
    PENDING: '待处理',
    SUBMITTED: '已提交',
    VERIFIED: '已验证',
    REJECTED: '已拒绝',
    ACTIVE: '有效',
    INACTIVE: '停用',
    ISSUED: '已发布',
    OVERDUE: '已逾期',
    APPROVED: '已批准',
    CANCELLED: '已取消'
  }
};

const enUS: BlockMessages = {
  block: {
    unsupportedTitle: 'This block type is not supported in the current version',
    unsupportedHint:
      'The block type may come from a newer capability output. A safe summary is shown below; use the AI-native page entry to continue checking.',
    unknownType: 'Block type',
    unknownBlockName: 'Unknown content block',
    blockId: 'Block ID',
    blockTitle: 'Block title',
    dataKeys: 'Data fields',
    noData: 'No data',
    dataNotReady: 'Data is not ready',
    notice: 'Notice',
    source: 'Source',
    sourceRefs: 'Source references',
    caliber: 'Caliber',
    fallbackRoute: 'Open AI-native page',
    viewLegacy: 'AI-native page',
    drill: 'View details',
    actions: 'Actions',
    export: 'Export',
    exportCsv: 'Export CSV',
    exportWord: 'Export Word',
    print: 'Print',
    prevPage: 'Previous page',
    nextPage: 'Next page',
    pageOf: 'Page {page} of {total}',
    pageSize: 'Page size',
    total: '{total} records',
    search: 'Search',
    searchPlaceholder: 'Search this table…',
    emptyTable: 'No data',
    rowActions: 'Row actions',
    chartNoData: 'No chart data',
    chartLegend: 'Legend',
    value: 'Value',
    summaryAuto: 'Summary not provided; counts are computed from the current checklist',
    viewDetail: 'View',
    cardOpen: 'Open object',
    exportFailed: 'Export failed. Please retry or use Print.',
    sourceMissing: 'Source unavailable',
    emptyNotice: 'Empty notice content',
    timelineApplicant: 'Applicant',
    timelineApprover: 'Approver',
    timelineResult: 'Result'
  },
  evidence: { READY: 'Ready', PARTIAL: 'Partial', MISSING: 'Missing' },
  risk: { HIGH: 'High', MID: 'Medium', LOW: 'Low' },
  approval: {
    confirmSubmit: 'Confirm & Submit',
    approve: 'Approve',
    reject: 'Reject',
    cancel: 'Cancel',
    pending: 'Pending confirmation',
    awaitingApproval: 'Awaiting approval',
    approved: 'Approved',
    executed: 'Executed',
    rejected: 'Rejected',
    cancelled: 'Cancelled',
    failed: 'Execution failed',
    statusLabel: 'Approval status',
    riskLevel: 'Risk level',
    params: 'Submission parameters',
    approvalRoute: 'Approval order',
    idempotencyKey: 'Idempotency key',
    applicant: 'Applicant',
    viewApproval: 'View approval order',
    actionLabel: 'Action',
    terminalHint: 'This approval is in a terminal state; no execution actions are available.'
  },
  common: {
    requiresApproval: 'Approval required',
    ask: 'Ask',
    route: 'Route',
    capability: 'Capability',
    nextActions: 'Suggested next actions',
    timeline: 'Activity timeline',
    levelInfo: 'Info',
    levelWarn: 'Warning',
    levelError: 'Error',
    yes: 'Yes',
    no: 'No',
    nullValue: 'N/A'
  },
  objectTypeEn: {
    risk: 'Risk',
    control: 'Control',
    project: 'Project',
    procedure: 'Procedure',
    finding: 'Finding',
    evidence: 'Evidence',
    workpaper: 'Workpaper',
    remediation: 'Remediation',
    regulation: 'Regulation',
    org: 'Organization',
    special_type: 'Special Audit Type',
    report: 'Report',
    task: 'Task',
    approval: 'Approval'
  },
  statusMap: {
    OPEN: 'Open',
    ASSESSING: 'Assessing',
    MITIGATING: 'Mitigating',
    CLOSED: 'Closed',
    EFFECTIVE: 'Effective',
    EXCEPTION: 'Exception',
    NA: 'N/A',
    PLANNED: 'Planned',
    ONGOING: 'In progress',
    REPORTING: 'Reporting',
    RECTIFYING: 'Rectifying',
    SUSPENDED: 'Suspended',
    NOT_STARTED: 'Not started',
    IN_PROGRESS: 'In progress',
    DONE: 'Done',
    READY: 'Ready',
    PARTIAL: 'Partial',
    MISSING: 'Missing',
    DRAFT: 'Draft',
    REVIEWING: 'Reviewing',
    REVIEWED: 'Reviewed',
    ARCHIVED: 'Archived',
    PENDING: 'Pending',
    SUBMITTED: 'Submitted',
    VERIFIED: 'Verified',
    REJECTED: 'Rejected',
    ACTIVE: 'Active',
    INACTIVE: 'Inactive',
    ISSUED: 'Issued',
    OVERDUE: 'Overdue',
    APPROVED: 'Approved',
    CANCELLED: 'Cancelled'
  }
};

export const BLOCK_MESSAGES: Record<BlockLocale, BlockMessages> = {
  'zh-CN': zhCN,
  'en-US': enUS
};

export function getBlockMessages(locale: BlockLocale | string | undefined | null): BlockMessages {
  return locale === 'en-US' ? enUS : zhCN;
}

/** 简单 {key} 模板替换，缺失参数保留原占位符。 */
export function formatBlockMessage(template: string, params?: Record<string, string | number>): string {
  if (!params) return template;
  return template.replace(/\{(\w+)\}/g, (match, key: string) =>
    Object.hasOwn(params, key) ? String(params[key]) : match
  );
}
