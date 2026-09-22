/**
 * 预览端原型运行时：页导航历史 + 点击分发。
 * 零写约束：只改本机 activePageId，不 markStruct / 不脏页（通过 hooks.navigate 外置）。
 * 20260922-chenweihua（P1-T27-04）
 */

import type { ComponentSchema } from '../../types/schema';
import type { StudioEvent, StudioEventTrigger } from '../../types/event';
import { runActions, type ActionHooks } from './actions';

const HISTORY_CAP = 50;

export interface PrototypeRuntimeState {
  activePageId: string;
  history: string[];
}

export function createPrototypeRuntime(initialPageId: string): PrototypeRuntimeState {
  return { activePageId: initialPageId, history: [] };
}

export function runtimeNavigate(state: PrototypeRuntimeState, pageId: string): void {
  if (!pageId || pageId === state.activePageId) return;
  state.history.push(state.activePageId);
  if (state.history.length > HISTORY_CAP) state.history.shift();
  state.activePageId = pageId;
}

export function runtimeBack(state: PrototypeRuntimeState): boolean {
  const prev = state.history.pop();
  if (!prev) return false;
  state.activePageId = prev;
  return true;
}

/** 收集节点上指定 trigger 的事件（按数组顺序） */
export function eventsForTrigger(
  node: ComponentSchema | null | undefined,
  trigger: StudioEventTrigger
): StudioEvent[] {
  const list = node?.events;
  if (!list?.length) return [];
  return list.filter(e => e.trigger === trigger);
}

export function pageEventsForTrigger(
  events: readonly StudioEvent[] | null | undefined,
  trigger: StudioEventTrigger
): StudioEvent[] {
  if (!events?.length) return [];
  return events.filter(e => e.trigger === trigger);
}

/** 点击节点：合并该节点全部 click 事件的动作链 */
export async function dispatchNodeClick(
  node: ComponentSchema | null | undefined,
  hooks: ActionHooks
): Promise<boolean> {
  const events = eventsForTrigger(node, 'click');
  if (!events.length) return false;
  const actions = events.flatMap(e => e.actions);
  await runActions(actions, hooks);
  return true;
}
