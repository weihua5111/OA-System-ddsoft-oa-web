/**
 * IM 消息去重环单元测试
 */
import { beforeEach, describe, expect, it } from 'vitest';
import {
  canAcceptMessage,
  markMessageAccepted,
  resetMessageDedupeForTest
} from '@/views/_business/im/im/utils/im-message-dedupe';

describe('im-message-dedupe', () => {
  beforeEach(() => {
    resetMessageDedupeForTest();
  });

  it('空 id 始终可接受', () => {
    expect(canAcceptMessage({})).toBe(true);
    expect(canAcceptMessage(null)).toBe(true);
  });

  it('同 msgId 第二次拒绝', () => {
    const data = { msgId: 'm1' };
    expect(canAcceptMessage(data)).toBe(true);
    markMessageAccepted(data);
    expect(canAcceptMessage(data)).toBe(false);
  });

  it('cid 与 msgId 共用去重键', () => {
    markMessageAccepted({ cid: 'c1' });
    expect(canAcceptMessage({ msgId: 'c1' })).toBe(false);
  });
});
