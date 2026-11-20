<!--
  20261006-chenweihua
  MessagePanel2Viewer — 消息管理
  未读/已读/系统 三 Tab + 发件人头像 + 标签 + 分页
  20261006-chenweihua: 接入统一标题栏契约（showBuiltinTitle/builtinMore）；未读 Tab 补齐批量勾选复选框与选中态
-->
<script setup lang="ts">
/**
 * 20261006-chenweihua
 * 消息管理：三 Tab + 分页
 */
import { computed, ref } from 'vue';
import PanelHeader from '../shared/PanelHeader.vue';
import type { MoreAction } from '../shared/PanelHeader.vue';
import Avatar from '../shared/Avatar.vue';
import { resolveBizList, resolveBizValue } from '../../../core/data/bizData';

interface Message {
  id: number;
  sender: string;
  title: string;
  content: string;
  time: string;
  isRead: boolean;
  tag?: string;
  tagType?: string;
}
interface MessagePanel2Config {
  title?: string;
  showBuiltinTitle?: boolean;
  builtinMore?: MoreAction;
  unreadMessages?: Message[];
  readMessages?: Message[];
  systemMessages?: Message[];
  pageSize?: number;
  bgColor?: string;
}

const props = withDefaults(
  defineProps<{
    config: MessagePanel2Config;
    width?: number;
    height?: number;
  }>(),
  { width: 520, height: 400 }
);

const emit = defineEmits<{
  (e: 'more', action: MoreAction): void;
}>();

const defaultUnread: Message[] = [
  {
    id: 1,
    sender: '系统管理员',
    title: '您的账号信息已更新',
    content: '您的个人资料已更新成功，请确认相关信息是否正确。',
    time: '5分钟前',
    isRead: false,
    tag: '系统',
    tagType: 'warning'
  },
  {
    id: 2,
    sender: '人事部',
    title: '月度考勤统计',
    content: '您4月份的考勤统计已完成，整体出勤率98.5%。',
    time: '1小时前',
    isRead: false,
    tag: '人事',
    tagType: 'success'
  },
  {
    id: 3,
    sender: '财务部',
    title: '报销款项已到账',
    content: '您提交的差旅报销申请已审批通过，款项将于3个工作日内到账。',
    time: '2小时前',
    isRead: false,
    tag: '财务',
    tagType: 'danger'
  }
];
const defaultRead: Message[] = [
  {
    id: 4,
    sender: '行政部',
    title: '会议室预定提醒',
    content: '您预定的A302会议室，明日上午10点有会议。',
    time: '昨天 15:30',
    isRead: true
  },
  {
    id: 5,
    sender: 'IT支持',
    title: '密码修改提醒',
    content: '您的账号密码已超过90天未修改，建议定期更换密码。',
    time: '昨天 10:00',
    isRead: true
  }
];
const defaultSystem: Message[] = [
  {
    id: 6,
    sender: '系统',
    title: '系统维护通知',
    content: '系统将于本周六凌晨2:00-6:00进行例行维护。',
    time: '3天前',
    isRead: true,
    tag: '公告',
    tagType: 'info'
  },
  {
    id: 7,
    sender: '系统',
    title: '版本更新',
    content: 'OA系统已更新至V2.5.0版本，新增多项功能优化。',
    time: '1周前',
    isRead: true,
    tag: '更新',
    tagType: 'success'
  }
];

const activeTab = ref('unread');
const currentPage = ref(1);
// 20261006-chenweihua：组件数据仅取 config 做初始快照，交互改动在本地 ref 进行
function initPageSize(): number {
  return resolveBizValue(props.config, 'pageSize', { mock: 10 }) ?? 10;
}
function initUnreadMessages(): Message[] {
  return resolveBizList<Message>(props.config, 'unreadMessages', { mock: defaultUnread });
}
function initReadMessages(): Message[] {
  return props.config?.readMessages || defaultRead;
}
function initSystemMessages(): Message[] {
  return props.config?.systemMessages || defaultSystem;
}
const pageSize = ref(initPageSize());
const total = ref(25);
const unreadMessages = ref(initUnreadMessages());
const readMessages = ref(initReadMessages());
const systemMessages = ref(initSystemMessages());

const title = computed(() => props.config?.title || '消息管理');
const rootStyle = computed(() => ({
  width: `${props.width}px`,
  height: `${props.height}px`,
  background: props.config?.bgColor || '#ffffff'
}));
const totalPages = computed(() => Math.max(1, Math.ceil(total.value / pageSize.value)));
const unreadCount = computed(() => unreadMessages.value.filter(m => !m.isRead).length);
const tabDefs = computed(() => [
  { key: 'unread', label: '未读消息', badge: unreadCount.value },
  { key: 'read', label: '已读消息', badge: 0 },
  { key: 'system', label: '系统消息', badge: 0 }
]);

/* 未读 Tab 批量勾选 */
const selectedIds = ref<number[]>([]);
const showCheckbox = computed(() => activeTab.value === 'unread');
const hasSelection = computed(() => selectedIds.value.length > 0);

const currentMessages = computed(() => {
  if (activeTab.value === 'read') return readMessages.value;
  if (activeTab.value === 'system') return systemMessages.value;
  return unreadMessages.value;
});

function switchTab(key: string) {
  activeTab.value = key;
  selectedIds.value = [];
}
function toggleSelect(id: number) {
  selectedIds.value = selectedIds.value.includes(id)
    ? selectedIds.value.filter(i => i !== id)
    : [...selectedIds.value, id];
}
function handleBatchRead() {
  unreadMessages.value.forEach(m => {
    if (selectedIds.value.includes(m.id)) m.isRead = true;
  });
  selectedIds.value = [];
}
function handleAllRead() {
  unreadMessages.value.forEach(m => (m.isRead = true));
}
function handleView(_msg: Message) {
  /* 预留：查看消息详情 */
}
function handleDelete(msg: Message) {
  let source;
  if (activeTab.value === 'read') source = readMessages;
  else if (activeTab.value === 'system') source = systemMessages;
  else source = unreadMessages;
  source.value = source.value.filter(m => m.id !== msg.id);
}
function changePage(page: number) {
  currentPage.value = Math.min(Math.max(1, page), totalPages.value);
}
function handleMore(action: MoreAction) {
  emit('more', action);
  if (!action.enabled || !action.url) return;
  if (action.openMode === 'router') window.location.href = action.url;
  else window.open(action.url, '_blank', 'noopener,noreferrer');
}
</script>

<template>
  <div class="mp2" :style="rootStyle">
    <div class="mp2__header">
      <PanelHeader :title="title" :show-title="config.showBuiltinTitle" :more="config.builtinMore" @more="handleMore" />
      <div class="mp2__header-side">
        <button v-if="hasSelection" class="mp2__link" type="button" @click="handleBatchRead">
          已读选中({{ selectedIds.length }})
        </button>
        <button v-else class="mp2__link" type="button" @click="handleAllRead">全部标记已读</button>
      </div>
    </div>
    <div class="mp2__tabs">
      <button
        v-for="tab in tabDefs"
        :key="tab.key"
        class="mp2__tab"
        :class="{ 'mp2__tab--active': activeTab === tab.key }"
        type="button"
        @click="switchTab(tab.key)"
      >
        {{ tab.label }}
        <span v-if="tab.badge" class="mp2__tab-badge">{{ tab.badge }}</span>
      </button>
    </div>
    <div class="mp2__list">
      <div
        v-for="msg in currentMessages"
        :key="msg.id"
        class="mp2__item"
        :class="{ 'mp2__item--unread': !msg.isRead, 'mp2__item--selected': selectedIds.includes(msg.id) }"
      >
        <input
          v-if="showCheckbox"
          class="mp2__checkbox"
          type="checkbox"
          :checked="selectedIds.includes(msg.id)"
          @change="toggleSelect(msg.id)"
        />
        <Avatar :name="msg.sender" size="md" />
        <div class="mp2__item-body">
          <div class="mp2__item-header">
            <span class="mp2__sender">{{ msg.sender }}</span>
            <span v-if="msg.tag" class="mp2__tag" :class="`mp2__tag--${msg.tagType}`">{{ msg.tag }}</span>
            <span class="mp2__time">{{ msg.time }}</span>
          </div>
          <div class="mp2__item-title">{{ msg.title }}</div>
          <div class="mp2__item-content">{{ msg.content }}</div>
        </div>
        <div class="mp2__item-actions">
          <button class="mp2__btn" type="button" @click="handleView(msg)">查看</button>
          <button class="mp2__btn mp2__btn--danger" type="button" @click="handleDelete(msg)">删除</button>
        </div>
      </div>
      <div v-if="currentMessages.length === 0" class="mp2__empty">暂无消息</div>
    </div>
    <div v-if="total > pageSize" class="mp2__pager">
      <button type="button" :disabled="currentPage <= 1" @click="changePage(currentPage - 1)">‹</button>
      <span>{{ currentPage }} / {{ totalPages }}</span>
      <button type="button" :disabled="currentPage >= totalPages" @click="changePage(currentPage + 1)">›</button>
    </div>
  </div>
</template>

<style scoped>
.mp2 {
  display: flex;
  flex-direction: column;
  border-radius: 12px;
  overflow: hidden;
  font-size: 14px;
}
.mp2__header {
  display: flex;
  align-items: center;
  background: rgb(var(--container-bg-color, 255 255 255));
}
.mp2__header :deep(.panel-header) {
  flex: 1;
  min-width: 0;
}
.mp2__header-side {
  margin-right: 16px;
  flex-shrink: 0;
}
.mp2__link {
  padding: 0;
  font-size: 13px;
  color: #2563eb;
  background: none;
  border: none;
  cursor: pointer;
}
.mp2__link:hover {
  text-decoration: underline;
}
.mp2__tabs {
  display: flex;
  gap: 4px;
  padding: 0 16px;
  border-bottom: 1px solid #e5e7eb;
}
.mp2__tab {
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
.mp2__tab--active {
  color: #2563eb;
  border-bottom-color: #2563eb;
  font-weight: 600;
}
.mp2__tab-badge {
  min-width: 16px;
  padding: 0 5px;
  border-radius: 8px;
  background: #f5222d;
  color: #fff;
  font-size: 10px;
  line-height: 16px;
  text-align: center;
}
.mp2__list {
  flex: 1;
  padding: 4px 16px;
  overflow-y: auto;
}
.mp2__item {
  display: flex;
  align-items: flex-start;
  gap: 12px;
  padding: 12px 4px;
  border-bottom: 1px solid #f3f4f6;
  border-left: 3px solid transparent;
  transition: background 0.15s;
}
.mp2__item--selected {
  background: #f0f7ff;
  border-left-color: #2563eb;
}
.mp2__item--unread {
  background: linear-gradient(90deg, #f0f7ff, transparent);
}
.mp2__item--unread.mp2__item--selected {
  background: #e3efff;
}
.mp2__checkbox {
  width: 15px;
  height: 15px;
  margin-top: 2px;
  accent-color: #2563eb;
  flex-shrink: 0;
  cursor: pointer;
}
.mp2__item-body {
  flex: 1;
  min-width: 0;
}
.mp2__item-header {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 3px;
}
.mp2__sender {
  font-size: 14px;
  font-weight: 500;
  color: #1f2937;
}
.mp2__tag {
  padding: 1px 6px;
  border-radius: 4px;
  font-size: 10px;
}
.mp2__tag--warning {
  background: #fff7e6;
  color: #fa8c16;
}
.mp2__tag--success {
  background: #f0f9eb;
  color: #67c23a;
}
.mp2__tag--danger {
  background: #fde8e8;
  color: #f5222d;
}
.mp2__tag--info {
  background: #f3f4f6;
  color: #6b7280;
}
.mp2__time {
  margin-left: auto;
  font-size: 11px;
  color: #9ca3af;
}
.mp2__item-title {
  font-size: 14px;
  color: #1f2937;
  margin-bottom: 2px;
}
.mp2__item-content {
  font-size: 12px;
  color: #6b7280;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.mp2__item-actions {
  display: flex;
  gap: 6px;
  flex-shrink: 0;
}
.mp2__btn {
  padding: 3px 10px;
  border: none;
  border-radius: 6px;
  background: #eff6ff;
  color: #2563eb;
  font-size: 12px;
  cursor: pointer;
}
.mp2__btn--danger {
  background: #fef2f2;
  color: #ef4444;
}
.mp2__btn:hover {
  opacity: 0.85;
}
.mp2__empty {
  padding: 40px 0;
  text-align: center;
  color: #9ca3af;
  font-size: 13px;
}
.mp2__pager {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 12px;
  padding: 8px 16px;
  border-top: 1px solid #e5e7eb;
  font-size: 12px;
  color: #6b7280;
}
.mp2__pager button {
  width: 24px;
  height: 24px;
  border: 1px solid #d1d5db;
  border-radius: 6px;
  background: rgb(var(--container-bg-color, 255 255 255));
  color: #374151;
  font-size: 14px;
  cursor: pointer;
}
.mp2__pager button:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}
</style>
