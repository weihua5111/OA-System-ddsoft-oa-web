/**
 * 20261228-chenweihua
 * 调度工作台纯展示映射：页签常量与图标/色调/提示、页签文案兜底、优先级文案与配色、提示与日志助手。
 * 无状态、无接口调用；接口与页面状态仍集中在 workbench/index.vue。
 */
import type { usePortalText } from '@/hooks/reservation';

type PortalT = ReturnType<typeof usePortalText>['t'];

export const WORKBENCH_TABS = ['pending_accept', 'pending_dispatch', 'sla_warn'] as const;

const TAB_ICON: Record<string, string> = { pending_accept: 'file', pending_dispatch: 'route', sla_warn: 'warn' };
const PRIO_LABEL: Record<string, string> = { urgent: '紧急', high: '高', normal: '普通', low: '低' };

export function createWorkbenchMeta(t: PortalT) {
  function tabIcon(tab: string) {
    return TAB_ICON[tab] ?? 'list';
  }
  function tabTone(tab: string): 'primary' | 'warning' | 'danger' {
    if (tab === 'sla_warn') return 'danger';
    return tab === 'pending_accept' ? 'warning' : 'primary';
  }
  function tabHint(tab: string) {
    return tab === 'sla_warn' ? '已命中超时预警规则' : '点击切换待办页签';
  }
  function tabName(tab: string) {
    return t('nav', `wb_${tab}`) !== `wb_${tab}` ? t('nav', `wb_${tab}`) : t('nav', tab);
  }
  return { tabIcon, tabTone, tabHint, tabName };
}

export function prioLabel(prio?: string) {
  return prio ? (PRIO_LABEL[prio] ?? prio) : '普通';
}

export function prioClass(prio?: string) {
  if (prio === 'urgent') return 'rsv-chip--danger';
  if (prio === 'high') return 'rsv-chip--warning';
  return '';
}

export function notifyError(err: unknown, fallback: string) {
  window.$message?.error((err as Error)?.message || fallback);
}

export function logWorkbenchErr(msg: string, e: unknown) {
  // eslint-disable-next-line no-console
  console.error(msg, e);
}
