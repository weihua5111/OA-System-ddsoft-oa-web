/**
 * 调试模式纯函数单测。20260922-chenweihua
 */
import { describe, expect, it } from 'vitest';
import { isStudioDebugQuery } from './debugMode';

describe('isStudioDebugQuery', () => {
  it('认 1 / true', () => {
    expect(isStudioDebugQuery('1')).toBe(true);
    expect(isStudioDebugQuery('true')).toBe(true);
    expect(isStudioDebugQuery('TRUE')).toBe(true);
    expect(isStudioDebugQuery(['1'])).toBe(true);
  });

  it('拒其它', () => {
    expect(isStudioDebugQuery(undefined)).toBe(false);
    expect(isStudioDebugQuery('0')).toBe(false);
    expect(isStudioDebugQuery('yes')).toBe(false);
    expect(isStudioDebugQuery(1)).toBe(false);
  });
});
