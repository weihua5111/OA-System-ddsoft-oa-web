/**
 * 信息平台 - 公共工具函数
 * 归类：HTML 摘要 / 时间格式化 / 媒体地址拼接 / 状态映射
 */
import { getServiceBaseURL } from './service';

/** 后端服务基础地址（与 request 封装同款，开发模式为代理路径） */
function getBaseURL(): string {
  const isProxy = import.meta.env.DEV && import.meta.env.VITE_HTTP_PROXY === 'Y';
  return getServiceBaseURL(import.meta.env, isProxy).baseURL;
}

/**
 * 富文本去标签取纯文本（列表摘要展示用）
 * @param html 富文本 HTML
 * @param maxLen 截断长度，默认 200
 */
export function stripHtml(html?: string | null, maxLen = 200): string {
  if (!html) return '';
  // 浏览器环境用 DOM 解析，避免正则误伤；仅取 textContent 天然去标签
  const div = document.createElement('div');
  div.innerHTML = html;
  const text = (div.textContent || '').replace(/\s+/g, ' ').trim();
  return text.length > maxLen ? `${text.slice(0, maxLen)}...` : text;
}

/**
 * 时间格式化：ISO 字符串 -> YYYY-MM-DD HH:mm
 * 后端 LocalDateTime 序列化为 ISO 串，本地时区直接展示
 */
export function formatTime(time?: string | null): string {
  if (!time) return '';
  const date = new Date(time);
  if (Number.isNaN(date.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

/**
 * 媒体地址拼接：相对路径补全为可访问完整地址
 * - 空值 / 已是 http(s) 开头 原样返回
 * - 相对路径（/xxx 或 xxx）拼接后端服务 baseURL（与 request 同款代理规则）
 */
export function resolveMediaUrl(url?: string | null): string {
  if (!url) return '';
  if (/^https?:\/\//i.test(url)) return url;
  // 已是绝对路径（如 /fe/... 走代理或 /dev-api 前缀）直接返回
  if (url.startsWith('/')) return url;
  const base = getBaseURL().replace(/\/$/, '');
  return `${base}/${url}`;
}

/** 审核状态元信息（tag 类型 + 文案，与旧系统 audit_status 对齐） */
export function auditStatusMeta(status?: string): { type: 'success' | 'warning' | 'error' | 'default'; text: string } {
  const map: Record<string, { type: 'success' | 'warning' | 'error' | 'default'; text: string }> = {
    pending: { type: 'warning', text: '待审核' },
    approved: { type: 'success', text: '已通过' },
    rejected: { type: 'error', text: '已拒绝' }
  };
  return map[status || ''] || { type: 'default', text: '未知' };
}
