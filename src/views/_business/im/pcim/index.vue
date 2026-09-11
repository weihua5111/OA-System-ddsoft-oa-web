<script setup lang="ts">
/**
 * FlowEngine IM PC 全屏页面
 * 完整的 PC IM 页面，包含会话、消息、群聊、联系人、智能助手等所有功能
 * 与j前端 pcim.vue 100% 对齐
 * @author chenweihua
 */
import { computed, onMounted, onUnmounted, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import { NButton, NImage, NLayout, NLayoutContent, NLayoutSider, NModal, NScrollbar, NTabPane, NTabs } from 'naive-ui';
import { useImStore } from '../im/store/im';
import SessionList from '../im/components/SessionList.vue';
import MessageArea from '../im/components/MessageArea.vue';
import SendBox from '../im/components/SendBox.vue';
import HistoryMessage from '../im/components/HistoryMessage.vue';
import ForwardDialog from '../im/components/ForwardDialog.vue';
import CreateGroupDialog from '../im/components/CreateGroupDialog.vue';
import GroupPanel from '../im/components/GroupPanel.vue';
import AddGroupMemberDialog from '../im/components/AddGroupMemberDialog.vue';
import OrgCollapse from '../im/components/OrgCollapse.vue';
import SmartAssistant from '../im/components/SmartAssistant.vue';
import {
  connect as connectWS,
  disconnect as disconnectWS,
  requestNotificationPermission
} from '../im/composables/useImWebSocket';
import type { Message, MessageContentType } from '../im/types/im';
import { resolveImAvatarUrl, resolveImStaticUrl } from '../im/utils/media-url';

// ========== Router ==========
const router = useRouter();

// ========== Store ==========
const imStore = useImStore();

// ========== Refs ==========
const sendBoxRef = ref<InstanceType<typeof SendBox> | null>(null);

// ========== Tab 状态 ==========
const currentTab = ref('1');

// ========== 会话相关 ==========

/** 当前会话 */
const currentSession = computed(() => imStore.currentSession);

/** 当前会话ID */
const currentSessionId = computed(() => imStore.currentSessionId);

/** 当前会话类型 */
const currentSessionType = computed(() => imStore.currentSessionType);

/** 是否显示群聊面板 */
const showGroupPanel = ref(false);

/** 会话标题 */
const sessionTitle = computed(() => {
  if (!currentSession.value) return 'FlowEngine IM';
  const session = currentSession.value;
  return session.name || session.toUserName || '会话';
});

/** 群聊列表 */
const groupList = computed(() => imStore.filteredGroupList);

/** 联系人数据 */
const contactData = computed(() => imStore.contactData);

// ========== 弹窗状态 ==========

/** 会话操作菜单 */
const showSessionMenu = ref(false);
const sessionMenuTarget = ref<string | null>(null);

/** 聊天记录弹窗 */
const showHistoryMessage = ref(false);

/** 转发弹窗 */
const showForwardDialog = ref(false);
const forwardMessages = ref<Message[]>([]);

/** 创建群聊弹窗 */
const showCreateGroupDialog = ref(false);

/** 添加群成员弹窗 */
const showAddGroupMember = ref(false);

/** 群聊信息（用于 GroupPanel） */
const groupInfo = ref({
  groupId: '',
  groupName: '',
  groupAvatar: ''
});

// ========== Store 获取（兼容旧系统 Vuex） ==========

/** 从 Vuex 获取会话列表 */
function getStore() {
  return (window as any).$store;
}

/** 从 Vuex 获取会话 */
function getVuexSession() {
  const store = getStore();
  if (!store) return null;
  const sessionId = store?.state?.systemDesign?.selectMsgIndex;
  if (!sessionId) return null;
  const list = store?.state?.systemDesign?.messageList || [];
  return list.find((s: any) => s.id === sessionId) || null;
}

/** 从 Vuex 获取会话名称 */
const vuexSessionTitle = computed(() => {
  const session = getVuexSession();
  if (!session) return 'FlowEngine IM';
  return session.name || session.toUserName || '会话';
});

// ========== 生命周期 ==========

onMounted(async () => {
  // 初始化 IM
  await imStore.initIM();

  // 连接 WebSocket
  connectWS();

  // 请求通知权限
  requestNotificationPermission();

  // 如果有 Vuex 代理，也同步获取数据
  const store = getStore();
  if (store) {
    // 加载会话列表
    store.dispatch?.('systemDesign/getMsgList');
    // 加载群聊列表
    store.dispatch?.('systemDesign/getGroupChatList');
  }
});

onUnmounted(() => {
  // 断开 WebSocket
  disconnectWS();
});

// ========== Tab 切换 ==========

function handleTabChange(tab: string) {
  currentTab.value = tab;
  imStore.changeTab(tab);
}

// ========== 会话操作 ==========

/** 选择会话 */
function handleSelectSession(session: any) {
  imStore.selectSession(session);
  // 切换会话时关闭群聊面板
  showGroupPanel.value = false;
}

/** 打开会话操作菜单 */
function openSessionMenu(sessionId: string, event?: MouseEvent) {
  if (event) {
    event.stopPropagation();
  }
  sessionMenuTarget.value = sessionId;
  showSessionMenu.value = true;
}

/** 打开群聊信息面板 */
function openGroupPanel() {
  if (currentSessionType.value === 'group') {
    showGroupPanel.value = true;
    // 获取群信息
    const session = imStore.sessionList.find(s => s.id === currentSessionId.value);
    if (session) {
      groupInfo.value = {
        groupId: session.id,
        groupName: session.name || '',
        groupAvatar: session.avatar || ''
      };
    }
  }
}

/** 打开添加群成员 */
function openAddGroupMember() {
  showAddGroupMember.value = true;
}

/** 添加群成员成功回调 */
function handleAddMemberSuccess(memberIds: string[]) {
  showAddGroupMember.value = false;
  // 刷新群信息
  showGroupPanel.value = false;
}

/** 置顶会话 */
async function handlePinSession() {
  if (!sessionMenuTarget.value) return;
  const session = imStore.sessionList.find(s => s.id === sessionMenuTarget.value);
  if (session) {
    await imStore.togglePinSession(session.id, session.isTop);
  }
  showSessionMenu.value = false;
}

/** 设置免打扰 */
async function handleNotDisturb() {
  if (!sessionMenuTarget.value) return;
  const session = imStore.sessionList.find(s => s.id === sessionMenuTarget.value);
  if (session) {
    await imStore.toggleNotDisturb(session.id, session.notDisturb);
  }
  showSessionMenu.value = false;
}

/** 删除会话 */
async function handleDeleteSession() {
  if (!sessionMenuTarget.value) return;
  await imStore.deleteSession(sessionMenuTarget.value);
  showSessionMenu.value = false;
}

// ========== 发送消息 ==========

/** 发送消息 */
async function handleSend(content: string, contentType: MessageContentType, file?: File) {
  const store = getStore();

  if (!imStore.currentSessionId && store) {
    // 使用 Vuex 发送（兼容旧系统）
    const sessionId = store?.state?.systemDesign?.selectMsgIndex;
    if (!sessionId) {
      window.$message?.warning('请先选择会话');
      return;
    }

    const currentSessionObj = store?.state?.systemDesign?.messageList?.find((s: any) => s.id === sessionId);
    const sessionType = store?.state?.systemDesign?.selectMsgType;

    // 调用 store action 发送
    store.commit('systemDesign/sendMessage', {
      contentType,
      createTime: Date.now(),
      type: sessionType,
      readstate: '1',
      data: {
        mine: {
          avatar: localStorage.getItem('USER_PHOTO') || '',
          content,
          id: localStorage.getItem('USER_ID') || '',
          ming: 'true',
          username: localStorage.getItem('USER_NAME') || '',
          cid: `temp_${Date.now()}`
        },
        to: {
          avatar: currentSessionObj?.avatar || '',
          id: sessionId,
          name: currentSessionObj?.name || '',
          ming: 'false',
          type: sessionType
        }
      }
    });
    return;
  }

  if (!imStore.currentSessionId) {
    window.$message?.warning('请先选择会话');
    return;
  }

  await imStore.sendMessage({
    content,
    contentType,
    type: imStore.currentSessionType,
    toUserId: imStore.currentSessionId,
    file
  });
}

/** 回复消息 */
function handleReply(message: Message) {
  sendBoxRef.value?.setReplyMessage(message);
}

/** 取消回复 */
function handleCancelReply() {
  sendBoxRef.value?.cancelReply();
}

// ========== 消息操作 ==========

/** 撤回消息 */
async function handleRecall(message: Message) {
  try {
    const msgId = message.msgId || message.cid;
    if (!msgId) return;

    // 20260807-迁移到 V2：/api/mmLayIMData/withdrawData(DELETE) → POST /api/fe/im/message/withdraw {msgId}
    // 20260808-修复：后端 controller 用 @RequestParam（query/form），不是 @RequestBody。
    // 原代码用 JSON body 会导致 500 - Required request parameter 'msgId' is not present。
    // 改为 URL query 提交 msgId。
    const res = await fetch(`/api/fe/im/message/withdraw?msgId=${encodeURIComponent(msgId)}`, {
      method: 'POST'
    });
    if (res.ok || res.status === 200) {
      window.$message?.success('已撤回');
      // 从消息列表移除
      const store = getStore();
      if (store) {
        store.commit('systemDesign/withdrawMessage', msgId);
      }
    } else {
      window.$message?.error('撤回失败');
    }
  } catch {
    window.$message?.error('撤回失败');
  }
}

/** 转发消息 */
function handleForward(message: Message) {
  forwardMessages.value = [message];
  showForwardDialog.value = true;
}

/** 下载文件（统一附件：/im/... 走静态映射，禁止再拼 /api） */
function handleDownload(message: Message) {
  const url = resolveImStaticUrl(message.fileUrl || message.content);
  if (!url) {
    window.$message?.warning('文件地址不存在');
    return;
  }
  const link = document.createElement('a');
  link.href = url;
  link.download = message.fileName || 'file';
  link.click();
}

/** 预览图片 */
function handlePreview(url: string) {
  // 使用 NImage 组件内置预览
}

// ========== 聊天记录 ==========

/** 打开聊天记录 */
function openHistoryMessage() {
  showHistoryMessage.value = true;
}

/** 转发成功回调 */
function handleForwardSuccess() {
  showForwardDialog.value = false;
  forwardMessages.value = [];
}

// ========== 创建群聊 ==========

/** 打开创建群聊弹窗 */
function openCreateGroupDialog() {
  showCreateGroupDialog.value = true;
}

/** 创建群聊成功 */
function handleCreateGroupSuccess(group: any) {
  showCreateGroupDialog.value = false;
  // 刷新群聊列表
  imStore.fetchMyGroups();
}

// ========== 导航 ==========

/** 返回主页面 */
function goBack() {
  router.back();
}

// ========== 头像加载失败 ==========

function handleAvatarError(e: Event) {
  const target = e.target as HTMLImageElement;
  target.src = '/image/touxiang.svg';
}

// ========== 格式化 ==========

function formatMemberCount(members: any[]): string {
  if (!members) return '0';
  return `${members.length}人`;
}

// ========== 监听器 ==========

/** 监听会话切换，重置发送框 */
watch(currentSessionId, () => {
  sendBoxRef.value?.clearInput();
});
</script>

<template>
  <NLayout has-sider class="pcim-layout">
    <!-- ========== 左侧面板 ========== -->
    <NLayoutSider :width="300" bordered :native-scrollbar="false" content-style="padding: 0;">
      <!-- IM 主面板 -->
      <div class="im-sidebar">
        <!-- 头部 -->
        <div class="im-header">
          <div class="header-title">
            <i class="i-carbon-chat text-xl text-primary" />
            <span class="ml-2">消息</span>
          </div>
          <div class="header-actions">
            <NButton quaternary circle size="small" title="返回" @click="goBack">
              <i class="i-carbon-arrow-left text-sm" />
            </NButton>
          </div>
        </div>

        <!-- Tab 切换 -->
        <NTabs v-model:value="currentTab" type="line" animated @update:value="handleTabChange">
          <!-- 消息 Tab -->
          <NTabPane name="1" :tab="`消息(${imStore.sessionList.length > 99 ? '99+' : imStore.sessionList.length})`">
            <SessionList height="calc(100vh - 200px)" @select="handleSelectSession" />
          </NTabPane>

          <!-- 群聊 Tab -->
          <NTabPane name="2" :tab="`群聊(${groupList.length > 99 ? '99+' : groupList.length})`">
            <div class="group-list">
              <!-- 创建群聊按钮 -->
              <div class="group-header">
                <NButton type="primary" size="small" @click="openCreateGroupDialog">
                  <i class="i-carbon-add mr-1" />
                  创建群聊
                </NButton>
              </div>

              <!-- 空状态 -->
              <div v-if="groupList.length === 0" class="empty-state">
                <NImage src="/image/empty.png" width="80" />
                <p class="mt-2 text-gray-400">暂无群聊</p>
              </div>

              <!-- 群聊列表 -->
              <div v-else class="group-items">
                <div
                  v-for="group in groupList"
                  :key="group.groupId"
                  class="group-item"
                  :class="{ 'is-active': currentSessionId === group.groupId }"
                  role="button"
                  tabindex="0"
                  @click="imStore.selectSession({ id: group.groupId, type: 'group' } as any)"
                  @keydown.enter.prevent="$event.currentTarget?.click()"
                  @keydown.space.prevent="$event.currentTarget?.click()"
                >
                  <NImage
                    :src="group.groupAvatar ? resolveImAvatarUrl(group.groupAvatar) : '/image/touxiang.svg'"
                    class="group-avatar"
                    width="44"
                    height="44"
                    :img-props="{ onerror: handleAvatarError }"
                  >
                    <template #fallback>
                      <img src="/image/touxiang.svg" alt="" width="44" height="44" />
                    </template>
                  </NImage>
                  <div class="group-info">
                    <div class="group-name">{{ group.groupName }}</div>
                    <div class="group-meta">
                      {{ formatMemberCount(group.members) }}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </NTabPane>

          <!-- 联系人 Tab -->
          <NTabPane name="3" tab="联系人">
            <div class="contact-list">
              <OrgCollapse @select="user => imStore.selectSession({ id: user.id, type: 'friend' } as any)" />
            </div>
          </NTabPane>
        </NTabs>
      </div>
    </NLayoutSider>

    <!-- ========== 右侧聊天区域 ========== -->
    <NLayoutContent class="im-main-layout">
      <!-- 群聊面板（右侧滑出） -->
      <NLayoutSider
        v-if="showGroupPanel && currentSessionType === 'group'"
        :width="280"
        bordered
        :native-scrollbar="false"
        content-style="padding: 0;"
        collapse-mode="width"
        :collapsed-width="0"
        style="border-left: 1px solid #f0f0f0"
      >
        <GroupPanel
          :session-id="groupInfo.groupId"
          :group-name="groupInfo.groupName"
          :group-avatar="groupInfo.groupAvatar"
          @update:group-name="name => (groupInfo.groupName = name)"
          @update:group-avatar="avatar => (groupInfo.groupAvatar = avatar)"
        />
      </NLayoutSider>

      <NLayoutContent class="im-main">
        <!-- 聊天头部 -->
        <div v-if="currentSession || getVuexSession()" class="chat-header">
          <div class="chat-title">
            <NImage
              v-if="currentSession?.avatar || getVuexSession()?.avatar"
              :src="resolveImAvatarUrl(currentSession?.avatar || getVuexSession()?.avatar)"
              class="chat-avatar"
              width="36"
              height="36"
              :img-props="{ onerror: handleAvatarError }"
            >
              <template #fallback>
                <img src="/image/touxiang.svg" alt="" width="36" height="36" />
              </template>
            </NImage>
            <span class="chat-name ml-2">{{ vuexSessionTitle }}</span>
            <span v-if="currentSessionType === 'group'" class="chat-meta ml-2">
              {{ formatMemberCount((currentSession as any)?.members) }}
            </span>
          </div>
          <div class="chat-actions">
            <!-- 群聊信息按钮 -->
            <NButton
              v-if="currentSessionType === 'group'"
              quaternary
              circle
              size="small"
              title="群信息"
              @click="openGroupPanel"
            >
              <i class="i-carbon-information" />
            </NButton>
            <!-- 聊天记录按钮 -->
            <NButton quaternary circle size="small" title="聊天记录" @click="openHistoryMessage">
              <i class="i-carbon-document" />
            </NButton>
            <!-- 会话操作菜单 -->
            <NButton
              quaternary
              circle
              size="small"
              @click="openSessionMenu(currentSessionId || getStore()?.state?.systemDesign?.selectMsgIndex, $event)"
            >
              <i class="i-carbon-overflow-menu-horizontal" />
            </NButton>
          </div>
        </div>

        <!-- 消息区域 -->
        <MessageArea
          v-if="currentSession || getVuexSession()"
          :height="showGroupPanel && currentSessionType === 'group' ? 'calc(100vh - 250px)' : 'calc(100vh - 250px)'"
          @reply="handleReply"
          @recall="handleRecall"
          @forward="handleForward"
          @preview="handlePreview"
          @download="handleDownload"
        />

        <!-- 空状态 -->
        <div v-else class="chat-empty">
          <NImage src="/image/im-chat.png" width="200" />
          <p class="mt-4 text-gray-400">选择一个会话开始聊天</p>
        </div>

        <!-- 发送框 -->
        <SendBox
          v-if="currentSession || getVuexSession()"
          ref="sendBoxRef"
          :disabled="!currentSession && !getVuexSession()"
          @send="handleSend"
          @cancel-reply="handleCancelReply"
        />
      </NLayoutContent>
    </NLayoutContent>

    <!-- ========== 会话操作菜单 ========== -->
    <NModal v-model:show="showSessionMenu" preset="card" title="会话操作" style="width: 280px" :mask-closable="true">
      <div class="session-menu">
        <NButton block @click="handlePinSession">
          <i class="i-carbon-pin mr-2" />
          {{
            sessionMenuTarget && imStore.sessionList.find(s => s.id === sessionMenuTarget)?.isTop
              ? '取消置顶'
              : '置顶会话'
          }}
        </NButton>
        <NButton block @click="handleNotDisturb">
          <i class="i-carbon-misuse mr-2" />
          {{
            sessionMenuTarget && imStore.sessionList.find(s => s.id === sessionMenuTarget)?.notDisturb
              ? '取消免打扰'
              : '开启免打扰'
          }}
        </NButton>
        <NButton block type="error" @click="handleDeleteSession">
          <i class="i-carbon-trash-can mr-2" />
          删除会话
        </NButton>
      </div>
    </NModal>

    <!-- ========== 聊天记录弹窗 ========== -->
    <HistoryMessage
      :visible="showHistoryMessage"
      :session-name="vuexSessionTitle"
      @update:visible="(v: boolean) => (showHistoryMessage = v)"
    />

    <!-- ========== 转发弹窗 ========== -->
    <ForwardDialog
      :visible="showForwardDialog"
      :messages="forwardMessages"
      @update:visible="(v: boolean) => (showForwardDialog = v)"
      @success="handleForwardSuccess"
    />

    <!-- ========== 创建群聊弹窗 ========== -->
    <CreateGroupDialog
      :visible="showCreateGroupDialog"
      @update:visible="(v: boolean) => (showCreateGroupDialog = v)"
      @success="handleCreateGroupSuccess"
    />

    <!-- ========== 添加群成员弹窗 ========== -->
    <AddGroupMemberDialog
      :visible="showAddGroupMember"
      :group-id="groupInfo.groupId"
      @update:visible="(v: boolean) => (showAddGroupMember = v)"
      @success="handleAddMemberSuccess"
    />
  </NLayout>
</template>

<style scoped>
.pcim-layout {
  height: 100vh;
  overflow: hidden;
}

.im-sidebar {
  display: flex;
  flex-direction: column;
  background: rgb(var(--container-bg-color));
  height: 100%;
}

.im-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 12px 16px;
  border-bottom: 1px solid #f0f0f0;
}

.header-title {
  display: flex;
  align-items: center;
  font-size: 16px;
  font-weight: 600;
  color: #333;
}

.header-actions {
  display: flex;
  gap: 4px;
}

/* 群聊列表 */
.group-list {
  padding: 12px;
}

.group-header {
  margin-bottom: 12px;
}

.group-items {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.group-item {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 8px;
  border-radius: 8px;
  cursor: pointer;
  transition: background-color 0.2s;
}

.group-item:hover {
  background: var(--hover-bg-color);
}

.group-item.is-active {
  background: #e6f7ff;
}

.group-avatar {
  border-radius: 8px;
  overflow: hidden;
}

.group-info {
  flex: 1;
  min-width: 0;
}

.group-name {
  font-size: 14px;
  font-weight: 500;
  color: #333;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.group-meta {
  font-size: 12px;
  color: #999;
  margin-top: 2px;
}

/* 联系人列表 */
.contact-list {
  padding: 12px;
  height: calc(100vh - 200px);
  overflow: auto;
}

/* 右侧布局 */
.im-main-layout {
  display: flex;
  flex-direction: row;
  flex: 1;
  overflow: hidden;
}

.im-main {
  flex: 1;
  display: flex;
  flex-direction: column;
  min-width: 0;
  background: var(--surface-bg-color);
}

/* 聊天头部 */
.chat-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 12px 16px;
  background: rgb(var(--container-bg-color));
  border-bottom: 1px solid #f0f0f0;
}

.chat-title {
  display: flex;
  align-items: center;
}

.chat-avatar {
  border-radius: 50%;
  overflow: hidden;
}

.chat-name {
  font-size: 16px;
  font-weight: 600;
  color: #333;
}

.chat-meta {
  font-size: 12px;
  color: #999;
}

.chat-actions {
  display: flex;
  gap: 4px;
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

/* 会话操作菜单 */
.session-menu {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

/* 空状态 */
.empty-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 32px;
}
</style>
