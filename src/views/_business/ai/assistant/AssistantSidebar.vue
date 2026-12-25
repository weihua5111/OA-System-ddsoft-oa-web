<script setup lang="ts">
/**
 * 智能助手侧栏。20261221-chenweihua：上方选择已发布智能体，中部新建对话，下方会话列表（置顶/删除）。
 */
import { computed, ref } from 'vue';
import { NButton, NInput, NModal, NPopconfirm, NSelect, NSpace } from 'naive-ui';
import type { AiChatAgent, AiConversation } from '@/types/api/ai';
import { fmtTime } from '../shared';

const props = defineProps<{
  agents: AiChatAgent[];
  conversations: AiConversation[];
  activeConversationId: string;
  selectedAgentId: string;
  streaming: boolean;
}>();

const emit = defineEmits<{
  (e: 'select-agent', value: string): void;
  (e: 'select-conversation', value: AiConversation): void;
  (e: 'new-conversation'): void;
  (e: 'toggle-pin', value: AiConversation): void;
  (e: 'rename-conversation', value: { conv: AiConversation; title: string }): void;
  (e: 'remove-conversation', value: AiConversation): void;
}>();

defineOptions({ name: 'AiAssistantSidebar' });

const agentOptions = computed(() =>
  props.agents.map(a => ({ label: `${a.name}${a.category ? ` · ${a.category}` : ''}`, value: a.id }))
);

const activeAgent = computed(() => props.agents.find(a => a.id === props.selectedAgentId) || null);

const agentValue = computed({
  get: () => props.selectedAgentId || null,
  set: (value: string | null) => emit('select-agent', value || '')
});

function isImageAvatar(avatar?: string): boolean {
  return avatar ? /^(https?:\/\/|data:image\/|\/)/.test(avatar) : false;
}

function convTitle(conv: AiConversation): string {
  return conv.title || '新对话';
}

// 会话按置顶 / 今天 / 昨天 / 近 7 天 / 更早分组
const groupedConversations = computed(() => {
  const pinned: AiConversation[] = [];
  const today: AiConversation[] = [];
  const yesterday: AiConversation[] = [];
  const week: AiConversation[] = [];
  const earlier: AiConversation[] = [];
  const now = new Date();
  const startToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const startYesterday = startToday - 86400000;
  const startWeek = startToday - 6 * 86400000;
  for (const conv of props.conversations) {
    if (conv.pinned) {
      pinned.push(conv);
    } else {
      const ts = new Date(conv.lastMessageTime || conv.createTime).getTime();
      if (Number.isNaN(ts) || ts >= startToday) today.push(conv);
      else if (ts >= startYesterday) yesterday.push(conv);
      else if (ts >= startWeek) week.push(conv);
      else earlier.push(conv);
    }
  }
  return [
    { label: '置顶', items: pinned },
    { label: '今天', items: today },
    { label: '昨天', items: yesterday },
    { label: '近 7 天', items: week },
    { label: '更早', items: earlier }
  ].filter(g => g.items.length > 0);
});

const showRename = ref(false);
const renameTarget = ref<AiConversation | null>(null);
const renameTitle = ref('');

function openRename(conv: AiConversation): void {
  renameTarget.value = conv;
  renameTitle.value = convTitle(conv);
  showRename.value = true;
}

function confirmRename(): void {
  const title = renameTitle.value.trim();
  if (!title || !renameTarget.value) return;
  emit('rename-conversation', { conv: renameTarget.value, title });
  showRename.value = false;
}
</script>

<template>
  <div class="assistant-side">
    <div class="side-agent">
      <NSelect
        v-model:value="agentValue"
        :options="agentOptions"
        placeholder="选择智能体"
        :disabled="streaming"
        size="small"
      />
      <div v-if="activeAgent" class="agent-card">
        <div class="agent-avatar">
          <img v-if="isImageAvatar(activeAgent.avatar)" :src="activeAgent.avatar" alt="avatar" />
          <!-- 20261226-chenweihua：非图片头像改为赛博六边形 AI 芯片，电路走线与神经网络内核和悬浮按钮保持同一科技语言 -->
          <svg v-else class="agent-avatar__icon" viewBox="0 0 32 32" fill="none" aria-hidden="true">
            <defs>
              <linearGradient id="aiAgentAvatarGrad" x1="4" y1="5" x2="28" y2="27" gradientUnits="userSpaceOnUse">
                <stop stop-color="#b2fbff" />
                <stop offset="0.5" stop-color="#4cc9ff" />
                <stop offset="1" stop-color="#b79cff" />
              </linearGradient>
              <linearGradient id="aiAgentAvatarBody" x1="9" y1="8" x2="23" y2="24" gradientUnits="userSpaceOnUse">
                <stop stop-color="#1d4fc4" />
                <stop offset="0.55" stop-color="#102c7a" />
                <stop offset="1" stop-color="#2b197a" />
              </linearGradient>
              <radialGradient id="aiAgentAvatarCore" cx="0.36" cy="0.32" r="0.75">
                <stop stop-color="#ffffff" />
                <stop offset="0.45" stop-color="#9ff9ff" />
                <stop offset="0.8" stop-color="#4f9dff" />
                <stop offset="1" stop-color="#8b5cff" stop-opacity="0.65" />
              </radialGradient>
            </defs>
            <!-- 旋转 HUD 虚线环 -->
            <circle
              class="agent-avatar__ring"
              cx="16"
              cy="16"
              r="13.2"
              stroke="url(#aiAgentAvatarGrad)"
              stroke-opacity="0.42"
              stroke-width="1"
              stroke-dasharray="2.6 4"
            />
            <!-- 六边形芯片轮廓与电路引脚 -->
            <path
              d="M16 7.4l7.5 4.35v8.7L16 24.8l-7.5-4.35v-8.7L16 7.4Z"
              fill="url(#aiAgentAvatarBody)"
              stroke="url(#aiAgentAvatarGrad)"
              stroke-width="1.3"
            />
            <path
              d="M16 7.4V4.6M8.5 11.9l2.3 1.3M23.5 11.9l-2.3 1.3M8.5 20.1l2.3-1.3M23.5 20.1l-2.3-1.3M16 24.8v2.8"
              stroke="url(#aiAgentAvatarGrad)"
              stroke-opacity="0.62"
              stroke-width="1"
              stroke-linecap="round"
            />
            <circle cx="16" cy="4.4" r="1.1" fill="#b8fbff" />
            <circle cx="24.4" cy="23.6" r="1" fill="#b79cff" />
            <circle cx="7.6" cy="23.6" r="1" fill="#8ff4ff" />
            <!-- 中央神经网络与发光核心 -->
            <path
              d="M16 16l-3.5-2M16 16l3.5-2M16 16v4"
              stroke="#c4fcff"
              stroke-opacity="0.82"
              stroke-width="0.9"
              stroke-linecap="round"
            />
            <circle cx="12.5" cy="14" r="0.95" fill="#8ff4ff" />
            <circle cx="19.5" cy="14" r="0.95" fill="#c6b3ff" />
            <circle cx="16" cy="20" r="0.95" fill="#8ff4ff" />
            <circle cx="16" cy="16" r="3.4" fill="url(#aiAgentAvatarCore)" />
            <circle cx="16" cy="16" r="1.25" fill="#f6feff" />
          </svg>
        </div>
        <div class="agent-info">
          <div class="agent-name">{{ activeAgent.name }}</div>
          <div class="agent-desc">{{ activeAgent.description || '暂无描述' }}</div>
        </div>
      </div>
      <NButton block size="small" type="primary" secondary :disabled="streaming" @click="emit('new-conversation')">
        新建对话
      </NButton>
    </div>

    <div class="conv-list">
      <div class="conv-title">历史对话</div>
      <div v-if="!conversations.length" class="conv-empty">暂无历史对话</div>
      <template v-for="group in groupedConversations" :key="group.label">
        <div class="conv-group">{{ group.label }}</div>
        <div
          v-for="conv in group.items"
          :key="conv.id"
          class="conv-item"
          :class="{ 'is-active': conv.id === activeConversationId }"
          @click="emit('select-conversation', conv)"
        >
          <div class="conv-main">
            <span v-if="conv.pinned" class="conv-pin">置顶</span>
            <span class="conv-text">{{ convTitle(conv) }}</span>
            <span class="conv-time">{{ fmtTime(conv.lastMessageTime || conv.createTime).slice(5, 16) }}</span>
          </div>
          <div class="conv-actions">
            <NButton text size="tiny" :disabled="streaming" @click.stop="emit('toggle-pin', conv)">
              {{ conv.pinned ? '取消置顶' : '置顶' }}
            </NButton>
            <NButton text size="tiny" :disabled="streaming" @click.stop="openRename(conv)">重命名</NButton>
            <NPopconfirm @positive-click="emit('remove-conversation', conv)">
              <template #trigger>
                <NButton text size="tiny" type="error" :disabled="streaming" @click.stop>删除</NButton>
              </template>
              删除后对话记录不可恢复，确认？
            </NPopconfirm>
          </div>
        </div>
      </template>
    </div>

    <NModal v-model:show="showRename" preset="card" title="重命名对话" style="width: 420px">
      <NInput
        v-model:value="renameTitle"
        maxlength="80"
        show-count
        placeholder="请输入会话标题"
        @keyup.enter="confirmRename"
      />
      <template #footer>
        <NSpace justify="end">
          <NButton @click="showRename = false">取消</NButton>
          <NButton type="primary" @click="confirmRename">保存</NButton>
        </NSpace>
      </template>
    </NModal>
  </div>
</template>

<style scoped>
.assistant-side {
  display: flex;
  flex-direction: column;
  height: 100%;
  border-right: 1px solid rgba(128, 128, 128, 0.2);
  min-height: 0;
}
.side-agent {
  padding: 12px;
  display: flex;
  flex-direction: column;
  gap: 10px;
  border-bottom: 1px solid rgba(128, 128, 128, 0.16);
}
.agent-card {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 8px;
  border-radius: 8px;
  background: rgba(128, 128, 128, 0.08);
}
.agent-avatar {
  width: 36px;
  height: 36px;
  flex: none;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
  background:
    radial-gradient(circle at 30% 24%, rgba(122, 239, 255, 0.34), transparent 46%),
    linear-gradient(145deg, rgba(23, 65, 148, 0.32), rgba(72, 48, 168, 0.24));
  border: 1px solid rgba(112, 218, 255, 0.34);
  box-shadow:
    0 0 12px rgba(47, 165, 255, 0.2),
    inset 0 1px 0 rgba(255, 255, 255, 0.18);
}
.agent-avatar img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}
/* 20261226-chenweihua：赛博 AI 芯片头像带呼吸光晕与 HUD 环慢转，替代原有 emoji 展示 */
.agent-avatar__icon {
  width: 26px;
  height: 26px;
  filter: drop-shadow(0 0 6px rgba(99, 229, 255, 0.55));
  animation: ai-avatar-breathe 3.6s ease-in-out infinite;
}
.agent-avatar__ring {
  transform-box: fill-box;
  transform-origin: center;
  animation: ai-avatar-ring-spin 14s linear infinite;
}
@keyframes ai-avatar-ring-spin {
  to {
    transform: rotate(360deg);
  }
}
@keyframes ai-avatar-breathe {
  0%,
  100% {
    filter: drop-shadow(0 0 4px rgba(99, 229, 255, 0.42));
    transform: scale(1);
  }
  50% {
    filter: drop-shadow(0 0 9px rgba(132, 214, 255, 0.82));
    transform: scale(1.05);
  }
}
@media (prefers-reduced-motion: reduce) {
  .agent-avatar__icon,
  .agent-avatar__ring {
    animation: none;
  }
}
.agent-info {
  min-width: 0;
}
.agent-name {
  font-size: 13px;
  font-weight: 600;
}
.agent-desc {
  font-size: 11px;
  opacity: 0.6;
  overflow: hidden;
  text-overflow: ellipsis;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
}
.conv-list {
  flex: 1;
  overflow-y: auto;
  padding: 8px;
  min-height: 0;
}
.conv-title {
  font-size: 11px;
  opacity: 0.5;
  padding: 4px 4px 8px;
}
.conv-empty {
  font-size: 12px;
  opacity: 0.5;
  text-align: center;
  padding: 16px 0;
}
.conv-group {
  font-size: 11px;
  opacity: 0.5;
  padding: 8px 4px 4px;
}
.conv-item {
  padding: 8px 10px;
  border-radius: 8px;
  cursor: pointer;
  margin-bottom: 4px;
  border: 1px solid transparent;
}
.conv-item:hover {
  background: rgba(128, 128, 128, 0.08);
}
.conv-item.is-active {
  background: rgba(64, 128, 255, 0.12);
  border-color: rgba(64, 128, 255, 0.35);
}
.conv-main {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
}
.conv-pin {
  flex: none;
  font-size: 10px;
  padding: 0 4px;
  border-radius: 4px;
  background: rgba(240, 160, 32, 0.22);
  color: #d99014;
}
.conv-text {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.conv-time {
  flex: none;
  font-size: 10px;
  opacity: 0.45;
}
.conv-actions {
  margin-top: 4px;
  display: flex;
  gap: 10px;
  opacity: 0.75;
}
</style>
