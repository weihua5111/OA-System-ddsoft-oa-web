/**
 * toMessage / 冲突识别单测。20260923-chenweihua
 */

import { describe, expect, it } from 'vitest';
import { isStudioRevisionConflict, toMessage } from './message';

describe('core/message', () => {
  it('toMessage 收敛 Error / 字符串', () => {
    expect(toMessage(new Error('x'), 'fb')).toBe('x');
    expect(toMessage('y', 'fb')).toBe('y');
    expect(toMessage(null, 'fb')).toBe('fb');
  });

  it('isStudioRevisionConflict 识别 code 409 与文案', () => {
    expect(isStudioRevisionConflict({ code: 409, message: '冲突' })).toBe(true);
    expect(isStudioRevisionConflict({ code: '409' })).toBe(true);
    expect(isStudioRevisionConflict({ response: { data: { code: 409 } } })).toBe(true);
    expect(isStudioRevisionConflict(new Error('该事件已被其他会话修改，请刷新后重试'))).toBe(true);
    expect(isStudioRevisionConflict({ code: 500 })).toBe(false);
  });
});
