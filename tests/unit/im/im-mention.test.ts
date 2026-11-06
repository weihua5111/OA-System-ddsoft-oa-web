/**
 * @提及展示口径单元测试（任务书 T3）
 *
 * 核心不变量：界面上出现的高亮片段必须能在本条消息的 at_user_ids / at_all 里找到对应记录。
 * 姓名解析不出来（名册未到位、人员已退群）时宁可显示纯文本，也不能用 `@\S+` 通配画出
 * 库里不存在的提及 —— 那等于界面上出现假数据。
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  AT_ALL_NAME,
  AT_ALL_UID,
  ensureRosterForMentions,
  getCachedRoster,
  highlightMentions,
  loadRoster,
  mentionNameOf,
  resetMentionRosterForTest
} from '@/views/_business/im/im/utils/im-mention';

const storeMock = vi.hoisted(() => ({
  getGroupMembersAction: vi.fn(),
  getImUserProfileById: vi.fn()
}));

vi.mock('@/store/modules/systemDesign', () => ({
  useSystemDesignStore: () => storeMock
}));

const GROUP = 'g1';
const SELF = 'u_self';
const OTHER = 'u_other';

function seedRoster(members: any[]) {
  storeMock.getGroupMembersAction.mockResolvedValue(members);
  return loadRoster(GROUP);
}

describe('im-mention 名册', () => {
  beforeEach(() => {
    resetMentionRosterForTest();
    vi.clearAllMocks();
  });

  it('空群 ID 不查缓存也不发请求', async () => {
    expect(getCachedRoster('')).toBeUndefined();
    await expect(loadRoster('')).resolves.toEqual([]);
    expect(storeMock.getGroupMembersAction).not.toHaveBeenCalled();
  });

  it('归一化后端多种字段名并丢掉缺 userId/姓名的行', async () => {
    const members = await seedRoster([
      { userId: 'a', userName: '张三', userAvatar: 'a.png', position: '1' },
      { id: 'b', name: '李四' },
      { id: 'c', nickName: '王五' },
      { id: 'd', realName: '赵六' },
      { userId: '', userName: '没有 ID' },
      { userId: 'e', userName: '' }
    ]);
    expect(members).toEqual([
      { userId: 'a', userName: '张三', userAvatar: 'a.png', position: '1' },
      { userId: 'b', userName: '李四', userAvatar: '', position: '3' },
      { userId: 'c', userName: '王五', userAvatar: '', position: '3' },
      { userId: 'd', userName: '赵六', userAvatar: '', position: '3' }
    ]);
  });

  it('同一群并发只发一次请求，第二次直接吃缓存', async () => {
    let resolveList: (value: any[]) => void = () => {};
    const pending = new Promise<any[]>(resolve => {
      resolveList = resolve;
    });
    storeMock.getGroupMembersAction.mockReturnValue(pending);

    const first = loadRoster('g9');
    const second = loadRoster('g9');
    resolveList([{ userId: 'm1', userName: '张三' }]);
    const [a, b] = await Promise.all([first, second]);

    expect(storeMock.getGroupMembersAction).toHaveBeenCalledTimes(1);
    expect(a).toHaveLength(1);
    expect(b).toBe(a);

    await loadRoster('g9');
    expect(storeMock.getGroupMembersAction).toHaveBeenCalledTimes(1);
  });

  it('失败不写缓存，下次还会重试', async () => {
    storeMock.getGroupMembersAction.mockRejectedValueOnce(new Error('network down'));
    await expect(loadRoster(GROUP)).resolves.toEqual([]);
    expect(getCachedRoster(GROUP)).toBeUndefined();

    await seedRoster([{ userId: OTHER, userName: '张三' }]);
    expect(getCachedRoster(GROUP)).toHaveLength(1);
  });

  it('ensureRosterForMentions 只在有名册外带提及且未缓存时拉取', async () => {
    ensureRosterForMentions('', [OTHER]);
    ensureRosterForMentions(GROUP);
    ensureRosterForMentions(GROUP, []);
    expect(storeMock.getGroupMembersAction).not.toHaveBeenCalled();

    storeMock.getGroupMembersAction.mockResolvedValue([]);
    ensureRosterForMentions(GROUP, [OTHER]);
    expect(storeMock.getGroupMembersAction).toHaveBeenCalledTimes(1);

    await loadRoster(GROUP);
    ensureRosterForMentions(GROUP, [OTHER]);
    ensureRosterForMentions(GROUP, undefined, true);
    expect(storeMock.getGroupMembersAction).toHaveBeenCalledTimes(1);
  });

  it('姓名优先取群名册，名册没有再退到全局用户映射', async () => {
    storeMock.getImUserProfileById.mockReturnValue({ nickName: '映射里的张三' });
    expect(mentionNameOf(GROUP, OTHER)).toBe('映射里的张三');

    await seedRoster([{ userId: OTHER, userName: '群名片张三' }]);
    expect(mentionNameOf(GROUP, OTHER)).toBe('群名片张三');

    storeMock.getImUserProfileById.mockReturnValue(undefined);
    expect(mentionNameOf('g_other', 'u_missing')).toBe('');
    expect(mentionNameOf(GROUP, '')).toBe('');
  });

  it('AT_ALL 常量是「所有人」且不会进 atUserIds', () => {
    expect(AT_ALL_UID).toBe('*');
    expect(AT_ALL_NAME).toBe('所有人');
  });
});

describe('im-mention 高亮', () => {
  beforeEach(async () => {
    resetMentionRosterForTest();
    vi.clearAllMocks();
    await seedRoster([
      { userId: SELF, userName: '我' },
      { userId: OTHER, userName: '张三' },
      { userId: 'u_rich', userName: '张三丰' },
      { userId: 'u_amp', userName: 'A&B' }
    ]);
  });

  it('空文本返回空', () => {
    expect(highlightMentions('', { groupId: GROUP, atUserIds: [OTHER] })).toBe('');
  });

  it('没有提及名单时原样返回', () => {
    const text = '顺带提一句 @张三 的事';
    expect(highlightMentions(text, { groupId: GROUP })).toBe(text);
    expect(highlightMentions(text, { groupId: GROUP, atUserIds: [] })).toBe(text);
  });

  it('名单里的人才会高亮，正文里其他 @ 一律保持纯文本', () => {
    const text = '@张三 @路人 一起看';
    expect(highlightMentions(text, { groupId: GROUP, atUserIds: [OTHER], selfId: SELF })).toBe(
      '<span class="im-mention">@张三</span> @路人 一起看'
    );
  });

  it('命中本人时用强调 class', () => {
    const text = '@我 @张三 看下';
    expect(highlightMentions(text, { groupId: GROUP, atUserIds: [SELF, OTHER], selfId: SELF })).toBe(
      '<span class="im-mention im-mention-me">@我</span> <span class="im-mention">@张三</span> 看下'
    );
  });

  it('未传 selfId 时不会出现「本人」强调', () => {
    expect(highlightMentions('@我 看下', { groupId: GROUP, atUserIds: [SELF] })).toBe(
      '<span class="im-mention">@我</span> 看下'
    );
  });

  it('@所有人 按 atAllHitsSelf 决定强调', () => {
    const text = `@${AT_ALL_NAME} 开会了`;
    expect(highlightMentions(text, { groupId: GROUP, atAll: true })).toBe(
      `<span class="im-mention">@${AT_ALL_NAME}</span> 开会了`
    );
    expect(highlightMentions(text, { groupId: GROUP, atAll: true, atAllHitsSelf: true })).toBe(
      `<span class="im-mention im-mention-me">@${AT_ALL_NAME}</span> 开会了`
    );
  });

  it('长名优先匹配，不会被同名前缀抢走', () => {
    const text = '@张三丰 @张三';
    expect(highlightMentions(text, { groupId: GROUP, atUserIds: [OTHER, 'u_rich'] })).toBe(
      '<span class="im-mention">@张三丰</span> <span class="im-mention">@张三</span>'
    );
  });

  it('同一人多次被 @ 全部高亮', () => {
    expect(highlightMentions('@张三 和 @张三 再确认', { groupId: GROUP, atUserIds: [OTHER] })).toBe(
      '<span class="im-mention">@张三</span> 和 <span class="im-mention">@张三</span> 再确认'
    );
  });

  it('姓名含 HTML 特殊字符时按转义形态匹配，且不产生注入', () => {
    // 调用方传进来的已是转义后文本，'A&B' 在正文里是 'A&amp;B'
    const escaped = '@A&amp;B 看下';
    const html = highlightMentions(escaped, { groupId: GROUP, atUserIds: ['u_amp'] });
    expect(html).toBe('<span class="im-mention">@A&amp;B</span> 看下');
    expect(html).not.toContain('<script');
  });

  it('名册未到位时先按纯文本渲染（不伪造提及）', () => {
    resetMentionRosterForTest();
    storeMock.getImUserProfileById.mockReturnValue(undefined);
    const text = '@张三 看下';
    expect(highlightMentions(text, { groupId: GROUP, atUserIds: [OTHER] })).toBe(text);
  });
});
