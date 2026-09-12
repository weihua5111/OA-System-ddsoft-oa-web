import { describe, expect, it } from 'vitest';
import { normalizeImMessage } from '@/views/_business/im/im/utils/message-normalize';

describe('normalizeImMessage VOICE', () => {
  it('keeps media url and duration from structured fields', () => {
    const msg = normalizeImMessage(
      {
        msgId: 'm1',
        fromId: '100',
        toUserId: '200',
        content: '/im/2026-09/a.webm',
        contentType: 'VOICE',
        fileUrl: '/im/2026-09/a.webm',
        duration: 8,
        timestamp: 1
      },
      { currentUserId: '200', chatType: 'friend' }
    );
    expect(msg?.content).toBe('/im/2026-09/a.webm');
    expect(msg?.fileUrl).toBe('/im/2026-09/a.webm');
    expect(msg?.duration).toBe(8);
  });

  it('does not treat legacy duration-only content as media url', () => {
    const msg = normalizeImMessage(
      {
        msgId: 'm2',
        fromId: '100',
        toUserId: '200',
        content: '5',
        contentType: 'VOICE',
        fileUrl: '/im/2026-09/b.webm',
        timestamp: 1
      },
      { currentUserId: '200', chatType: 'friend' }
    );
    expect(msg?.content).toBe('/im/2026-09/b.webm');
    expect(msg?.duration).toBe(5);
  });
});
