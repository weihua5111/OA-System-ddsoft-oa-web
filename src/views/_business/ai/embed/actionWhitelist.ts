/**
 * AI 页面动作命名空间白名单。20261224：每个页面动作 code 必须为
 * 「<命名空间>.<动作名>」（navigate 为全局保留动作例外），命名空间限定为 AI 管理域 14 个页面域。
 * 新增页面动作时先登记命名空间，避免动作编码散落、跨页面误调用。
 * 20261225-W0-09：追加切片经典业务页命名空间（notice / collab_task / task_workbench /
 * meeting / room_booking / calendar / form / super_form），仍保持「命名空间登记后才放行」。
 */
export const AI_PAGE_ACTION_NAMESPACES = [
  'navigate',
  'dashboard',
  'model',
  'agent',
  'capability',
  'approval',
  'run',
  'knowledge',
  'prompt',
  'workflow',
  'automation',
  'skill',
  'eval',
  'personal',
  'assistant',
  'notice',
  'collab_task',
  'task_workbench',
  'meeting',
  'room_booking',
  'calendar',
  'form',
  'super_form',
  'audit'
] as const;

export type AiPageActionNamespace = (typeof AI_PAGE_ACTION_NAMESPACES)[number];

const NAMESPACE_RE = new RegExp(`^(?:${AI_PAGE_ACTION_NAMESPACES.join('|')})\\.[a-z][a-z0-9_]*$`);

export function isAllowedAiPageActionCode(code: string): boolean {
  if (code === 'navigate') return true;
  return NAMESPACE_RE.test(code);
}
