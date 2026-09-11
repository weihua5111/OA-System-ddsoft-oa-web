<script setup lang="ts">
/**
 * @deprecated 20260911 浮窗 IM 对话框已下线。
 * 完整 IM UI 统一为 /wecom；布局仅保留 ImFloatButton → router.push('/wecom')。
 * 本文件暂保留便于对照/回滚，请勿再挂载。后续版本删除。
 *
 * FlowEngine IM 弹框组件（历史：对齐 j 前端中央弹框）
 * @author chenweihua
 */
import { computed, onMounted, onUnmounted, ref, watch } from 'vue';
import { provide } from 'vue';
import { NButton, NImage, NModal, NScrollbar, NTag, useMessage } from 'naive-ui';
import { getIMUserInfo } from '@/service/api/im-api';
import { useSystemDesignStore } from '@/store/modules/systemDesign';
import { getDefaultAvatarBySex } from '@/utils/avatar';
import {
  addConnectionListener,
  connect,
  disconnect,
  reconnect,
  removeConnectionListener
} from '../composables/useImWebSocket';
import { resolveImAvatarUrl } from '../utils/media-url';
import SessionList from './SessionList.vue';
import MessageArea from './MessageArea.vue';
import SendBox from './SendBox.vue';
import GroupPanel from './GroupPanel.vue';
import GroupDialog from './GroupDialog.vue';
import AddGroupMemberDialog from './AddGroupMemberDialog.vue';
import ForwardDialog from './ForwardDialog.vue';
import HistoryMessage from './HistoryMessage.vue';
import SearchDialog from './SearchDialog.vue';

// Provide 重连函数给子组件

interface Props {
  show: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  show: false
});

const emit = defineEmits<{
  (e: 'update:show', value: boolean): void;
}>();

const systemDesignStore = useSystemDesignStore();
const message = useMessage();

// 当前会话信息
const currentSessionId = computed(() => systemDesignStore.selectMsgIndex || null);
const currentSessionType = computed(() => systemDesignStore.selectMsgType || 'friend');
const currentSession = computed(() => {
  if (!currentSessionId.value) return null;
  return (
    systemDesignStore.messageList.find((s: any) => {
      const sid = s.sessionId || s.msgSessionId || s.chatSessionId || s.id;
      return String(sid) === String(currentSessionId.value) || String(s.id) === String(currentSessionId.value);
    }) || null
  );
});

const currentFriendUserId = computed(() => {
  if (currentSessionType.value !== 'friend') return '';
  const session = currentSession.value;
  const candidateIds = [
    session?.toUserId,
    session?.targetUserId,
    session?.fromid,
    session?.fromId,
    session?.userId,
    session?.userid,
    session?.uid,
    currentSessionId.value
  ];

  for (const id of candidateIds) {
    if (id !== undefined && id !== null && id !== '') {
      return String(id);
    }
  }

  return '';
});

const currentMappedProfile = computed(() => {
  return systemDesignStore.getImUserProfileById(currentFriendUserId.value);
});

function normalizeDisplayName(name: any): string {
  const text = pickFirstNonEmpty(name);
  if (!text) return '';
  return text.replace(/^用户(\d{10,})$/, '').trim();
}

function isGenericUserName(name: string): boolean {
  return /^用户\d+$/.test((name || '').trim());
}

function pickFirstNonEmpty(...values: any[]): string {
  for (const value of values) {
    if (value !== null && value !== undefined) {
      const text = String(value).trim();
      if (text) return text;
    }
  }
  return '';
}

const currentSessionDisplayName = computed(() => {
  const mappedName = normalizeDisplayName(currentMappedProfile.value?.realName || currentMappedProfile.value?.nickName);

  if (mappedName) return mappedName;

  const detailCandidates = [
    userDetail.value?.realName,
    userDetail.value?.nickName,
    userDetail.value?.userName,
    userDetail.value?.name
  ];

  for (const item of detailCandidates) {
    const text = pickFirstNonEmpty(item);
    if (!text || isGenericUserName(text)) continue;
    return text;
  }

  const sessionName = pickFirstNonEmpty(currentSession.value?.name);
  if (sessionName && !isGenericUserName(sessionName)) return sessionName;

  return (
    mappedName || sessionName || pickFirstNonEmpty(currentFriendUserId.value, currentSessionId.value) || '未知用户'
  );
});

const userDetailItems = computed(() => {
  const profile = currentMappedProfile.value || {};
  const detail = userDetail.value || {};

  const roleName = Array.isArray(detail?.roles)
    ? detail.roles
        .map((r: any) => r?.roleName || r?.name || '')
        .filter(Boolean)
        .join('、')
    : pickFirstNonEmpty(detail?.roleName, profile?.roleName, detail?.postName, profile?.postName);

  const jobName = pickFirstNonEmpty(
    detail?.positionName,
    profile?.positionName,
    detail?.postName,
    profile?.postName,
    detail?.job,
    currentSession.value?.position
  );

  const deptName = pickFirstNonEmpty(detail?.deptName, profile?.deptName, currentSession.value?.dept);

  const phone = pickFirstNonEmpty(
    detail?.phonenumber,
    detail?.phoneNumber,
    detail?.mobile,
    profile?.phonenumber,
    profile?.phoneNumber,
    profile?.mobile
  );

  const items = [
    { label: '姓名', value: currentSessionDisplayName.value },
    { label: '职业', value: jobName },
    { label: '角色', value: roleName },
    { label: '部门', value: deptName },
    { label: '手机', value: phone }
  ];

  return items.filter(item => item.value);
});

const currentSessionAvatar = computed(() => {
  const mappedAvatar = currentMappedProfile.value?.avatar || '';
  if (mappedAvatar) return mappedAvatar;

  const avatar = currentSession.value?.avatar || userDetail.value?.avatar || '';
  if (!avatar) return '';
  return resolveImAvatarUrl(avatar);
});

const currentSessionDefaultAvatar = computed(() => {
  const source = {
    sex: currentMappedProfile.value?.sex ?? userDetail.value?.sex ?? currentSession.value?.sex,
    gender: userDetail.value?.gender ?? currentSession.value?.gender,
    userSex: userDetail.value?.userSex ?? currentSession.value?.userSex,
    toUserSex: currentSession.value?.toUserSex,
    fromSex: currentSession.value?.fromSex,
    fromUserSex: currentSession.value?.fromUserSex
  };
  return getDefaultAvatarBySex(source);
});

// 群聊信息
const currentGroupInfo = computed(() => {
  if (currentSessionType.value !== 'group' || !currentSessionId.value) return null;
  return systemDesignStore.groupChatList.find((g: any) => g.id === currentSessionId.value) || null;
});

// ========== 群管理相关状态 ==========

/** 是否显示编辑群设置弹窗 */
const showEditGroup = ref(false);

/** 是否显示添加成员弹窗 */
const showAddMember = ref(false);

/** 转发弹窗 ref */
const forwardDialogRef = ref<InstanceType<typeof ForwardDialog> | null>(null);

/** 是否显示转发弹窗 */
const showForward = ref(false);

/** 待转发的消息列表 */
const forwardMessages = ref<any[]>([]);

/** 转发模式 */
const forwardMode = ref<'single' | 'merge'>('single');

// ========== 群管理方法 ==========

/** 编辑群设置成功回调 */
function handleEditGroupSuccess(data: any) {
  // 更新群聊名称
  if (currentSession.value && data.groupName) {
    currentSession.value.name = data.groupName;
  }
  systemDesignStore.getGroupChatList();
}

/** 添加成员成功回调 */
function handleAddMemberSuccess() {
  // 刷新群信息
  systemDesignStore.getGroupChatList();
}

// 发送框 ref
const sendBoxRef = ref<InstanceType<typeof SendBox> | null>(null);

// 聊天记录弹窗
const showHistoryModal = ref(false);
const historySessionInfo = ref<{ name: string; id: string; type: string }>({
  name: '',
  id: '',
  type: 'friend'
});

// 搜索弹窗
const showSearchModal = ref(false);

// 用户详情数据
const userDetail = ref<any>(null);
const userDetailLoading = ref(false);

const IM_DEBUG = import.meta.env.DEV && localStorage.getItem('imDebug') === '1';

function imLog(...args: any[]) {
  if (IM_DEBUG) console.log(...args);
}

function imError(...args: any[]) {
  if (IM_DEBUG) console.error(...args);
}

/** 获取用户详情 */
async function fetchUserDetail(userId: string) {
  if (!userId) return;
  userDetailLoading.value = true;
  userDetail.value = null;
  try {
    const res = await getIMUserInfo(userId);
    imLog('[ImDialog] 用户详情返回:', res);
    if (res?.code === 0 || res?.code === '0' || res?.code === 200 || res?.code === '200' || res?.code == null) {
      userDetail.value = res.data || res;
      imLog('[ImDialog] userDetail 设置为:', userDetail.value);
    } else {
      userDetail.value = null;
    }
  } catch (e) {
    imError('获取用户详情失败', e);
    userDetail.value = null;
  } finally {
    userDetailLoading.value = false;
  }
}

// 监听当前会话变化，获取用户详情
watch(
  () => [currentSessionId.value, currentSessionType.value, currentFriendUserId.value],
  ([newId, sessionType, friendUserId]) => {
    imLog('[ImDialog] 会话变化:', newId, '类型:', sessionType, 'friendUserId:', friendUserId);
    if (newId && sessionType === 'friend' && !isHelperSession(newId) && friendUserId) {
      fetchUserDetail(friendUserId);
    } else {
      userDetail.value = null;
    }
  },
  { immediate: true }
);

function handleClose() {
  emit('update:show', false);
}

// 判断是否是小助理会话
function isHelperSession(id: string | null): boolean {
  return id === '99999ID';
}

// 处理发送消息
const isSendingMessage = ref(false);

async function handleSend(content: string, contentType: string, file?: File, replyInfo?: any) {
  if (!currentSessionId.value) {
    window.$message?.warning('请先选择会话');
    return;
  }
  if (isSendingMessage.value) {
    window.$message?.warning('消息发送中，请稍候...');
    return;
  }
  isSendingMessage.value = true;
  try {
    await systemDesignStore.sendMessageAction({
      content,
      contentType,
      file,
      replyInfo
    });
  } catch (e: any) {
    imError('发送消息失败', e);
    window.$message?.error(e?.message || '发送失败');
  } finally {
    setTimeout(() => {
      isSendingMessage.value = false;
    }, 400);
  }
}

// 显示历史消息
function handleShowHistory() {
  if (!currentSession.value) return;
  // 使用正确的会话ID（优先使用 sessionId，然后是 toUserId）
  const sessionId =
    currentSession.value.sessionId ||
    currentSession.value.msgSessionId ||
    currentSession.value.chatSessionId ||
    currentSession.value.toUserId ||
    currentSession.value.id ||
    currentSession.value.fromid ||
    '';

  historySessionInfo.value = {
    name: currentSessionDisplayName.value || currentSession.value.name || '',
    id: sessionId,
    type: currentSessionType.value || 'friend'
  };
  showHistoryModal.value = true;
}

// 取消回复
function handleCancelReply() {
  // 取消回复消息的处理
}

// 回复消息
function handleReply(message: any) {
  sendBoxRef.value?.setReplyMessage?.(message);
}

// 撤回消息
async function handleRecall(message: any) {
  const msgId = message.msgId || message.cid;
  if (!msgId) {
    window.$message?.warning('消息ID不存在');
    return;
  }
  try {
    await systemDesignStore.recallMessageAction(msgId);
    window.$message?.success('消息已撤回');
  } catch (e: any) {
    imError('撤回消息失败', e);
    window.$message?.error(e?.message || '撤回失败');
  }
}

// 转发消息
function handleForward(payload: any) {
  const mode = payload?.mode === 'merge' ? 'merge' : 'single';
  const messages = Array.isArray(payload) ? payload : Array.isArray(payload?.messages) ? payload.messages : [payload];

  forwardMode.value = mode;
  forwardMessages.value = messages.filter(Boolean).map((item: any) => ({
    ...item
  }));

  if (forwardMessages.value.length === 0) {
    window.$message?.warning('没有可转发的消息');
    return;
  }
  showForward.value = true;
}

// 组件挂载时加载数据
const handleConnectionChange = (connected: boolean) => {
  systemDesignStore.setWebsockState(connected);
};

/** 手动重连 */
async function handleReconnect() {
  imLog('[ImDialog] 手动触发重连');
  await reconnect();
}
provide('reconnect', handleReconnect);

onMounted(async () => {
  addConnectionListener(handleConnectionChange);

  // 先获取后端持久化配置
  await systemDesignStore.fetchPersistConfig();

  // 获取持久化调试信息
  systemDesignStore.fetchPersistDebugInfo();

  // 20260822-性能优化-登录后请求削峰：
  // 原实现在组件挂载时立即并发 5 个重型 action（会话列表/群列表/联系人树/
  // 1 万条用户画像映射/应用列表），而本组件随主布局无条件挂载，导致登录瞬间
  // 十几个请求爆发、首屏明显卡顿。现拆分如下：
  //  1) 会话列表仍在挂载时加载（未读角标依赖），但跳过聊天历史预热
  //     （预热会扇出 1~6 个并发请求，推迟到下方重型数据阶段）；
  //     注意：base-layout initRealtimeServices 里的 window.$store.dispatch
  //     实际是死代码（$store 从未被赋值），会话列表只由这里加载。
  //  2) 群列表、联系人树、用户画像映射、应用列表只在对话框打开后才真正使用，
  //     推迟到浏览器空闲时加载（3 秒兜底），首次打开对话框时未加载完则立即加载。
  systemDesignStore.getMessageList({ preloadHistory: false });
  scheduleImHeavyData();

  // 连接 WebSocket
  connect();
});

// ==================== 20260822-性能优化：IM 重型数据延迟加载 ====================
/** 是否已加载完成 */
let imHeavyLoaded = false;
/** 进行中的加载 Promise（防止并发重复加载） */
let imHeavyLoading: Promise<void> | null = null;
/** 是否已安排过空闲加载 */
let imHeavyScheduled = false;

/** 加载对话框专属的重型数据（幂等，失败可重试） */
function loadImHeavyData(): Promise<void> {
  if (imHeavyLoaded) return Promise.resolve();
  if (!imHeavyLoading) {
    imHeavyLoading = Promise.all([
      systemDesignStore.getGroupChatList(),
      systemDesignStore.getDeptUserDataAction(),
      systemDesignStore.fetchImUserProfileMapAction(),
      systemDesignStore.getImAppList(),
      // 20260822-性能优化：聊天历史预热从挂载阶段移到这里。
      // 内部有保护：本地已有聊天记录缓存时自动跳过，不会重复请求
      systemDesignStore.preloadRecentSessionHistory()
    ])
      .then(() => {
        imHeavyLoaded = true;
      })
      .catch(e => {
        // 失败清空标记，允许下次打开对话框时重试
        imHeavyLoading = null;
        console.warn('[ImDialog] IM 重型数据延迟加载失败:', e);
      });
  }
  return imHeavyLoading;
}

/** 浏览器空闲时加载重型数据（无 requestIdleCallback 则 3 秒兜底） */
function scheduleImHeavyData() {
  if (imHeavyScheduled) return;
  imHeavyScheduled = true;
  const win = window as unknown as {
    requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => void;
  };
  if (typeof win.requestIdleCallback === 'function') {
    win.requestIdleCallback(
      () => {
        loadImHeavyData();
      },
      { timeout: 3000 }
    );
  } else {
    setTimeout(() => {
      loadImHeavyData();
    }, 3000);
  }
}

// 兜底：用户在空闲加载完成前就打开了对话框 → 立即开始加载，
// 对话框内各面板读取 store 数据，数据到位后自动渲染
watch(
  () => props.show,
  visible => {
    if (visible) {
      loadImHeavyData();
    }
  }
);

// 组件卸载时清理
onUnmounted(() => {
  removeConnectionListener(handleConnectionChange);
  disconnect();
});
</script>

<template>
  <NModal
    :show="show"
    class="im-dialog-modal"
    :style="{ width: '1240px', maxWidth: '90vw' }"
    :mask-closable="false"
    :close-on-esc="false"
    transform-origin="center"
    @update:show="handleClose"
  >
    <div class="im-dialog-root">
      <!-- 内容区：使用 div 布局（避免 NLayoutSider 必须嵌套在 NLayout 的问题） -->
      <div class="im-dialog-body">
        <div
          class="im-dialog-close"
          role="button"
          tabindex="0"
          @click="handleClose"
          @keydown.enter.prevent="$event.currentTarget?.click()"
          @keydown.space.prevent="$event.currentTarget?.click()"
        >
          <i class="i-carbon-close cursor-pointer text-base" />
        </div>
        <!-- 左侧会话列表 290px -->
        <div class="im-dialog-left">
          <NScrollbar>
            <SessionList />
          </NScrollbar>
        </div>

        <!-- 中间消息区域 flex-1 -->
        <div class="im-dialog-center">
          <MessageArea
            v-if="currentSessionId"
            :session-id="currentSessionId"
            :session-type="currentSessionType"
            style="flex: 1; overflow: hidden; min-height: 0"
            @reply="handleReply"
            @recall="handleRecall"
            @forward="handleForward"
          />
          <div v-else class="im-dialog-empty">
            <div style="text-align: center; padding: 40px">
              <i class="i-carbon-chat" style="font-size: 64px; color: #e5e5e5" />
              <p style="color: #999; margin-top: 16px">选择一个会话开始聊天</p>
            </div>
          </div>

          <!-- 发送框 -->
          <SendBox
            v-if="currentSessionId"
            ref="sendBoxRef"
            :session-id="currentSessionId"
            :session-type="currentSessionType"
            :sending="isSendingMessage"
            style="flex-shrink: 0"
            @send="handleSend"
            @show-history="handleShowHistory"
            @cancel-reply="handleCancelReply"
          />
        </div>

        <!-- 右侧信息栏 290px -->
        <div class="im-dialog-right">
          <!-- 私聊时显示用户信息 -->
          <div
            v-if="currentSessionType === 'friend' && currentSession && !isHelperSession(currentSession.id)"
            class="right-user-info"
          >
            <div class="user-detail-header">
              <div class="right-avatar">
                <img :src="currentSessionAvatar || currentSessionDefaultAvatar" class="right-avatar-img" alt="" />
              </div>
              <div class="user-name">{{ currentSessionDisplayName }}</div>
              <div class="user-position">{{ userDetail?.positionName || currentSession.position || '' }}</div>
              <div class="user-dept">{{ userDetail?.deptName || currentSession.dept || '' }}</div>
            </div>
            <div v-if="userDetailItems.length" class="user-detail-info">
              <div v-for="item in userDetailItems" :key="item.label" class="info-item kv">
                <span class="k">{{ item.label }}</span>
                <span class="v">{{ item.value }}</span>
              </div>
            </div>
            <div v-else-if="userDetailLoading" class="user-detail-loading">
              <span style="color: #999; font-size: 12px">加载中...</span>
            </div>
            <div v-else class="user-detail-loading">
              <span style="color: #999; font-size: 12px">暂无详情</span>
            </div>
          </div>
          <!-- 群聊时显示群信息面板 -->
          <GroupPanel
            v-else-if="currentSessionType === 'group' && currentSessionId"
            :session-id="currentSessionId"
            :group-name="currentGroupInfo?.groupname || currentGroupInfo?.name || currentSession?.name || ''"
            :group-avatar="currentGroupInfo?.avatar || ''"
            @open-add-member="showAddMember = true"
            @open-edit-group="showEditGroup = true"
            @group-updated="systemDesignStore.getGroupChatList()"
          />
          <!-- 默认空状态 -->
          <div v-else class="right-empty">
            <div style="text-align: center; padding: 20px">
              <i class="i-carbon-bot" style="font-size: 48px; color: #e5e5e5" />
              <p style="color: #999; font-size: 13px; margin-top: 12px">选择一个会话查看详情</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  </NModal>

  <!-- 编辑群设置弹窗 -->
  <GroupDialog
    v-model:visible="showEditGroup"
    mode="edit"
    :group-id="currentSessionId || ''"
    :group-name="currentGroupInfo?.groupname || currentGroupInfo?.name || ''"
    @success="handleEditGroupSuccess"
  />

  <!-- 添加群成员弹窗 -->
  <AddGroupMemberDialog
    v-model:visible="showAddMember"
    :group-id="currentSessionId || ''"
    :existing-member-ids="[]"
    @success="handleAddMemberSuccess"
  />

  <!-- 转发消息弹窗 -->
  <ForwardDialog
    ref="forwardDialogRef"
    v-model:visible="showForward"
    :messages="forwardMessages"
    :mode="forwardMode"
    :from-name="currentSessionDisplayName"
    :session-name="currentSessionDisplayName"
  />

  <!-- 聊天记录弹窗 -->
  <HistoryMessage
    v-model:visible="showHistoryModal"
    :session-name="historySessionInfo.name"
    :session-id="historySessionInfo.id"
    :session-type="historySessionInfo.type as 'friend' | 'group'"
  />

  <!-- 搜索消息弹窗 -->
  <SearchDialog v-model:visible="showSearchModal" :initial-search-type="currentSessionId ? 'session' : 'all'" />
</template>

<style scoped>
.im-dialog-modal {
  border-radius: 10px !important;
  overflow: hidden;
}

.im-dialog-modal :deep(.n-modal) {
  border-radius: 10px;
  overflow: hidden;
}

.im-dialog-root {
  width: 100%;
  height: 800px;
  max-height: 90vh;
  background: rgb(var(--container-bg-color));
  border-radius: 10px;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  position: relative;
}

.im-dialog-close {
  position: absolute;
  top: 12px;
  right: 12px;
  z-index: 10;
  color: var(--text-3);
  display: flex;
  align-items: center;
  justify-content: center;
}

.im-dialog-close:hover {
  color: var(--text-1);
}

.im-dialog-body {
  flex: 1;
  min-height: 0;
  display: flex;
  overflow: hidden;
}

/* 左侧会话列表 */
.im-dialog-left {
  width: 232px;
  min-width: 232px;
  border-right: 1px solid var(--line-color);
  background: rgb(var(--container-bg-color));
  overflow: hidden;
}

/* 中间消息区域 */
.im-dialog-center {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  background: rgb(var(--container-bg-color));
  overflow: hidden;
  padding-top: 15px;
}

.im-dialog-empty {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--text-3);
  font-size: 14px;
}

/* 右侧栏 */
.im-dialog-right {
  width: 220px;
  min-width: 220px;
  border-left: 1px solid var(--line-color);
  background: rgb(var(--container-bg-color));
  overflow: hidden;
}

/* 右侧栏样式 */
.right-user-info {
  padding: 16px;
  display: flex;
  flex-direction: column;
  height: 100%;
}

.right-avatar {
  width: 64px;
  height: 64px;
  border-radius: 6px;
  background-color: transparent;
  display: flex;
  align-items: center;
  justify-content: center;
  margin: 0 auto;
  overflow: hidden;
}

.right-avatar-img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  border-radius: 6px;
}

.right-avatar-text {
  font-size: 24px;
  color: #fff;
  font-weight: 600;
}

/* 用户详情头部 */
.user-detail-header {
  text-align: center;
  padding: 20px 16px;
  border-bottom: 1px solid var(--line-color);
}

.user-name {
  margin-top: 12px;
  font-size: 16px;
  font-weight: 600;
  color: var(--text-1);
}

.user-position {
  font-size: 12px;
  color: var(--text-2);
  margin-top: 4px;
}

.user-dept {
  font-size: 12px;
  color: var(--text-3);
  margin-top: 2px;
}

/* 用户详细信息 */
.user-detail-info {
  padding: 12px 16px;
  flex: 1;
  overflow-y: auto;
}

.user-detail-loading {
  padding: 12px 16px;
  text-align: center;
}

.info-item {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 0;
  font-size: 13px;
  color: var(--text-2);
  border-bottom: 1px solid var(--line-color);
}

.info-item.kv {
  align-items: flex-start;
  justify-content: space-between;
  gap: 10px;
}

.info-item.kv .k {
  color: var(--text-3);
  min-width: 44px;
  flex-shrink: 0;
  text-align: left;
}

.info-item.kv .v {
  color: var(--text-1);
  flex: 1;
  text-align: right;
  word-break: break-all;
}

.info-item i {
  font-size: 14px;
  color: var(--text-3);
  width: 16px;
  flex-shrink: 0;
}

.user-actions {
  margin-top: auto;
  padding: 16px;
  display: flex;
  flex-direction: column;
  gap: 8px;
  border-top: 1px solid var(--line-color);
  transform: scaleX(-1);
}

.right-group-info {
  padding: 16px;
}

.right-section {
  padding: 12px 0;
  border-bottom: 1px solid var(--line-color);
}

.section-title {
  font-size: 13px;
  font-weight: 600;
  color: var(--text-1);
  margin-bottom: 10px;
}

.empty-tip {
  font-size: 12px;
  color: var(--text-3);
  text-align: center;
  padding: 8px;
}

.right-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  height: 200px;
  gap: 8px;
}
</style>
