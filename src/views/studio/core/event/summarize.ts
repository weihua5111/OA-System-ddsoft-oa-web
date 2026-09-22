/**
 * 事件摘要（检查器用）：触发器 + 动作类型列表。
 * 20260923-chenweihua
 */

import type { StudioEvent } from '../../types/event';
import { actionLabel } from './actionCatalog';
import { triggerLabel } from './triggers';

export interface EventSummaryRow {
  id: string;
  triggerLabel: string;
  trigger: string;
  enabled: boolean;
  actionLabels: string[];
}

export function summarizeEvents(events: readonly StudioEvent[] | null | undefined): EventSummaryRow[] {
  if (!events?.length) return [];
  return events.map(e => ({
    id: e.id,
    trigger: e.trigger,
    triggerLabel: triggerLabel(e.trigger),
    enabled: e.enabled !== false,
    actionLabels: e.actions.map(a => actionLabel(a.type))
  }));
}
