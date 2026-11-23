<script setup lang="ts">
/**
 * WorkAi 主聊天区域组件
 * 包含：模式标签、智能任务表单、聊天输入框、+号弹出菜单、模型选择弹窗、自定义模型弹窗
 */
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue';
// NaiveUI 组件（项目 UI 框架）
import { NDatePicker, NInput, NSelect, NTimePicker, useMessage } from 'naive-ui';
import { Icon } from '@iconify/vue';
import { WORKAI_ERROR_CODE, fetchWorkAiModels, streamWorkAiChat } from '@/service/api/workai';
import type { WorkAiModel } from '@/service/api/workai';
import { MODE_TABS, SKILL_TAGS } from '../mock-data';
import type { ChatMessage, ModeTab, SkillTag, TaskConnector, TaskSkill } from '../types';
import { makeSessionTitle, useSessionStore } from '../use-session-store';
import AssistantPanel from './AssistantPanel.vue';
import TemplatePanel from './TemplatePanel.vue';
import PlusMenu from './PlusMenu.vue';

/** 轻提示（非阻塞，替代 alert 确认框） */
const message = useMessage();

/** 会话列表 store（发送首句消息时自动新建会话） */
const sessionStore = useSessionStore();

/** 当前主区视图（侧边栏导航驱动：assistant/template 为独立面板） */
const activeView = sessionStore.activeView;
/** 当前主区模式（chat=智能对话 / smart-task=智能任务） */
const activeMode = sessionStore.activeMode;

// 监听"助理/模板"预填请求：填入输入框、聚焦并清空标记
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

/** 模式切换处理（同步到 store，供侧边栏导航联动） */
function handleModeChange(mode: ModeTab) {
  sessionStore.setMode(mode.key);
}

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

/** +号菜单弹出状态 */
const plusMenuRef = ref<InstanceType<typeof PlusMenu> | null>(null);
const plusMenuVisible = ref(false);

// ========== 模型选择 ==========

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

// ========== 智能体对话状态 ==========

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
/** 是否处于对话页（聊天模式且有消息时展示） */
const isConversationView = computed(() => activeMode.value === 'chat' && messages.value.length > 0);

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
  if (activeMode.value === 'chat' && !sessionStore.activeId.value) {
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
  // 查找是否点击在 +号菜单/子菜单上
  const inPopover = target.closest('.plus-menu-popover, .submenu-popover');
  const inPlusBtn = target.closest('[data-plus-btn]');
  if (!inPopover && !inPlusBtn) {
    plusMenuVisible.value = false;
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

/** 打开/关闭 +号菜单 */
function togglePlusMenu() {
  plusMenuVisible.value = !plusMenuVisible.value;
}

// ========== 智能任务表单状态 ==========

/** 任务名称 */
const taskName = ref('');
/** 工作空间（可选） */
const taskWorkspace = ref('');
/** 提示词 */
const taskPrompt = ref('');
/** 选中的技能标签（智能任务表单内的 4 个标签：Auto/技能/召唤专家/完全访问权限） */
const selectedFormTags = ref<string[]>(['auto', 'full-permission']);

/** 切换表单标签 */
function toggleFormTag(key: string) {
  const idx = selectedFormTags.value.indexOf(key);
  if (idx >= 0) {
    selectedFormTags.value.splice(idx, 1);
  } else {
    selectedFormTags.value.push(key);
  }
}

/** 标签元数据（label/icon/color） */
const FORM_TAG_META = computed(() => [
  { key: 'auto', label: 'Auto', icon: 'ion:git-branch-outline', color: '#2563eb' },
  { key: 'skill', label: '技能', icon: 'ion:sparkles-outline', color: '#10b981' },
  { key: 'expert', label: '召唤专家', icon: 'ion:people-outline', color: '#8b5cf6' },
  { key: 'full-permission', label: '完全访问权限', icon: 'ion:shield-checkmark-outline', color: '#f59e0b' }
]);

/** 选中的连接器 key 列表（模拟勾选授权） */
const taskConnectorKeys = ref<string[]>(['qq-mail']);

/** 连接器面板是否展开（右侧抽屉） */
const connectorPanelVisible = ref(false);

/** 连接器全量列表（Mock） */
const TASK_CONNECTORS: TaskConnector[] = [
  { key: 'qq-mail', name: 'QQ邮箱', icon: '📧' },
  { key: 'tencent-doc', name: '腾讯文档', icon: '📘' },
  { key: 'tencent-meeting', name: '腾讯会议', icon: '🎥' },
  { key: 'wecom', name: '企业微信', icon: '💼' },
  { key: 'feishu', name: '飞书', icon: '🐦' },
  { key: 'dingtalk', name: '钉钉', icon: '📌' }
];

/** 切换连接器勾选 */
function toggleConnector(key: string) {
  const idx = taskConnectorKeys.value.indexOf(key);
  if (idx >= 0) {
    taskConnectorKeys.value.splice(idx, 1);
  } else {
    taskConnectorKeys.value.push(key);
  }
}

/** 执行频率：周期/按间隔/单次 */
const taskScheduleType = ref<'period' | 'interval' | 'once'>('period');
/** 周期：每天/每周/每月 */
const taskPeriodType = ref<'daily' | 'weekly' | 'monthly'>('daily');
/** 周期时间（时间戳，NaiveUI NTimePicker 使用） */
const taskPeriodTime = ref<number>(8 * 3600 + 49 * 60); // 默认 08:49 → 31740 秒
/** 每周几（1=周一 … 7=周日） */
const taskWeekday = ref<number>(1);
/** 每月几日（1-31） */
const taskMonthDay = ref<number>(1);
/** 间隔（小时） */
const taskIntervalHours = ref(2);
/** 单次日期时间（时间戳） */
const taskOnceDateTime = ref<number>(Date.now());
/** 是否启用有效期 */
const enableEffectivePeriod = ref(false);
/** 生效开始日期（时间戳） */
const effectiveStart = ref<number | null>(null);
/** 生效结束日期（时间戳） */
const effectiveEnd = ref<number | null>(null);

/** 星期选项（NaiveUI NSelect options） */
const WEEKDAY_OPTIONS = [
  { label: '周一', value: 1 },
  { label: '周二', value: 2 },
  { label: '周三', value: 3 },
  { label: '周四', value: 4 },
  { label: '周五', value: 5 },
  { label: '周六', value: 6 },
  { label: '周日', value: 7 }
];

/** 月日期选项（1-31） */
const MONTH_DAY_OPTIONS = Array.from({ length: 31 }, (_, i) => ({
  label: `${i + 1}日`,
  value: i + 1
}));

// ========== 模型选择弹窗交互 ==========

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
    <!-- 侧边栏导航到的独立面板：助理页 / 常用模板页 -->
    <div v-if="activeView === 'assistant'" class="workbuddy-main__subpage">
      <AssistantPanel />
    </div>
    <div v-else-if="activeView === 'template'" class="workbuddy-main__subpage">
      <TemplatePanel />
    </div>
    <!-- 会话页（新建会话、自动化）：欢迎区 + 智能任务表单 + 聊天视图 + 输入框 -->
    <div v-else class="workbuddy-main__content" :class="{ 'is-conversation': isConversationView }">
      <!-- 欢迎标题 + 模式标签（对话模式下有历史消息时隐藏，切换为对话页） -->
      <div v-if="activeMode === 'smart-task' || !hasMessages" class="workbuddy-main__welcome">
        <h1 class="welcome-title">WorkAi, 我帮你</h1>
        <h5 class="welcome-h5">
          WorkAi,帮你定时执行工作任务、智能审核、自动执行任务、总结与汇报工作、整理数据等常见工作
        </h5>
        <div class="workbuddy-main__mode-tabs">
          <div
            v-for="mode in MODE_TABS"
            :key="mode.key"
            class="mode-tab"
            :class="{ 'is-active': activeMode === mode.key }"
            role="button"
            tabindex="0"
            @click="handleModeChange(mode)"
            @keydown.enter.prevent="($event.currentTarget as HTMLElement)?.click()"
            @keydown.space.prevent="($event.currentTarget as HTMLElement)?.click()"
          >
            <span class="mode-icon">
              <Icon :icon="mode.icon" aria-hidden="true" />
            </span>
            <span>{{ mode.label }}</span>
          </div>
        </div>
      </div>

      <!-- ========== 智能任务 Tab 页：表单式 ========== -->
      <div v-if="activeMode === 'smart-task'" class="workbuddy-main__smart-task">
        <!-- 名称 -->
        <div class="form-row">
          <label class="form-label">名称</label>
          <NInput v-model:value="taskName" placeholder="为你的智能任务起一个名字" />
        </div>

        <!-- 提示词 -->
        <div class="form-row">
          <label class="form-label">提示词</label>
          <NInput
            v-model:value="taskPrompt"
            type="textarea"
            :autosize="{ minRows: 3, maxRows: 8 }"
            placeholder="描述你希望这个任务完成什么"
          />
        </div>

        <!-- 表单标签：Auto / 技能 / 召唤专家 / 完全访问权限 -->
        <div class="form-tags">
          <div
            v-for="tag in FORM_TAG_META"
            :key="tag.key"
            class="form-tag"
            :class="{ 'is-active': selectedFormTags.includes(tag.key) }"
            :style="{
              background: selectedFormTags.includes(tag.key)
                ? `${tag.color}18`
                : 'var(--n-card-color, var(--wb-surface))',
              borderColor: selectedFormTags.includes(tag.key) ? tag.color : 'var(--n-border-color, var(--wb-line))',
              color: 'var(--wb-text-1)'
            }"
            role="button"
            tabindex="0"
            @click="toggleFormTag(tag.key)"
            @keydown.enter.prevent="($event.currentTarget as HTMLElement)?.click()"
            @keydown.space.prevent="($event.currentTarget as HTMLElement)?.click()"
          >
            <Icon :icon="tag.icon" aria-hidden="true" />
            <span>{{ tag.label }}</span>
          </div>
        </div>

        <!-- 连接器：点击按钮展开右侧面板 -->
        <div class="form-row form-row--block">
          <label class="form-label">
            连接器
            <span class="form-label__hint">(勾选即授权该连接器在任务中免确认使用)</span>
            <span
              class="form-label__link"
              role="button"
              tabindex="0"
              @click="connectorPanelVisible = !connectorPanelVisible"
              @keydown.enter.prevent="($event.currentTarget as HTMLElement)?.click()"
              @keydown.space.prevent="($event.currentTarget as HTMLElement)?.click()"
            >
              {{ connectorPanelVisible ? '收起' : '展开' }}
              ({{ taskConnectorKeys.length }})
            </span>
          </label>
          <!-- 连接器右侧面板（点击展开才显示） -->
          <div v-if="connectorPanelVisible" class="connector-panel">
            <div class="connector-group">
              <div
                v-for="conn in TASK_CONNECTORS"
                :key="conn.key"
                class="connector-item"
                :class="{ 'is-checked': taskConnectorKeys.includes(conn.key) }"
                role="button"
                tabindex="0"
                @click="toggleConnector(conn.key)"
                @keydown.enter.prevent="($event.currentTarget as HTMLElement)?.click()"
                @keydown.space.prevent="($event.currentTarget as HTMLElement)?.click()"
              >
                <span class="connector-icon">{{ conn.icon }}</span>
                <span>{{ conn.name }}</span>
                <span class="connector-check">
                  <Icon v-if="taskConnectorKeys.includes(conn.key)" icon="ion:checkmark-outline" aria-hidden="true" />
                  <span v-else class="connector-check__box" />
                </span>
              </div>
            </div>
          </div>
        </div>

        <!-- 执行频率 -->
        <div class="form-row form-row--block">
          <label class="form-label">
            执行频率
            <span class="form-label__hint">(建议避开上午高峰时段，高峰排队慢; 选择非高峰时段更稳定)</span>
          </label>
          <div class="schedule-tabs">
            <div
              v-for="t in ['period', 'interval', 'once'] as const"
              :key="t"
              class="schedule-tab"
              :class="{ 'is-active': taskScheduleType === t }"
              role="button"
              tabindex="0"
              @click="taskScheduleType = t"
              @keydown.enter.prevent="($event.currentTarget as HTMLElement)?.click()"
              @keydown.space.prevent="($event.currentTarget as HTMLElement)?.click()"
            >
              {{ t === 'period' ? '周期' : t === 'interval' ? '按间隔' : '单次' }}
            </div>
          </div>

          <!-- 周期：每天/每周/每月 -->
          <div v-if="taskScheduleType === 'period'" class="schedule-inline">
            <NSelect
              v-model:value="taskPeriodType"
              :options="[
                { label: '每天', value: 'daily' },
                { label: '每周', value: 'weekly' },
                { label: '每月', value: 'monthly' }
              ]"
              style="width: 100px"
            />
            <!-- 每周：选择星期几 -->
            <NSelect
              v-if="taskPeriodType === 'weekly'"
              v-model:value="taskWeekday"
              :options="WEEKDAY_OPTIONS"
              style="width: 90px"
            />
            <!-- 每月：选择几日 -->
            <NSelect
              v-if="taskPeriodType === 'monthly'"
              v-model:value="taskMonthDay"
              :options="MONTH_DAY_OPTIONS"
              style="width: 90px"
            />
            <!-- 时间选择 -->
            <NTimePicker v-model:value="taskPeriodTime" format="HH:mm" style="width: 110px" />
            <button class="icon-btn" type="button" title="循环">
              <Icon icon="ion:repeat-outline" aria-hidden="true" />
            </button>
          </div>

          <!-- 按间隔 -->
          <div v-else-if="taskScheduleType === 'interval'" class="schedule-inline">
            <span class="schedule-label">每</span>
            <NInput v-model:value="taskIntervalHours" type="text" style="width: 80px" />
            <span class="schedule-label">小时执行一次</span>
          </div>

          <!-- 单次 -->
          <div v-else class="schedule-inline">
            <NDatePicker v-model:value="taskOnceDateTime" type="datetime" style="width: 220px" />
          </div>
        </div>

        <!-- 生效日期区间 -->
        <div class="form-row form-row--block">
          <label class="form-label">
            生效日期区间
            <span class="form-label__hint">(可选，留空表示始终生效)</span>
          </label>
          <div class="date-range">
            <NDatePicker v-model:value="effectiveStart" type="date" placeholder="选择生效日期 (开始)" style="flex: 1" />
            <span class="date-range__sep">至</span>
            <NDatePicker v-model:value="effectiveEnd" type="date" placeholder="选择生效日期 (结束)" style="flex: 1" />
          </div>
        </div>

        <!-- 提交按钮 -->
        <div class="form-actions">
          <button class="form-submit" type="button" @click="handleSend">创建智能任务</button>
        </div>
      </div>

      <!-- ========== 非智能任务 Tab：聊天视图 ========== -->
      <template v-else>
        <!-- ========== 智能体对话页：消息列表 ========== -->
        <div v-if="hasMessages" class="workbuddy-main__conversation">
          <!-- 对话页头部：模式切换 + 新对话 -->
          <div class="conversation-header">
            <div class="conversation-header__tabs">
              <div
                v-for="mode in MODE_TABS"
                :key="mode.key"
                class="mode-tab"
                :class="{ 'is-active': activeMode === mode.key }"
                role="button"
                tabindex="0"
                @click="handleModeChange(mode)"
                @keydown.enter.prevent="($event.currentTarget as HTMLElement)?.click()"
                @keydown.space.prevent="($event.currentTarget as HTMLElement)?.click()"
              >
                <span class="mode-icon">
                  <Icon :icon="mode.icon" aria-hidden="true" />
                </span>
                <span>{{ mode.label }}</span>
              </div>
            </div>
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
                <!-- +号按钮 + 弹出菜单 -->
                <div style="position: relative; display: inline-block" data-plus-btn>
                  <button
                    class="plus-btn"
                    type="button"
                    title="添加文件 / 模式 / 专家 / 技能 / 连接器"
                    @click.stop="togglePlusMenu"
                  >
                    <Icon icon="ion:add-outline" aria-hidden="true" />
                  </button>
                  <!-- 弹出菜单 -->
                  <div
                    v-if="plusMenuVisible"
                    style="position: absolute; left: 0; bottom: calc(100% + 10px); z-index: 50"
                  >
                    <PlusMenu ref="plusMenuRef" />
                  </div>
                </div>
              </div>

              <div class="actions-right">
                <!-- 技能下拉（默认审批智能化）：位于模型选择按钮左侧 -->
                <div style="position: relative; display: inline-block" data-skill-btn>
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

                <!-- 模型选择（列表来自后端 /workai/models，未配置时明确提示） -->
                <div style="position: relative; display: inline-block" data-model-btn>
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
      </template>
    </div>
  </section>
</template>
