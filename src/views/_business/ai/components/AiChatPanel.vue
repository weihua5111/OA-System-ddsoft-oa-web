<script setup lang="ts">
/**
 * AI 对话面板（展示 + 输入）。20261221-chenweihua：调试台、智能体调试、员工助手复用，
 * 只负责渲染流式消息与采集输入，不发请求、不感知具体接口。
 */
import { computed, nextTick, ref, watch } from 'vue';
import { NButton, NInput, NPopover, NSelect, NSpace, NTag } from 'naive-ui';
import type { InputInst } from 'naive-ui';
import type { StreamChatItem } from '../composables/useAiStream';
import { copyText, readFileAsDataUrl, statusLabel } from '../shared';
import type { AiChatModelOption, AiChatSkillOption, AiChatTemplateOption } from '../chat-options';

const props = withDefaults(
  defineProps<{
    items: StreamChatItem[];
    streaming: boolean;
    disabled?: boolean;
    placeholder?: string;
    showFeedback?: boolean;
    allowImage?: boolean;
    emptyText?: string;
    /** 是否允许在审批卡片上直接通过/驳回（仅悬浮助手与智能助手页开启） */
    allowApprovalAction?: boolean;
    /** 正在处理中的审批单 ID，用于按钮 loading 与防重复点击 */
    approvalBusyId?: string;
    /** 技能快捷标签（不传或为空则不显示技能选择） */
    skills?: AiChatSkillOption[];
    /** 常用模板（不传或为空则不显示模板入口，点击带入输入框） */
    templates?: AiChatTemplateOption[];
    /** 可选模型（不传或为空则走智能体默认绑定模型） */
    models?: AiChatModelOption[];
  }>(),
  {
    disabled: false,
    placeholder: '输入你的问题，Enter 发送，Shift+Enter 换行',
    showFeedback: false,
    allowImage: false,
    emptyText: '还没有对话，输入内容开始吧',
    allowApprovalAction: false,
    approvalBusyId: '',
    skills: () => [],
    templates: () => [],
    models: () => []
  }
);

const emit = defineEmits<{
  (
    e: 'send',
    payload: {
      content: string;
      images: string[];
      skillLabel?: string;
      providerKey?: string;
      modelKey?: string;
    }
  ): void;
  (e: 'stop'): void;
  (e: 'feedback', payload: { item: StreamChatItem; type: 'UP' | 'DOWN' | 'CLEAR'; reason?: string }): void;
  (e: 'regenerate'): void;
  (e: 'approvalAction', payload: { item: StreamChatItem; action: 'APPROVE' | 'REJECT' }): void;
}>();

const input = ref('');
const images = ref<string[]>([]);
const inputRef = ref<InputInst | null>(null);
/** 模板 / 技能 / 模型扩展选择（原 /workai 智能对话去重整合） */
const templateOpen = ref(false);
const selectedSkillKey = ref<string | null>(null);
const selectedModelKey = ref<string | null>(null);
const skillOptions = computed(() => props.skills.map(s => ({ label: s.label, value: s.key })));
const modelOptions = computed(() => props.models.map(m => ({ label: m.label, value: m.key })));
const selectedModel = computed(() => props.models.find(m => m.key === selectedModelKey.value) || null);
const listRef = ref<HTMLElement | null>(null);
const fileRef = ref<HTMLInputElement | null>(null);
const feedbackSeen = ref<Record<string, string>>({});
const feedbackReasons = ref<Record<string, string>>({});
const feedbackReasonSent = ref<Record<string, string>>({});

const canSend = computed(
  () => !props.streaming && !props.disabled && (input.value.trim().length > 0 || images.value.length > 0)
);
const lastAssistantKey = computed(() => {
  const reversed = [...props.items].reverse();
  const found = reversed.find(item => item.role === 'assistant');
  return found?.key || '';
});

watch(
  () =>
    props.items
      .map(
        item =>
          `${item.key}:${item.content.length}:${item.reasoning.length}:${item.tools.length}:${item.citations?.length || 0}:${item.error.length}`
      )
      .join('|'),
  async () => {
    await nextTick();
    const el = listRef.value;
    if (el) el.scrollTop = el.scrollHeight;
  }
);

function submit(): void {
  if (!canSend.value) return;
  const content = input.value.trim();
  const payload: {
    content: string;
    images: string[];
    skillLabel?: string;
    providerKey?: string;
    modelKey?: string;
  } = { content, images: [...images.value] };
  // 技能标签：仅在用户主动选择了技能时携带，交由后端拼进系统提示词
  const skill = props.skills.find(s => s.key === selectedSkillKey.value);
  if (skill) payload.skillLabel = skill.label;
  // 模型：仅在用户明确选择了模型时覆盖智能体默认模型
  const model = selectedModel.value;
  if (model) {
    payload.providerKey = model.providerKey;
    payload.modelKey = model.modelKey;
  }
  emit('send', payload);
  input.value = '';
  images.value = [];
}

/** 常用模板带入：把模板提示词填进输入框并聚焦，用户可继续编辑再发送 */
function applyTemplate(tpl: AiChatTemplateOption): void {
  input.value = tpl.prompt;
  templateOpen.value = false;
  nextTick(() => inputRef.value?.focus());
}

function onKeydown(event: KeyboardEvent): void {
  if (event.key === 'Enter' && !event.shiftKey && !event.isComposing) {
    event.preventDefault();
    submit();
  }
}

function fillInput(text: string): void {
  input.value = text;
}

defineExpose({ fillInput });

async function pickImages(event: Event): Promise<void> {
  const target = event.target as HTMLInputElement;
  const files = Array.from(target.files || []);
  const remain = 4 - images.value.length;
  const picked = files.slice(0, Math.max(remain, 0));
  const loaded: string[] = [];
  await Promise.all(
    picked.map(async file => {
      if (file.size > 5 * 1024 * 1024) return;
      loaded.push(await readFileAsDataUrl(file));
    })
  );
  images.value = [...images.value, ...loaded].slice(0, 4);
  target.value = '';
}

function removeImage(index: number): void {
  images.value = images.value.filter((_, i) => i !== index);
}

function onCopy(text: string): void {
  copyText(text);
}

function currentReason(item: StreamChatItem): string {
  return feedbackReasons.value[item.key] ?? item.feedbackReason ?? '';
}

function onFeedback(item: StreamChatItem, type: 'UP' | 'DOWN'): void {
  const current = feedbackSeen.value[item.key] || item.feedback || '';
  const next = current === type ? 'CLEAR' : type;
  feedbackSeen.value = { ...feedbackSeen.value, [item.key]: next };
  const reason = next === 'DOWN' ? currentReason(item).trim() : '';
  if (next === 'DOWN') feedbackReasonSent.value = { ...feedbackReasonSent.value, [item.key]: reason };
  emit('feedback', { item, type: next, reason });
}

function setFeedbackReason(item: StreamChatItem, value: string): void {
  feedbackReasons.value = { ...feedbackReasons.value, [item.key]: value };
}

function onReasonCommit(item: StreamChatItem): void {
  if (currentFeedback(item) !== 'DOWN') return;
  const reason = currentReason(item).trim();
  if (reason === (feedbackReasonSent.value[item.key] || '')) return;
  feedbackReasonSent.value = { ...feedbackReasonSent.value, [item.key]: reason };
  emit('feedback', { item, type: 'DOWN', reason });
}

function toolTagType(tool: StreamChatItem['tools'][number]): 'success' | 'error' | 'warning' | 'info' {
  if (tool.status === 'SUCCESS') return 'success';
  if (tool.status === 'FAILED') return 'error';
  if (tool.status === 'PENDING_APPROVAL') return 'warning';
  return 'info';
}

function approvalTagType(status: string): 'success' | 'error' | 'warning' {
  if (status === 'SUCCESS') return 'success';
  if (status === 'FAILED' || status === 'REJECTED') return 'error';
  return 'warning';
}

function currentFeedback(item: StreamChatItem): string {
  return feedbackSeen.value[item.key] ?? item.feedback ?? '';
}

/** 20261228-chenweihua：气泡分段，识别 ```html 代码块并用沙箱 iframe 渲染为页面效果 */
interface BubbleSegment {
  type: 'text' | 'html' | 'pending';
  text?: string;
  html?: string;
}
const HTML_FENCE_RE = /```html[ \t]*\r?\n([\s\S]*?)```/gi;
function bubbleSegments(content: string): BubbleSegment[] {
  const segments: BubbleSegment[] = [];
  let cursor = 0;
  HTML_FENCE_RE.lastIndex = 0;
  let match = HTML_FENCE_RE.exec(content);
  while (match) {
    const before = content.slice(cursor, match.index).trim();
    if (before) segments.push({ type: 'text', text: before });
    const html = match[1].trim();
    if (html) segments.push({ type: 'html', html });
    cursor = match.index + match[0].length;
    match = HTML_FENCE_RE.exec(content);
  }
  const rest = content.slice(cursor).trim();
  if (rest) {
    // 流式输出中尚未闭合的 html 代码块：显示生成中占位，避免闪烁原始代码
    const pendingMatch = /```html[ \t]*\r?\n/i.exec(rest);
    if (pendingMatch) {
      const beforePending = rest.slice(0, pendingMatch.index).trim();
      if (beforePending) segments.push({ type: 'text', text: beforePending });
      segments.push({ type: 'pending' });
    } else {
      segments.push({ type: 'text', text: rest });
    }
  }
  if (!segments.length) segments.push({ type: 'text', text: content });
  return segments;
}
</script>

<template>
  <div class="ai-chat-panel">
    <div ref="listRef" class="ai-chat-list">
      <div v-if="!items.length" class="ai-chat-empty">{{ emptyText }}</div>
      <div v-for="item in items" :key="item.key" class="ai-chat-row" :class="`is-${item.role}`">
        <div v-if="item.role === 'user'" class="ai-bubble-user">{{ item.content }}</div>
        <div v-else-if="item.local" class="ai-local-note">{{ item.content }}</div>
        <div v-else class="ai-bubble-assistant">
          <details v-if="item.reasoning" class="ai-reasoning">
            <summary>思考过程</summary>
            <div class="ai-reasoning-body">{{ item.reasoning }}</div>
          </details>
          <div v-if="item.tools.length" class="ai-tool-list">
            <div v-for="(tool, idx) in item.tools" :key="`${tool.code}_${idx}`" class="ai-tool-card">
              <div class="ai-tool-head">
                <span class="ai-tool-name">工具：{{ tool.name || tool.code }}</span>
                <NTag size="small" :type="toolTagType(tool)" round>
                  {{ tool.status ? statusLabel(tool.status) : tool.phase === 'start' ? '调用中' : '完成' }}
                </NTag>
              </div>
              <div v-if="tool.summary || tool.text" class="ai-tool-body">{{ tool.text || tool.summary }}</div>
            </div>
          </div>
          <div v-if="item.approval" class="ai-approval-card">
            <div class="ai-tool-head">
              <span class="ai-tool-name">待审批：{{ item.approval.toolName || item.approval.toolCode }}</span>
              <NTag size="small" :type="approvalTagType(item.approval.status)" round>
                {{ statusLabel(item.approval.status) }}
              </NTag>
            </div>
            <div class="ai-tool-body">{{ item.approval.summary }}</div>
            <template v-if="allowApprovalAction && item.approval.status === 'PENDING'">
              <div class="ai-approval-tip">该操作涉及写数据，通过后将立即执行；请确认摘要无误。</div>
              <NSpace size="small" justify="end">
                <NButton
                  size="tiny"
                  :disabled="approvalBusyId === item.approval.id"
                  @click="emit('approvalAction', { item, action: 'REJECT' })"
                >
                  驳回
                </NButton>
                <NButton
                  size="tiny"
                  type="primary"
                  :loading="approvalBusyId === item.approval.id"
                  :disabled="approvalBusyId === item.approval.id"
                  @click="emit('approvalAction', { item, action: 'APPROVE' })"
                >
                  通过并执行
                </NButton>
              </NSpace>
            </template>
            <div v-else-if="!allowApprovalAction" class="ai-approval-tip">
              该操作涉及写数据，请前往「我的审批」通过或驳回后再继续。
            </div>
            <div v-if="item.approval.resultText" class="ai-approval-receipt">
              执行回执：{{ item.approval.resultText }}
            </div>
            <div v-if="item.approval.errorMessage" class="ai-approval-receipt is-error">
              执行失败：{{ item.approval.errorMessage }}
            </div>
            <div v-if="item.approval.rejectReason" class="ai-approval-receipt">
              驳回原因：{{ item.approval.rejectReason }}
            </div>
          </div>
          <div v-if="item.content" class="ai-bubble-text">
            <template v-for="(seg, segIdx) in bubbleSegments(item.content)" :key="segIdx">
              <div v-if="seg.type === 'text'" class="ai-bubble-plain">{{ seg.text }}</div>
              <div v-else-if="seg.type === 'html'" class="ai-html-preview">
                <iframe
                  :srcdoc="seg.html"
                  sandbox="allow-scripts"
                  title="AI 生成的页面预览"
                />
              </div>
              <div v-else class="ai-html-pending">正在生成页面预览…</div>
            </template>
          </div>
          <div v-else-if="item.status === 'streaming'" class="ai-typing">正在思考…</div>
          <details v-if="item.citations?.length" class="ai-citations" open>
            <summary>参考来源（{{ item.citations.length }}）</summary>
            <div class="ai-citation-list">
              <div v-for="(c, idx) in item.citations" :key="`${c.chunkId}_${idx}`" class="ai-citation-item">
                <div class="ai-citation-head">
                  <span class="ai-citation-index">[{{ idx + 1 }}]</span>
                  <span class="ai-citation-name">{{ c.docName }}</span>
                  <span v-if="c.score > 0" class="ai-citation-score">相关度 {{ c.score }}</span>
                </div>
                <div class="ai-citation-text">{{ c.content }}</div>
              </div>
            </div>
          </details>
          <div v-if="item.status === 'error'" class="ai-error">{{ item.error || '生成失败' }}</div>
          <div v-else-if="item.status === 'stopped'" class="ai-muted">已停止生成</div>
          <div class="ai-bubble-footer">
            <span v-if="item.promptTokens || item.completionTokens" class="ai-muted">
              Tokens: {{ item.promptTokens || 0 }} / {{ item.completionTokens || 0 }}
            </span>
            <div class="ai-bubble-actions">
              <NButton v-if="item.content" text size="tiny" @click="onCopy(item.content)">复制</NButton>
              <NButton
                v-if="streaming && item.key === lastAssistantKey && item.status === 'streaming'"
                text
                size="tiny"
                type="error"
                @click="emit('stop')"
              >
                停止
              </NButton>
              <template v-if="showFeedback && item.messageId && item.status !== 'streaming'">
                <NButton
                  text
                  size="tiny"
                  :type="currentFeedback(item) === 'UP' ? 'primary' : 'default'"
                  @click="onFeedback(item, 'UP')"
                >
                  赞
                </NButton>
                <NButton
                  text
                  size="tiny"
                  :type="currentFeedback(item) === 'DOWN' ? 'error' : 'default'"
                  @click="onFeedback(item, 'DOWN')"
                >
                  踩
                </NButton>
              </template>
            </div>
          </div>
          <div
            v-if="showFeedback && item.messageId && item.status !== 'streaming' && currentFeedback(item) === 'DOWN'"
            class="ai-feedback-reason"
          >
            <NInput
              :value="currentReason(item)"
              size="tiny"
              maxlength="300"
              placeholder="补充差评原因（可选，回车或失焦提交）"
              @update:value="value => setFeedbackReason(item, value)"
              @keydown.enter="onReasonCommit(item)"
              @blur="onReasonCommit(item)"
            />
          </div>
        </div>
      </div>
    </div>

    <div v-if="allowImage && images.length" class="ai-image-preview">
      <div v-for="(img, idx) in images" :key="idx" class="ai-image-item">
        <img :src="img" alt="附件" />
        <button type="button" class="ai-image-remove" @click="removeImage(idx)">×</button>
      </div>
    </div>

    <div class="ai-composer">
      <NInput
        ref="inputRef"
        v-model:value="input"
        type="textarea"
        :autosize="{ minRows: 2, maxRows: 5 }"
        :placeholder="placeholder"
        :disabled="disabled"
        @keydown="onKeydown"
      />
      <div class="ai-composer-actions">
        <div class="ai-composer-left">
          <template v-if="allowImage">
            <input ref="fileRef" type="file" accept="image/*" multiple class="ai-hidden-input" @change="pickImages" />
            <NButton size="small" secondary :disabled="disabled || images.length >= 4" @click="fileRef?.click()">
              添加图片{{ images.length ? `(${images.length}/4)` : '' }}
            </NButton>
          </template>
          <!-- 20261229-chenweihua：常用模板 / 技能 / 模型选择，由原智能工作台去重整合到智能助手 -->
          <NPopover v-if="templates.length" v-model:show="templateOpen" trigger="click" placement="top-start">
            <template #trigger>
              <NButton size="small" secondary :disabled="disabled">常用模板</NButton>
            </template>
            <div class="ai-template-list">
              <button
                v-for="tpl in templates"
                :key="tpl.key"
                type="button"
                class="ai-template-item"
                @click="applyTemplate(tpl)"
              >
                <span class="ai-template-name">{{ tpl.name }}</span>
                <span class="ai-template-desc">{{ tpl.desc }}</span>
              </button>
            </div>
          </NPopover>
          <NSelect
            v-if="skills.length"
            v-model:value="selectedSkillKey"
            size="small"
            clearable
            placeholder="选择技能"
            :options="skillOptions"
            :disabled="disabled"
            class="ai-composer-select"
          />
          <NSelect
            v-if="models.length"
            v-model:value="selectedModelKey"
            size="small"
            clearable
            placeholder="默认模型"
            :options="modelOptions"
            :disabled="disabled"
            class="ai-composer-select ai-composer-model"
          />
        </div>
        <div class="ai-composer-right">
          <NButton v-if="streaming" size="small" type="error" secondary @click="emit('stop')">停止生成</NButton>
          <NButton v-else size="small" type="primary" :disabled="!canSend" @click="submit">发送</NButton>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.ai-feedback-reason {
  margin-top: 6px;
  max-width: 320px;
}
.ai-chat-panel {
  display: flex;
  flex-direction: column;
  height: 100%;
  min-height: 320px;
}
.ai-chat-list {
  flex: 1;
  overflow-y: auto;
  padding: 12px;
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.ai-chat-empty {
  margin: auto;
  opacity: 0.55;
  font-size: 13px;
}
.ai-chat-row {
  display: flex;
}
.ai-chat-row.is-user {
  justify-content: flex-end;
}
.ai-bubble-user {
  max-width: 82%;
  padding: 8px 12px;
  border-radius: 10px 10px 2px 10px;
  background: rgba(64, 128, 255, 0.16);
  white-space: pre-wrap;
  word-break: break-word;
  line-height: 1.6;
}
.ai-local-note {
  width: 100%;
  padding: 6px 10px;
  border-radius: 8px;
  border: 1px dashed rgba(128, 128, 128, 0.35);
  background: rgba(128, 128, 128, 0.06);
  font-size: 12px;
  line-height: 1.6;
  opacity: 0.85;
  white-space: pre-wrap;
  word-break: break-word;
}
.ai-bubble-assistant {
  width: 100%;
  padding: 10px 12px;
  border-radius: 10px;
  background: rgba(128, 128, 128, 0.08);
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.ai-bubble-text {
  white-space: pre-wrap;
  word-break: break-word;
  line-height: 1.7;
  font-size: 14px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}
/* 20261228-chenweihua：AI 生成的 html 页面预览（沙箱 iframe，自适应宽度内部滚动） */
.ai-bubble-plain {
  white-space: pre-wrap;
}
.ai-html-preview {
  overflow: hidden;
  border: 1px solid rgba(128, 128, 128, 0.2);
  border-radius: 8px;
  background: #fff;
}
.ai-html-preview iframe {
  display: block;
  width: 100%;
  height: min(60vh, 520px);
  border: 0;
  background: #fff;
}
.ai-html-pending {
  padding: 10px 12px;
  font-size: 13px;
  color: rgba(128, 128, 128, 0.9);
  border: 1px dashed rgba(128, 128, 128, 0.3);
  border-radius: 8px;
}
.ai-reasoning {
  font-size: 12px;
  opacity: 0.8;
}
.ai-reasoning summary {
  cursor: pointer;
  user-select: none;
}
.ai-reasoning-body {
  margin-top: 6px;
  padding: 6px 8px;
  border-left: 2px solid rgba(128, 128, 128, 0.35);
  white-space: pre-wrap;
  line-height: 1.6;
}
.ai-tool-list {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.ai-tool-card,
.ai-approval-card {
  border: 1px solid rgba(128, 128, 128, 0.25);
  border-radius: 8px;
  padding: 8px 10px;
  font-size: 12px;
}
.ai-approval-card {
  border-color: rgba(240, 160, 32, 0.55);
}
.ai-tool-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
.ai-tool-name {
  font-weight: 600;
}
.ai-tool-body {
  margin-top: 4px;
  white-space: pre-wrap;
  word-break: break-all;
  opacity: 0.85;
}
.ai-approval-tip {
  margin-top: 4px;
  opacity: 0.7;
}
.ai-approval-receipt {
  margin-top: 6px;
  padding: 6px 8px;
  line-height: 1.55;
  word-break: break-word;
  background: rgba(128, 128, 128, 0.08);
  border-radius: 6px;
}
.ai-approval-receipt.is-error {
  color: rgb(var(--error-color, 208 48 80));
  background: rgba(208, 48, 80, 0.08);
}
.ai-typing {
  font-size: 13px;
  opacity: 0.6;
}
.ai-error {
  color: #e05252;
  font-size: 13px;
}
.ai-muted {
  font-size: 12px;
  opacity: 0.55;
}
.ai-bubble-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  min-height: 18px;
}
.ai-bubble-actions {
  display: flex;
  gap: 10px;
}
.ai-image-preview {
  display: flex;
  gap: 8px;
  padding: 6px 12px 0;
  flex-wrap: wrap;
}
.ai-image-item {
  position: relative;
  width: 56px;
  height: 56px;
  border-radius: 6px;
  overflow: hidden;
  border: 1px solid rgba(128, 128, 128, 0.3);
}
.ai-image-item img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}
.ai-image-remove {
  position: absolute;
  top: 0;
  right: 0;
  width: 18px;
  height: 18px;
  border: none;
  cursor: pointer;
  background: rgba(0, 0, 0, 0.55);
  color: #fff;
  line-height: 18px;
}
.ai-composer {
  padding: 10px 12px 12px;
  border-top: 1px solid rgba(128, 128, 128, 0.2);
}
.ai-composer-actions {
  margin-top: 8px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
.ai-composer-left {
  display: flex;
  flex: 1;
  flex-wrap: wrap;
  gap: 6px;
  align-items: center;
  min-width: 0;
}
.ai-composer-select {
  width: 132px;
}
.ai-composer-model {
  width: 170px;
}
.ai-composer-right {
  display: flex;
  flex: 0 0 auto;
  gap: 8px;
}
.ai-template-list {
  display: flex;
  flex-direction: column;
  gap: 2px;
  width: 300px;
  max-height: 320px;
  overflow-y: auto;
}
.ai-template-item {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 7px 9px;
  text-align: left;
  cursor: pointer;
  background: transparent;
  border: 0;
  border-radius: 8px;
}
.ai-template-item:hover {
  background: rgba(128, 128, 128, 0.12);
}
.ai-template-name {
  font-size: 13px;
  font-weight: 600;
  color: rgb(var(--base-text-color, 31 41 55));
}
.ai-template-desc {
  font-size: 12px;
  color: rgb(var(--base-text-color, 31 41 55) / 0.65);
}
.ai-hidden-input {
  display: none;
}
.ai-citations {
  margin: 6px 0 8px;
  padding: 8px 10px;
  border-radius: 8px;
  background: rgba(128, 128, 128, 0.08);
  font-size: 12px;
}
.ai-citations summary {
  cursor: pointer;
  font-weight: 500;
  opacity: 0.8;
}
.ai-citation-list {
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin-top: 6px;
}
.ai-citation-item {
  padding: 6px 8px;
  border-radius: 6px;
  background: rgba(128, 128, 128, 0.08);
}
.ai-citation-head {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-bottom: 2px;
}
.ai-citation-index {
  font-weight: 600;
}
.ai-citation-name {
  font-weight: 500;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.ai-citation-score {
  margin-left: auto;
  opacity: 0.55;
  font-size: 11px;
}
.ai-citation-text {
  opacity: 0.75;
  line-height: 1.5;
  word-break: break-word;
}
</style>
