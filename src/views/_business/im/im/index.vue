<script setup lang="ts">
/**
 * FlowEngine IM 主容器组件 - 100% 对齐j前端布局
 * j前端: im.vue + leftSider.vue + content.vue + rightSider.vue + userInfo2.vue
 * 三栏布局: 左侧290px(会话/群聊/联系人) + 中间flex(聊天) + 右侧290px(用户信息/群信息)
 * @author chenweihua
 */
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue';
import {
  NAvatar,
  NBadge,
  NDropdown,
  NImage,
  NInput,
  NLayout,
  NLayoutContent,
  NLayoutSider,
  NScrollbar,
  NTabPane,
  NTabs,
  NTag,
  NTooltip,
  useMessage
} from 'naive-ui';
import { request } from '@/service/request';
import { useSystemDesignStore } from '@/store/modules/systemDesign';
import { getLocale } from '@/utils/format';
import { extractList, isOk } from '@/utils/response';
import { addConnectionListener, connect, disconnect, removeConnectionListener } from './composables/useImWebSocket';
import { fetchSetUserFavcate, fetchUserSelectorList } from './api';
import MessageArea from './components/MessageArea.vue';
import SendBox from './components/SendBox.vue';
import CreateGroupDialog from './components/CreateGroupDialog.vue';
import RightAppPanel from './components/RightAppPanel.vue';
import HistoryMessage from './components/HistoryMessage.vue';
import { resolveImAvatarUrl, resolveImStaticUrl } from './utils/media-url';

// ========== Props ==========

interface Props {
  closable?: boolean;
  draggable?: boolean;
}

withDefaults(defineProps<Props>(), {
  closable: false,
  draggable: false
});

const emit = defineEmits<{ (e: 'close'): void }>();

// ========== Refs ==========

const message = useMessage();
const systemDesignStore = useSystemDesignStore();

const searchValue = ref('');
const searchDebounceTimer = ref<ReturnType<typeof setTimeout> | null>(null);
const searchUserList = ref<any[]>([]);
const contentHeight = ref(876);
const createGroupRef = ref<any>(null);
const createGroupVisible = ref(false);
const websockState = ref(true);
const showHelperTwinkle = ref(false);
const isShowAppFalg = ref(true);

// ========== 聊天记录弹窗 ==========
const historyModalVisible = ref(false);
const historySessionInfo = ref<{ name: string; id: string; type: string }>({
  name: '',
  id: '',
  type: 'friend'
});

const leftCornerLeftCorner = ref(1);

// 20250515-陈伟华-新增：SendBox 引用，用于 @成员功能
const sendBoxRef = ref<any>(null);

function changLeftCustom(item: any) {
  systemDesignStore.setLeftCustom(item);
}

// 群名编辑
const editable = ref(false);
const groupNameInput = ref('');
const groupNameRef = ref<any>(null);

// ========== 计算属性（直接使用 Pinia store） ==========

const messageList = computed(() => systemDesignStore.messageList || []);
const selectMsgIndex = computed(() => systemDesignStore.selectMsgIndex || null);
const selectMsgType = computed(() => systemDesignStore.selectMsgType || 'friend');
const tabValue = computed(() => systemDesignStore.tabValue || '1');
const groupChatList = computed(() => systemDesignStore.groupChatList || []);
const deptData = computed(() => systemDesignStore.deptData || []);
const oftenData = computed(() => systemDesignStore.oftenData || []);
const favData = computed(() => systemDesignStore.favData || []);
const onlineUserList = computed(() => []);
const groupUserList = computed(() => systemDesignStore.groupUserList || []);
const imAppList = computed(() => systemDesignStore.imAppList || []);
const leftCustomList = computed(() => systemDesignStore.leftCustomList || []);
const isLeftCustom = computed(() => systemDesignStore.isLeftCustom || false);
const leftCustomObj = computed(() => systemDesignStore.leftCustomObj || []);

const isWebSocketEnabled = computed(() => {
  const enabled = localStorage.getItem('IM_WEBSOCKET_ENABLED');
  return enabled !== 'false' && enabled !== '0';
});

/** 当前会话对象 */
const messageContent = computed(() => {
  if (!selectMsgIndex.value) return {};
  return messageList.value.find((item: any) => item.id === selectMsgIndex.value) || {};
});

/** 群聊信息 */
const groupInfo = computed(() => {
  if (selectMsgType.value !== 'group') return null;
  return groupChatList.value.find((g: any) => g.id === selectMsgIndex.value);
});

/** 是否群主/管理员 */
const isLeader = computed(() => {
  const userId = localStorage.getItem('user_id') || localStorage.getItem('USER_ID') || '';
  return groupUserList.value.some(
    (m: any) => (m.id === userId || m.userId === userId) && (m.permissions == 1 || m.permissions == 2)
  );
});

// ========== 格式化方法 ==========

function formatTime(timestamp: string | number | undefined): string {
  if (!timestamp) return '';
  const date = new Date(timestamp);
  return date.toLocaleString(getLocale(), { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' });
}

function getAvatarUrl(avatar: string): string {
  if (!avatar) return '/image/touxiang.jpg';
  return resolveImAvatarUrl(avatar);
}

function getLastMessage(item: any): string {
  const msgs = item.message || [];
  if (!msgs.length) return '';
  const lastMsg = msgs[msgs.length - 1];
  const contentType = lastMsg.contentType || 'null';
  const content = lastMsg.content || '';
  if (contentType === 'TEXT' || contentType === 'null') return stripHtml(content);
  if (contentType === 'IMAGE') return '[图片]';
  if (contentType === 'FILE') return '[文件]';
  if (contentType === 'DATA') return '[数据]';
  if (contentType === 'SYS_HELPER') return '[数据]';
  if (contentType === 'article') return '[群公告]';
  if (contentType === 'groupUpdataAvatar') return '[更换头像]';
  if (contentType === 'withdraw') return '[撤回消息]';
  if (contentType === 'groupOutUserText') return '[用户离开群聊]';
  if (contentType === 'groupAddUserText') return '[用户加入群聊]';
  if (contentType === 'groupUpdataName') return '[群名变更]';
  if (contentType === 'groupUpdataPosttion') return '[群公告]';
  if (contentType === 'groupUpdataAppListJson') return '[应用列表更新]';
  if (contentType === 'groupUpdataArticleList') return '[群公告]';
  return stripHtml(content);
}

function stripHtml(html: string): string {
  if (!html) return '';
  if (html.search(/<img /i) >= 0) {
    return html.replace(/<img[^>]*>/g, match => {
      const re = /data-label="([\W]+)"/gi;
      return re.exec(match) ? match : '[图片]';
    });
  }
  return html.replace(/<[^>]+>/g, '');
}

function isOnline(userId: string | number): boolean {
  return onlineUserList.value.includes(String(userId));
}

function isHelperSession(id: string | null): boolean {
  return id === '99999ID';
}

// ========== 搜索逻辑 (对齐j前端 leftSider.vue) ==========

function handleSearch() {
  isShowAppFalg.value = false;
}
function onBlur() {
  isShowAppFalg.value = true;
}

/** 过滤后的会话列表（消息Tab） */
const filteredSessionList = computed(() => {
  if (!searchValue.value.trim()) return messageList.value;
  const keyword = searchValue.value.toLowerCase();
  return messageList.value.filter((item: any) => (item.name || '').toLowerCase().includes(keyword));
});

/** 过滤后的群聊列表（群聊Tab） */
const filteredGroupList = computed(() => {
  if (!searchValue.value.trim()) return groupChatList.value;
  const keyword = searchValue.value.toLowerCase();
  return groupChatList.value.filter((item: any) => (item.groupname || item.name || '').toLowerCase().includes(keyword));
});

/**
 * 搜索处理（对齐j前端 300ms 防抖）
 * - Tab1: 本地过滤 messageList
 * - Tab2: 本地过滤 groupChatList
 * - Tab3: 调用 API fetchUserSelectorList 搜索联系人
 */
function handleSearchInput() {
  if (searchDebounceTimer.value) clearTimeout(searchDebounceTimer.value);
  searchDebounceTimer.value = setTimeout(() => {
    const store = systemDesignStore;
    if (!store) return;
    const val = searchValue.value.trim();
    if (tabValue.value === '1') {
      if (val) store.searchMessageList(val);
      else store.searchMessageList('');
    } else if (tabValue.value === '3') {
      if (val) {
        fetchUserSelectorList({ name: val, pageSize: 9999 }).then((res: any) => {
          if (isOk(res)) searchUserList.value = extractList(res);
        });
      } else {
        searchUserList.value = [];
      }
    }
  }, 300);
}

// ========== 会话操作 ==========

function clickMsg(id: string | number, item: any) {
  systemDesignStore.selectMessage({
    id,
    type: item.type,
    urlType: item.urlType,
    urlContent: item.urlContent,
    name: item.name
  });
  if (item.badge) systemDesignStore.markSessionRead(id);
  // 小助理未读闪烁
  if (String(id) === '99999ID' && item.badge > 0) {
    showHelperTwinkle.value = true;
    setTimeout(() => (showHelperTwinkle.value = false), 3000);
  }
}

function clickGroupItem(item: any) {
  const store = systemDesignStore;
  if (!store) return;
  store.changeTab('1');
  store.selectGroupChat({ id: item.id, type: 'group', name: item.groupname || item.name });
  store.clickChat({
    cid: Date.now(),
    id: item.id,
    fromid: item.id,
    type: 'group',
    name: item.groupname || item.name,
    avatar: item.avatar
  });
}

function clickUser(user: any) {
  const store = systemDesignStore;
  store.selectContactsUser(user);
  store.selectMessage({ id: user.id, type: 'friend' });
  store.changeTab('1');
  store.clickChat({
    cid: Date.now(),
    id: user.id,
    fromid: user.id,
    type: 'friend',
    name: user.name,
    avatar: user.photo,
    dept: user.dept,
    position: user.position,
    company: user.company,
    userState: user.status !== 'offline'
  });
  // 获取该联系人的聊天记录（对齐j前端 leftSider.vue）
  store.getUserChatlog({ id: user.id });
}

function changeTab(key: string) {
  systemDesignStore.changeTab(key);
}

// ========== 收藏操作 ==========

function toggleFav(user: any) {
  const obj: { adduserids?: string[]; deluserids?: string[] } = {};
  if (user.isfav) obj.deluserids = [user.id];
  else obj.adduserids = [user.id];
  fetchSetUserFavcate(obj).then((res: any) => {
    if (isOk(res)) {
      user.isfav = !user.isfav;
      message.success(user.isfav ? '收藏成功' : '取消收藏成功');
      systemDesignStore.getDeptUserDataAction();
    }
  });
}

// ========== 部门懒加载 ==========

function loadDeptUsers(dept: any) {
  if (dept.users) return;
  fetchUserSelectorList({ name: dept.id, pageSize: 9999 }).then((res: any) => {
    if (isOk(res)) {
      dept.users = extractList(res);
    }
  });
}

// ========== 群名编辑（对齐j前端 userInfo2.vue） ==========

function editGroupName() {
  editable.value = true;
  groupNameInput.value = messageContent.value.name || '';
  nextTick(() => groupNameRef.value?.focus());
}

function handleGroupNameChange(e: Event) {
  groupNameInput.value = (e.target as HTMLInputElement).value;
}

function saveGroupName() {
  const store = systemDesignStore;
  if (!store) return;
  const newName = groupNameInput.value.trim();
  if (!newName) {
    message.error('群聊名称不能为空');
    editable.value = false;
    return;
  }
  const msgItem = messageList.value.find((m: any) => m.id === selectMsgIndex.value);
  if (msgItem) msgItem.name = newName;
  // 20260807-迁移到 V2：/admin/mmLayIMData/updateLayimGroup → PUT /fe/im/group/update
  // 参数修复：V2 用 query 传 groupId/groupName/groupAvatar（非 body 的 name）。
  request({
    url: '/fe/im/group/update',
    method: 'put',
    params: { groupId: String(selectMsgIndex.value), groupName: newName }
  }).then((res: any) => {
    if (isOk(res)) systemDesignStore.getGroupChatList();
  });
  editable.value = false;
}

function beforeAvatarUpload(file: File): boolean {
  const isImg = file.type === 'image/jpeg' || file.type === 'image/png';
  if (!isImg) {
    message.error('只能上传 JPG/PNG 图片');
    return false;
  }
  const isLt250K = file.size / 1024 / 1024 < 0.25;
  if (!isLt250K) {
    message.error('图片不能超过 250KB');
    return false;
  }
  return true;
}

function handleAvatarChange(info: any) {
  const file = info.file;
  if (file.status === 'done' && isOk(file.response)) {
    const avatar = file.response.data?.relativeUrl;
    const msgItem = messageList.value.find((m: any) => m.id === selectMsgIndex.value);
    if (msgItem) msgItem.avatar = avatar;
    // 20260807-迁移到 V2：/admin/mmLayIMData/updateLayimGroup → PUT /fe/im/group/update
    // 参数修复：V2 用 groupAvatar（非 avatar）作为 query 字段。
    request({
      url: '/fe/im/group/update',
      method: 'put',
      params: { groupId: String(selectMsgIndex.value), groupAvatar: avatar }
    }).then((res: any) => {
      if (isOk(res)) systemDesignStore.getGroupChatList();
    });
  }
}

// ========== 创建群聊 ==========

function createGroup() {
  createGroupVisible.value = true;
  createGroupRef.value?.init();
}

// ========== 聊天记录 ==========
function handleShowHistory() {
  const msg = messageList.value.find((m: any) => m.id === selectMsgIndex.value);
  if (msg) {
    historySessionInfo.value = {
      name: msg.name || '',
      id: msg.fromid || msg.id || '',
      type: selectMsgType.value || 'friend'
    };
    historyModalVisible.value = true;
  }
}

// ========== @成员功能 - 20250515-陈伟华-新增 ==========

/** 处理 @成员 */
function handleMentionMember(memberName: string) {
  if (sendBoxRef.value && sendBoxRef.value.insertMention) {
    sendBoxRef.value.insertMention(`@${memberName} `);
  }
}

/** 群成员右键菜单选项 */
function getMemberMenuOptions(member: any) {
  const userId = localStorage.getItem('USER_ID') || '';
  const myMember = groupUserList.value.find((m: any) => m.id === userId);
  const myPosition = myMember?.permissions || '3'; // 1-群主 2-管理员 3-成员

  const options: any[] = [];

  // @成员功能（所有人可见）
  options.push({
    label: `@${member.username || member.userName || member.name}`,
    key: 'mention'
  });

  // 设为群主（仅群主可见，且不能对自己操作）
  if (myPosition === '1' && member.id !== userId && member.permissions !== '1') {
    options.push({
      label: '设为群主',
      key: 'set-owner'
    });
  }

  // 设为/取消管理员（仅群主可见，且不能对自己操作）
  if (myPosition === '1' && member.id !== userId) {
    options.push({
      label: member.permissions === '2' ? '撤销管理员' : '设为管理员',
      key: 'set-admin'
    });
  }

  // 禁言/解除禁言（管理员及以上可见，不能对群主和管理员操作）
  if (
    (myPosition === '1' || myPosition === '2') &&
    member.id !== userId &&
    member.permissions !== '1' &&
    member.permissions !== '2'
  ) {
    options.push({
      label: member.isEstoppel === '1' ? '解除禁言' : '禁言',
      key: 'mute'
    });
  }

  // 移出群聊（管理员及以上可见，不能对群主和管理员操作）
  if (
    (myPosition === '1' || myPosition === '2') &&
    member.id !== userId &&
    member.permissions !== '1' &&
    member.permissions !== '2'
  ) {
    options.push({
      label: '移出群聊',
      key: 'remove'
    });
  }

  return options;
}

/** 处理群成员菜单操作 */
function handleMemberMenuSelect(key: string, member: any) {
  switch (key) {
    case 'mention':
      handleMentionMember(member.username || member.userName || member.name);
      break;
    case 'set-owner':
      handleSetGroupRole(member.id, '1');
      break;
    case 'set-admin':
      handleSetGroupRole(member.id, member.permissions === '2' ? '3' : '2');
      break;
    case 'mute':
      handleMuteGroupUser(member.id, member.isEstoppel === '1');
      break;
    case 'remove':
      handleRemoveGroupUser(member.id);
      break;
  }
}

/** 设置群成员角色 */
async function handleSetGroupRole(userId: string, position: string) {
  const positionName = position === '1' ? '群主' : position === '2' ? '管理员' : '成员';
  const confirmText =
    position === '1' ? '确定要转让群主吗？' : position === '2' ? '确定要设为管理员吗？' : '确定要撤销管理员吗？';

  if (!confirm(confirmText)) return;

  try {
    // 20260807-迁移到 V2：/admin/mmLayIMData/setGroupRole(GET) → POST /fe/im/group/role
    // 参数修复：V2 用 body 传 {groupId,userIds,position}，旧接口字段名 posttion 拼错，这里用正确 position。
    const res = await request({
      url: '/fe/im/group/role',
      method: 'post',
      data: {
        userIds: userId,
        groupId: selectMsgIndex.value,
        position
      }
    });

    if (isOk(res)) {
      message.success('设置成功');
      systemDesignStore.initGroup(selectMsgIndex.value);
    } else {
      message.error(res?.msg || res?.message || '设置失败');
    }
  } catch (err: any) {
    message.error(err?.message || '设置失败');
  }
}

/** 禁言/解除禁言群成员 */
async function handleMuteGroupUser(userId: string, isUnmute: boolean) {
  const confirmText = isUnmute ? '确定要解除禁言吗？' : '确定要禁言该成员吗？';

  if (!confirm(confirmText)) return;

  try {
    // 20260807-迁移到 V2：/admin/mmLayIMData/updateGroupUserIsEstoppel → POST /fe/im/group/mute
    // 参数修复：V2 用 {groupId,userId,isEstoppel}（isEstoppel 为 '0'/'1' 字符串）。
    const res = await request({
      url: '/fe/im/group/mute',
      method: 'post',
      data: {
        groupId: selectMsgIndex.value,
        userId,
        isEstoppel: isUnmute ? '0' : '1'
      }
    });

    if (isOk(res)) {
      message.success(isUnmute ? '已解除禁言' : '已禁言');
      systemDesignStore.initGroup(selectMsgIndex.value);
    } else {
      message.error(res?.msg || res?.message || '操作失败');
    }
  } catch (err: any) {
    message.error(err?.message || '操作失败');
  }
}

/** 移出群成员 */
async function handleRemoveGroupUser(userId: string) {
  if (!confirm('确定要移出该成员吗？')) return;

  try {
    // 20260807-迁移到 V2：/admin/mmLayIMData/deleteGroupUser(GET) → POST /fe/im/group/removeMember
    // 参数修复：V2 字段名 targetUserId（非 userId），且改为 body。
    const res = await request({
      url: '/fe/im/group/removeMember',
      method: 'post',
      data: {
        groupId: selectMsgIndex.value,
        targetUserId: userId
      }
    });

    if (isOk(res)) {
      message.success('移出成功');
      systemDesignStore.initGroup(selectMsgIndex.value);
    } else {
      message.error(res?.msg || res?.message || '移出失败');
    }
  } catch (err: any) {
    message.error(err?.message || '移出失败');
  }
}

// ========== 右键菜单 ==========

function openMenu(e: MouseEvent, item: any) {
  e.preventDefault();
  const store = systemDesignStore;
  if (!store) return;
  const hasUnread = Boolean(item.badge);
  const isNotDisturb = Boolean(item.notDisturb);
  const isTop = Boolean(item.top);
  const idx = filteredSessionList.value.findIndex((s: any) => s.fromid === item.fromid || s.id === item.id);

  const menuEl = document.createElement('div');
  menuEl.className = 'im-context-menu';
  menuEl.style.cssText = `position:fixed;left:${e.clientX}px;top:${e.clientY}px;background:rgb(var(--container-bg-color));border-radius:8px;box-shadow:0 4px 12px rgba(0,0,0,0.15);z-index:9999;min-width:150px;padding:4px 0;`;

  const menuItems = [
    { label: hasUnread ? '标记已读' : '标记未读', onClick: () => store.markSessionRead(item.fromid || item.id) },
    {
      label: isNotDisturb ? '取消免打扰' : '消息免打扰',
      onClick: () =>
        request({
          url: '/fe/im/session/notDisturb',
          method: 'post',
          params: { toUserId: item.fromid || item.id, notDisturb: isNotDisturb ? '0' : '1' }
        }).then(() => {
          item.notDisturb = !isNotDisturb;
        })
    },
    {
      label: isTop ? '取消置顶' : '置顶聊天',
      onClick: () => store.setMessageIsTop({ id: item.id || item.fromid, isTop: !isTop })
    },
    {
      label: '移除聊天',
      onClick: () => {
        store.deleteMessage(item.fromid || item.id);
        request({ url: '/fe/im/session/delete', method: 'delete', params: { toUserId: item.fromid || item.id } });
      }
    }
  ];

  menuItems.forEach(mi => {
    const itemEl = document.createElement('div');
    itemEl.textContent = mi.label;
    itemEl.style.cssText = 'padding:8px 16px;cursor:pointer;font-size:13px;';
    itemEl.onmouseenter = () => (itemEl.style.background = '#f5f5f5');
    itemEl.onmouseleave = () => (itemEl.style.background = '');
    itemEl.onclick = () => {
      mi.onClick();
      document.body.removeChild(menuEl);
    };
    menuEl.appendChild(itemEl);
  });

  document.querySelectorAll('.im-context-menu').forEach(m => document.body.removeChild(m));
  document.body.appendChild(menuEl);
  const closeMenu = (ev: MouseEvent) => {
    if (!menuEl.contains(ev.target as Node)) {
      document.body.removeChild(menuEl);
      document.removeEventListener('click', closeMenu);
    }
  };
  setTimeout(() => document.addEventListener('click', closeMenu), 0);
}

// ========== 头像加载失败 ==========

function onAvatarError(e: Event) {
  (e.target as HTMLImageElement).src = '/image/touxiang.jpg';
}

// ========== 应用图标点击跳转 (对齐j前端 im.vue) ==========
async function getAppDetails(id: string) {
  try {
    const res = await request({ url: '/bazaar/app/findOne', method: 'get', params: { id } });
    if (isOk(res)) {
      const data = res;
      if (data?.webUrl) window.open(data.webUrl, '_blank');
    }
  } catch (e) {
    /* ignore */
  }
}

// ========== 关闭 ==========

function onCancel() {
  emit('close');
}

// ========== 生命周期 ==========

onMounted(async () => {
  // 监听 WebSocket 连接状态变化，同步到 systemDesignStore（解决 SessionList/ContactsList 显示"消息收取中"的问题）
  const handleConnectionChange = (connected: boolean) => {
    systemDesignStore.setWebsockState(connected);
  };
  addConnectionListener(handleConnectionChange);

  // 使用 Pinia store 加载数据
  await Promise.all([
    systemDesignStore.getMessageList(),
    systemDesignStore.getGroupChatList(),
    systemDesignStore.getDeptUserDataAction(),
    systemDesignStore.getImAppList()
  ]);
  // 连接 WebSocket
  connect();
  // WebSocket 状态跟随 store
  const timer = setInterval(() => {
    websockState.value = systemDesignStore.websockState !== false;
  }, 3000);
  nextTick(() => {
    const el = document.querySelector('.im-container') as HTMLElement;
    if (el) contentHeight.value = el.offsetHeight - 69;
  });
  onUnmounted(() => {
    removeConnectionListener(handleConnectionChange);
    clearInterval(timer);
    disconnect();
  });
});

// 监听消息列表，加载完成后自动选中第一个会话
watch(
  messageList,
  list => {
    if (list.length > 0 && !selectMsgIndex.value) {
      const first = list[0];
      systemDesignStore.selectMessage({ id: first.id || first.fromid, type: first.type });
    }
  },
  { immediate: true }
);

// ========== 暴露方法 ==========

async function loadData() {
  await Promise.all([
    systemDesignStore.getMessageList(),
    systemDesignStore.getGroupChatList(),
    systemDesignStore.getDeptUserDataAction(),
    systemDesignStore.getImAppList()
  ]);
}

defineExpose({ init: createGroup, loadData });
</script>

<template>
  <div class="im">
    <!-- ========== 顶部标题栏 (对齐j前端 im.vue header) ========== -->
    <div class="im-header">
      <!-- 左侧: 搜索框 + 应用图标 -->
      <div class="left-content">
        <!-- leftCornerLeftCorner == 1: 左侧应用图标 -->
        <template v-if="isShowAppFalg && leftCornerLeftCorner === 1">
          <div
            v-for="item in leftCustomList"
            :key="item.id"
            class="left-custom-icon"
            role="button"
            tabindex="0"
            @click="changLeftCustom(item)"
            @keydown.enter.prevent="$event.currentTarget?.click()"
            @keydown.space.prevent="$event.currentTarget?.click()"
          >
            <NImage :src="resolveImStaticUrl(item.photo)" :width="24" :height="24" />
          </div>
        </template>
        <NInput
          v-model:value="searchValue"
          placeholder="搜索"
          clearable
          size="small"
          style="width: 180px; margin-right: 8px"
          @input="handleSearchInput"
          @keyup.enter="handleSearchInput"
          @focus="handleSearch"
          @blur="onBlur"
        >
          <template #prefix>
            <i class="i-carbon-search" style="color: #b2b2b2" />
          </template>
        </NInput>
        <!-- leftCornerLeftCorner == 2: 右侧应用图标 -->
        <template v-if="isShowAppFalg && leftCornerLeftCorner === 2">
          <div
            v-for="item in leftCustomList"
            :key="item.id"
            class="left-custom-icon"
            role="button"
            tabindex="0"
            @click="changLeftCustom(item)"
            @keydown.enter.prevent="$event.currentTarget?.click()"
            @keydown.space.prevent="$event.currentTarget?.click()"
          >
            <NImage :src="resolveImStaticUrl(item.photo)" :width="24" :height="24" />
          </div>
        </template>
        <!-- 加号菜单 -->
        <NDropdown
          trigger="click"
          :options="[
            { label: '发起群聊', key: 'group' },
            { label: '加好友/群', key: 'friend' }
          ]"
          @select="
            (key: string) => {
              if (key === 'group') createGroup();
              else message.info('功能开发中');
            }
          "
        >
          <i
            class="i-carbon-add-filled"
            style="font-size: 18px; color: var(--text-3); cursor: pointer; position: relative; top: 1px"
          />
        </NDropdown>
      </div>

      <!-- 中间: 用户头像 + 名称 -->
      <div class="center-content">
        <div v-if="selectMsgIndex" class="flex items-center gap-3">
          <!-- 小助理默认头像 -->
          <NAvatar
            v-if="isHelperSession(selectMsgIndex)"
            :size="36"
            src="/image/xiaozhulitouxiang_nan.svg"
            round
            :class="{ 'helper-twinkle': showHelperTwinkle }"
          />
          <!-- 群聊/私聊头像 -->
          <NAvatar v-else :size="36" :src="getAvatarUrl(messageContent.avatar)" round @error="onAvatarError" />
          <div>
            <!-- 群聊：可编辑名称 -->
            <div v-if="selectMsgType === 'group'">
              <div v-if="editable">
                <input
                  ref="groupNameRef"
                  v-model="groupNameInput"
                  class="editable-im-input"
                  @change="handleGroupNameChange"
                  @press-enter="saveGroupName"
                  @blur="saveGroupName"
                />
              </div>
              <div
                v-else
                class="user-name"
                role="button"
                tabindex="0"
                @click="editGroupName"
                @keydown.enter.prevent="$event.currentTarget?.click()"
                @keydown.space.prevent="$event.currentTarget?.click()"
              >
                {{ messageContent.name || ' ' }}
                <i class="i-carbon-edit" style="font-size: 12px; margin-left: 4px; color: var(--text-3)" />
              </div>
            </div>
            <!-- 私聊名称 -->
            <div v-else class="user-name">{{ messageContent.name }}</div>
            <!-- 部门/职位/公司/来源 -->
            <div
              v-if="
                messageContent.dept || messageContent.position || messageContent.company || messageContent.originMarking
              "
              class="user-dept"
            >
              <span v-if="messageContent.position">{{ messageContent.position }}</span>
              <span v-if="messageContent.dept">{{ messageContent.dept }}</span>
              <span v-if="messageContent.company">{{ messageContent.company }}</span>
              <span v-if="messageContent.originMarking">来源：{{ messageContent.originMarking }}</span>
            </div>
          </div>
        </div>
        <div v-else class="user-name" style="color: #999">请选择会话</div>
      </div>

      <!-- 右侧: 群应用列表 + 关闭按钮 -->
      <div class="right-content">
        <template v-for="item in imAppList" :key="item.id">
          <template v-if="item.content === 'top'">
            <NBadge v-for="i in item.appList" :key="i.id" :value="i.num" :max="99">
              <NAvatar
                :size="25"
                :src="resolveImStaticUrl(i.webIcon)"
                round
                style="cursor: pointer"
                @error="onAvatarError"
              />
            </NBadge>
          </template>
        </template>
        <div
          v-if="closable"
          class="close-icon"
          role="button"
          tabindex="0"
          @click="onCancel"
          @keydown.enter.prevent="$event.currentTarget?.click()"
          @keydown.space.prevent="$event.currentTarget?.click()"
        >
          <i
            class="i-carbon-close-filled"
            style="font-size: 25px; color: var(--text-3); cursor: pointer; position: relative; top: 1px"
          />
        </div>
      </div>
    </div>

    <!-- WebSocket 未连接提示 -->
    <NAlert v-if="!isWebSocketEnabled" type="warning" :bordered="false" style="margin: 0; border-radius: 0" closable>
      IM WebSocket 已关闭，聊天功能暂不可用
    </NAlert>

    <!-- ========== 内容区域 (对齐j前端 im-container) ========== -->
    <div class="im-container">
      <!-- ========== 左侧边栏 290px (对齐j前端 leftSider) ========== -->
      <NLayoutSider
        :width="290"
        :collapsed-width="0"
        :native-scrollbar="false"
        bordered
        content-style="padding: 0; overflow: hidden;"
        style="border-right: 1px solid var(--line-color); background: rgb(var(--container-bg-color))"
      >
        <NTabs v-model:value="tabValue" type="line" animated :style="{ height: '100%' }" @update:value="changeTab">
          <!-- 消息 Tab -->
          <NTabPane name="1" :tab="'消息(' + (messageList.length > 99 ? '99+' : messageList.length) + ')'">
            <NScrollbar :style="{ height: `calc(100vh - 160px)` }">
              <div
                v-for="(item, index) in filteredSessionList"
                :key="index"
                class="session-item"
                :class="{ 'im-select-bg': item.top, 'is-selected': selectMsgIndex === (item.fromid || item.id) }"
                role="button"
                tabindex="0"
                @click="clickMsg(item.fromid || item.id, item)"
                @keydown.enter.prevent="$event.currentTarget?.click()"
                @keydown.space.prevent="$event.currentTarget?.click()"
                @contextmenu.prevent="(e: MouseEvent) => openMenu(e, item)"
              >
                <div class="msg-content flex gap-3">
                  <!-- 头像 + 在线状态 (好友悬浮卡片) -->
                  <div style="position: relative; flex-shrink: 0">
                    <NTooltip v-if="item.type === 'friend' && item.id !== '99999ID'" trigger="hover" placement="right">
                      <template #trigger>
                        <NBadge :value="item.badge" :max="99">
                          <NAvatar :size="40" :src="getAvatarUrl(item.avatar)" @error="onAvatarError" />
                        </NBadge>
                      </template>
                      <div class="session-popover">
                        <div class="popover-name">{{ item.name }}</div>
                        <div v-if="item.position" class="popover-info">{{ item.position }}</div>
                        <div v-if="item.dept" class="popover-info">{{ item.dept }}</div>
                      </div>
                    </NTooltip>
                    <template v-else>
                      <NBadge :value="item.badge" :max="99">
                        <NAvatar :size="40" :src="getAvatarUrl(item.avatar)" @error="onAvatarError" />
                      </NBadge>
                    </template>
                    <span v-if="item.userState" class="isCnOnline" />
                  </div>
                  <!-- 会话信息 -->
                  <div class="w-0 flex-1">
                    <div class="relative flex items-center justify-between gap-2">
                      <div class="msg-name">{{ item.name }}</div>
                      <div v-if="item.message?.length" class="msg-time">
                        {{ formatTime(item.message[item.message.length - 1].date) }}
                      </div>
                      <div v-if="item.top" class="is-top absolute">顶</div>
                    </div>
                    <div v-if="item.message?.length" class="flex items-center justify-between gap-2">
                      <div class="msg-massge" v-html="getLastMessage(item)" />
                      <div v-if="item.notDisturb">
                        <i class="i-carbon-misuse" style="font-size: 12px; color: var(--text-3)" />
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </NScrollbar>
          </NTabPane>

          <!-- 群聊 Tab -->
          <NTabPane name="2" :tab="'群聊(' + (groupChatList.length > 99 ? '99+' : groupChatList.length) + ')'">
            <NScrollbar :style="{ height: `calc(100vh - 160px)` }">
              <div
                v-for="(item, index) in filteredGroupList"
                :key="index"
                class="session-item"
                :class="{ 'im-select-bg': item.top, 'is-selected': selectMsgIndex === item.id }"
                role="button"
                tabindex="0"
                @click="clickGroupItem(item)"
                @keydown.enter.prevent="$event.currentTarget?.click()"
                @keydown.space.prevent="$event.currentTarget?.click()"
              >
                <div class="msg-content flex gap-3">
                  <NAvatar :size="40" :src="getAvatarUrl(item.avatar)" @error="onAvatarError" />
                  <div class="w-0 flex-1">
                    <div class="msg-name">{{ item.groupname || item.name }}</div>
                  </div>
                </div>
              </div>
            </NScrollbar>
          </NTabPane>

          <!-- 联系人 Tab -->
          <NTabPane name="3" tab="联系人">
            <NScrollbar :style="{ height: `calc(100vh - 160px)` }">
              <!-- 搜索结果 -->
              <div v-if="searchValue.trim() && searchUserList.length > 0" class="contact-section">
                <div
                  v-for="user in searchUserList"
                  :key="user.id"
                  class="contact-item"
                  role="button"
                  tabindex="0"
                  @click="clickUser(user)"
                  @keydown.enter.prevent="$event.currentTarget?.click()"
                  @keydown.space.prevent="$event.currentTarget?.click()"
                >
                  <div class="flex flex-1 items-center" style="gap: 6px">
                    <NAvatar :size="28" :src="getAvatarUrl(user.photo)" @error="onAvatarError" />
                    <div class="flex-1" :style="{ color: user.status == 'online' ? '#67C23A' : '' }">
                      {{ user.name }}
                    </div>
                  </div>
                  <i
                    class="fav-icon-star i-carbon-star"
                    :style="[
                      { display: 'inline-block', width: '14px', height: '14px' },
                      user.isfav ? { color: '#ff685e' } : {}
                    ]"
                    @click.stop="toggleFav(user)"
                  />
                </div>
              </div>

              <!-- 收藏联系人 -->
              <div v-if="favData.length > 0" class="contact-section">
                <div class="section-header">我的收藏 ({{ favData.length }})</div>
                <div
                  v-for="user in favData"
                  :key="user.id"
                  class="contact-item"
                  role="button"
                  tabindex="0"
                  @click="clickUser(user)"
                  @keydown.enter.prevent="$event.currentTarget?.click()"
                  @keydown.space.prevent="$event.currentTarget?.click()"
                >
                  <div style="position: relative; flex-shrink: 0">
                    <NAvatar :size="28" :src="getAvatarUrl(user.photo)" @error="onAvatarError" />
                    <span v-if="isOnline(user.id)" class="isCnOnline" />
                  </div>
                  <div class="flex-1" :style="{ color: isOnline(user.id) ? '#67C23A' : '' }">{{ user.name }}</div>
                  <i
                    class="fav-icon-star i-carbon-star-filled"
                    style="color: #ff685e; display: inline-block; width: 14px; height: 14px"
                    @click.stop="toggleFav(user)"
                  />
                </div>
              </div>

              <!-- 最近联系人 -->
              <div v-if="oftenData.length > 0" class="contact-section">
                <div class="section-header">最近联系 ({{ oftenData.length }})</div>
                <div
                  v-for="user in oftenData"
                  :key="user.id"
                  class="contact-item"
                  role="button"
                  tabindex="0"
                  @click="clickUser(user)"
                  @keydown.enter.prevent="$event.currentTarget?.click()"
                  @keydown.space.prevent="$event.currentTarget?.click()"
                >
                  <div style="position: relative; flex-shrink: 0">
                    <NAvatar :size="28" :src="getAvatarUrl(user.photo)" @error="onAvatarError" />
                    <span v-if="isOnline(user.id)" class="isCnOnline" />
                  </div>
                  <div class="flex-1" :style="{ color: isOnline(user.id) ? '#67C23A' : '' }">{{ user.name }}</div>
                  <i
                    class="fav-icon-star i-carbon-star"
                    :style="[
                      { display: 'inline-block', width: '14px', height: '14px' },
                      user.isfav ? { color: '#ff685e' } : {}
                    ]"
                    @click.stop="toggleFav(user)"
                  />
                </div>
              </div>

              <!-- 部门树 -->
              <div v-for="dept in deptData" :key="dept.id" class="dept-section">
                <div
                  class="dept-header"
                  role="button"
                  tabindex="0"
                  @click="loadDeptUsers(dept)"
                  @keydown.enter.prevent="$event.currentTarget?.click()"
                  @keydown.space.prevent="$event.currentTarget?.click()"
                >
                  <i class="dept-arrow i-carbon-chevron-right" :class="{ expanded: !!dept.users }" />
                  {{ dept.name }} ({{ dept.num || 0 }})
                </div>
                <div v-if="dept.users" class="dept-users">
                  <div
                    v-for="user in dept.users"
                    :key="user.id"
                    class="contact-item"
                    role="button"
                    tabindex="0"
                    @click="clickUser(user)"
                    @keydown.enter.prevent="$event.currentTarget?.click()"
                    @keydown.space.prevent="$event.currentTarget?.click()"
                  >
                    <div style="position: relative; flex-shrink: 0">
                      <NAvatar :size="28" :src="getAvatarUrl(user.photo)" @error="onAvatarError" />
                      <span v-if="isOnline(user.id)" class="isCnOnline" />
                    </div>
                    <div class="flex-1" :style="{ color: isOnline(user.id) ? '#67C23A' : '' }">{{ user.name }}</div>
                    <i
                      class="fav-icon-star i-carbon-star"
                      :style="[
                        { display: 'inline-block', width: '14px', height: '14px' },
                        user.isfav ? { color: '#ff685e' } : {}
                      ]"
                      @click.stop="toggleFav(user)"
                    />
                  </div>
                </div>
              </div>
            </NScrollbar>
          </NTabPane>
        </NTabs>
      </NLayoutSider>

      <!-- ========== 中间聊天区域 (对齐j前端 content.vue) ========== -->
      <div
        style="
          flex: 1;
          overflow: hidden;
          display: flex;
          flex-direction: column;
          background: rgb(var(--container-bg-color));
          border-left: 1px solid var(--line-color);
          border-right: 1px solid var(--line-color);
        "
      >
        <MessageArea
          v-if="selectMsgIndex"
          :session-id="selectMsgIndex"
          :session-type="selectMsgType"
          :session-name="messageContent.name"
          style="flex: 1; overflow: hidden; min-height: 0"
        />
        <!-- 空状态 -->
        <div v-else class="chat-empty">
          <NImage src="/image/im-chat.png" :width="200" />
          <p style="color: #999; margin-top: 16px">选择一个会话开始聊天</p>
        </div>
        <!-- 发送框 -->
        <SendBox
          v-if="selectMsgIndex"
          ref="sendBoxRef"
          :session-id="selectMsgIndex"
          :session-type="selectMsgType"
          style="flex-shrink: 0"
          @show-history="handleShowHistory"
        />
      </div>

      <!-- ========== 右侧边栏 290px (对齐j前端 rightSider.vue / userInfo2.vue) ========== -->
      <NLayoutSider
        :width="290"
        :collapsed-width="0"
        :native-scrollbar="false"
        bordered
        content-style="padding: 0; overflow: auto;"
        style="background: rgb(var(--container-bg-color))"
      >
        <!-- 群聊时: 群公告 + 群应用 + 群成员 -->
        <template v-if="selectMsgType === 'group'">
          <!-- 群公告 -->
          <div class="right-section">
            <div class="section-title">群公告</div>
            <div v-if="groupInfo?.articleList?.length" class="article-list">
              <div
                v-for="notice in (groupInfo.articleList || []).slice(0, 5)"
                :key="notice.infoId"
                class="article-item"
              >
                <i class="i-carbon-document" />
                <span class="article-name">{{ notice.articleTitle }}</span>
                <span class="article-date">{{ notice.createDate?.substring(5, 10) }}</span>
              </div>
            </div>
            <div v-else class="empty-tip">暂无公告</div>
          </div>
          <!-- 群应用 -->
          <div v-if="groupInfo?.appList?.length" class="right-section">
            <div class="section-title">群应用</div>
            <div class="app-grid">
              <div v-for="app in groupInfo.appList" :key="app.id" class="app-item">
                <NBadge :value="app.num">
                  <NImage :src="resolveImStaticUrl(app.webIcon)" :width="42" :height="42" />
                </NBadge>
                <div class="app-name">{{ app.appName || app.name }}</div>
              </div>
            </div>
          </div>
          <!-- 群成员 -->
          <div class="right-section">
            <div class="section-title">
              <span>群成员 · {{ groupUserList.length }}</span>
              <span v-if="isLeader" class="fr">
                <i class="i-carbon-add" style="cursor: pointer" @click="() => {}" />
              </span>
            </div>
            <!-- 20250515-陈伟华-修改：添加右键菜单支持 @成员等功能 -->
            <div v-for="member in groupUserList" :key="member.id" class="member-item">
              <NDropdown
                trigger="contextmenu"
                :options="getMemberMenuOptions(member)"
                style="width: 100%"
                @select="(key: string) => handleMemberMenuSelect(key, member)"
              >
                <div style="display: flex; align-items: center; gap: 8px; width: 100%; cursor: pointer">
                  <div style="position: relative; flex-shrink: 0">
                    <NAvatar
                      :size="24"
                      :src="getAvatarUrl(member.avatar || member.userAvatar)"
                      @error="onAvatarError"
                    />
                    <span v-if="member.userState || isOnline(member.id)" class="isCnOnline-sm" />
                  </div>
                  <span class="member-name">{{ member.username || member.userName || member.name }}</span>
                  <NTag v-if="member.permissions == 1" type="info" size="small">群主</NTag>
                  <NTag v-if="member.permissions == 2" type="warning" size="small">管理</NTag>
                  <NTag v-if="member.isEstoppel == 1" type="error" size="small">已禁言</NTag>
                </div>
              </NDropdown>
            </div>
          </div>
        </template>

        <!-- 私聊时: 用户信息 -->
        <template v-else-if="selectMsgType === 'friend' && selectMsgIndex && !isHelperSession(selectMsgIndex)">
          <!-- 用户头像 + 名称 -->
          <div class="right-user-info">
            <NAvatar :size="64" :src="getAvatarUrl(messageContent.avatar)" @error="onAvatarError" />
            <div class="right-user-name">{{ messageContent.name }}</div>
          </div>
          <!-- 联系方式 -->
          <div class="right-section">
            <div class="section-title">联系方式</div>
            <div class="info-item">
              <span class="info-label">电话</span>
              <span class="info-value">{{ messageContent.info?.phone || '-' }}</span>
            </div>
            <div class="info-item">
              <span class="info-label">手机</span>
              <span class="info-value">{{ messageContent.info?.mobile || '-' }}</span>
            </div>
            <div class="info-item">
              <span class="info-label">邮箱</span>
              <span class="info-value">{{ messageContent.info?.email || '-' }}</span>
            </div>
          </div>
          <!-- 职位信息 -->
          <div class="right-section">
            <div class="section-title">职位信息</div>
            <div class="info-item">
              <span class="info-label">部门</span>
              <span class="info-value">{{ messageContent.info?.officeName || messageContent.dept || '-' }}</span>
            </div>
            <div class="info-item">
              <span class="info-label">职位</span>
              <span class="info-value">
                {{ messageContent.info?.position?.name || messageContent.position || '-' }}
              </span>
            </div>
          </div>
          <!-- 右侧独立应用区 (对齐j前端 rightSider.vue) -->
          <RightAppPanel :app-list="imAppList" />
        </template>

        <!-- 默认空状态 -->
        <div v-else class="right-empty">
          <i class="i-carbon-user-avatar" style="font-size: 48px; opacity: 0.2" />
          <p style="color: #999; font-size: 13px">选择一个会话查看详情</p>
        </div>
      </NLayoutSider>
    </div>

    <!-- 创建群聊弹窗 -->
    <CreateGroupDialog ref="createGroupRef" v-model:visible="createGroupVisible" />

    <!-- 聊天记录弹窗 -->
    <HistoryMessage
      v-model:visible="historyModalVisible"
      :session-name="historySessionInfo.name"
      :session-id="historySessionInfo.id"
      :session-type="historySessionInfo.type as 'friend' | 'group'"
    />
  </div>
</template>

<style scoped>
.im {
  background: rgb(var(--container-bg-color));
  height: 100%;
  overflow: hidden;
  border-radius: 10px;
  display: flex;
  flex-direction: column;
}

.im-header {
  display: flex;
  align-items: center;
  height: 69px;
  padding: 12px 0;
  border-bottom: 1px solid var(--line-color);
  flex-shrink: 0;
}

.left-content {
  width: 290px;
  padding: 0 16px;
  display: flex;
  align-items: center;
  gap: 8px;
}

/* 搜索框样式对齐j前端 */
.left-content :deep(.n-input) {
  background: var(--hover-bg-color) !important;
  border-radius: 10px;
}

.left-content :deep(.n-input__input-el) {
  background: transparent !important;
}

.left-custom-icon {
  cursor: pointer;
  padding: 4px;
  border-radius: 4px;
  transition: background-color 0.2s;
}

.left-custom-icon:hover {
  background: var(--hover-bg-color);
}

.center-content {
  flex: 1;
  padding-left: 16px;
  display: flex;
  align-items: center;
  overflow: hidden;
}

.right-content {
  width: 290px;
  padding: 0 16px;
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 8px;
}

.user-name {
  font-size: 15px;
  color: var(--text-1);
  font-weight: 500;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  max-width: 200px;
  cursor: pointer;
}

.user-dept {
  font-size: 12px;
  color: var(--text-3);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  max-width: 200px;
}

.close-icon {
  color: var(--text-3);
  cursor: pointer;
}

.im-container {
  display: flex;
  height: 100%;
  overflow: hidden;
}

/* 会话列表项 - 对齐j前端 leftSider */
.session-item {
  padding: 12px 16px;
  cursor: pointer;
  border-bottom: 1px solid var(--line-color);
  transition: background-color 0.15s;
}

.session-popover {
  padding: 4px 0;
}

/* 会话列表头像样式对齐j前端 */
.session-item :deep(.n-avatar) {
  border: solid 2px #fff;
  box-shadow: 0 0 6px 1px #ddd;
}

/* Tab 样式对齐j前端 */
:deep(.n-tabs-nav) {
  padding: 0 16px;
}

:deep(.n-tab) {
  margin-right: 15px !important;
  font-size: 14px;
}

:deep(.n-tabs-tab) {
  margin: 0 !important;
  padding: 8px 0;
}

:deep(.n-tabs-nav-scroll-content) {
  padding: 0;
}

.popover-name {
  font-size: 14px;
  font-weight: 600;
  color: var(--text-1);
  margin-bottom: 4px;
}

.popover-info {
  font-size: 12px;
  color: var(--text-3);
}

.session-item:hover {
  background: var(--fill-2);
}

.im-select-bg {
  background: rgb(var(--container-bg-color));
}

.is-selected {
  background: var(--fill-2);
}

.msg-content {
  overflow: hidden;
}

.msg-name {
  font-size: 14px;
  color: var(--text-1);
  font-weight: 500;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  flex: 1;
}

.msg-time {
  font-size: 12px;
  color: var(--text-3);
  flex-shrink: 0;
}

.msg-massge {
  font-size: 12px;
  color: #aaa9a9;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  flex: 1;
}

.is-top {
  font-size: 10px;
  color: #fff;
  background: #ff5c24;
  padding: 1px 4px;
  border-radius: 2px;
  transform: rotate(45deg);
  position: absolute;
  right: -6px;
  top: -6px;
}

.isCnOnline {
  position: absolute;
  bottom: 13px;
  left: 36px;
  width: 10px;
  height: 10px;
  background: #00d33c;
  border-radius: 50%;
  border: 2px solid #fff;
}

.isCnOnline-sm {
  position: absolute;
  bottom: 0;
  right: 0;
  width: 8px;
  height: 8px;
  background: #00d33c;
  border-radius: 50%;
  border: 1px solid #fff;
}

/* 小助理头像闪烁动画 */
.helper-twinkle {
  animation: twinkle 0.6s ease-in-out infinite;
}

@keyframes twinkle {
  0%,
  100% {
    opacity: 1;
    transform: scale(1);
  }
  50% {
    opacity: 0.5;
    transform: scale(1.05);
  }
}

/* 联系人 */
.contact-section {
  padding: 8px 0;
}

.section-header {
  font-size: 12px;
  color: var(--text-2);
  padding: 6px 16px;
  font-weight: 500;
}

.contact-item {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 16px;
  cursor: pointer;
  transition: background-color 0.15s;
}

.contact-item:hover {
  background: var(--hover-bg-color);
}

.fav-icon-star {
  color: var(--text-4);
  cursor: pointer;
  flex-shrink: 0;
  width: 14px;
  height: 14px;
  display: inline-block;
}

/* 部门树 */
.dept-section {
  border-top: 1px solid var(--line-color);
}

.dept-header {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 16px;
  font-size: 13px;
  color: var(--text-2);
  cursor: pointer;
  background: var(--hover-bg-color);
}

.dept-arrow {
  transition: transform 0.2s;
  font-size: 12px;
}

.dept-arrow.expanded {
  transform: rotate(90deg);
}

.dept-users {
  padding-left: 8px;
}

/* 聊天空状态 */
.chat-empty {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  background: var(--hover-bg-color);
}

/* 右侧栏 */
.right-section {
  padding: 12px 16px;
  border-bottom: 1px solid var(--line-color);
}

.right-section .section-title {
  font-size: 13px;
  font-weight: 600;
  color: var(--text-1);
  margin-bottom: 10px;
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.fr {
  float: right;
}

.article-list {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.article-item {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 6px 8px;
  background: var(--hover-bg-color);
  border-radius: 6px;
  cursor: pointer;
  font-size: 13px;
  color: #1890ff;
}

.article-item:hover {
  background: #e6f7ff;
}

.article-name {
  flex: 1;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.article-date {
  font-size: 11px;
  color: var(--text-3);
  flex-shrink: 0;
}

.app-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 12px;
  text-align: center;
}

.app-item {
  cursor: pointer;
  padding: 4px;
}

.app-name {
  font-size: 12px;
  color: var(--text-2);
  margin-top: 4px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.app-card-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.app-card-item {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 8px;
  border-radius: 6px;
  cursor: pointer;
  transition: background-color 0.2s;
}

.app-card-item:hover {
  background: var(--hover-bg-color);
}

.app-card-info {
  flex: 1;
  min-width: 0;
}

.app-card-name {
  font-size: 13px;
  color: var(--text-1);
  font-weight: 500;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.app-card-desc {
  font-size: 11px;
  color: var(--text-3);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  margin-top: 2px;
}

.member-item {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 0;
  border-bottom: 1px solid var(--line-color);
}

.member-name {
  flex: 1;
  font-size: 13px;
  color: var(--text-1);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

/* 右侧用户信息 */
.right-user-info {
  text-align: center;
  padding: 24px 16px 16px;
  border-bottom: 1px solid var(--line-color);
}

.right-user-name {
  font-size: 16px;
  font-weight: 600;
  color: var(--text-1);
  margin-top: 12px;
}

.info-item {
  display: flex;
  align-items: flex-start;
  gap: 12px;
  margin-bottom: 10px;
}

.info-label {
  font-size: 13px;
  color: var(--text-3);
  flex-shrink: 0;
  width: 50px;
}

.info-value {
  font-size: 13px;
  color: var(--text-1);
  flex: 1;
  word-break: break-all;
}

.right-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  height: 200px;
  gap: 8px;
}

.empty-tip {
  font-size: 12px;
  color: var(--text-3);
  text-align: center;
  padding: 8px;
}

/* 可编辑群名输入框 */
.editable-im-input {
  border: 1px solid #1890ff;
  border-radius: 4px;
  padding: 2px 8px;
  font-size: 15px;
  outline: none;
  min-width: 100px;
}
</style>
