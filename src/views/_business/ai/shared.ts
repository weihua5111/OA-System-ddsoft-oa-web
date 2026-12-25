/** AI 页面公共展示与工具函数。20261221-chenweihua：仅做格式化与标签映射，不含业务判断。 */

export function errText(error: unknown): string {
  if (error instanceof Error && error.message) return error.message;
  if (typeof error === 'string' && error) return error;
  return '操作失败，请稍后重试';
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
