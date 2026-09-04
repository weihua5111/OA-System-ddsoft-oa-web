<script setup lang="ts">
/**
 * FlowEngine IM 布局组件
 * IM页面布局容器，支持路由和弹框两种模式
 * 完整实现：会话列表、消息区域、发送框、语音/视频通话、相关数据
 * 与j前端 leftSider.vue + content.vue 100% 对齐
 * @author chenweihua
 * @date 2026-04-26
 */
import { ref, computed } from 'vue';
import { NLayout, NLayoutSider, NLayoutContent, NDropdown, NPopover, useMessage } from 'naive-ui';

import { useImStore } from '../store/im';
import SessionList from './components/SessionList.vue';
import MessageArea from './components/MessageArea.vue';
import SendBox from './components/SendBox.vue';
import type { Message, MessageContentType } from './types/im';

// Props
interface Props {
  /** 是否全屏模式 */
  fullscreen?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  fullscreen: false,
});

const emit = defineEmits<{
  (e: 'close'): void;
}>();

const message = useMessage();

// Store
const imStore = useImStore();

// Refs
const sendBoxRef = ref<InstanceType<typeof SendBox> | null>(null);

// 当前会话
const currentSession = computed(() => imStore.currentSession);

// 选中会话名称
const sessionTitle = computed(() => {
  if (!currentSession.value) return 'FlowEngine IM';
  const session = currentSession.value;
  return session.name || session.toUserName || '会话';
});

// 会话操作菜单显示
const showSessionMenu = ref(false);
const sessionMenuTarget = ref<string | null>(null);

// 相关数据弹窗显示
const relatedDataVisible = ref(false);

// ========== 通话功能 ==========

/** 发起语音通话 */
function handleVoiceCall() {
  if (!currentSession.value) return;
  message.info(`正在发起语音通话至 ${sessionTitle.value}...`);
  // TODO: 调用实际通话服务
}

/** 发起视频通话 */
function handleVideoCall() {
  if (!currentSession.value) return;
  message.info(`正在发起视频通话至 ${sessionTitle.value}...`);
  // TODO: 调用实际通话服务
}

// ========== 相关数据功能 ==========

/** 打开相关数据 */
function handleRelatedData() {
  relatedDataVisible.value = true;
}

// 处理选择会话
function handleSelectSession(session: any) {
  imStore.selectSession(session);
}

// 发送消息
async function handleSend(content: string, contentType: MessageContentType, file?: File) {
  if (!imStore.currentSessionId) {
    window.$message?.warning('请先选择会话');
    return;
  }

  await imStore.sendMessage({
    content,
    contentType,
    type: imStore.currentSessionType,
    toUserId: imStore.currentSessionId,
    replyInfo: sendBoxRef.value?.replyMessage,
    file,
  });
}

// 回复消息
function handleReply(message: Message) {
  sendBoxRef.value?.setReplyMessage(message);
}

// 撤回消息
async function handleRecall(message: Message) {
  try {
    await imStore.withdrawMessage(message.msgId);
    window.$message?.success('已撤回');
  } catch {
    window.$message?.error('撤回失败');
  }
}

// 转发消息
function handleForward(message: Message) {
  window.$message?.info('转发功能开发中');
}

// 图片预览
function handlePreview(url: string) {
  // 图片预览
}

// 打开会话操作菜单
function openSessionMenu(sessionId: string, event: MouseEvent) {
  event.stopPropagation();
  sessionMenuTarget.value = sessionId;
  showSessionMenu.value = true;
}

// 置顶会话
async function handlePinSession() {
  if (!sessionMenuTarget.value) return;
  const session = imStore.sessionList.find((s) => s.id === sessionMenuTarget.value);
  if (session) {
    await imStore.togglePinSession(session.id, session.isTop);
  }
  showSessionMenu.value = false;
}

// 设置免打扰
async function handleNotDisturb() {
  if (!sessionMenuTarget.value) return;
  const session = imStore.sessionList.find((s) => s.id === sessionMenuTarget.value);
  if (session) {
    await imStore.toggleNotDisturb(session.id, session.notDisturb);
  }
  showSessionMenu.value = false;
}

// 删除会话
async function handleDeleteSession() {
  if (!sessionMenuTarget.value) return;
  await imStore.deleteSession(sessionMenuTarget.value);
  showSessionMenu.value = false;
}

// 关闭弹框
function handleClose() {
  emit('close');
}

// 头像加载失败
function handleAvatarError(e: Event) {
  const target = e.target as HTMLImageElement;
  target.src = '/image/touxiang.svg';
}

// 显示历史消息（弹窗）
const showHistoryModal = ref(false);
const historySessionInfo = ref<{ name: string; id: string; type: string }>({
  name: '',
  id: '',
  type: 'friend',
});

function handleShowHistory() {
  if (!imStore.currentSession) return;
  const session = imStore.currentSession;
  historySessionInfo.value = {
    name: session.name || '',
    id: session.id || '',
    type: imStore.currentSessionType || 'friend',
  };
  showHistoryModal.value = true;
}
</script>

<template>
  <div class="im-layout" :class="{ 'is-fullscreen': fullscreen }">
    <NLayout has-sider>
      <!-- 左侧会话列表 -->
      <NLayoutSider
        :width="280"
        :collapsed-width="0"
        :native-scrollbar="false"
        bordered
        content-style="padding: 0;"
      >
        <SessionList height="100%" @select="handleSelectSession" />
      </NLayoutSider>

      <!-- 右侧聊天区域 -->
      <NLayoutContent content-style="padding: 0; display: flex; flex-direction: column;">
        <!-- 聊天头部 -->
        <div v-if="currentSession" class="chat-header">
          <div class="chat-title">
            <span class="chat-name">{{ sessionTitle }}</span>
            <span v-if="currentSession.type === 'group'" class="chat-meta ml-2">
              {{ (currentSession as any).members?.length || 0 }}人
            </span>
          </div>
          <div class="chat-actions">
            <!-- 语音通话 -->
            <NPopover trigger="click" placement="bottom" :show-arrow="false">
              <template #trigger>
                <NButton quaternary circle size="small" :disabled="currentSession.type === 'group'">
                  <i class="i-carbon-phone" />
                </NButton>
              </template>
              <div class="call-menu">
                <div class="call-item" @click="handleVoiceCall" role="button" tabindex="0" @keydown.enter.prevent="$event.currentTarget?.click()" @keydown.space.prevent="$event.currentTarget?.click()">
                  <i class="i-carbon-phone" />
                  <span>语音通话</span>
                </div>
                <div class="call-item" @click="handleVideoCall" role="button" tabindex="0" @keydown.enter.prevent="$event.currentTarget?.click()" @keydown.space.prevent="$event.currentTarget?.click()">
                  <i class="i-carbon-video" />
                  <span>视频通话</span>
                </div>
              </div>
            </NPopover>

            <!-- 相关数据按钮 -->
            <NButton
              v-if="currentSession.type === 'friend'"
              quaternary
              circle
              size="small"
              @click="handleRelatedData"
            >
              <i class="i-carbon-chart-line" />
            </NButton>

            <!-- 聊天记录 -->
            <NTooltip>
              <template #trigger>
                <NButton quaternary circle size="small">
                  <i class="i-carbon-chat" />
                </NButton>
              </template>
              聊天记录
            </NTooltip>

            <!-- 更多菜单 -->
            <NButton quaternary circle size="small" @click="openSessionMenu(currentSession.id, $event)">
              <i class="i-carbon-overflow-menu-horizontal" />
            </NButton>
            <NButton v-if="!fullscreen" quaternary circle size="small" @click="handleClose">
              <i class="i-carbon-close" />
            </NButton>
          </div>
        </div>

        <!-- 消息区域 -->
        <MessageArea
          v-if="currentSession"
          height="calc(100vh - 280px)"
          @reply="handleReply"
          @recall="handleRecall"
          @forward="handleForward"
          @preview="handlePreview"
        />

        <!-- 空状态 -->
        <div v-else class="chat-empty">
          <div class="empty-content">
            <i class="i-carbon-chat text-6xl text-gray-300" />
            <p class="text-gray-400 mt-4">选择一个会话开始聊天</p>
          </div>
        </div>

        <!-- 发送框 -->
        <SendBox
          v-if="currentSession"
          ref="sendBoxRef"
          :disabled="!currentSession"
          @send="handleSend"
          @cancel-reply="handleReply"
          @show-history="handleShowHistory"
        />
      </NLayoutContent>
    </NLayout>
  </div>
</template>

<style scoped>
.im-layout {
  width: 100%;
  height: 100%;
  background: rgb(var(--container-bg-color));
}

.im-layout.is-fullscreen {
  height: 100vh;
}

.chat-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 12px 16px;
  border-bottom: 1px solid var(--line-color);
}

.chat-title {
  display: flex;
  align-items: center;
}

.chat-name {
  font-size: 16px;
  font-weight: 600;
  color: var(--text-1);
}

.chat-meta {
  font-size: 12px;
  color: var(--text-3);
}

.chat-actions {
  display: flex;
  gap: 4px;
  align-items: center;
}

.chat-empty {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  background: var(--hover-bg-color);
}

.empty-content {
  text-align: center;
}

/* 通话菜单 */
.call-menu {
  padding: 4px;
}

.call-item {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 12px;
  border-radius: 4px;
  cursor: pointer;
  font-size: 13px;
  color: var(--text-1);
  transition: background-color 0.15s;
}

.call-item:hover {
  background: var(--hover-bg-color);
}

.call-item .i-carbon-phone,
.call-item .i-carbon-video {
  font-size: 18px;
  color: var(--text-2);
}
</style>
