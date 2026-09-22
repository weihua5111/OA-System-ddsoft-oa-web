/**
 * 原型动作执行器（纯函数侧效应经 hooks 注入）。
 * 20260922-chenweihua（P1-T27-04）
 */

import type { StudioEventAction } from '../../types/event';

export interface ActionHooks {
  navigate: (pageId: string) => void;
  back: () => void;
  openUrl: (url: string) => void;
  /** 可测：注入假时钟 */
  wait?: (ms: number) => Promise<void>;
}

function sleep(ms: number): Promise<void> {
  return new Promise(resolve => {
    window.setTimeout(resolve, Math.max(0, ms));
  });
}

/** 顺序执行动作链；未知 type 跳过 */
export async function runActions(actions: readonly StudioEventAction[], hooks: ActionHooks): Promise<void> {
  for (const action of actions) {
    if (action.type === 'navigate') {
      const id = action.targetId?.trim();
      if (id) hooks.navigate(id);
      continue;
    }
    if (action.type === 'back') {
      hooks.back();
      continue;
    }
    if (action.type === 'openUrl') {
      const url = action.url?.trim();
      if (url) hooks.openUrl(url);
      continue;
    }
    if (action.type === 'wait') {
      const ms = Number(action.delayMs) || 0;
      await (hooks.wait ?? sleep)(ms);
    }
  }
}
