/**
 * 就地编辑选区单测。20260923-chenweihua
 */

import { describe, expect, it } from 'vitest';
import { clearTextCaretRange, setTextCaretRange, textCaretRange } from './selection';

describe('core/text/selection', () => {
  it('归一化起止并按节点清', () => {
    setTextCaretRange('n1', 8, 2);
    expect(textCaretRange.value).toEqual({ nodeId: 'n1', start: 2, end: 8 });
    clearTextCaretRange('n2');
    expect(textCaretRange.value?.nodeId).toBe('n1');
    clearTextCaretRange('n1');
    expect(textCaretRange.value).toBeNull();
  });
});
