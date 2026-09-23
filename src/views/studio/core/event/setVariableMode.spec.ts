/**
 * setVariableMode 动作目录完整性。20260923-chenweihua（P2-T36-02）
 */

import { describe, expect, it } from 'vitest';
import { isActionIncomplete } from './actionCatalog';
import type { EventAction } from '../../types/event';

describe('actionCatalog setVariableMode', () => {
  it('缺 modeId 标未设置', () => {
    expect(isActionIncomplete({ type: 'setVariableMode' } as EventAction)).toBe(true);
    expect(
      isActionIncomplete({ type: 'setVariableMode', params: { modeId: 'light' } } as EventAction)
    ).toBe(false);
  });
});
