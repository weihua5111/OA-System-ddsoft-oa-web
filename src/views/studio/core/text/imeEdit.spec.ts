/**
 * IME 门闩单测。20260922-chenweihua
 */
import { describe, expect, it } from 'vitest';
import {
  createImeEditGate,
  imeCancel,
  imeComposeEnd,
  imeComposeStart,
  imeRequestCommit,
  imeReset
} from './imeEdit';

describe('imeEdit', () => {
  it('非组合期直接 commit', () => {
    const g = createImeEditGate();
    expect(imeRequestCommit(g)).toBe('commit');
  });

  it('组合中 blur 延后，compositionend 后应提交', () => {
    const g = createImeEditGate();
    imeComposeStart(g);
    expect(imeRequestCommit(g)).toBe('defer');
    expect(g.pendingCommit).toBe(true);
    expect(imeComposeEnd(g)).toBe(true);
    expect(g.pendingCommit).toBe(false);
    expect(g.composing).toBe(false);
  });

  it('组合正常结束且未挂起 → 不提交', () => {
    const g = createImeEditGate();
    imeComposeStart(g);
    expect(imeComposeEnd(g)).toBe(false);
  });

  it('Esc / reset 清组合与挂起', () => {
    const g = createImeEditGate();
    imeComposeStart(g);
    imeRequestCommit(g);
    imeCancel(g);
    expect(g.composing).toBe(false);
    expect(g.pendingCommit).toBe(false);
    imeReset(g);
    expect(imeRequestCommit(g)).toBe('commit');
  });
});
