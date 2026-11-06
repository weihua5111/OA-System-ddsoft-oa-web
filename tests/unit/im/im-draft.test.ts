/**
 * IM 会话草稿单元测试（任务书 T4 / D8、D9）
 *
 * 关注三件事：
 *   1. 按「用户 + 会话」隔离 —— 换账号不能读到上一个人的草稿；
 *   2. 草稿里的 @提及必须跟着文本走 —— 文本改掉了 @张三，mentions 里就不能再留张三，
 *      否则发送时 atUserIds 会包含一个正文里根本不存在的提及；
 *   3. localStorage 是唯一权威存储 —— 内存快照坏了还能靠它恢复，损坏条目要清掉而不是留着。
 */
import { beforeEach, describe, expect, it } from 'vitest';
import {
  DRAFT_MAX_CHARS,
  clearDraft,
  draftPreview,
  hasAnyDraft,
  hydrateDrafts,
  readDraft,
  resetDraftsForTest,
  writeDraft
} from '@/views/_business/im/im/utils/im-draft';

const USER = 'u1';
const PEER_USER = 'u2';
const SESSION = 's1';
const OTHER_SESSION = 's2';
const storageKeyOf = (userId: string, sessionId: string) => `IM_DRAFT:${userId}:${sessionId}`;

describe('im-draft', () => {
  beforeEach(() => {
    resetDraftsForTest();
    localStorage.clear();
  });

  it('写入后可读回，并同步落 localStorage', () => {
    const draft = writeDraft(USER, SESSION, { text: '明天上午过一遍方案' });
    expect(draft?.text).toBe('明天上午过一遍方案');
    expect(readDraft(USER, SESSION)?.text).toBe('明天上午过一遍方案');
    expect(JSON.parse(localStorage.getItem(storageKeyOf(USER, SESSION)) || '{}').text).toBe('明天上午过一遍方案');
  });

  it('空文本与纯空白等于删除草稿', () => {
    writeDraft(USER, SESSION, { text: '半成品' });
    expect(writeDraft(USER, SESSION, { text: '   \n ' })).toBeNull();
    expect(readDraft(USER, SESSION)).toBeNull();
    expect(localStorage.getItem(storageKeyOf(USER, SESSION))).toBeNull();
  });

  it('按用户与会话隔离', () => {
    writeDraft(USER, SESSION, { text: '我的草稿' });
    writeDraft(PEER_USER, SESSION, { text: '别人的草稿' });
    writeDraft(USER, OTHER_SESSION, { text: '我另一个会话' });

    expect(readDraft(USER, SESSION)?.text).toBe('我的草稿');
    expect(readDraft(PEER_USER, SESSION)?.text).toBe('别人的草稿');
    expect(readDraft(USER, OTHER_SESSION)?.text).toBe('我另一个会话');
    expect(readDraft(PEER_USER, OTHER_SESSION)).toBeNull();

    clearDraft(USER, SESSION);
    expect(readDraft(PEER_USER, SESSION)?.text).toBe('别人的草稿');
    expect(readDraft(USER, OTHER_SESSION)?.text).toBe('我另一个会话');
  });

  it('缺少 userId / sessionId 时不写入', () => {
    expect(writeDraft('', SESSION, { text: 'x' })).toBeNull();
    expect(writeDraft(USER, '', { text: 'x' })).toBeNull();
    expect(readDraft('', '')).toBeNull();
    expect(hasAnyDraft('')).toBe(false);
  });

  it('提及只在正文还含 @姓名 时才保留', () => {
    const draft = writeDraft(USER, SESSION, {
      text: '@张三 @李四 看下',
      mentions: [
        { uid: 'm1', name: '张三' },
        { uid: 'm2', name: '李四' },
        { uid: 'm3', name: '王五' },
        { uid: '', name: '缺 uid' },
        { uid: 'm5', name: '' }
      ]
    });
    expect(draft?.mentions?.map(m => m.uid)).toEqual(['m1', 'm2']);

    // 文本里的 @李四 被删掉后，重写的草稿不能再带出李四
    const edited = writeDraft(USER, SESSION, {
      text: '@张三 看下',
      mentions: draft?.mentions
    });
    expect(edited?.mentions).toEqual([{ uid: 'm1', name: '张三' }]);
  });

  it('无提及时不写 mentions 字段', () => {
    const draft = writeDraft(USER, SESSION, { text: '只是文本' });
    expect(draft?.mentions).toBeUndefined();
  });

  it('去掉结尾换行并按上限截断', () => {
    const draft = writeDraft(USER, SESSION, { text: `${'甲'.repeat(DRAFT_MAX_CHARS + 50)}\n\n` });
    expect(draft?.text).toHaveLength(DRAFT_MAX_CHARS);
    expect(draft?.text.endsWith('\n')).toBe(false);
  });

  it('hydrate 恢复本人草稿、丢弃损坏条目、不动他人草稿', () => {
    localStorage.setItem(storageKeyOf(USER, SESSION), JSON.stringify({ text: '刷新回来了', updatedAt: 1 }));
    localStorage.setItem(storageKeyOf(USER, OTHER_SESSION), '{不是合法 JSON');
    localStorage.setItem(storageKeyOf(PEER_USER, SESSION), JSON.stringify({ text: '别人的' }));

    hydrateDrafts(USER);

    expect(readDraft(USER, SESSION)?.text).toBe('刷新回来了');
    expect(readDraft(USER, OTHER_SESSION)).toBeNull();
    // 损坏条目要顺手清掉，否则每次进页面都白解析一遍
    expect(localStorage.getItem(storageKeyOf(USER, OTHER_SESSION))).toBeNull();
    // 他人草稿不属于本次 hydrate 的范围，既不加载也不删除
    expect(readDraft(PEER_USER, SESSION)).toBeNull();
    expect(localStorage.getItem(storageKeyOf(PEER_USER, SESSION))).not.toBeNull();
  });

  it('空文本的存储条目视为无效并清除', () => {
    localStorage.setItem(storageKeyOf(USER, SESSION), JSON.stringify({ text: '  ', updatedAt: 1 }));
    hydrateDrafts(USER);
    expect(readDraft(USER, SESSION)).toBeNull();
    expect(localStorage.getItem(storageKeyOf(USER, SESSION))).toBeNull();
  });

  it('hydrate 时缺 userId / 无存量草稿都不报错', () => {
    hydrateDrafts('');
    hydrateDrafts(USER);
    expect(hasAnyDraft(USER)).toBe(false);
  });

  it('恢复出来的提及只保留 uid/name 齐全项', () => {
    localStorage.setItem(
      storageKeyOf(USER, SESSION),
      JSON.stringify({
        text: '@张三 看下',
        updatedAt: 2,
        mentions: [{ uid: 'm1', name: '张三' }, { uid: 'm2' }, { name: '张三' }]
      })
    );
    hydrateDrafts(USER);
    expect(readDraft(USER, SESSION)?.mentions).toEqual([{ uid: 'm1', name: '张三' }]);
  });

  it('hasAnyDraft 只统计本人', () => {
    writeDraft(PEER_USER, SESSION, { text: '别人的' });
    expect(hasAnyDraft(USER)).toBe(false);
    writeDraft(USER, SESSION, { text: '我的' });
    expect(hasAnyDraft(USER)).toBe(true);
  });

  it('预览折叠换行、限长加省略号', () => {
    const draft = { text: '第一行\r\n第二行', updatedAt: 1 };
    expect(draftPreview(draft)).toBe('第一行 第二行');
    expect(draftPreview({ text: '  \n ', updatedAt: 1 })).toBe('');
    expect(draftPreview(null)).toBe('');
    expect(draftPreview({ text: '长'.repeat(30), updatedAt: 1 }, 10)).toBe(`${'长'.repeat(10)}…`);
  });
});
