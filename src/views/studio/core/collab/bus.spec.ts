/**
 * collab bus 序号。
 * 20260920-chenweihua
 */
import { afterEach, describe, expect, it } from 'vitest';
import { collabSeq, resetCollabSeq, setCollabSeq } from './bus';

describe('collab bus seq', () => {
  afterEach(() => {
    resetCollabSeq(0);
  });

  it('setCollabSeq 只升不降，force 可对齐', () => {
    setCollabSeq(10);
    setCollabSeq(5);
    expect(collabSeq()).toBe(10);
    setCollabSeq(5, true);
    expect(collabSeq()).toBe(5);
  });

  it('resetCollabSeq 换项目时清零', () => {
    setCollabSeq(20);
    resetCollabSeq(0);
    expect(collabSeq()).toBe(0);
    resetCollabSeq(7);
    expect(collabSeq()).toBe(7);
  });
});
