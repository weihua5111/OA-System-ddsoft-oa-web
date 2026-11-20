<!--
  20261006-chenweihua
  ConferencePanelViewer — 会议管理
  全部/待开始/已结束 三 Tab + 会议列表 + 新建弹窗
-->
<script setup lang="ts">
import { computed, ref } from 'vue';
import PanelHeader from '../shared/PanelHeader.vue';
import type { MoreAction } from '../shared/PanelHeader.vue';

interface Meeting {
  id: number;
  title: string;
  date: string;
  time: string;
  room: string;
  status: 'pending' | 'ended';
}
interface MeetingForm {
  title: string;
  date: string;
  time: string;
  room: string;
}
interface ConferencePanelConfig {
  title?: string;
  showBuiltinTitle?: boolean;
  builtinMore?: MoreAction;
  bgColor?: string;
}

const props = withDefaults(
  defineProps<{
    config: ConferencePanelConfig;
    width?: number;
    height?: number;
  }>(),
  { width: 640, height: 480 }
);

const emit = defineEmits<{
  (e: 'more', action: MoreAction): void;
}>();

const tabs = [
  { key: 'all', label: '全部' },
  { key: 'pending', label: '待开始' },
  { key: 'ended', label: '已结束' }
] as const;

const activeTab = ref<(typeof tabs)[number]['key']>('all');
const showDialog = ref(false);
const meetingForm = ref<MeetingForm>({ title: '', date: '', time: '', room: '' });

const allMeetings = ref<Meeting[]>([
  { id: 1, title: '项目评审会议', date: '2026-04-28', time: '10:00', room: '会议室A', status: 'pending' },
  { id: 2, title: '周例会', date: '2026-04-28', time: '14:00', room: '会议室B', status: 'pending' },
  { id: 3, title: '技术分享', date: '2026-04-27', time: '16:00', room: '会议室C', status: 'ended' },
  { id: 4, title: '产品需求评审', date: '2026-04-29', time: '09:30', room: '会议室A', status: 'pending' }
]);

const title = computed(() => props.config?.title || '会议管理');
const rootStyle = computed(() => ({
  width: `${props.width}px`,
  height: `${props.height}px`,
  background: props.config?.bgColor || '#fff'
}));

function countOf(key: string) {
  if (key === 'all') return allMeetings.value.length;
  return allMeetings.value.filter(m => m.status === key).length;
}
function statusText(s: string) {
  const map: Record<string, string> = { pending: '待开始', ended: '已结束' };
  return map[s] || s;
}
const displayMeetings = computed(() => {
  if (activeTab.value === 'all') return allMeetings.value;
  return allMeetings.value.filter(m => m.status === activeTab.value);
});

function openCreate() {
  meetingForm.value = { title: '', date: '', time: '', room: '' };
  showDialog.value = true;
}
function createMeeting() {
  if (!meetingForm.value.title.trim()) return;
  allMeetings.value.push({ id: Date.now(), ...meetingForm.value, status: 'pending' });
  showDialog.value = false;
}
function handleMore(action: MoreAction) {
  emit('more', action);
  if (!action.enabled || !action.url) return;
  if (action.openMode === 'router') window.location.href = action.url;
  else window.open(action.url, '_blank', 'noopener,noreferrer');
}
</script>

<template>
  <div class="cf" :style="rootStyle">
    <div class="cf__header">
      <PanelHeader :title="title" :show-title="config.showBuiltinTitle" :more="config.builtinMore" @more="handleMore" />
      <div class="cf__header-actions">
        <button class="cf__primary" type="button" @click="openCreate">新建会议</button>
      </div>
    </div>
    <div class="cf__body">
      <div class="cf__tabs">
        <button
          v-for="t in tabs"
          :key="t.key"
          class="cf__tab"
          :class="{ 'cf__tab--active': activeTab === t.key }"
          type="button"
          @click="activeTab = t.key"
        >
          {{ t.label }}
          <span class="cf__tab-count">{{ countOf(t.key) }}</span>
        </button>
      </div>
      <div class="cf__list">
        <div v-for="meeting in displayMeetings" :key="meeting.id" class="cf__item">
          <div class="cf__info">
            <div class="cf__title-text">{{ meeting.title }}</div>
            <div class="cf__meta">
              <span>日历 {{ meeting.date }}</span>
              <span>时钟 {{ meeting.time }}</span>
              <span>地点 {{ meeting.room }}</span>
            </div>
          </div>
          <div class="cf__status" :class="`cf__status--${meeting.status}`">{{ statusText(meeting.status) }}</div>
        </div>
        <div v-if="displayMeetings.length === 0" class="cf__empty">暂无会议</div>
      </div>
    </div>

    <div v-if="showDialog" class="cf__mask" @click.self="showDialog = false">
      <div class="cf__dialog">
        <div class="cf__dialog-header">
          <span>新建会议</span>
          <button class="cf__close" type="button" @click="showDialog = false">×</button>
        </div>
        <div class="cf__form">
          <label class="cf__field">
            <span class="cf__field-label">会议主题</span>
            <input v-model="meetingForm.title" class="cf__input" type="text" placeholder="请输入会议主题" />
          </label>
          <label class="cf__field">
            <span class="cf__field-label">会议日期</span>
            <input v-model="meetingForm.date" class="cf__input" type="date" />
          </label>
          <label class="cf__field">
            <span class="cf__field-label">开始时间</span>
            <input v-model="meetingForm.time" class="cf__input" type="time" />
          </label>
          <label class="cf__field">
            <span class="cf__field-label">会议地点</span>
            <input v-model="meetingForm.room" class="cf__input" type="text" placeholder="请输入会议地点" />
          </label>
        </div>
        <div class="cf__dialog-footer">
          <button class="cf__btn" type="button" @click="showDialog = false">取消</button>
          <button class="cf__btn cf__btn--primary" type="button" @click="createMeeting">创建</button>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.cf {
  display: flex;
  flex-direction: column;
  border-radius: 12px;
  overflow: hidden;
  font-size: 14px;
}
.cf__header {
  display: flex;
  align-items: center;
  background: rgb(var(--container-bg-color, 255 255 255));
  gap: 8px;
}
.cf__header :deep(.panel-header) {
  flex: 1;
  min-width: 0;
}
.cf__header-actions {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-right: 16px;
  flex-shrink: 0;
}
.cf__primary {
  padding: 5px 12px;
  border: none;
  border-radius: 4px;
  background: #409eff;
  color: #fff;
  font-size: 12px;
  cursor: pointer;
}
.cf__body {
  flex: 1;
  padding: 12px 16px;
  min-height: 0;
  display: flex;
  flex-direction: column;
}
.cf__tabs {
  display: flex;
  gap: 4px;
  border-bottom: 2px solid var(--line-color, rgba(0, 0, 0, 0.08));
  margin-bottom: 10px;
}
.cf__tab {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 8px 14px;
  border: none;
  border-bottom: 2px solid transparent;
  margin-bottom: -2px;
  background: rgb(var(--container-bg-color, 255 255 255));
  font-size: 13px;
  color: var(--text-2, rgb(102, 102, 102));
  cursor: pointer;
}
.cf__tab--active {
  color: #409eff;
  border-bottom-color: #409eff;
  font-weight: 600;
}
.cf__tab-count {
  padding: 0 6px;
  border-radius: 8px;
  background: var(--fill-3, rgb(240, 241, 245));
  color: var(--text-3, rgb(136, 136, 136));
  font-size: 11px;
  line-height: 16px;
}
.cf__list {
  flex: 1;
  overflow-y: auto;
}
.cf__item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 12px 4px;
  border-bottom: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));
}
.cf__title-text {
  font-size: 14px;
  font-weight: 500;
  color: var(--text-1, rgb(26, 26, 26));
  margin-bottom: 6px;
}
.cf__meta {
  display: flex;
  gap: 14px;
  font-size: 12px;
  color: var(--text-3, rgb(136, 136, 136));
  flex-wrap: wrap;
}
.cf__status {
  padding: 2px 10px;
  border-radius: 8px;
  font-size: 12px;
  flex-shrink: 0;
}
.cf__status--pending {
  background: #ecf5ff;
  color: #409eff;
}
.cf__status--ended {
  background: #f4f4f5;
  color: var(--text-3, rgb(136, 136, 136));
}
.cf__empty {
  padding: 48px;
  text-align: center;
  color: var(--text-4, rgb(187, 187, 187));
}
.cf__mask {
  position: fixed;
  inset: 0;
  z-index: 9999;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(0, 0, 0, 0.4);
}
.cf__dialog {
  width: 420px;
  max-width: calc(100vw - 32px);
  background: rgb(var(--container-bg-color, 255 255 255));
  border-radius: 8px;
  overflow: hidden;
  display: flex;
  flex-direction: column;
}
.cf__dialog-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 14px 16px;
  border-bottom: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));
  font-size: 15px;
  font-weight: 600;
  color: var(--text-1, rgb(26, 26, 26));
}
.cf__close {
  border: none;
  background: none;
  font-size: 20px;
  color: var(--text-3, rgb(136, 136, 136));
  cursor: pointer;
}
.cf__form {
  padding: 16px;
}
.cf__field {
  display: block;
  margin-bottom: 14px;
}
.cf__field-label {
  display: block;
  font-size: 13px;
  color: var(--text-1, rgb(26, 26, 26));
  margin-bottom: 6px;
}
.cf__input {
  width: 100%;
  padding: 8px 10px;
  border: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));
  border-radius: 4px;
  font-size: 13px;
  color: var(--text-1, rgb(26, 26, 26));
  outline: none;
  box-sizing: border-box;
  background: rgb(var(--container-bg-color, 255 255 255));
  font-family: inherit;
}
.cf__input:focus {
  border-color: #409eff;
}
.cf__dialog-footer {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  padding: 12px 16px;
  border-top: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));
}
.cf__btn {
  padding: 7px 14px;
  border: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));
  border-radius: 4px;
  background: rgb(var(--container-bg-color, 255 255 255));
  font-size: 13px;
  color: var(--text-2, rgb(102, 102, 102));
  cursor: pointer;
}
.cf__btn--primary {
  background: #409eff;
  border-color: #409eff;
  color: #fff;
}
</style>
