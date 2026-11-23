<script setup lang="ts">
/**
 * FlowEngine IM 会话列表组件
 * 完整实现：消息/群聊/联系人 Tab切换、右键菜单、在线状态、搜索防抖、置顶/免打扰/删除、小助理头像闪烁
 * 与j前端 leftSider.vue 100% 对齐
 * @author chenweihua
 * @date 2026-04-26
 */
import { computed, inject, nextTick, onMounted, onUnmounted, ref, watch } from 'vue';
import { NBadge, NButton, NDropdown, NInput, NPopover, NScrollbar, NTabPane, NTabs } from 'naive-ui';
import { setUserFavcate } from '@/service/api/systemDesign';
import { useSystemDesignStore } from '@/store/modules/systemDesign';
import { getDefaultAvatarBySex, normalizeSexValue } from '@/utils/avatar';
import type { Session } from '../types/im';
// IM模块样式 - 与j前端 leftSider.vue 100% 对齐
import '../styles/im-module.scss';
import { resolveImStaticUrl } from '../utils/media-url';
import { sessionPeerId } from '../utils/im-ids';
import { getCurrentUserId, getCurrentUserName, getCurrentUserPhoto } from '../utils/user-cache';
import ContactsList from './ContactsList.vue';
import ImEmpty from './ImEmpty.vue';
import CreateGroupDialog from './CreateGroupDialog.vue';
import OfflineBanner from './OfflineBanner.vue';

interface Props {
  height?: string;
}

const props = withDefaults(defineProps<Props>(), {
  height: '100%'
});

const emit = defineEmits<{
  (e: 'select', session: Session): void;
  (e: 'selectGroup', group: any): void;
  (e: 'selectContact', user: any): void;
}>();

// 获取父组件提供的重连函数
const reconnect = inject<() => Promise<void>>('reconnect', async () => {});

/** 手动重连 */
async function handleReconnect() {
  if (reconnect) {
    await reconnect();
  }
}

// ========== 直接使用 Pinia Store（响应式） ==========
const systemDesignStore = useSystemDesignStore();

// ========== 响应式数据 ==========

/** 当前Tab */
const currentTab = ref('1');

/** 消息列表（直接使用 Pinia store） */
const sessionList = computed(() => systemDesignStore.messageList || []);

/** 群聊列表 */
const groupChatList = computed(() => systemDesignStore.groupChatList || []);

/** 组织架构数据 */
const deptData = computed(() => systemDesignStore.deptData || []);

/** 常用联系人 */
const oftenData = computed(() => systemDesignStore.oftenData || []);

/** 收藏联系人 */
const favData = computed(() => systemDesignStore.favData || []);

/** 当前选中的会话ID */
const currentSessionId = computed(() => systemDesignStore.selectMsgIndex || null);

/** 当前选中的群聊ID */
const currentGroupId = computed(() => systemDesignStore.selectGroupChatIndex || null);

/** WebSocket连接状态 - null表示未初始化，true表示已连接，false表示断开 */
const wsConnected = computed(() => systemDesignStore.websockState === true);

/** 搜索关键字 */
const searchValue = ref('');
/** 联系人搜索结果 */
const contactSearchList = ref<any[]>([]);
/** 搜索防抖定时器 */
const searchDebounceTimer = ref<ReturnType<typeof setTimeout> | null>(null);
/** 右键菜单显示 */
const contextMenuVisible = ref(false);
/** 右键菜单位置 */
const contextMenuPosition = ref({ x: 0, y: 0 });
/** 创建群聊弹窗显示 */
const createGroupVisible = ref(false);
/** 右键选中的会话 */
const contextMenuSession = ref<any>(null);

// ========== 计算属性 ==========

/** 过滤后的消息会话列表 */
const filteredMessageList = computed(() => {
  const list = sessionList.value;
  if (!searchValue.value.trim()) return list;
  const keyword = searchValue.value.toLowerCase();
  return list.filter((s: any) => {
    const name = (s.name || '').toLowerCase();
    return name.includes(keyword);
  });
});

/** 排序后的消息列表（置顶优先，再按时间） */
const sortedMessageList = computed(() => {
  return [...filteredMessageList.value]
    .filter((session: any) => Boolean(getSessionKey(session)))
    .sort((a: any, b: any) => {
      if (a.top && !b.top) return -1;
      if (!a.top && b.top) return 1;
      const aUnread = a.badge || a.unRead || 0;
      const bUnread = b.badge || b.unRead || 0;
      if (aUnread !== bUnread) return bUnread - aUnread;
      const aTime = a.lastChatTime || a.updateTime || 0;
      const bTime = b.lastChatTime || b.updateTime || 0;
      return bTime - aTime;
    });
});

/** 过滤后的群聊列表 */
const filteredGroupList = computed(() => {
  const list = groupChatList.value;
  if (!searchValue.value.trim()) return list;
  const keyword = searchValue.value.toLowerCase();
  return list.filter((g: any) => {
    const name = (g.groupname || '').toLowerCase();
    return name.includes(keyword);
  });
});

/** 计算未读总数 */
const totalUnread = computed(() => {
  return sessionList.value.reduce((sum: number, item: any) => sum + (item.badge || item.unRead || 0), 0);
});

/** 计算消息会话数 */
const messageCount = computed(() => {
  return sessionList.value.length;
});

/** 计算群聊数 */
const groupCount = computed(() => {
  return groupChatList.value.length;
});

/** 计算联系人数 */
const contactCount = computed(() => {
  // 统计常用联系人
  const oftenCount = oftenData.value?.length || 0;
  // 统计收藏联系人
  const favCount = favData.value?.length || 0;
  // 统计部门联系人（遍历每个部门的用户列表）
  const deptUserCount = (deptData.value as any[]).reduce((sum: number, dept: any) => {
    // 优先使用 list.length（已加载的用户），其次使用 num（API返回的预估人数）
    const count = (dept.list?.length as number) || (dept.num as number) || 0;
    return sum + count;
  }, 0);
  const total = deptUserCount + oftenCount + favCount;
  return isNaN(total) ? 0 : total;
});

// ========== 格式化方法 ==========

/** 格式化时间 */
function formatTime(timestamp: string | number | undefined): string {
  if (!timestamp) return '';
  const date = new Date(timestamp);
  const now = new Date();
  const diff = now.getTime() - date.getTime();

  if (diff < 60000) return '刚刚';
  if (diff < 3600000) return `${Math.floor(diff / 60000)}分钟前`;
  if (diff < 86400000) return `${Math.floor(diff / 3600000)}小时前`;
  if (diff < 604800000) return `${Math.floor(diff / 86400000)}天前`;
  return `${date.getMonth() + 1}-${date.getDate()}`;
}

/** 获取最后一条消息 */
function getLastMessage(session: any): string {
  if (!session) return '';

  // 优先使用会话的最后消息内容字段（发送消息后更新的）
  if (session.lastMessageContent) {
    const contentType = session.lastMessageType || session.lastMsg?.contentType;

    // 检查是否为合并转发消息（直接类型或TEXT类型包含JSON）
    if (contentType === 'MERGE_FORWARD') {
      return tryParseMergeForwardTitle(session.lastMessageContent);
    }

    // TEXT 类型但内容可能是 JSON 格式的合并转发
    if (contentType === 'TEXT' || contentType === '0') {
      const title = tryParseMergeForwardTitle(session.lastMessageContent);
      if (title !== '[合并转发]' && !title.includes('{')) {
        return title;
      }
    }

    switch (contentType) {
      case 'IMAGE':
        return '[图片]';
      case 'FILE':
        return '[文件]';
      case 'DATA':
        return '[数据]';
      case 'SYS_HELPER':
        return '[数据]';
      case 'article':
        return '[群公告]';
      case 'withdraw':
        return '[撤回消息]';
      case 'groupOutUserText':
        return '[用户离开群]';
      case 'groupAddUserText':
        return '[用户加入群]';
      case 'groupUpdataName':
        return '[群名变更]';
      case 'groupUpdataAvatar':
        return '[群头像变更]';
      case 'null':
        return '[消息]';
      default: {
        // 默认也尝试解析合并转发
        const title = tryParseMergeForwardTitle(session.lastMessageContent);
        return title !== '[合并转发]' && !title.includes('{') ? title : stripHtml(session.lastMessageContent || '');
      }
    }
  }

  // 备用：从 message 数组获取
  const messages = session.message || [];
  if (messages.length === 0) return '';

  const lastMsg = messages[messages.length - 1];
  const contentType = lastMsg.contentType;

  // 检查是否为合并转发消息
  if (contentType === 'MERGE_FORWARD') {
    return tryParseMergeForwardTitle(lastMsg.content || '');
  }

  switch (contentType) {
    case 'IMAGE':
      return '[图片]';
    case 'FILE':
      return '[文件]';
    case 'DATA':
      return '[数据]';
    case 'SYS_HELPER':
      return '[数据]';
    case 'article':
      return '[群公告]';
    case 'withdraw':
      return '[撤回消息]';
    case 'groupOutUserText':
      return '[用户离开群]';
    case 'groupAddUserText':
      return '[用户加入群]';
    case 'groupUpdataName':
      return '[群名变更]';
    case 'groupUpdataAvatar':
      return '[群头像变更]';
    case 'null':
      return '[消息]';
    default: {
      // 默认也尝试解析合并转发
      const title = tryParseMergeForwardTitle(lastMsg.content || '');
      return title !== '[合并转发]' && !title.includes('{') ? title : stripHtml(lastMsg.content || '');
    }
  }
}

/** 尝试解析合并转发消息的标题 */
function tryParseMergeForwardTitle(content: string): string {
  if (!content) return '[合并转发]';

  // 去掉 [MERGE_FORWARD] 前缀
  let jsonText = content.trim();
  if (jsonText.startsWith('[MERGE_FORWARD]')) {
    jsonText = jsonText.slice('[MERGE_FORWARD]'.length).trim();
  }

  // 解码 HTML 实体（支持命名实体和数字实体）
  jsonText = jsonText
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#34;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, '&')
    // 解码其他常见的数字实体
    .replace(/&#(\d+);/g, (_, num) => String.fromCharCode(Number.parseInt(num, 10)));

  // 检查是否是 JSON 格式（以 { 开头）
  if (jsonText.startsWith('{')) {
    try {
      const parsed = JSON.parse(jsonText);
      // 新格式：直接使用 title 字段（微信格式）
      if (parsed?.title) {
        return parsed.title;
      }
      // 微信转发格式
      if (parsed?.wxForwardInfo?.digest) {
        return parsed.wxForwardInfo.digest;
      }
    } catch {
      // 解析失败，可能是纯文本
    }
  }

  // 非 JSON 格式，直接返回原始文本（截取前30字符）
  return jsonText.substring(0, 30) || '[合并转发]';
}

/** 去除HTML */
function stripHtml(html: string): string {
  if (!html) return '';
  return html.replace(/<[^>]*>/g, '').substring(0, 30);
}

function getAvatarUrl(session: any): string {
  if (!session) return '';

  const candidateIds = [
    session?.toUserId,
    session?.targetUserId,
    session?.fromId,
    session?.fromid,
    session?.userId,
    session?.userid,
    session?.uid,
    session?.toUserid,
    session?.friendId,
    session?.receiverId,
    session?.id
  ];

  for (const id of candidateIds) {
    const mapped = systemDesignStore.getImUserProfileById(id);
    if (mapped?.avatar) return mapped.avatar;
  }

  const avatar = session.avatar || session.photo || session.fromAvatar || '';
  if (!avatar) return '';
  return resolveImStaticUrl(avatar);
}

function getSexValue(source: any): string {
  return normalizeSexValue(source);
}

function findContactById(rawId: unknown): any {
  if (rawId === undefined || rawId === null || rawId === '') return null;
  const targetId = String(rawId);
  const mapped = systemDesignStore.getImUserProfileById(targetId);
  if (mapped) return mapped;

  const allContacts = [
    ...(Array.isArray(systemDesignStore.oftenData) ? systemDesignStore.oftenData : []),
    ...(Array.isArray(systemDesignStore.favData) ? systemDesignStore.favData : []),
    ...(Array.isArray(systemDesignStore.deptData)
      ? systemDesignStore.deptData.flatMap((dept: any) => (Array.isArray(dept?.list) ? dept.list : []))
      : [])
  ];

  return (
    allContacts.find((u: any) => {
      const uid = u?.userId ?? u?.id ?? u?.userid ?? u?.uid ?? u?.toUserId ?? u?.fromid;
      return uid !== undefined && uid !== null && String(uid) === targetId;
    }) || null
  );
}

function findSessionByUserId(rawId: unknown): any {
  if (rawId === undefined || rawId === null || rawId === '') return null;
  const targetId = String(rawId);
  const allSessions = Array.isArray(systemDesignStore.messageList) ? systemDesignStore.messageList : [];
  return (
    allSessions.find((s: any) => {
      const sidCandidates = [
        s?.toUserId,
        s?.targetUserId,
        s?.fromId,
        s?.fromid,
        s?.userId,
        s?.userid,
        s?.uid,
        s?.toUserid,
        s?.friendId,
        s?.receiverId
      ];
      return sidCandidates.some(id => id !== undefined && id !== null && String(id) === targetId);
    }) || null
  );
}

function resolveSessionSex(session: any): string {
  const directSex = getSexValue(session);
  if (directSex === '0' || directSex === '1') return directSex;

  const candidateIds = [
    session?.toUserId,
    session?.targetUserId,
    session?.fromId,
    session?.fromid,
    session?.userId,
    session?.userid,
    session?.uid,
    session?.toUserid,
    session?.friendId,
    session?.receiverId,
    session?.id
  ];

  for (const id of candidateIds) {
    const matched = findContactById(id);
    const matchedSex = getSexValue(matched);
    if (matchedSex === '0' || matchedSex === '1') return matchedSex;

    const matchedSession = findSessionByUserId(id);
    const sessionSex = getSexValue(matchedSession);
    if (sessionSex === '0' || sessionSex === '1') return sessionSex;
  }

  return '';
}

function getSessionDefaultAvatar(session: any): string {
  return getDefaultAvatarBySex({ sex: resolveSessionSex(session) });
}

/** 获取会话显示名称 */
function getSessionName(session: any): string {
  if (!session) return '会话';

  const rawTargetId = sessionPeerId(session);
  const targetId = rawTargetId !== undefined && rawTargetId !== null ? String(rawTargetId) : '';

  // 2026-05-18-陈伟华-兼容后端偶发返回对象类型，防止展开运算报错
  const safeArray = <T = any,>(value: unknown): T[] => (Array.isArray(value) ? (value as T[]) : []);

  // 私聊场景：优先用联系人里的真实姓名覆盖后端回退名（如“用户2054...”）
  const isFriend = String(session.type || session.sessionType || 'friend') === 'friend';
  if (isFriend && targetId) {
    const allContacts = [
      ...safeArray(systemDesignStore.oftenData),
      ...safeArray(systemDesignStore.favData),
      ...safeArray(systemDesignStore.deptData).flatMap((dept: any) => safeArray(dept?.list))
    ];

    const matched = allContacts.find((u: any) => {
      const uid = u?.userId ?? u?.id ?? u?.userid ?? u?.uid;
      return uid !== undefined && uid !== null && String(uid) === targetId;
    });

    if (matched) {
      const displayName = matched.name || matched.nickName || matched.userName || matched.username || matched.realName;
      if (displayName) return String(displayName);
    }
  }

  return session.name || session.toUserName || session.groupname || '会话';
}

/** 获取群聊名称 */
function getGroupName(group: any): string {
  return group.groupName || group.groupname || '群聊';
}

/** 获取群聊头像 */
function getGroupAvatar(group: any): string {
  if (!group?.avatar) return '/image/touxiang.svg';
  const avatar = group.avatar;
  return resolveImStaticUrl(avatar);
}

/** 获取未读数 */
function getUnreadCount(session: any): number {
  return session.badge || session.unRead || 0;
}

/** 获取会话唯一Key（避免列表diff时key冲突导致卸载异常） */
function getSessionKey(session: any): string {
  const stableKey =
    session?.sessionId ||
    session?.msgSessionId ||
    session?.chatSessionId ||
    session?.id ||
    session?.toUserId ||
    session?.targetUserId ||
    session?.fromId ||
    session?.fromid;
  return stableKey ? String(stableKey) : '';
}

/** 是否为小助理会话 */
function isHelperSession(session: any): boolean {
  if (!session) return false;
  const type = String(session.type || session.sessionType || '').toLowerCase();
  const fromId = String(session.fromId || session.fromid || '').toLowerCase();
  const sessionId = String(session.sessionId || session.id || '').toLowerCase();
  const name = String(session.name || '').toLowerCase();

  return (
    type === 'helper' ||
    type === 'sys_helper' ||
    fromId === 'helper' ||
    sessionId.startsWith('helper') ||
    name.includes('助理') ||
    name.includes('helper')
  );
}

// ========== Tab切换 ==========

/** 切换Tab */
function handleTabChange(tab: string) {
  currentTab.value = tab;
  searchValue.value = '';
  systemDesignStore.changeTab(tab);

  // 联系人数据按需加载，降低 IM 首次打开卡顿
  if (tab === '3' && !systemDesignStore.contactsLoaded) {
    systemDesignStore.getDeptUserDataAction().catch((e: any) => {
      console.error('加载联系人数据失败', e);
    });
  }

  fixTabBarPosition();
}

/** 跳转收藏 Tab */
function jumpToFavorite() {
  handleTabChange('4');
}

/** 暴露给外部调用的跳转收藏方法 */
defineExpose({
  jumpToFavorite
});

// ========== 事件处理 ==========

/** 点击消息会话 */
function handleClickMessage(session: any) {
  // 聊天记录查询和消息区渲染统一使用消息表 session_id，避免会话主键/目标用户 ID 混用导致查空。
  const sessionId =
    session.sessionId ||
    session.msgSessionId ||
    session.chatSessionId ||
    session.toUserId ||
    session.targetUserId ||
    session.fromId ||
    session.fromid ||
    session.id;
  const sessionType = session.type || 'friend';

  systemDesignStore.selectMessage({
    id: sessionId,
    type: sessionType
  });

  // 会话消息统一从后端读取，刷新/重启后不会依赖浏览器本地缓存
  systemDesignStore.getUserChatlog({ id: sessionId, type: sessionType });

  // 如果有未读，标记已读
  const unread = getUnreadCount(session);
  if (unread > 0) {
    systemDesignStore.markSessionRead(sessionId);
  }

  emit('select', session);
}

/** 点击群聊 */
async function handleClickGroup(group: any) {
  const groupId = String(group.id || '');
  systemDesignStore.selectGroupChat({
    id: groupId,
    type: 'group'
  });

  await systemDesignStore.clickChat({
    id: groupId,
    groupId,
    fromId: groupId,
    type: 'group',
    name: group.groupName || group.groupname,
    avatar: group.avatar
  });
  systemDesignStore.getUserChatlog({ id: groupId, type: 'group' });

  // 与会话点击一致：打开群聊后清未读并触发已读回执
  // markSessionRead 认的是 sessionId/主键，不能只传 groupId（库主键常与群 ID 不同）
  const groupSession = systemDesignStore.messageList.find(
    (s: any) =>
      (s.type === 'group' || s.sessionType === 'group') &&
      (String(s.id) === groupId ||
        String(s.groupId || '') === groupId ||
        String(s.toUserId || '') === groupId ||
        String(s.sessionId || '') === groupId)
  );
  const unread = groupSession ? Number(groupSession.badge || groupSession.unRead || 0) : 0;
  if (unread > 0 && groupSession) {
    const readKey = String(
      groupSession.sessionId || groupSession.msgSessionId || groupSession.chatSessionId || groupSession.id || groupId
    );
    systemDesignStore.markSessionRead(readKey);
  }

  emit('selectGroup', group);
}

/** 打开创建群聊弹窗 */
function openCreateGroupDialog() {
  createGroupVisible.value = true;
}

/** 创建群聊成功 */
function handleCreateGroupSuccess(group: any) {
  createGroupVisible.value = false;
  if (group) {
    emit('selectGroup', group);
  }
}

/** 点击联系人 */
function handleClickContact(user: any) {
  const contactId = String(user.userId || user.id || user.userid || user.uid || '');
  const displayName = user.name || user.username || user.nickName || user.displayName || user.realName;
  const avatar = user.photo || user.avatar || '';

  if (!contactId) {
    window.$message?.error('联系人ID缺失，无法发起会话');
    return;
  }

  systemDesignStore.selectContactsUser({ ...user, id: contactId });
  systemDesignStore.changeTab('1');
  systemDesignStore.clickChat({
    id: contactId,
    toUserId: contactId,
    fromId: contactId,
    type: 'friend',
    name: displayName,
    avatar,
    dept: user.dept,
    position: user.position,
    company: user.company,
    userState: user.status !== 'offline'
  });
  // 获取该联系人的聊天记录（对齐j前端 leftSider.vue）
  systemDesignStore.getUserChatlog({ id: contactId });
}

/** 搜索防抖 */
function handleSearchInput() {
  if (currentTab.value === '3') {
    // 联系人搜索
    if (searchDebounceTimer.value) {
      clearTimeout(searchDebounceTimer.value);
    }
    searchDebounceTimer.value = setTimeout(() => {
      if (searchValue.value.trim()) {
        searchContacts(searchValue.value);
      } else {
        contactSearchList.value = [];
      }
    }, 300);
  } else {
    if (searchDebounceTimer.value) {
      clearTimeout(searchDebounceTimer.value);
    }
    searchDebounceTimer.value = setTimeout(() => {
      systemDesignStore.searchMessageList(searchValue.value);
    }, 300);
  }
}

/** 搜索联系人 */
async function searchContacts(keyword: string) {
  try {
    const res: any = await (window as any).$api?.user?.getUserSelectorList?.({ name: keyword, pageSize: 9999 });
    if (res?.code === '0' || res?.code === 0) {
      contactSearchList.value = res.data || [];
    }
  } catch (e) {
    console.error('搜索联系人失败:', e);
    contactSearchList.value = [];
  }
}

/** 收藏/取消收藏联系人 */
async function handleToggleFav(user: any) {
  try {
    const obj: any = {};
    if (user.isfav) {
      obj.deluserids = [user.id];
    } else {
      obj.adduserids = [user.id];
    }
    const res = await setUserFavcate(obj);
    if ((res as any)?.code === '0' || (res as any)?.code === 0) {
      user.isfav = !user.isfav;
      systemDesignStore.getDeptUserDataAction();
    }
  } catch (e) {
    console.error('收藏操作失败:', e);
  }
}

/** 右键菜单 */
function handleContextMenu(e: MouseEvent, session: any) {
  e.preventDefault();
  contextMenuPosition.value = { x: e.clientX, y: e.clientY };
  contextMenuSession.value = session;
  contextMenuVisible.value = true;
}

/** 关闭右键菜单 */
function closeContextMenu() {
  contextMenuVisible.value = false;
  contextMenuSession.value = null;
}

// ========== 右键菜单操作 ==========

/** 标记已读/未读 */
function toggleReadStatus() {
  const session = contextMenuSession.value;
  if (!session) return;

  const sessionId = String(getSessionKey(session));
  if (!sessionId) {
    closeContextMenu();
    return;
  }

  const unread = getUnreadCount(session);
  if (unread > 0) {
    systemDesignStore.markSessionRead(sessionId);
  } else {
    systemDesignStore.markSessionUnread(sessionId);
  }
  closeContextMenu();
}

/** 切换免打扰 */
function toggleNotDisturb() {
  const session = contextMenuSession.value;
  if (!session) return;

  const sessionId = String(getSessionKey(session));
  if (!sessionId) {
    closeContextMenu();
    return;
  }

  const currentStatus = session.notDisturb || session.isDisturb || false;
  systemDesignStore.setMessageIsDisturb({
    id: sessionId,
    isDisturb: !currentStatus
  });
  closeContextMenu();
}

/** 置顶/取消置顶 */
function togglePinSession() {
  const session = contextMenuSession.value;
  if (!session) return;

  systemDesignStore.setMessageIsTop(session);
  closeContextMenu();
}

/** 删除会话 */
function deleteSession() {
  const session = contextMenuSession.value;
  if (!session) return;

  const sessionId = String(getSessionKey(session));
  if (!sessionId) {
    closeContextMenu();
    return;
  }

  systemDesignStore.deleteMessage(sessionId);
  closeContextMenu();
}

/** 获取菜单显示文本 */
function getReadStatusText(): string {
  const session = contextMenuSession.value;
  if (!session) return '标记已读/未读';
  const unread = getUnreadCount(session);
  return unread > 0 ? '标记已读' : '标记未读';
}

function getNotDisturbText(): string {
  const session = contextMenuSession.value;
  if (!session) return '消息免打扰';
  const status = session.notDisturb || session.isDisturb || false;
  return status ? '取消免打扰' : '消息免打扰';
}

function getPinText(): string {
  const session = contextMenuSession.value;
  if (!session) return '置顶会话';
  return session.top || session.isTop ? '取消置顶' : '置顶会话';
}

/** 修正 Tab 下划线位置 */
function fixTabBarPosition() {
  nextTick(() => {
    // 多次尝试确保 DOM 完全渲染
    const attempts = 3;
    const tryFix = (count: number) => {
      if (count <= 0) return;

      const wrapper = document.querySelector('.session-list-wrapper') as HTMLElement;
      const tabBar = document.querySelector('.session-list-wrapper .n-tabs-bar') as HTMLElement;
      const activeTab = document.querySelector('.session-list-wrapper .n-tabs-tab--active') as HTMLElement;

      if (tabBar && activeTab && wrapper) {
        const wrapperRect = wrapper.getBoundingClientRect();
        const tabRect = activeTab.getBoundingClientRect();
        // 使用相对于 wrapper 的位置计算
        const tabLeft = tabRect.left - wrapperRect.left + wrapper.scrollLeft;
        const tabTop = tabRect.bottom - wrapperRect.top;
        tabBar.style.left = `${tabLeft}px`;
        tabBar.style.width = `${tabRect.width}px`;
        tabBar.style.top = `${tabTop}px`;
        tabBar.style.position = 'absolute';
        return;
      }

      // 如果没找到，延迟重试
      setTimeout(() => tryFix(count - 1), 50);
    };

    tryFix(attempts);
  });
}

let stopContextMenuWatch: (() => void) | null = null;

// 监听 Tab 切换，手动修正下划线
watch(currentTab, () => {
  fixTabBarPosition();
});

/** 组件挂载 */
onMounted(async () => {
  // 同步当前Tab
  currentTab.value = systemDesignStore.tabValue || '1';
  // 联系人数据改为按需加载（切到联系人Tab时再拉取）
  // 修正下划线位置
  fixTabBarPosition();

  stopContextMenuWatch = watch(contextMenuVisible, val => {
    if (val) {
      document.addEventListener('click', closeContextMenu);
    } else {
      document.removeEventListener('click', closeContextMenu);
    }
  });
});

onUnmounted(() => {
  if (searchDebounceTimer.value) {
    clearTimeout(searchDebounceTimer.value);
    searchDebounceTimer.value = null;
  }
  document.removeEventListener('click', closeContextMenu);
  stopContextMenuWatch?.();
  stopContextMenuWatch = null;
  contextMenuVisible.value = false;
  contextMenuSession.value = null;
});

/** 判断会话是否在线 */
function isSessionOnline(session: any): boolean {
  if (!session) return false;

  const userId = sessionPeerId(session).trim();

  // 显式 busy/away/offline 优先
  const presence = userId ? String(systemDesignStore.userPresenceStatusMap?.[userId] || '').toLowerCase() : '';
  if (presence === 'offline') return false;
  if (presence === 'busy' || presence === 'away' || presence === 'online') return true;

  const onlineStatus = String(session.onlineStatus ?? '').toLowerCase();
  if (onlineStatus === 'offline') return false;
  if (onlineStatus === 'busy' || onlineStatus === 'away' || onlineStatus === 'online') return true;

  if (userId && Array.isArray(systemDesignStore.onlineUserList) && systemDesignStore.onlineUserList.length >= 0) {
    if (systemDesignStore.onlineUserList.includes(userId)) return true;
    const userIdNum = Number(userId);
    if (!isNaN(userIdNum) && systemDesignStore.onlineUserList.includes(String(userIdNum))) return true;
  }

  const state = session.userState;
  if (typeof state === 'boolean') return state;
  if (typeof state === 'number') return state === 1;
  if (typeof state === 'string') {
    const normalized = state.trim().toLowerCase();
    if (['1', 'true', 'online'].includes(normalized)) return true;
    if (['0', 'false', 'offline'].includes(normalized)) return false;
  }

  return false;
}

/** 头像加载失败 */
function handleAvatarError(e: Event) {
  const target = e.target as HTMLImageElement;
  target.style.display = 'none';
}
</script>

<template>
  <div class="session-list-wrapper" :style="{ height }" @click.stop>
    <!-- P0-3: 浏览器离线 / WS 断开提示 -->
    <OfflineBanner :ws-connected="wsConnected" show-reconnect @reconnect="handleReconnect" />

    <!-- Tab切换：消息/群聊/联系人 -->
    <NTabs v-model:value="currentTab" type="line" size="small" class="im-tabs" @update:value="handleTabChange">
      <NTabPane name="1">
        <template #tab>
          <span class="tab-label">消息({{ messageCount > 99 ? '99+' : messageCount }})</span>
        </template>
        <!-- 消息列表内容 -->
        <div class="tab-pane-content">
          <div class="search-box">
            <NInput
              v-model:value="searchValue"
              placeholder="搜索会话"
              clearable
              size="small"
              @input="handleSearchInput"
            >
              <template #prefix>
                <i class="i-carbon-search" />
              </template>
            </NInput>
          </div>
          <NScrollbar class="session-scroll">
            <ImEmpty v-if="sortedMessageList.length === 0" description="暂无会话" size="small" />
            <div
              v-for="session in sortedMessageList"
              :key="getSessionKey(session)"
              class="session-item"
              :class="{
                'is-active':
                  currentSessionId ===
                  (session.sessionId ||
                    session.msgSessionId ||
                    session.chatSessionId ||
                    session.id ||
                    session.fromId ||
                    session.fromid),
                'is-top': session.top || session.isTop,
                'is-unread': getUnreadCount(session) > 0
              }"
              @click="handleClickMessage(session)"
              @contextmenu.prevent="handleContextMenu($event, session)"
            >
              <div class="session-avatar">
                <NBadge :value="getUnreadCount(session)" :max="99" :show="getUnreadCount(session) > 0">
                  <div class="avatar-wrap">
                    <img :src="getAvatarUrl(session) || getSessionDefaultAvatar(session)" class="avatar-img" alt="" />
                  </div>
                  <span
                    v-if="session.type === 'friend'"
                    class="online-dot"
                    :class="{ 'is-online': isSessionOnline(session) }"
                  />
                  <span v-if="isHelperSession(session) && getUnreadCount(session) > 0" class="helper-twinkle" />
                </NBadge>
              </div>
              <div class="session-content">
                <div class="session-header">
                  <span class="session-name">{{ getSessionName(session) }}</span>
                  <span class="session-time">{{ formatTime(session.lastChatTime || session.updateTime) }}</span>
                </div>
                <div class="session-preview">
                  <span class="preview-text">{{ getLastMessage(session) }}</span>
                  <i
                    v-if="session.notDisturb || session.isDisturb"
                    class="i-carbon-misuse text-gray-400"
                    style="font-size: 12px; flex-shrink: 0"
                  />
                </div>
              </div>
              <div v-if="session.top || session.isTop" class="top-flag">顶</div>
            </div>
          </NScrollbar>
        </div>
      </NTabPane>

      <NTabPane name="2">
        <template #tab>
          <span class="tab-label">群聊({{ groupCount > 99 ? '99+' : groupCount }})</span>
        </template>
        <!-- 群聊列表内容 -->
        <div class="tab-pane-content">
          <div class="search-box">
            <div class="search-row">
              <NInput
                v-model:value="searchValue"
                placeholder="搜索群聊"
                clearable
                size="small"
                @input="handleSearchInput"
              >
                <template #prefix>
                  <i class="i-carbon-search" />
                </template>
              </NInput>
              <NButton
                quaternary
                circle
                size="small"
                class="create-group-btn"
                title="新建群聊"
                @click="openCreateGroupDialog"
              >
                <i class="i-carbon-add" />
              </NButton>
            </div>
          </div>
          <NScrollbar class="session-scroll">
            <ImEmpty v-if="filteredGroupList.length === 0" description="暂无群聊" size="small" />
            <div
              v-for="group in filteredGroupList"
              :key="group.id"
              class="session-item"
              :class="{
                'is-active': currentGroupId === group.id
              }"
              role="button"
              tabindex="0"
              @click="handleClickGroup(group)"
              @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
              @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
            >
              <div class="session-avatar">
                <NBadge :value="0" :max="99" :show="false">
                  <div class="avatar-wrap">
                    <img
                      v-if="group.avatar"
                      :src="getGroupAvatar(group)"
                      class="avatar-img"
                      alt=""
                      @error="($event.target as HTMLImageElement).style.display = 'none'"
                    />
                    <span v-else class="avatar-initial">{{ getGroupName(group).charAt(0).toUpperCase() }}</span>
                  </div>
                </NBadge>
              </div>
              <div class="session-content">
                <div class="session-header">
                  <span class="session-name">{{ getGroupName(group) }}</span>
                </div>
              </div>
            </div>
          </NScrollbar>
        </div>
      </NTabPane>

      <NTabPane name="3">
        <template #tab>
          <span class="tab-label">联系人({{ contactCount > 99 ? '99+' : contactCount }})</span>
        </template>
        <!-- 联系人内容 - 使用独立的联系人组件 -->
        <ContactsList />
      </NTabPane>
    </NTabs>

    <CreateGroupDialog
      v-model:visible="createGroupVisible"
      v-model:show="createGroupVisible"
      @success="handleCreateGroupSuccess"
    />

    <!-- 右键菜单 -->
    <Teleport to="body">
      <div
        v-show="contextMenuVisible"
        class="context-menu"
        :style="{ left: contextMenuPosition.x + 'px', top: contextMenuPosition.y + 'px' }"
        @click.stop
      >
        <div
          class="context-menu-item"
          role="button"
          tabindex="0"
          @click="toggleReadStatus"
          @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
          @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
        >
          <i class="i-carbon-checkmark mr-2" />
          {{ getReadStatusText() }}
        </div>
        <div
          class="context-menu-item"
          role="button"
          tabindex="0"
          @click="toggleNotDisturb"
          @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
          @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
        >
          <i class="i-carbon-misuse mr-2" />
          {{ getNotDisturbText() }}
        </div>
        <div
          class="context-menu-item"
          role="button"
          tabindex="0"
          @click="togglePinSession"
          @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
          @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
        >
          <i class="i-carbon-pin mr-2" />
          {{ getPinText() }}
        </div>
        <div class="context-menu-divider" />
        <div
          class="context-menu-item danger"
          role="button"
          tabindex="0"
          @click="deleteSession"
          @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
          @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
        >
          <i class="i-carbon-trash-can mr-2" />
          移除聊天
        </div>
      </div>
    </Teleport>
  </div>
</template>

<style scoped>
.session-list-wrapper {
  display: flex;
  flex-direction: column;
  overflow: hidden;
  background: rgb(var(--container-bg-color));
}

/* WebSocket 连接状态提示（已迁移到 OfflineBanner，保留兼容） */
.network-error {
  background: #fff7e6;
  color: #fa8c16;
  font-size: 12px;
  padding: 6px 16px;
  border-bottom: 1px solid #ffe7ba;
  text-align: center;
}

/* Tab样式 */
:deep(.n-tabs) {
  display: flex;
  flex-direction: column;
  flex: 1;
  overflow: hidden;
}

:deep(.n-tabs-nav) {
  padding: 0;
  flex-shrink: 0;
  width: 100%;
  position: relative;
}

:deep(.n-tabs-nav-scroll-content) {
  width: 100%;
  padding: 0;
  box-sizing: border-box;
  display: flex;
  justify-content: center;
}

/* 修复下划线定位问题 - 使用自定义下划线替代原生下划线 */
:deep(.n-tabs-bar) {
  display: none !important;
}

/* Tab 基本样式 */
:deep(.n-tabs-tab) {
  padding: 8px 0 !important;
  font-size: 13px;
  margin-left: 0;
  position: relative !important;
}

/* 自定义下划线基础 - 从 Tab 左侧开始，宽度为0 */
:deep(.n-tabs-tab)::after {
  content: '';
  position: absolute;
  bottom: 0;
  left: 0;
  width: 100%;
  height: 2px;
  background-color: rgb(var(--primary-color));
  transform: scaleX(0);
  transition: transform 0.2s ease-out;
}

/* 激活 Tab 时显示下划线 */
:deep(.n-tabs-tab--active)::after {
  transform: scaleX(1) !important;
}

:deep(.n-tabs-tab-pad) {
  width: 25px;
}

:deep(.n-tabs-tab:first-child) {
  margin-left: 0;
}

:deep(.n-tabs-tab--active) {
  font-weight: 500;
}

:deep(.n-tab-pane) {
  flex: 1;
  overflow: hidden;
  padding: 0 !important;
}

:deep(.n-tab-pane-wrapper) {
  height: 100%;
  overflow: hidden;
}

.tab-pane-content {
  display: flex;
  flex-direction: column;
  height: calc(100% - 10px);
  overflow: hidden;
}

.tab-label {
  font-size: 13px;
  white-space: nowrap;
}

.tab-label i {
  margin-right: 4px;
}

/* 搜索框 */
.search-box {
  padding: 8px 16px;
  border-bottom: 1px solid var(--line-color);
  box-sizing: border-box;
}

.search-row {
  display: flex;
  align-items: center;
  gap: 8px;
}

.search-row :deep(.n-input) {
  flex: 1;
}

.create-group-btn {
  flex-shrink: 0;
}

.create-group-btn :deep(i) {
  font-size: 14px;
}

/* 会话列表滚动区域 */
.session-scroll {
  flex: 1;
  overflow-y: auto;
  padding: 0 16px;
  box-sizing: border-box;
}

.empty-state {
  padding: 32px 0;
  text-align: center;
}

/* 会话项 */
.session-item {
  display: flex;
  align-items: center;
  padding: 10px 16px;
  cursor: pointer;
  transition: background-color 0.2s;
  position: relative;
  border-bottom: 1px solid var(--line-color);
}

.session-item:hover {
  background-color: var(--fill-2);
}

.session-item.is-active {
  background-color: var(--fill-2);
}

.session-item.is-top {
  background-color: #fffbe6;
}

.session-item.is-unread .session-name {
  font-weight: 600;
  color: var(--text-1);
}

.session-item.is-unread .preview-text {
  color: var(--text-2);
  font-weight: 500;
}

/* 头像 */
.session-avatar {
  position: relative;
  flex-shrink: 0;
}

.avatar-wrap {
  width: 32px;
  height: 32px;
  border-radius: 6px;
  background-color: transparent;
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
  flex-shrink: 0;
}

.avatar-img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  border-radius: 6px;
}

.avatar-initial {
  font-size: 14px;
  color: #fff;
  font-weight: 600;
}

/* 在线状态指示器 */
.online-dot {
  position: absolute;
  bottom: -2px;
  left: 20px;
  background-color: #ccc;
  height: 8px;
  width: 8px;
  border-radius: 4px;
  border: none;
  transition: background-color 0.2s;
}

.online-dot.is-online {
  background-color: #00d33c;
}

/* 小助理头像闪烁动画 */
.helper-twinkle {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  border-radius: 50%;
  animation: helper-twinkle 1s infinite;
  pointer-events: none;
}

@keyframes helper-twinkle {
  0%,
  100% {
    opacity: 1;
  }
  50% {
    opacity: 0.3;
  }
}

/* 会话内容 */
.session-content {
  flex: 1;
  min-width: 0;
  margin-left: 12px;
  overflow: hidden;
}

.session-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.session-name {
  font-size: 14px;
  color: var(--text-1);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  max-width: 120px;
}

.session-time {
  font-size: 11px;
  color: var(--text-3);
  flex-shrink: 0;
  margin-left: 4px;
}

.session-preview {
  display: flex;
  align-items: center;
  margin-top: 4px;
  gap: 4px;
}

.preview-text {
  font-size: 12px;
  color: var(--text-3);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  flex: 1;
}

/* 置顶标记 */
.top-flag {
  position: absolute;
  top: -13px;
  right: -14px;
  font-size: 12px;
  color: #fff;
  background: #ff5c24;
  padding: 2px 10px;
  border-radius: 3px;
  transform: rotate(45deg) scale(0.9);
  font-weight: 600;
  line-height: 12px;
}

/* 联系人样式 */
.contact-item {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 6px 16px;
  cursor: pointer;
  transition: background-color 0.15s;
}

.contact-item:hover {
  background-color: var(--fill-2);
}

.contact-name {
  flex: 1;
  font-size: 13px;
  color: var(--text-1);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.contact-name.is-online {
  color: #52c41a;
}

.fav-icon {
  font-size: 14px;
  color: #ff685e;
  cursor: pointer;
  flex-shrink: 0;
  display: none;
}

.contact-item:hover .fav-icon {
  display: inline-block;
}

/* 分组标题 */
.section-title {
  font-size: 12px;
  color: var(--text-3);
  padding: 8px 16px 4px;
  font-weight: 500;
}

/* 部门样式 */
.dept-item {
  margin-bottom: 4px;
}

.dept-header {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 8px 16px;
  font-size: 13px;
  color: var(--text-1);
  cursor: pointer;
  background: var(--hover-bg-color);
}

.dept-header:hover {
  background: var(--fill-3);
}

.dept-arrow {
  font-size: 12px;
  transition: transform 0.2s;
}

.dept-users {
  padding-left: 8px;
}

/* 右键菜单 */
.context-menu {
  position: fixed;
  background: rgb(var(--container-bg-color));
  border-radius: 8px;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
  z-index: 9999;
  min-width: 160px;
  padding: 4px 0;
  overflow: hidden;
}

.context-menu-item {
  display: flex;
  align-items: center;
  padding: 10px 16px;
  font-size: 13px;
  cursor: pointer;
  transition: background-color 0.15s;
  color: var(--text-1);
}

.context-menu-item:hover {
  background: var(--hover-bg-color);
}

.context-menu-item.danger {
  color: #ff4d4f;
}

.context-menu-item.danger:hover {
  background: #fff1f0;
}

.context-menu-divider {
  height: 1px;
  background: var(--fill-3);
  margin: 4px 0;
}
</style>
