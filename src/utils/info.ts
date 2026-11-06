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
  // 使用 DOMParser 解析：仅取 textContent 天然去标签，且不执行脚本/不加载图片资源，
  // 规避 innerHTML 赋值触发 img onerror 等 DOM XSS 残余（FE-05）
  const doc = new DOMParser().parseFromString(html, 'text/html');
  const text = (doc.body.textContent || '').replace(/\s+/g, ' ').trim();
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

/**
 * 审核状态元信息（tag 类型 + 文案）
 *
 * 键域取后端的字典值 0/1/2（InfoArticleServiceImpl#AUDIT_APPROVED 与旧系统 audit_status 一致），
 * 不是 pending/approved/rejected —— 按后者匹配时这张表永远命中不了，界面上全是「未知」。
 */
export function auditStatusMeta(status?: string): { type: 'success' | 'warning' | 'error' | 'default'; text: string } {
  const map: Record<string, { type: 'success' | 'warning' | 'error' | 'default'; text: string }> = {
    '0': { type: 'warning', text: '待审核' },
    '1': { type: 'success', text: '已通过' },
    '2': { type: 'error', text: '已拒绝' }
  };
  const hit = map[status || ''];
  // 字典外的值原样显示，不写「未知」这类占位词：库里出现字典外的状态是数据问题，界面上要能看见它
  return hit || { type: 'default', text: status || '' };
}

/**
 * 键盘激活 role="button" 的非按钮元素（文章卡片、栏目项、公告条目）。
 * Enter 与 Space 都转发成一次 click；currentTarget 在模板里是 EventTarget，需要显式收窄。
 */
export function activateByKeyboard(e: Event) {
  (e.currentTarget as HTMLElement).click();
}

/**
 * 把平铺请求的两条失败通道归一成一条。
 *
 * 本仓改造过的 createFlatRequest（packages/axios/src/index.ts:201-209）：
 * - 业务失败（HTTP 200 但 code 非成功）会被 **re-throw**；
 * - 传输失败（断网 / 超时 / 取消）才返回 `{ data: null, error }`。
 *
 * 只判 `if (error)` 的写法对业务失败是死分支：异常直接穿到调用方，界面既没提示、状态也停在
 * 上一次的数据上；写操作更糟 —— 会一路走到 message.success，把后端的拒绝答复报成「操作成功」。
 * 归一后调用方只剩一条 `if (!result.ok)`。
 * 提示层：请求层已经统一弹过一次全局 toast（onError → notifyRequestFailure），只读类失败靠它就够；
 * 写操作要不要再补一条带业务名的本地提示，由调用方按场景定。
 */
export async function settleRequest<T>(
  run: () => Promise<{ data: T | null; error: unknown }>
): Promise<{ ok: true; data: T | null } | { ok: false; error: unknown }> {
  try {
    const { data, error } = await run();
    return error ? { ok: false, error } : { ok: true, data };
  } catch (error) {
    return { ok: false, error };
  }
}

/**
 * 失败后的可读文案。
 *
 * 业务失败拿到的是 AxiosError，真正的说明在它 `response.data.msg` 里，`error.message` 只有
 * 「the backend request error」；传输失败反过来只有 message。两支都要试，最后才落到兜底文案。
 */
export function requestErrorText(error: unknown, fallback: string): string {
  const e = error as { message?: string; response?: { data?: { msg?: string } } } | null;
  return e?.response?.data?.msg || e?.message || fallback;
}
