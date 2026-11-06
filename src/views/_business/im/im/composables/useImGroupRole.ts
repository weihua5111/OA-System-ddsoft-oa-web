/**
 * 当前群的「我的角色」
 *
 * 「@所有人」（设计口径 D4：仅群主/管理员可用）与「群主/管理员代撤回他人消息」
 * 是同一条权限判定。原先它只长在 SendBox 内部，MessageArea 再接进来就是第二份实现 ——
 * 两份一旦漂移就会出现「面板里能选 @所有人、发出去被后端拒」这类界面与后端对不齐的状态，
 * 所以抽到这里共用（名册缓存本身在 utils/im-mention，两个入口共用同一份）。
 */
import { computed, watch } from 'vue';
import { useSystemDesignStore } from '@/store/modules/systemDesign';
import { getCachedRoster, loadRoster } from '@/views/_business/im/im/utils/im-mention';
import { getCurrentUserId } from '@/views/_business/im/im/utils/user-cache';

/** im_group_member.position 取值：'1' 群主 / '2' 管理员 / '3' 普通成员 */
const POSITION_OWNER = '1';
const POSITION_ADMIN = '2';

/**
 * @param isGroup 当前会话是否群聊（传取值函数，别传快照 —— 切会话后要跟着变）
 */
export function useImGroupRole(isGroup: () => boolean) {
  const systemDesignStore = useSystemDesignStore();

  /**
   * 群会话的 groupId。selectMsgIndex 可能是 im_session.session_id，也可能是记录主键，
   * 所以按多种键找回会话对象再取 groupId。
   */
  const currentGroupId = computed(() => {
    if (!isGroup()) return '';
    const key = String(systemDesignStore.selectMsgIndex || '');
    if (!key || key === '99999ID') return '';
    const session = (systemDesignStore.messageList || []).find((s: any) => {
      const sid = s.sessionId || s.msgSessionId || s.chatSessionId || s.id;
      return String(sid) === key || String(s.id) === key || String(s.toUserId || s.fromId || '') === key;
    });
    return String(session?.groupId || session?.toUserId || session?.fromId || key || '');
  });

  // 名册是异步的：进到群会话就拉起（loadRoster 自带缓存与并发去重），
  // 拉到后 myPosition 会随 rosterByGroup 变化自动重算。
  watch(
    currentGroupId,
    groupId => {
      if (groupId) loadRoster(groupId);
    },
    { immediate: true }
  );

  /** '' 表示名册还没到位或本人不在名册里 —— 此时按「无特权」处理，不猜权限 */
  const myPosition = computed(() => {
    const members = getCachedRoster(currentGroupId.value);
    if (!members) return '';
    return members.find(member => String(member.userId) === getCurrentUserId())?.position || '';
  });

  /** 群主或管理员：可 @所有人，也可代撤回群内他人消息（与后端 hasWithdrawPermission 同口径） */
  const isGroupManager = computed(() => myPosition.value === POSITION_OWNER || myPosition.value === POSITION_ADMIN);

  return { currentGroupId, myPosition, isGroupManager };
}
