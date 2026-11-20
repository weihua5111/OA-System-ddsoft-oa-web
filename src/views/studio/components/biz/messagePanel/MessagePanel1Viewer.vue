<!--
  20261006-chenweihua
  MessagePanel1Viewer — 消息中心
  待办/通知/提醒 三 Tab + 未读数徽标 + 消息列表
  20261006-chenweihua: 接入统一标题栏契约（showBuiltinTitle/builtinMore）；新增"全部已读"入口
-->
<script setup lang="ts">
/**
 * 20261006-chenweihua
 * 消息中心：三 Tab 消息列表
 */
import { computed, ref } from 'vue';
import PanelHeader from '../shared/PanelHeader.vue';
import type { MoreAction } from '../shared/PanelHeader.vue';
import { resolveBizList } from '../../../core/data/bizData';

interface Message {
  id: number;
  title: string;
  content: string;
  time: string;
  isRead: boolean;
  icon: string;
  bgColor: string;
}
interface MessagePanel1Config {
  title?: string;
  showBuiltinTitle?: boolean;
  builtinMore?: MoreAction;
  todoMessages?: Message[];
  noticeMessages?: Message[];
  remindMessages?: Message[];
  bgColor?: string;
}

const props = withDefaults(
  defineProps<{
    config: MessagePanel1Config;
    width?: number;
    height?: number;
  }>(),
  { width: 520, height: 380 }
);

const emit = defineEmits<{
  (e: 'more', action: MoreAction): void;
}>();

const defaultTodo: Message[] = [
  {
    id: 1,
    title: '请假申请待审批',
    content: '张三提交了请假申请，请及时处理',
    time: '10分钟前',
    isRead: false,
    icon: '历',
    bgColor: '#1890ff'
  },
  {
    id: 2,
    title: '费用报销待审核',
    content: '李四提交了差旅报销单据，共2560元',
    time: '30分钟前',
    isRead: false,
    icon: '单',
    bgColor: '#52c41a'
  },
  {
    id: 3,
    title: '采购申请待审批',
    content: '王五提交了办公设备采购申请',
    time: '1小时前',
    isRead: true,
    icon: '购',
    bgColor: '#fa8c16'
  }
];
const defaultNotice: Message[] = [
  {
    id: 4,
    title: '系统更新通知',
    content: 'OA系统将于本周六凌晨进行版本更新',
    time: '2小时前',
    isRead: false,
    icon: '铃',
    bgColor: '#722ed1'
  },
  {
    id: 5,
    title: '会议通知',
    content: '明日上午10点召开季度总结会议',
    time: '3小时前',
    isRead: true,
    icon: '会',
    bgColor: '#13c2c2'
  }
];
const defaultRemind: Message[] = [
  {
    id: 6,
    title: '流程即将超期',
    content: '您有一个审批流程将在明天到期',
    time: '15分钟前',
    isRead: false,
    icon: '警',
    bgColor: '#f5222d'
  },
  {
    id: 7,
    title: '资料待完善',
    content: '您的个人信息资料还需完善',
    time: '1天前',
    isRead: true,
    icon: '人',
    bgColor: '#faad14'
  }
];

const activeTab = ref('todo');
// 20261006-chenweihua：组件数据仅取 config 做初始快照，交互改动在本地 ref 进行
function initTodoMessages(): Message[] {
  return resolveBizList<Message>(props.config, 'todoMessages', { mock: defaultTodo });
}
function initNoticeMessages(): Message[] {
  return resolveBizList<Message>(props.config, 'noticeMessages', { mock: defaultNotice });
}
function initRemindMessages(): Message[] {
  return resolveBizList<Message>(props.config, 'remindMessages', { mock: defaultRemind });
}
const todoMessages = ref(initTodoMessages());
const noticeMessages = ref(initNoticeMessages());
const remindMessages = ref(initRemindMessages());

const title = computed(() => props.config?.title || '消息中心');
const rootStyle = computed(() => ({
  width: `${props.width}px`,
  height: `${props.height}px`,
  background: props.config?.bgColor || '#ffffff'
}));

const unreadTotal = computed(
  () => [...todoMessages.value, ...noticeMessages.value, ...remindMessages.value].filter(m => !m.isRead).length
);
const tabs = computed(() => [
  { key: 'todo', label: '待办', count: todoMessages.value.length },
  { key: 'notice', label: '通知', count: noticeMessages.value.length },
  { key: 'remind', label: '提醒', count: remindMessages.value.length }
]);
const currentMessages = computed(() => {
  if (activeTab.value === 'notice') return noticeMessages.value;
  if (activeTab.value === 'remind') return remindMessages.value;
  return todoMessages.value;
});

function handleClick(msg: Message) {
  msg.isRead = true;
}
function handleAllRead() {
  todoMessages.value.forEach(m => (m.isRead = true));
  noticeMessages.value.forEach(m => (m.isRead = true));
  remindMessages.value.forEach(m => (m.isRead = true));
}
function handleMore(action: MoreAction) {
  emit('more', action);
  if (!action.enabled || !action.url) return;
  if (action.openMode === 'router') window.location.href = action.url;
  else window.open(action.url, '_blank', 'noopener,noreferrer');
}
</script>

<template>
  <div class="mp1" :style="rootStyle">
    <div class="mp1__header">
      <PanelHeader :title="title" :show-title="config.showBuiltinTitle" :more="config.builtinMore" @more="handleMore" />
      <div class="mp1__header-side">
        <span v-if="unreadTotal" class="mp1__unread">{{ unreadTotal }} 条未读</span>
        <button v-if="unreadTotal" class="mp1__read-all" type="button" @click="handleAllRead">全部已读</button>
      </div>
    </div>
    <div class="mp1__tabs">
      <button
        v-for="tab in tabs"
        :key="tab.key"
        class="mp1__tab"
        :class="{ 'mp1__tab--active': activeTab === tab.key }"
        type="button"
        @click="activeTab = tab.key"
      >
        {{ tab.label }}
        <span v-if="tab.count" class="mp1__tab-badge">{{ tab.count }}</span>
      </button>
    </div>
    <div class="mp1__list">
      <div
        v-for="msg in currentMessages"
        :key="msg.id"
        class="mp1__item"
        :class="{ 'mp1__item--unread': !msg.isRead }"
        @click="handleClick(msg)"
      >
        <div class="mp1__item-icon" :style="{ background: msg.bgColor }">
          <span>{{ msg.icon }}</span>
        </div>
        <div class="mp1__item-body">
          <div class="mp1__item-title">{{ msg.title }}</div>
          <div class="mp1__item-content">{{ msg.content }}</div>
          <div class="mp1__item-time">{{ msg.time }}</div>
        </div>
        <span v-if="!msg.isRead" class="mp1__dot" />
      </div>
      <div v-if="currentMessages.length === 0" class="mp1__empty">暂无消息</div>
    </div>
  </div>
</template>

<style scoped>
.mp1 {
  display: flex;
  flex-direction: column;
  border-radius: 12px;
  overflow: hidden;
  font-size: 14px;
}
.mp1__header {
  display: flex;
  align-items: center;
  background: rgb(var(--container-bg-color, 255 255 255));
}
.mp1__header :deep(.panel-header) {
  flex: 1;
  min-width: 0;
}
.mp1__header-side {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-right: 16px;
  flex-shrink: 0;
}
.mp1__unread {
  padding: 2px 10px;
  border-radius: 999px;
  background: #fde8e8;
  color: #f5222d;
  font-size: 12px;
}
.mp1__read-all {
  padding: 0;
  font-size: 13px;
  color: #2563eb;
  background: none;
  border: none;
  cursor: pointer;
}
.mp1__read-all:hover {
  text-decoration: underline;
}
.mp1__tabs {
  display: flex;
  gap: 4px;
  padding: 0 16px;
  border-bottom: 1px solid #e5e7eb;
}
.mp1__tab {
  display: flex;
  align-items: center;
  gap: 5px;
  padding: 10px 14px;
  border: none;
  border-bottom: 2px solid transparent;
  background: none;
  font-size: 13px;
  color: #6b7280;
  cursor: pointer;
}
.mp1__tab--active {
  color: #2563eb;
  border-bottom-color: #2563eb;
  font-weight: 600;
}
.mp1__tab-badge {
  min-width: 16px;
  padding: 0 5px;
  border-radius: 8px;
  background: #f3f4f6;
  color: #6b7280;
  font-size: 10px;
  line-height: 16px;
  text-align: center;
}
.mp1__list {
  flex: 1;
  padding: 4px 16px;
  overflow-y: auto;
}
.mp1__item {
  position: relative;
  display: flex;
  gap: 12px;
  padding: 11px 4px;
  border-bottom: 1px solid #f3f4f6;
  cursor: pointer;
  transition: background 0.15s;
}
.mp1__item:hover {
  background: #f9fafb;
}
.mp1__item--unread {
  background: #f0f7ff;
}
.mp1__item--unread:hover {
  background: #e0efff;
}
.mp1__item-icon {
  width: 38px;
  height: 38px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 8px;
  color: #fff;
  font-size: 14px;
  flex-shrink: 0;
}
.mp1__item-body {
  flex: 1;
  min-width: 0;
}
.mp1__item-title {
  font-size: 14px;
  font-weight: 500;
  color: #1f2937;
  margin-bottom: 3px;
}
.mp1__item-content {
  font-size: 12px;
  color: #6b7280;
  margin-bottom: 3px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.mp1__item-time {
  font-size: 11px;
  color: #9ca3af;
}
.mp1__dot {
  position: absolute;
  top: 16px;
  right: 4px;
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: #f5222d;
}
.mp1__empty {
  padding: 40px 0;
  text-align: center;
  color: #9ca3af;
  font-size: 13px;
}
</style>
