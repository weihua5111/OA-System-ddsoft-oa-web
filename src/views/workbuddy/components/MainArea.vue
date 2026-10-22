<script setup lang="ts">
/**
 * WorkAi 主聊天区域组件
 * 包含：模式标签、智能任务表单、聊天输入框、+号弹出菜单、模型选择弹窗、自定义模型弹窗
 */
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue';
// NaiveUI 组件（项目 UI 框架）
import { NDatePicker, NInput, NSelect, NTimePicker, useMessage } from 'naive-ui';
import { Icon } from '@iconify/vue';
import { DEFAULT_MODEL, MODEL_LIST, MODE_TABS, SKILL_TAGS, buildMockReply } from '../mock-data';
import type { ModeTab, ModelItem, SkillTag, TaskConnector, TaskSkill } from '../types';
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

/** 选择技能：仅本地选中，并轻提示需在后台配置 API Key（非阻塞提示，不用确认框） */
function selectSkill(skill: SkillTag) {
  activeSkillKey.value = skill.key;
  skillPopoverVisible.value = false;
  // TODO: 接入真实技能调用前，先提示配置
  message.warning('请在后台配置AI的API Key后方可使用，如有不明请联系工作人员。');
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

// ========== 智能体对话状态 ==========

/** 对话消息列表（绑定当前激活会话，点击侧边栏会话可切换不同对话） */
const messages = sessionStore.activeMessages;
/** 智能体是否正在"思考/生成"（显示打字动画） */
const isAgentThinking = ref(false);
/** 消息列表滚动容器引用 */
const messageListRef = ref<HTMLDivElement | null>(null);
/** 模拟回复定时器（组件卸载时清理，避免内存泄漏） */
let replyTimer: number | undefined;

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

/** 模拟智能体回复（接入真实对话接口前的占位实现） */
function simulateAgentReply(userText: string) {
  isAgentThinking.value = true;
  scrollToBottom();
  // 延迟模拟"思考中" → "回复"的过程
  replyTimer = window.setTimeout(() => {
    isAgentThinking.value = false;
    messages.value.push({
      id: genMessageId(),
      role: 'assistant',
      content: buildMockReply(userText, activeSkill.value.label),
      time: formatTime(new Date())
    });
    scrollToBottom();
  }, 1200);
}

/** 发送消息：追加用户消息并模拟智能体回复 */
function handleSend() {
  const text = inputValue.value.trim();
  if (!text) return;
  // 【临时占位提示】接入真实 AI API Key 后可移除本条 —— 与选择技能时的提示保持一致
  message.warning('请在后台配置AI的API Key后方可使用，如有不明请联系工作人员。');
  // 0. 若当前无激活会话（欢迎页首次发送），则自动在侧边栏会话列表新建一条会话（标题由首句总结生成）
  const hasActive = Boolean(sessionStore.activeId.value);
  if (activeMode.value === 'chat' && !hasActive) {
    sessionStore.addSession(makeSessionTitle(text));
  }
  // 1. 追加用户消息，进入对话页
  messages.value.push({
    id: genMessageId(),
    role: 'user',
    content: text,
    time: formatTime(new Date())
  });
  inputValue.value = '';
  autoResizeTextarea();
  scrollToBottom();
  // 2. 模拟智能体回复（显示"思考中"动画）
  simulateAgentReply(text);
}

/** 新对话：取消未完成的模拟回复并回到欢迎页（历史会话消息保留在 store，不丢失） */
function resetConversation() {
  if (replyTimer) {
    window.clearTimeout(replyTimer);
    replyTimer = undefined;
  }
  isAgentThinking.value = false;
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

// ========== 模型选择弹窗 ==========

/** 模型选择弹窗显示状态 */
const modelPopoverVisible = ref(false);
/** 当前选中的模型 */
const activeModelKey = ref<string>(DEFAULT_MODEL.key);
const activeModel = computed(() => MODEL_LIST.find(m => m.key === activeModelKey.value) || DEFAULT_MODEL);
/** 自定义模型弹窗显示状态 */
const customModelModalVisible = ref(false);
/** 提供商 */
const customProvider = ref('Kimi Coding Plan');
/** 提供商选项（NaiveUI NSelect options） */
const PROVIDER_OPTIONS = [
  { label: 'Kimi Coding Plan', value: 'Kimi Coding Plan' },
  { label: 'Moonshot AI', value: 'Moonshot AI' },
  { label: 'Volcengine Ark', value: 'Volcengine Ark' },
  { label: 'Azure OpenAI', value: 'Azure OpenAI' },
  { label: '自建 OpenAI 兼容服务', value: '自建 OpenAI 兼容服务' }
];
/** API Key */
const customApiKey = ref('');
/** 模型名称 */
const customModelName = ref('Kimi K2.6');

/** 打开模型选择弹窗 */
function openModelPopover() {
  modelPopoverVisible.value = !modelPopoverVisible.value;
}

/** 选择一个模型：本地选中并轻提示配置 API Key（与技能选择提示一致，非阻塞） */
function selectModel(model: ModelItem) {
  activeModelKey.value = model.key;
  modelPopoverVisible.value = false;
  message.warning('请在后台配置AI的API Key后方可使用，如有不明请联系工作人员。');
}

/** 打开自定义模型弹窗 */
function openCustomModelModal() {
  modelPopoverVisible.value = false;
  customModelModalVisible.value = true;
}

/** 关闭自定义模型弹窗 */
function closeCustomModelModal() {
  customModelModalVisible.value = false;
}

/** 保存自定义模型：改为文字提示，不用弹对话框（非阻塞，不影响当前操作） */
function saveCustomModel() {
  // TODO: 调用后端添加自定义模型
  customModelModalVisible.value = false;
  message.success(`已保存自定义模型：${customModelName.value}`);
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
  // 清理模拟回复定时器，避免组件卸载后仍触发更新
  if (replyTimer) {
    window.clearTimeout(replyTimer);
    replyTimer = undefined;
  }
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
            <!-- 历史消息 -->
            <div v-for="msg in messages" :key="msg.id" class="message" :class="`message--${msg.role}`">
              <!-- 智能体头像（仅助理消息显示） -->
              <div v-if="msg.role === 'assistant'" class="message__avatar">
                <Icon icon="ion:sparkles-outline" aria-hidden="true" />
              </div>
              <div class="message__content">
                <div class="message__bubble">{{ msg.content }}</div>
                <div class="message__meta">{{ msg.time }}</div>
              </div>
            </div>

            <!-- 智能体"思考中"打字动画 -->
            <div v-if="isAgentThinking" class="message message--assistant">
              <div class="message__avatar">
                <Icon icon="ion:sparkles-outline" aria-hidden="true" />
              </div>
              <div class="message__content">
                <div class="message__bubble">
                  <span class="thinking-dots">
                    <span class="dot" />
                    <span class="dot" />
                    <span class="dot" />
                  </span>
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

                <!-- 模型选择 -->
                <div style="position: relative; display: inline-block" data-model-btn>
                  <button class="select-btn" type="button" @click.stop="openModelPopover">
                    <span class="select-icon">
                      <Icon :icon="activeModel.icon" aria-hidden="true" />
                    </span>
                    <span>{{ activeModel.label }}</span>
                    <span class="select-caret">
                      <Icon icon="ion:chevron-down-outline" aria-hidden="true" />
                    </span>
                  </button>

                  <!-- 模型列表弹窗 -->
                  <div v-if="modelPopoverVisible" class="model-popover" @click.stop>
                    <div
                      v-for="model in MODEL_LIST"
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
                        <span v-if="!model.isFree" class="model-item__price">
                          {{ model.price }}
                        </span>
                      </div>
                      <div class="model-item__right">
                        <span v-if="model.desc" class="model-item__desc">{{ model.desc }}</span>
                        <span v-if="activeModelKey === model.key" class="model-item__check">
                          <Icon icon="ion:checkmark-circle" aria-hidden="true" />
                        </span>
                      </div>
                    </div>

                    <div class="model-popover__divider" />

                    <div
                      class="model-popover__custom"
                      role="button"
                      tabindex="0"
                      @click="openCustomModelModal"
                      @keydown.enter.prevent="($event.currentTarget as HTMLElement)?.click()"
                      @keydown.space.prevent="($event.currentTarget as HTMLElement)?.click()"
                    >
                      <Icon icon="ion:add-circle-outline" aria-hidden="true" />
                      <span>配置自定义模型</span>
                    </div>
                  </div>
                </div>

                <!-- 语音输入按钮 -->
                <button class="icon-btn" type="button" title="语音输入">
                  <Icon icon="ion:mic-outline" aria-hidden="true" />
                </button>

                <!-- 发送按钮（有内容时高亮可发送） -->
                <button
                  class="send-btn"
                  :class="{ 'is-enabled': canSend }"
                  type="button"
                  title="发送 (Enter)"
                  @click="handleSend"
                >
                  <Icon icon="ion:send-outline" aria-hidden="true" />
                </button>
              </div>
            </div>
          </div>
        </div>
      </template>
    </div>

    <!-- ========== 自定义模型弹窗（Modal） ========== -->
    <Teleport to="body">
      <div
        v-if="customModelModalVisible"
        class="custom-model-modal__mask"
        role="button"
        tabindex="0"
        @click.self="closeCustomModelModal"
        @keydown.enter.prevent="($event.currentTarget as HTMLElement)?.click()"
        @keydown.space.prevent="($event.currentTarget as HTMLElement)?.click()"
      >
        <div class="custom-model-modal">
          <div class="custom-model-modal__header">
            添加模型
            <span class="header-hint">(仅支持 OpenAI 兼容协议 API)</span>
          </div>

          <div class="custom-model-modal__body">
            <div class="form-row">
              <label class="form-label">
                提供商
                <span
                  class="form-link"
                  role="button"
                  tabindex="0"
                  @click="message.info('提供商文档即将上线')"
                  @keydown.enter.prevent="($event.currentTarget as HTMLElement)?.click()"
                  @keydown.space.prevent="($event.currentTarget as HTMLElement)?.click()"
                >
                  查看文档
                </span>
              </label>
              <NSelect v-model:value="customProvider" :options="PROVIDER_OPTIONS" placeholder="选择提供商" />
            </div>

            <div class="form-row">
              <label class="form-label">API Key</label>
              <NInput
                v-model:value="customApiKey"
                type="password"
                show-password-on="click"
                placeholder="输入你的 API Key"
              />
            </div>

            <div class="form-row">
              <label class="form-label">模型名称</label>
              <NInput v-model:value="customModelName" placeholder="Kimi K2.6" />
            </div>
          </div>

          <div class="custom-model-modal__footer">
            <button class="btn-ghost" type="button" @click="closeCustomModelModal">取消</button>
            <button class="btn-primary" type="button" @click="saveCustomModel">保存</button>
          </div>
        </div>
      </div>
    </Teleport>
  </section>
</template>
