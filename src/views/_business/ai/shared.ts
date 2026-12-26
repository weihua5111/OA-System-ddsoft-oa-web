/** AI 页面公共展示与工具函数。20261221-chenweihua：仅做格式化与标签映射，不含业务判断。 */

/**
 * 20261226：AI 后端业务码 → 可读中文文案。
 * 请求层（createFlatRequest）在业务失败（HTTP 200 + code 非成功）时抛出的 AxiosError，
 * message 固定为英文占位「the backend request error」，真实业务信息在 response.data.msg 里，
 * 形如 `[UI_SHARE_NOT_FOUND]`；这里按业务码映射为中文，避免英文码/英文占位直接透出到界面。
 */
const AI_ERROR_CODE_TEXT: Record<string, string> = {
  // UI Schema 管理与分享
  UI_SHARE_NOT_FOUND: '分享链接不存在或已失效',
  UI_SHARE_INVALIDATED: '分享链接已失效（视图未发布或已被新版本更新）',
  UI_SHARE_EXPIRED: '分享链接已过期，请重新分享',
  UI_SHARE_FORBIDDEN: '无权访问该分享链接（当前账号不在授权范围内）',
  UI_SHARE_REQUIRES_PUBLISHED: '视图需先发布且未失效后才能分享',
  UI_PIN_REQUIRES_PUBLISHED: '视图需先发布且未失效后才能固定',
  UI_SCHEMA_INVALID: 'Schema 内容不符合白名单约束，请检查后重试',
  UI_NAME_REQUIRED: '请填写视图名称',
  UI_INTENT_REQUIRED: '请填写生成意图',
  UI_MALICIOUS_INPUT: '生成意图包含不允许的内容（如脚本或外部链接），已被拦截',
  UI_VIEW_NOT_FOUND: '视图不存在或已删除',
  UI_OWNER_REQUIRED: '无权操作该视图（仅创建人可操作）',
  UI_FORBIDDEN: '暂无权限执行该操作',
  // 知识 RAG 运营
  KB_FIELDS_REQUIRED: '请填写知识标题和正文',
  KB_CONTENT_REQUIRED: '请填写知识正文',
  KB_REVIEW_STATE_INVALID: '当前状态不可审核（仅草稿或已驳回的文档可审核）',
  KB_NOT_REVIEWED: '未审核通过的知识文档不得发布',
  KB_INJECTION_BLOCKED: '内容命中提示词注入检测规则，已被拦截',
  KB_VERSION_NOT_FOUND: '目标版本不存在',
  KB_QUERY_REQUIRED: '请输入检索关键词或问题',
  KB_DOC_NOT_FOUND: '知识文档不存在或已删除',
  KB_FORBIDDEN: '暂无权限执行该知识库操作',
  // 策略内核与权限治理
  POLICY_VERSION_INVALID: '策略 code 或版本号格式不正确',
  POLICY_EFFECT_INVALID: '策略效果只能为 ALLOW 或 DENY',
  POLICY_VERSION_EXISTS: '该版本策略已存在，请更换版本号',
  POLICY_DSL_INVALID: '策略 DSL 格式不正确，请检查后重试',
  POLICY_STATE_INVALID: '当前策略状态不允许该操作',
  POLICY_DUAL_APPROVAL_REQUIRED: '需两名不同审批人审批且不能自审',
  POLICY_ROLLBACK_FORBIDDEN: '未审批通过的版本不可回滚',
  POLICY_ACTION_REQUIRED: '请填写 action',
  POLICY_NOT_FOUND: '策略不存在或已删除',
  POLICY_FORBIDDEN: '暂无权限执行该策略操作'
};

const BACKEND_ERROR_PLACEHOLDER = /^the backend request error\.?$/i;
const CHINESE_TEXT_RE = /[\u4E00-\u9FA5]/;

function errorMessageCandidates(error: unknown): string[] {
  if (typeof error === 'string') return [error];
  if (!error || typeof error !== 'object') return [];
  const e = error as {
    message?: unknown;
    msg?: unknown;
    response?: { data?: { msg?: unknown; message?: unknown } };
    data?: { msg?: unknown; message?: unknown };
  };
  return [e.response?.data?.msg, e.response?.data?.message, e.data?.msg, e.data?.message, e.msg, e.message].filter(
    (item): item is string => typeof item === 'string'
  );
}

function errorTextFromCandidate(candidate: string): string | null {
  const text = candidate.trim();
  // 英文占位不是有效信息，交给下一个候选字段（如 response.data.msg）
  if (!text || BACKEND_ERROR_PLACEHOLDER.test(text)) return null;

  const codeMatch = text.match(/^\[([A-Z][A-Z0-9_]+)\]\s*([\s\S]*)$/);
  if (codeMatch) {
    const mapped = AI_ERROR_CODE_TEXT[codeMatch[1]];
    if (mapped) return mapped;
    const rest = codeMatch[2].trim();
    // 未登记的业务码：去掉 [CODE] 包裹，仅当剩余内容是中文时才展示
    return rest && CHINESE_TEXT_RE.test(rest) ? rest : null;
  }

  // 纯中文（含请求层拼装的中文 HTTP/传输错误说明）直接展示；英文原文一律不透出
  return CHINESE_TEXT_RE.test(text) ? text : null;
}

export function errText(error: unknown, fallback = '操作失败，请稍后重试'): string {
  for (const candidate of errorMessageCandidates(error)) {
    const text = errorTextFromCandidate(candidate);
    if (text) return text;
  }
  return fallback;
}

/** 20261225-chenweihua：判断是否为「未接入可用大模型」错误，兼容错误码与后端原始文案 */
export function isModelUnconfigured(code?: string, message?: string): boolean {
  if (code === 'AI_PROVIDER_UNCONFIGURED') return true;
  return /尚未配置可用.{0,6}模型|未配置可用.{0,6}模型|未配置.{0,6}大?模型|模型.{0,6}未配置/.test(message || '');
}

/** 20261225-chenweihua：AI 错误文案归一化；模型未配置时改为引导用户先配置大模型 */
export function aiErrorText(code?: string, message?: string): string {
  if (isModelUnconfigured(code, message)) {
    return '还没有接入可用的大模型，请先前往「模型配置」完成接入后再试。';
  }
  return message || 'AI 对话失败，请稍后重试';
}

export function fmtTime(value?: string | null): string {
  if (!value) return '-';
  return String(value).replace('T', ' ').slice(0, 19);
}

export function pad2(n: number): string {
  return n < 10 ? `0${n}` : String(n);
}

/** 时间戳 → 后端 LocalDateTime 可解析的 yyyy-MM-dd HH:mm:ss */
export function timestampToDateStr(ts: number | null | undefined): string | null {
  if (!ts) return null;
  const d = new Date(ts);
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())} ${pad2(d.getHours())}:${pad2(
    d.getMinutes()
  )}:${pad2(d.getSeconds())}`;
}

export function dateStrToTimestamp(value?: string | null): number | null {
  if (!value) return null;
  const t = new Date(String(value).replace(' ', 'T')).getTime();
  return Number.isNaN(t) ? null : t;
}

type TagType = 'default' | 'success' | 'warning' | 'error' | 'info' | 'primary';

const STATUS_LABEL: Record<string, string> = {
  PUBLISHED: '已发布',
  DRAFT: '草稿',
  OFFLINE: '已下线',
  READY: '已就绪',
  PENDING: '待处理',
  PENDING_REVIEW: '待审核',
  EXECUTING: '执行中',
  SUCCESS: '成功',
  FAILED: '失败',
  WAITING_APPROVAL: '待审批',
  PAUSED: '已暂停',
  RUNNING: '运行中',
  STOPPED: '已停止',
  REJECTED: '已驳回',
  EXPIRED: '已过期',
  CANCELLED: '已取消'
};

const STATUS_TYPE: Record<string, TagType> = {
  PUBLISHED: 'success',
  READY: 'success',
  SUCCESS: 'success',
  DRAFT: 'default',
  OFFLINE: 'default',
  STOPPED: 'default',
  CANCELLED: 'default',
  PENDING: 'warning',
  PENDING_REVIEW: 'warning',
  WAITING_APPROVAL: 'warning',
  PAUSED: 'warning',
  EXECUTING: 'info',
  RUNNING: 'info',
  REJECTED: 'error',
  EXPIRED: 'error',
  FAILED: 'error'
};

export function statusLabel(status?: string | null): string {
  if (!status) return '-';
  return STATUS_LABEL[status] || status;
}

export function statusTagType(status?: string | null): TagType {
  if (!status) return 'default';
  return STATUS_TYPE[status] || 'default';
}

/** 审批单状态（PENDING 待审批 / SUCCESS 已通过并执行成功 / FAILED 执行失败） */
export function approvalStatusLabel(status?: string | null): string {
  const map: Record<string, string> = {
    PENDING: '待审批',
    EXECUTING: '执行中',
    SUCCESS: '已通过',
    APPROVED: '已通过',
    FAILED: '执行失败',
    REJECTED: '已驳回',
    CANCELLED: '已取消',
    EXPIRED: '已过期'
  };
  return map[status || ''] || status || '-';
}

export function approvalStatusType(status?: string | null): TagType {
  const map: Record<string, TagType> = {
    PENDING: 'warning',
    EXECUTING: 'info',
    SUCCESS: 'success',
    APPROVED: 'success',
    FAILED: 'error',
    REJECTED: 'error',
    CANCELLED: 'default',
    EXPIRED: 'default'
  };
  return map[status || ''] || 'default';
}

export function enabledLabel(flag?: boolean | null): string {
  return flag === true ? '启用' : '停用';
}

export function sideEffectLabel(effect?: string): string {
  if (effect === 'READ') return '只读';
  if (effect === 'WRITE') return '写操作';
  if (effect === 'DANGEROUS') return '高危';
  return effect || '-';
}

export function approvalModeLabel(mode?: string): string {
  if (mode === 'ALWAYS') return '始终审批';
  if (mode === 'DIRECT') return '免审批';
  return '默认(写操作审批)';
}

export function subjectTypeLabel(type?: string): string {
  const map: Record<string, string> = { ALL: '全员', ROLE: '角色', DEPT: '部门', POSITION: '岗位', USER: '用户' };
  return map[type || ''] || type || '-';
}

export function triggerLabel(type?: string): string {
  const map: Record<string, string> = {
    CRON: '定时',
    ONCE: '一次性',
    WEBHOOK: 'Webhook',
    CHAT: '员工对话',
    DEBUG: '调试',
    AUTOMATION: '自动化',
    WORKFLOW: '工作流',
    EVAL: '评测',
    MCP: 'MCP',
    EMBED: '页面嵌入'
  };
  return map[type || ''] || type || '-';
}

export const NODE_TYPE_OPTIONS = [
  { label: '开始 START', value: 'START' },
  { label: '大模型 LLM', value: 'LLM' },
  { label: '调用工具 TOOL', value: 'TOOL' },
  { label: '知识检索 KNOWLEDGE', value: 'KNOWLEDGE' },
  { label: '条件分支 CONDITION', value: 'CONDITION' },
  { label: '变量赋值 ASSIGN', value: 'ASSIGN' },
  { label: '人工确认 APPROVAL', value: 'APPROVAL' },
  { label: '输出回复 ANSWER', value: 'ANSWER' },
  { label: '结束 END', value: 'END' }
];

export function nodeTypeLabel(type?: string): string {
  const map: Record<string, string> = {
    START: '开始',
    LLM: '大模型',
    TOOL: '工具',
    KNOWLEDGE: '知识检索',
    CONDITION: '条件',
    ASSIGN: '变量赋值',
    APPROVAL: '人工确认',
    ANSWER: '回复',
    END: '结束'
  };
  return map[type || ''] || type || '-';
}

export function nodeTypeTag(type?: string): TagType {
  const map: Record<string, TagType> = {
    START: 'success',
    END: 'default',
    LLM: 'primary',
    TOOL: 'warning',
    KNOWLEDGE: 'info',
    CONDITION: 'error',
    ASSIGN: 'info',
    APPROVAL: 'warning',
    ANSWER: 'success'
  };
  return map[type || ''] || 'default';
}

export function prettyJson(value: unknown): string {
  try {
    return JSON.stringify(value, null, 2);
  } catch {
    return String(value);
  }
}

export function parseJsonObject(text: string): Record<string, unknown> | null {
  if (!text || !text.trim()) return {};
  try {
    const parsed: unknown = JSON.parse(text);
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      return parsed as Record<string, unknown>;
    }
    return null;
  } catch {
    return null;
  }
}

export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

export function readFileAsText(file: File): Promise<string> {
  return file.text();
}

/** 读取为 base64 dataURL，供后端按扩展名解析 PDF / DOCX / XLSX 等文档 */
export function readFileAsBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('读取文件失败'));
    reader.readAsDataURL(file);
  });
}

export function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('读取文件失败'));
    reader.readAsDataURL(file);
  });
}

export function formatNumber(value: number | string | null | undefined): string {
  const n = Number(value ?? 0);
  if (Number.isNaN(n)) return '0';
  return n.toLocaleString('zh-CN');
}

export function formatCost(value: number | string | null | undefined): string {
  const n = Number(value ?? 0);
  if (Number.isNaN(n) || n === 0) return '¥0';
  return `¥${n.toFixed(4).replace(/0+$/, '').replace(/\.$/, '')}`;
}

export function toPositiveInt(value: string | number | null | undefined): number | undefined {
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : undefined;
}
