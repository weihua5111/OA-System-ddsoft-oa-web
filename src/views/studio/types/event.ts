/**
 * 原型事件最小类型（文档 34 `events` 命名；T27-04 M 骨架）。
 * 20260922-chenweihua
 */

/** M 骨架触发器；完整目录见文档 34 */
export type StudioEventTrigger = 'click' | 'pageLoad';

/** M 骨架动作 */
export type StudioEventActionType = 'navigate' | 'back' | 'openUrl' | 'wait';

export interface StudioEventAction {
  type: StudioEventActionType;
  /** navigate：目标页 id */
  targetId?: string;
  /** openUrl */
  url?: string;
  /** wait：毫秒 */
  delayMs?: number;
}

export interface StudioEvent {
  id: string;
  trigger: StudioEventTrigger;
  actions: StudioEventAction[];
}
