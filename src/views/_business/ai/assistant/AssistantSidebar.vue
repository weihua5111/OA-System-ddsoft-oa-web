<script setup lang="ts">
/**
 * 智能助手侧栏。20261221-chenweihua：上方选择已发布智能体，中部新建对话，下方会话列表（置顶/删除）。
 */
import { computed, ref } from 'vue';
import { NButton, NInput, NModal, NPopconfirm, NSelect, NSpace } from 'naive-ui';
import type { AiChatAgent, AiConversation } from '@/types/api/ai';
import AiTechIcon from '@/components/AiTechIcon/index.vue';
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
          <!-- 20261226-chenweihua：非图片头像使用最终选定的极光漩涡图标，与悬浮按钮保持同款视觉 -->
          <AiTechIcon v-else class="agent-avatar__icon" :size="26" />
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
  /* 20261226-chenweihua：浅蓝色细边框 + 淡蓝透明底，描边不要太浓，保证头像图标通透 */
  background: radial-gradient(circle at 50% 46%, rgba(40, 112, 220, 0.16), rgba(10, 32, 82, 0.08) 72%, transparent);
  border: 1px solid rgba(96, 186, 255, 0.38);
  box-shadow: inset 0 0 8px rgba(84, 190, 255, 0.12);
}
.agent-avatar img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}
/* 20261226-chenweihua：头像外框呼吸光晕，内部图标由 AiTechIcon 统一渲染 */
.agent-avatar__icon {
  width: 26px;
  height: 26px;
  animation: ai-avatar-breathe 3.6s ease-in-out infinite;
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
  .agent-avatar__icon {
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
