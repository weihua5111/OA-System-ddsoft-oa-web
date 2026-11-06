import { effectScope, nextTick } from 'vue';
import { beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * useImGroupRole —— 「@所有人」与「群主/管理员代撤回」共用的角色判定。
 * 这里守的是权限入口：名册没到位或本人是普通成员时必须判成「无特权」，
 * 不能因为拿不到数据就放行（后端仍会拒，但界面给了入口就是骗人）。
 */
const holder = vi.hoisted(() => ({
  store: { selectMsgIndex: '', messageList: [] as any[] } as any,
  roster: {} as Record<string, any[]>,
  loadRoster: () => Promise.resolve([] as any[])
}));

// reactive 只能在工厂内部现取：vi.mock 会被提到文件顶部，此时顶部的 vue import 还没初始化
vi.mock('@/store/modules/systemDesign', async () => {
  const { reactive } = await import('vue');
  holder.store = reactive({ selectMsgIndex: '', messageList: [] });
  return { useSystemDesignStore: () => holder.store };
});

vi.mock('@/views/_business/im/im/utils/im-mention', () => ({
  getCachedRoster: (groupId: string) => holder.roster[groupId],
  loadRoster: (groupId: string) => holder.loadRoster(groupId)
}));

vi.mock('@/views/_business/im/im/utils/user-cache', () => ({
  getCurrentUserId: () => '1001'
}));

async function withRole(isGroup: () => boolean) {
  const { useImGroupRole } = await import('@/views/_business/im/im/composables/useImGroupRole');
  const scope = effectScope();
  const result = scope.run(() => useImGroupRole(isGroup))!;
  await nextTick();
  return { ...result, stop: () => scope.stop() };
}

function seedGroup(groupId: string, position: string | undefined) {
  holder.store.selectMsgIndex = groupId;
  holder.store.messageList = [{ sessionId: groupId, groupId, type: 'group' }];
  holder.roster[groupId] = [{ userId: '1001', userName: '张三', position }];
}

describe('useImGroupRole', () => {
  beforeEach(() => {
    holder.store.selectMsgIndex = '';
    holder.store.messageList = [];
    holder.roster = {};
    holder.loadRoster = vi.fn(() => Promise.resolve([]));
  });

  it('非群聊会话不解析群 ID，也不给特权', async () => {
    seedGroup('g1', '1');
    const role = await withRole(() => false);
    expect(role.currentGroupId.value).toBe('');
    expect(role.myPosition.value).toBe('');
    expect(role.isGroupManager.value).toBe(false);
    role.stop();
  });

  it('进到群会话会拉起名册（权限判定不能等用户先打开 @ 面板）', async () => {
    holder.store.selectMsgIndex = 'g2';
    holder.store.messageList = [{ sessionId: 'g2', groupId: 'g2', type: 'group' }];
    const role = await withRole(() => true);
    expect(holder.loadRoster).toHaveBeenCalledWith('g2');
    role.stop();
  });

  it('名册还没到位时判成无特权', async () => {
    holder.store.selectMsgIndex = 'g3';
    holder.store.messageList = [{ sessionId: 'g3', groupId: 'g3', type: 'group' }];
    const role = await withRole(() => true);
    expect(role.myPosition.value).toBe('');
    expect(role.isGroupManager.value).toBe(false);
    role.stop();
  });

  it.each([
    ['1', true],
    ['2', true],
    ['3', false],
    [undefined, false]
  ])('position=%s 时特权判定为 %s', async (position, expected) => {
    seedGroup('g4', position as string | undefined);
    const role = await withRole(() => true);
    expect(role.myPosition.value).toBe(position ?? '');
    expect(role.isGroupManager.value).toBe(expected);
    role.stop();
  });

  it('selectMsgIndex 存的是会话主键时也能找回 groupId', async () => {
    holder.store.selectMsgIndex = 'row-9';
    holder.store.messageList = [{ id: 'row-9', groupId: 'g5', type: 'group' }];
    holder.roster.g5 = [{ userId: '1001', userName: '张三', position: '2' }];
    const role = await withRole(() => true);
    expect(role.currentGroupId.value).toBe('g5');
    expect(role.isGroupManager.value).toBe(true);
    role.stop();
  });

  it('本人不在名册里（已退群）不保留特权', async () => {
    holder.store.selectMsgIndex = 'g6';
    holder.store.messageList = [{ sessionId: 'g6', groupId: 'g6', type: 'group' }];
    holder.roster.g6 = [{ userId: '2002', userName: '李四', position: '1' }];
    const role = await withRole(() => true);
    expect(role.myPosition.value).toBe('');
    expect(role.isGroupManager.value).toBe(false);
    role.stop();
  });
});
