<script setup lang="ts">
/**
 * 20261229-chenweihua：AI 工作台「智能对话」主区
 * 保留原 WorkAi 的流式对话、模型选择、技能标签、常用模板带入；
 * 工作台概览/用量、助理/自动化/模板管理已去重，分别由 /ai/dashboard 与 /ai 对应页面承载。
 */
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import { useMessage } from 'naive-ui';
import { Icon } from '@iconify/vue';
import { WORKAI_ERROR_CODE, fetchWorkAiModels, streamWorkAiChat } from '@/service/api/workai';
import type { WorkAiModel } from '@/service/api/workai';
import { SKILL_TAGS, TEMPLATE_LIST } from './mock-data';
import type { ChatMessage, SkillTag, TemplateItem } from './types';
import { makeSessionTitle, useChatStore } from './use-chat-store';

/** 轻提示（非阻塞，替代 alert 确认框） */
const message = useMessage();
const router = useRouter();

/** 会话列表 store（发送首句消息时自动新建会话） */
const sessionStore = useChatStore();

/** 当前选中的技能 key（默认审批智能化） */
const activeSkillKey = ref<string>('approval');
/** 当前选中技能（含图标/文案） */
const activeSkill = computed(() => SKILL_TAGS.find(s => s.key === activeSkillKey.value) || SKILL_TAGS[0]);
/** 技能下拉弹窗显示状态 */
const skillPopoverVisible = ref(false);

/** 打开/关闭技能下拉弹窗 */
function toggleSkillPopover() {
  skillPopoverVisible.value = !skillPopoverVisible.value;
}

/**
 * 选择技能：本地选中即可生效。
 * 技能名会随对话请求带给后端，由后端拼进系统提示词（不需要用户先配 API Key）。
 */
function selectSkill(skill: SkillTag) {
  activeSkillKey.value = skill.key;
  skillPopoverVisible.value = false;
}

/** 聊天输入框引用 */
const textareaRef = ref<HTMLTextAreaElement | null>(null);

/** 输入内容 */
const inputValue = ref('');

/** 是否有可发送内容（输入框非空时发送按钮可点） */
const canSend = computed(() => inputValue.value.trim().length > 0);

/** 自动调整 textarea 高度 */
function autoResizeTextarea() {
  const el = textareaRef.value;
  if (!el) return;
  nextTick(() => {
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 240)}px`;
  });
}

// 监听模板预填请求：填入输入框、聚焦并清空标记
watch(
  () => sessionStore.pendingInput.value,
  text => {
    if (!text) return;
    inputValue.value = text;
    sessionStore.pendingInput.value = '';
    autoResizeTextarea();
    nextTick(() => textareaRef.value?.focus());
  }
);

/** 常用模板弹窗显示状态 */
const templatePopoverVisible = ref(false);

/** 打开/关闭常用模板弹窗 */
function toggleTemplatePopover() {
  templatePopoverVisible.value = !templatePopoverVisible.value;
}

/** 点击模板：将提示词带入输入框并聚焦，方便用户继续编辑后发送 */
function applyTemplate(tpl: TemplateItem) {
  inputValue.value = tpl.prompt;
  templatePopoverVisible.value = false;
  autoResizeTextarea();
  nextTick(() => textareaRef.value?.focus());
}

/** 跳转到 /ai 下已去重的对应功能页 */
function goPage(path: string) {
  router.push(path);
}

// 模型选择

/** 模型选择弹窗显示状态 */
const modelPopoverVisible = ref(false);
/** 后端下发的可用模型（未配置时为空数组） */
const modelList = ref<WorkAiModel[]>([]);
/** 模型列表是否正在加载 */
const modelLoading = ref(false);
/** 当前选中的模型 key（形如「供应商键:模型名」） */
const activeModelKey = ref<string>('');
/** 当前选中模型（列表为空时为 null，模板据此显示「未配置」） */
const activeModel = computed<WorkAiModel | null>(
  () => modelList.value.find(m => m.key === activeModelKey.value) ?? modelList.value[0] ?? null
);

/**
 * 拉取可用模型。
 *
 * 失败时不回落到前端假列表 —— 假列表会让用户选到一个根本调不通的模型，
 * 比「加载失败」更难解释；这里保留空态并提示去后台配置。
 */
async function loadModels() {
  modelLoading.value = true;
  try {
    const list = await fetchWorkAiModels();
    modelList.value = list;
    const stillValid = list.some(m => m.key === activeModelKey.value);
    if (!stillValid) {
      activeModelKey.value = list[0]?.key ?? '';
    }
  } catch (error) {
    const reason = error instanceof Error ? error.message : '未知错误';
    message.error(`模型列表加载失败：${reason}`);
  } finally {
    modelLoading.value = false;
  }
}

// 组件挂载即拉一次：进入页面就要知道「有没有可用模型」，而不是等用户发第一句才发现
loadModels();

// 智能体对话状态

/** 对话消息列表（绑定当前激活会话，点击侧边栏会话可切换不同对话） */
const messages = sessionStore.activeMessages;
/** 是否正在生成：true 时发送按钮切换为「停止生成」，输入框暂时禁止重复提交 */
const isStreaming = ref(false);
/** 正在流式写入的助理消息在列表中的下标（-1 表示当前没有进行中的回复） */
const streamingIndex = ref(-1);
/** 中断控制器：点「停止生成」或离开页面时 abort，后端读到断开就停止上游推理 */
let abortController: AbortController | null = null;
/** 消息列表滚动容器引用 */
const messageListRef = ref<HTMLDivElement | null>(null);

/** 是否有历史消息（用于切换欢迎区/对话页） */
const hasMessages = computed(() => messages.value.length > 0);
/** 是否处于对话页（有消息时展示消息列表） */
const isConversationView = computed(() => messages.value.length > 0);

/** 生成消息唯一标识 */
function genMessageId(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

/** 格式化时间为 HH:mm */
function formatTime(d: Date): string {
  const hh = `${d.getHours()}`.padStart(2, '0');
  const mm = `${d.getMinutes()}`.padStart(2, '0');
  return `${hh}:${mm}`;
}

/** 消息列表滚动到底部（新消息/回复后调用） */
function scrollToBottom() {
  nextTick(() => {
    const el = messageListRef.value;
    if (el) el.scrollTop = el.scrollHeight;
  });
}

/**
 * 把本轮之前的历史正文整理成请求体（system 提示由后端拼，前端不重复传）。
 *
 * 这里也做一次裁剪：后端同样会裁，但前端不裁的话，一轮长会话每次追问都要把
 * 几十条历史整段序列化上传（100 条 × 2KB ≈ 200KB/次），纯属白耗带宽与序列化时间。
 * 口径与后端默认值对齐：最多 20 条、合计 12000 字符，从最近往前取。
 */
function buildHistory(): { role: 'user' | 'assistant'; content: string }[] {
  const maxMessages = 20;
  const maxChars = 12000;
  const source = messages.value.filter(item => item.content.trim().length > 0);
  const kept: { role: 'user' | 'assistant'; content: string }[] = [];
  let chars = 0;
  let cursor = source.length - 1;
  while (cursor >= 0 && kept.length < maxMessages) {
    const item = source[cursor];
    const role: 'user' | 'assistant' = item.role === 'assistant' ? 'assistant' : 'user';
    if (chars + item.content.length > maxChars) break;
    chars += item.content.length;
    kept.unshift({ role, content: item.content });
    cursor -= 1;
  }
  return kept;
}

/** 向正在生成的助理消息追加文本（走数组下标，保证触发响应式更新） */
function appendToStreaming(text: string) {
  const index = streamingIndex.value;
  if (index < 0) return;
  messages.value[index].content += text;
}

/** 上报流式错误：未配置模型属于「配置问题」，用 warning 并给出明确指引，其余用 error */
function handleStreamFailure(error: { code: string; message: string; retryable: boolean }) {
  const hint =
    error.code === WORKAI_ERROR_CODE.providerUnconfigured
      ? '尚未配置可用模型，请联系管理员配置模型地址、密钥与模型名称'
      : error.message;
  message.warning(hint);
  appendToStreaming(`⚠️ ${hint}`);
}

/**
 * 发送消息：真实调用后端流式对话接口。
 *
 * 顺序：无会话则先建会话 → 追加用户消息 → 追加助理占位气泡 → 逐帧写入 delta。
 * 失败时不清空气泡，而是把错误写进气泡，用户能看到「问过什么、为什么没答」。
 */
async function handleSend() {
  const text = inputValue.value.trim();
  if (!text || isStreaming.value) return;

  // 0. 欢迎页首次发送时自动新建会话（标题由首句总结生成，与侧边栏联动）
  if (!sessionStore.activeId.value) {
    sessionStore.addSession(makeSessionTitle(text));
  }
  // 1. 历史快照必须在插入本轮消息之前取，否则当前输入会被重复送两遍
  const history = buildHistory();
  messages.value.push({
    id: genMessageId(),
    role: 'user',
    content: text,
    time: formatTime(new Date())
  });
  const assistantMessage: ChatMessage = {
    id: genMessageId(),
    role: 'assistant',
    content: '',
    time: formatTime(new Date())
  };
  messages.value.push(assistantMessage);
  streamingIndex.value = messages.value.length - 1;
  isStreaming.value = true;

  inputValue.value = '';
  autoResizeTextarea();
  scrollToBottom();

  const selectedModel = activeModel.value;
  abortController = new AbortController();

  /**
   * delta 合并写入：模型一秒可能吐上百个 delta，逐帧写 messages 会触发同等次数的
   * 响应式更新 + 滚动重排（长回答越滚越慢）。这里先攒进 pending，由 rAF 合并成
   * 每帧最多一次渲染，肉眼仍是逐字效果，但渲染次数从「按 token」降到「按帧」。
   */
  let pending = '';
  let pendingRaf = 0;
  const flushPending = () => {
    if (pendingRaf) {
      cancelAnimationFrame(pendingRaf);
      pendingRaf = 0;
    }
    if (!pending) return;
    appendToStreaming(pending);
    pending = '';
    scrollToBottom();
  };
  const scheduleFlush = () => {
    if (pendingRaf) return;
    pendingRaf = requestAnimationFrame(() => {
      pendingRaf = 0;
      if (!pending) return;
      appendToStreaming(pending);
      pending = '';
      scrollToBottom();
    });
  };

  try {
    await streamWorkAiChat(
      {
        conversationId: sessionStore.activeId.value ?? undefined,
        providerKey: selectedModel?.providerKey,
        // 后端模型目录的 key 形如「供应商键:模型名」，这里只取模型名部分
        modelKey: selectedModel ? selectedModel.key.split(':').slice(1).join(':') : undefined,
        content: text,
        history,
        skillLabel: activeSkill.value?.label
      },
      {
        onDelta: chunk => {
          pending += chunk;
          scheduleFlush();
        },
        onUsage: usage => {
          // usage 事件总在 delta 之后到达：先把残余文本落盘，再写用量，顺序不会错
          flushPending();
          const index = streamingIndex.value;
          if (index < 0) return;
          messages.value[index].usage = usage.known ? `${usage.totalTokens} tokens` : '用量未知';
        },
        onError: error => {
          flushPending();
          handleStreamFailure(error);
        }
      },
      abortController.signal
    );
  } catch (error) {
    flushPending();
    if (error instanceof DOMException && error.name === 'AbortError') {
      appendToStreaming('（已停止生成）');
    } else {
      const reason = error instanceof Error ? error.message : '未知错误';
      message.error(`对话失败：${reason}`);
      appendToStreaming('（生成失败，请稍后重试）');
    }
  } finally {
    flushPending();
    // 上游一个字都没返回时移除空气泡，避免会话里留下一条空白消息
    const index = streamingIndex.value;
    if (index >= 0 && messages.value[index]?.content.trim() === '') {
      messages.value.splice(index, 1);
    }
    streamingIndex.value = -1;
    isStreaming.value = false;
    abortController = null;
  }
}

/** 停止生成：abort 请求 → 后端在下一帧检测到断开即停止上游推理 */
function handleStop() {
  abortController?.abort();
}

/** 新对话：中断进行中的生成并回到欢迎页（历史会话消息保留在 store，不丢失） */
function resetConversation() {
  abortController?.abort();
  sessionStore.closeActive();
}

/** 回车键发送（Shift+Enter换行） */
function handleTextareaKeydown(e: KeyboardEvent) {
  if (e.key === 'Enter' && !e.shiftKey) {
    e.preventDefault();
    handleSend();
  }
}

/** 点击文档外部关闭弹出菜单 */
function handleClickOutside(e: MouseEvent) {
  const target = e.target as HTMLElement;
  // 模板弹窗外部点击关闭
  const inTemplatePopover = target.closest('.template-popover');
  const inTemplateBtn = target.closest('[data-template-btn]');
  if (!inTemplatePopover && !inTemplateBtn) {
    templatePopoverVisible.value = false;
  }
  // 模型弹窗外部点击关闭
  const inModelPopover = target.closest('.model-popover');
  const inModelBtn = target.closest('[data-model-btn]');
  if (!inModelPopover && !inModelBtn) {
    modelPopoverVisible.value = false;
  }
  // 技能弹窗外部点击关闭
  const inSkillPopover = target.closest('.skill-popover');
  const inSkillBtn = target.closest('[data-skill-btn]');
  if (!inSkillPopover && !inSkillBtn) {
    skillPopoverVisible.value = false;
  }
}

// 模型选择弹窗交互

/** 打开/关闭模型选择弹窗 */
function openModelPopover() {
  modelPopoverVisible.value = !modelPopoverVisible.value;
}

/** 选择一个模型：真实生效（后续对话请求带上它的 providerKey / modelKey） */
function selectModel(model: WorkAiModel) {
  activeModelKey.value = model.key;
  modelPopoverVisible.value = false;
}

/** 模型与 API Key 只能在管理端由 admin 配置，页面内不再提供任何填 Key 入口 */
function showModelConfigHint() {
  modelPopoverVisible.value = false;
  message.info('模型与 API Key 统一由管理员在后台配置，普通用户无需填写。');
}

/** 点击文档外部关闭 模型选择弹窗 */
function handleModelPopoverOutside(e: MouseEvent) {
  const target = e.target as HTMLElement;
  if (!target.closest('.model-popover') && !target.closest('[data-model-btn]')) {
    modelPopoverVisible.value = false;
  }
}

// 注册全局点击事件，用于关闭弹出菜单
if (typeof window !== 'undefined') {
  window.addEventListener('click', handleClickOutside);
  window.addEventListener('click', handleModelPopoverOutside);
}

onBeforeUnmount(() => {
  // 离开页面即中断进行中的生成：否则上游会继续推理并计费
  abortController?.abort();
  if (typeof window !== 'undefined') {
    window.removeEventListener('click', handleClickOutside);
    window.removeEventListener('click', handleModelPopoverOutside);
  }
});
</script>

<template>
  <section class="workbuddy-main">
    <!-- 对话主区：欢迎区 + 消息列表 + 输入框 -->
    <div class="workbuddy-main__content" :class="{ 'is-conversation': isConversationView }">
      <!-- 欢迎标题 + 快捷入口（对话模式下有历史消息时隐藏） -->
      <div v-if="!hasMessages" class="workbuddy-main__welcome">
        <h1 class="welcome-title">你好，我是 AI 助手</h1>
        <h5 class="welcome-h5">
          支持智能对话、文档处理、审批智能化、数据分析与工作总结，也可以随时切换到智能助手、自动化任务与模板中心。
        </h5>
        <div class="workbuddy-main__quick-links">
          <button type="button" class="quick-link" @click="goPage('/ai/assistant')">
            <Icon icon="ion:chatbubbles-outline" aria-hidden="true" />
            <span>智能助手</span>
          </button>
          <button type="button" class="quick-link" @click="goPage('/ai/automation')">
            <Icon icon="ion:flash-outline" aria-hidden="true" />
            <span>自动化任务</span>
          </button>
          <button type="button" class="quick-link" @click="goPage('/ai/team-space')">
            <Icon icon="ion:apps-outline" aria-hidden="true" />
            <span>团队模板</span>
          </button>
        </div>
      </div>

      <!-- 智能体对话页：消息列表 -->
      <div v-if="hasMessages" class="workbuddy-main__conversation">
        <!-- 对话页头部：标题 + 新对话 -->
        <div class="conversation-header">
          <span class="conversation-header__title">智能对话</span>
          <button class="conversation-header__new" type="button" title="开始一段新对话" @click="resetConversation">
            <Icon icon="ion:add-outline" aria-hidden="true" />
            <span>新对话</span>
          </button>
        </div>

        <!-- 消息列表 -->
        <div ref="messageListRef" class="conversation-list">
          <!-- 历史消息（含正在流式输出的那条：内容为空时显示打字动画） -->
          <div v-for="(msg, idx) in messages" :key="msg.id" class="message" :class="`message--${msg.role}`">
            <!-- 智能体头像（仅助理消息显示） -->
            <div v-if="msg.role === 'assistant'" class="message__avatar">
              <Icon icon="ion:sparkles-outline" aria-hidden="true" />
            </div>
            <div class="message__content">
              <div class="message__bubble">
                <template v-if="msg.content">{{ msg.content }}</template>
                <span v-else-if="isStreaming && idx === streamingIndex" class="thinking-dots">
                  <span class="dot" />
                  <span class="dot" />
                  <span class="dot" />
                </span>
              </div>
              <div class="message__meta">
                {{ msg.time }}
                <template v-if="msg.usage">· {{ msg.usage }}</template>
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- 聊天输入框 -->
      <div class="workbuddy-main__chat-input-wrap">
        <div class="workbuddy-main__chat-input">
          <!-- 文本框 -->
          <div class="textarea-wrap">
            <textarea
              ref="textareaRef"
              v-model="inputValue"
              placeholder="今天帮你做些什么？ @ 引用对话文件，/ 调用技能与指令"
              rows="1"
              @input="autoResizeTextarea"
              @keydown="handleTextareaKeydown"
            />
          </div>

          <!-- 输入框操作栏 -->
          <div class="input-actions">
            <div class="actions-left">
              <!-- 常用模板带入（原 WorkAi 模板页整合为输入框左侧快捷弹层） -->
              <div class="popover-anchor" data-template-btn>
                <button
                  class="plus-btn"
                  type="button"
                  title="常用模板"
                  aria-label="常用模板"
                  @click.stop="toggleTemplatePopover"
                >
                  <Icon icon="ion:apps-outline" aria-hidden="true" />
                </button>
                <div v-if="templatePopoverVisible" class="template-popover" @click.stop>
                  <div class="template-popover__head">常用模板</div>
                  <div class="template-popover__list">
                    <div
                      v-for="tpl in TEMPLATE_LIST"
                      :key="tpl.key"
                      class="template-popover__item"
                      role="button"
                      tabindex="0"
                      @click="applyTemplate(tpl)"
                      @keydown.enter.prevent="($event.currentTarget as HTMLElement)?.click()"
                      @keydown.space.prevent="($event.currentTarget as HTMLElement)?.click()"
                    >
                      <span class="template-popover__icon">
                        <Icon :icon="tpl.icon" aria-hidden="true" />
                      </span>
                      <div class="template-popover__body">
                        <div class="template-popover__name">{{ tpl.name }}</div>
                        <div class="template-popover__desc">{{ tpl.desc }}</div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <div class="actions-right">
              <!-- 技能下拉（默认审批智能化）：位于模型选择按钮左侧 -->
              <div class="popover-anchor" data-skill-btn>
                <button class="select-btn" type="button" @click.stop="toggleSkillPopover">
                  <span class="select-icon">
                    <Icon :icon="activeSkill.icon" aria-hidden="true" />
                  </span>
                  <span>{{ activeSkill.label }}</span>
                  <span class="select-caret">
                    <Icon icon="ion:chevron-down-outline" aria-hidden="true" />
                  </span>
                </button>

                <!-- 技能列表弹窗 -->
                <div v-if="skillPopoverVisible" class="skill-popover" @click.stop>
                  <div
                    v-for="skill in SKILL_TAGS"
                    :key="skill.key"
                    class="skill-item"
                    :class="{ 'is-active': activeSkillKey === skill.key }"
                    role="button"
                    tabindex="0"
                    @click="selectSkill(skill)"
                    @keydown.enter.prevent="($event.currentTarget as HTMLElement)?.click()"
                    @keydown.space.prevent="($event.currentTarget as HTMLElement)?.click()"
                  >
                    <span class="skill-item__icon">
                      <Icon :icon="skill.icon" aria-hidden="true" />
                    </span>
                    <span class="skill-item__name">{{ skill.label }}</span>
                    <span v-if="activeSkillKey === skill.key" class="skill-item__check">
                      <Icon icon="ion:checkmark" aria-hidden="true" />
                    </span>
                  </div>
                </div>
              </div>

              <!-- 模型选择（列表来自后端，未配置时明确提示） -->
              <div class="popover-anchor" data-model-btn>
                <button class="select-btn" type="button" @click.stop="openModelPopover">
                  <span class="select-icon">
                    <Icon icon="ion:sparkles-outline" aria-hidden="true" />
                  </span>
                  <span>{{ modelLoading ? '加载中…' : activeModel?.label || '未配置模型' }}</span>
                  <span class="select-caret">
                    <Icon icon="ion:chevron-down-outline" aria-hidden="true" />
                  </span>
                </button>

                <!-- 模型列表弹窗 -->
                <div v-if="modelPopoverVisible" class="model-popover" @click.stop>
                  <div v-if="!modelList.length" class="model-item">
                    <div class="model-item__left">
                      <span class="model-item__name">暂无可用模型</span>
                    </div>
                    <div class="model-item__right">
                      <span class="model-item__desc">请联系管理员在后台配置</span>
                    </div>
                  </div>

                  <div
                    v-for="model in modelList"
                    :key="model.key"
                    class="model-item"
                    :class="{ 'is-active': activeModelKey === model.key }"
                    role="button"
                    tabindex="0"
                    @click="selectModel(model)"
                    @keydown.enter.prevent="($event.currentTarget as HTMLElement)?.click()"
                    @keydown.space.prevent="($event.currentTarget as HTMLElement)?.click()"
                  >
                    <div class="model-item__left">
                      <span class="model-item__name">{{ model.label }}</span>
                    </div>
                    <div class="model-item__right">
                      <span v-if="model.description" class="model-item__desc">{{ model.description }}</span>
                      <span v-if="activeModelKey === model.key" class="model-item__check">
                        <Icon icon="ion:checkmark-circle" aria-hidden="true" />
                      </span>
                    </div>
                  </div>

                  <div class="model-popover__divider" />

                  <!-- 普通用户不再有任何填 Key 入口：配置只在管理端由 admin 完成 -->
                  <div
                    class="model-popover__custom"
                    role="button"
                    tabindex="0"
                    @click="showModelConfigHint"
                    @keydown.enter.prevent="($event.currentTarget as HTMLElement)?.click()"
                    @keydown.space.prevent="($event.currentTarget as HTMLElement)?.click()"
                  >
                    <Icon icon="ion:information-circle-outline" aria-hidden="true" />
                    <span>模型由管理员配置</span>
                  </div>
                </div>
              </div>

              <!-- 语音输入按钮 -->
              <button class="icon-btn" type="button" title="语音输入">
                <Icon icon="ion:mic-outline" aria-hidden="true" />
              </button>

              <!-- 发送 / 停止生成：生成中同一个按钮变成「停止」，点一下即 abort 后端上游 -->
              <button
                class="send-btn"
                :class="{ 'is-enabled': canSend || isStreaming }"
                type="button"
                :title="isStreaming ? '停止生成' : '发送 (Enter)'"
                @click="isStreaming ? handleStop() : handleSend()"
              >
                <Icon :icon="isStreaming ? 'ion:stop-circle-outline' : 'ion:send-outline'" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  </section>
</template>
