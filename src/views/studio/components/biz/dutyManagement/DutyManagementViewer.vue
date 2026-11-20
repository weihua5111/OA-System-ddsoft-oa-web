<!--
  20261006-chenweihua
  DutyManagementViewer — 值班管理
  统计卡 + 班次图例 + 值班日历 + 今日/下一班次 + 申请调班弹窗
-->
<script setup lang="ts">
import { computed, ref } from 'vue';
import PanelHeader from '../shared/PanelHeader.vue';
import type { MoreAction } from '../shared/PanelHeader.vue';

interface DutyDay {
  day: number;
  isCurrentMonth: boolean;
  isToday: boolean;
  dutyType: 'day' | 'night' | 'holiday' | null;
}
interface ApplyForm {
  date: string;
  target: 'day' | 'night' | 'holiday';
  reason: string;
}
interface DutyManagementConfig {
  title?: string;
  showBuiltinTitle?: boolean;
  builtinMore?: MoreAction;
  bgColor?: string;
}

const props = withDefaults(
  defineProps<{
    config: DutyManagementConfig;
    width?: number;
    height?: number;
  }>(),
  { width: 720, height: 620 }
);

const emit = defineEmits<{
  (e: 'more', action: MoreAction): void;
}>();

const currentMonth = ref('2026-04');
const showApply = ref(false);
const applyForm = ref<ApplyForm>({ date: '', target: 'day', reason: '' });

const weekDays = ['日', '一', '二', '三', '四', '五', '六'];

const stats = [
  { key: 'day', icon: '白', value: 10, label: '白班' },
  { key: 'night', icon: '夜', value: 10, label: '夜班' },
  { key: 'holiday', icon: '休', value: 11, label: '休息' },
  { key: 'total', icon: '月', value: 31, label: '本月天数' }
] as const;

const legend = [
  { key: 'day', text: '白班 08:00-20:00' },
  { key: 'night', text: '夜班 20:00-次日08:00' },
  { key: 'holiday', text: '休息' }
] as const;

const calendarWeeks = ref<DutyDay[][]>([
  [
    { day: 29, isCurrentMonth: false, isToday: false, dutyType: null },
    { day: 30, isCurrentMonth: false, isToday: false, dutyType: 'holiday' },
    { day: 31, isCurrentMonth: false, isToday: false, dutyType: null },
    { day: 1, isCurrentMonth: true, isToday: false, dutyType: 'day' },
    { day: 2, isCurrentMonth: true, isToday: false, dutyType: 'day' },
    { day: 3, isCurrentMonth: true, isToday: false, dutyType: 'night' },
    { day: 4, isCurrentMonth: true, isToday: false, dutyType: 'night' }
  ],
  [
    { day: 5, isCurrentMonth: true, isToday: false, dutyType: 'holiday' },
    { day: 6, isCurrentMonth: true, isToday: false, dutyType: null },
    { day: 7, isCurrentMonth: true, isToday: false, dutyType: 'day' },
    { day: 8, isCurrentMonth: true, isToday: false, dutyType: 'day' },
    { day: 9, isCurrentMonth: true, isToday: false, dutyType: 'night' },
    { day: 10, isCurrentMonth: true, isToday: false, dutyType: 'night' },
    { day: 11, isCurrentMonth: true, isToday: false, dutyType: 'holiday' }
  ],
  [
    { day: 12, isCurrentMonth: true, isToday: false, dutyType: null },
    { day: 13, isCurrentMonth: true, isToday: false, dutyType: 'day' },
    { day: 14, isCurrentMonth: true, isToday: false, dutyType: 'day' },
    { day: 15, isCurrentMonth: true, isToday: true, dutyType: 'night' },
    { day: 16, isCurrentMonth: true, isToday: false, dutyType: 'night' },
    { day: 17, isCurrentMonth: true, isToday: false, dutyType: 'holiday' },
    { day: 18, isCurrentMonth: true, isToday: false, dutyType: null }
  ],
  [
    { day: 19, isCurrentMonth: true, isToday: false, dutyType: 'day' },
    { day: 20, isCurrentMonth: true, isToday: false, dutyType: 'day' },
    { day: 21, isCurrentMonth: true, isToday: false, dutyType: 'night' },
    { day: 22, isCurrentMonth: true, isToday: false, dutyType: 'night' },
    { day: 23, isCurrentMonth: true, isToday: false, dutyType: 'holiday' },
    { day: 24, isCurrentMonth: true, isToday: false, dutyType: null },
    { day: 25, isCurrentMonth: true, isToday: false, dutyType: 'day' }
  ],
  [
    { day: 26, isCurrentMonth: true, isToday: false, dutyType: 'day' },
    { day: 27, isCurrentMonth: true, isToday: false, dutyType: 'night' },
    { day: 28, isCurrentMonth: true, isToday: false, dutyType: 'night' },
    { day: 29, isCurrentMonth: true, isToday: false, dutyType: 'holiday' },
    { day: 30, isCurrentMonth: true, isToday: false, dutyType: null },
    { day: 1, isCurrentMonth: false, isToday: false, dutyType: null },
    { day: 2, isCurrentMonth: false, isToday: false, dutyType: null }
  ]
]);

const todayDuty = ref({ type: 'night' as 'day' | 'night' | 'holiday', time: '20:00 - 次日08:00', person: '张明' });
const nextDuty = ref({ type: 'holiday' as 'day' | 'night' | 'holiday', time: '休息日', person: '李华' });

const title = computed(() => props.config?.title || '值班管理');
const rootStyle = computed(() => ({
  width: `${props.width}px`,
  height: `${props.height}px`,
  background: props.config?.bgColor || '#f5f7fa'
}));

function dutyText(t: string) {
  const map: Record<string, string> = { day: '白', night: '夜', holiday: '休' };
  return map[t] || '';
}
function typeText(t: string) {
  const map: Record<string, string> = { day: '白班', night: '夜班', holiday: '休息' };
  return map[t] || t;
}
function handleDayClick(_day: DutyDay) {
  /* 预留：点击日期查看排班详情 */
}
function submitApply() {
  if (!applyForm.value.date) return;
  showApply.value = false;
  applyForm.value = { date: '', target: 'day', reason: '' };
}
function handleMore(action: MoreAction) {
  emit('more', action);
  if (!action.enabled || !action.url) return;
  if (action.openMode === 'router') window.location.href = action.url;
  else window.open(action.url, '_blank', 'noopener,noreferrer');
}
</script>

<template>
  <div class="dm" :style="rootStyle">
    <div class="dm__header">
      <div class="dm__header-left">
        <span class="dm__header-badge">值</span>
        <PanelHeader
          :title="title"
          :show-title="config.showBuiltinTitle"
          :more="config.builtinMore"
          @more="handleMore"
        />
      </div>
      <div class="dm__header-right">
        <input v-model="currentMonth" class="dm__month" type="month" />
        <button class="dm__primary" type="button" @click="showApply = true">申请调班</button>
      </div>
    </div>
    <div class="dm__body">
      <div class="dm__stats">
        <div v-for="s in stats" :key="s.key" class="dm__stat">
          <span class="dm__stat-icon" :class="`dm__stat-icon--${s.key}`">{{ s.icon }}</span>
          <div class="dm__stat-info">
            <div class="dm__stat-value">{{ s.value }}</div>
            <div class="dm__stat-label">{{ s.label }}</div>
          </div>
        </div>
      </div>
      <div class="dm__legend">
        <div v-for="l in legend" :key="l.key" class="dm__legend-item">
          <span class="dm__legend-dot" :class="`dm__legend-dot--${l.key}`"></span>
          <span>{{ l.text }}</span>
        </div>
      </div>
      <div class="dm__calendar">
        <div class="dm__week-head">
          <span v-for="w in weekDays" :key="w" class="dm__week-cell">{{ w }}</span>
        </div>
        <div v-for="(week, wi) in calendarWeeks" :key="wi" class="dm__week">
          <div
            v-for="(day, di) in week"
            :key="di"
            class="dm__day"
            :class="{
              'dm__day--other': !day.isCurrentMonth,
              'dm__day--today': day.isToday
            }"
            @click="handleDayClick(day)"
          >
            <span class="dm__day-num">{{ day.day }}</span>
            <span v-if="day.dutyType" class="dm__duty" :class="`dm__duty--${day.dutyType}`">
              {{ dutyText(day.dutyType) }}
            </span>
          </div>
        </div>
      </div>
      <div class="dm__info">
        <div class="dm__info-card">
          <div class="dm__info-title">今日值班</div>
          <span class="dm__type-badge" :class="`dm__type-badge--${todayDuty.type}`">
            {{ typeText(todayDuty.type) }}
          </span>
          <div class="dm__info-time">{{ todayDuty.time }}</div>
          <div class="dm__info-person">
            <span class="dm__avatar dm__avatar--purple">{{ todayDuty.person[0] }}</span>
            <span>{{ todayDuty.person }}</span>
          </div>
        </div>
        <div class="dm__info-card dm__info-card--next">
          <div class="dm__info-title">下一班次</div>
          <span class="dm__type-badge" :class="`dm__type-badge--${nextDuty.type}`">{{ typeText(nextDuty.type) }}</span>
          <div class="dm__info-time">{{ nextDuty.time }}</div>
          <div class="dm__info-person">
            <span class="dm__avatar dm__avatar--green">{{ nextDuty.person[0] }}</span>
            <span>{{ nextDuty.person }}</span>
          </div>
        </div>
      </div>
    </div>

    <div v-if="showApply" class="dm__mask" @click.self="showApply = false">
      <div class="dm__dialog">
        <div class="dm__dialog-header">
          <span>申请调班</span>
          <button class="dm__close" type="button" @click="showApply = false">×</button>
        </div>
        <div class="dm__form">
          <label class="dm__field">
            <span class="dm__field-label">调班日期</span>
            <input v-model="applyForm.date" class="dm__input" type="date" />
          </label>
          <label class="dm__field">
            <span class="dm__field-label">目标班次</span>
            <select v-model="applyForm.target" class="dm__input">
              <option value="day">白班</option>
              <option value="night">夜班</option>
              <option value="holiday">休息</option>
            </select>
          </label>
          <label class="dm__field">
            <span class="dm__field-label">调班原因</span>
            <textarea v-model="applyForm.reason" class="dm__input dm__textarea" rows="3" placeholder="请输入调班原因" />
          </label>
        </div>
        <div class="dm__dialog-footer">
          <button class="dm__btn" type="button" @click="showApply = false">取消</button>
          <button class="dm__btn dm__btn--primary" type="button" @click="submitApply">提交</button>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.dm {
  display: flex;
  flex-direction: column;
  border-radius: 12px;
  overflow: hidden;
  font-size: 14px;
}
.dm__header {
  display: flex;
  align-items: center;
  background: rgb(var(--container-bg-color, 255 255 255));
  gap: 8px;
}
.dm__header-left {
  display: flex;
  align-items: center;
  gap: 8px;
  flex: 1;
  min-width: 0;
}
.dm__header-badge {
  display: inline-flex;
  width: 26px;
  height: 26px;
  align-items: center;
  justify-content: center;
  border-radius: 6px;
  background: linear-gradient(135deg, #667eea, #764ba2);
  color: #fff;
  font-size: 13px;
  font-weight: 600;
  margin-left: 16px;
  flex-shrink: 0;
}
.dm__header-left :deep(.panel-header) {
  flex: 1;
  min-width: 0;
  padding-left: 0;
}
.dm__header-right {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-right: 16px;
  flex-shrink: 0;
}
.dm__month {
  padding: 5px 8px;
  border: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));
  border-radius: 4px;
  font-size: 12px;
  color: var(--text-1, rgb(26, 26, 26));
  background: rgb(var(--container-bg-color, 255 255 255));
  outline: none;
}
.dm__primary {
  padding: 5px 12px;
  border: none;
  border-radius: 4px;
  background: linear-gradient(135deg, #667eea, #764ba2);
  color: #fff;
  font-size: 12px;
  cursor: pointer;
}
.dm__body {
  flex: 1;
  padding: 12px 16px;
  overflow-y: auto;
}
.dm__stats {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 12px;
  margin-bottom: 12px;
}
.dm__stat {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 14px;
  background: rgb(var(--container-bg-color, 255 255 255));
  border-radius: 8px;
  box-shadow: 0 1px 4px rgba(0, 0, 0, 0.04);
}
.dm__stat-icon {
  width: 44px;
  height: 44px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 8px;
  font-size: 16px;
  font-weight: 600;
  flex-shrink: 0;
}
.dm__stat-icon--day {
  background: linear-gradient(135deg, #fff7e6, #ffe4b5);
  color: #ff9800;
}
.dm__stat-icon--night {
  background: linear-gradient(135deg, #e8e8ff, #d4d4ff);
  color: #667eea;
}
.dm__stat-icon--holiday {
  background: linear-gradient(135deg, #f6ffed, #d9f7be);
  color: #52c41a;
}
.dm__stat-icon--total {
  background: linear-gradient(135deg, #f0f5ff, #d6e4ff);
  color: #1890ff;
}
.dm__stat-value {
  font-size: 22px;
  font-weight: 700;
  color: var(--text-1, rgb(26, 26, 26));
  line-height: 1.2;
}
.dm__stat-label {
  font-size: 12px;
  color: #999;
}
.dm__legend {
  display: flex;
  justify-content: center;
  gap: 24px;
  padding: 10px;
  background: rgb(var(--container-bg-color, 255 255 255));
  border-radius: 8px;
  margin-bottom: 12px;
}
.dm__legend-item {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  color: #666;
}
.dm__legend-dot {
  width: 12px;
  height: 12px;
  border-radius: 3px;
}
.dm__legend-dot--day {
  background: #ff9800;
}
.dm__legend-dot--night {
  background: #667eea;
}
.dm__legend-dot--holiday {
  background: #52c41a;
}
.dm__calendar {
  background: rgb(var(--container-bg-color, 255 255 255));
  border-radius: 8px;
  box-shadow: 0 1px 4px rgba(0, 0, 0, 0.04);
  margin-bottom: 12px;
  overflow: hidden;
}
.dm__week-head {
  display: grid;
  grid-template-columns: repeat(7, 1fr);
  background: var(--fill-2, rgb(247, 248, 250));
  border-bottom: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));
}
.dm__week-cell {
  padding: 8px;
  text-align: center;
  font-size: 12px;
  font-weight: 600;
  color: #666;
}
.dm__week-cell:first-child,
.dm__week-cell:last-child {
  color: #f56c6c;
}
.dm__week {
  display: grid;
  grid-template-columns: repeat(7, 1fr);
  gap: 2px;
  padding: 2px;
}
.dm__day {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
  padding: 6px 2px;
  min-height: 56px;
  border-radius: 6px;
  cursor: pointer;
  transition: background 0.2s;
}
.dm__day:hover {
  background: #f5f5f5;
}
.dm__day--other {
  opacity: 0.3;
}
.dm__day--today {
  background: linear-gradient(135deg, #667eea, #764ba2);
}
.dm__day-num {
  font-size: 13px;
  font-weight: 500;
  color: var(--text-1, rgb(26, 26, 26));
}
.dm__day--today .dm__day-num {
  color: #fff;
}
.dm__duty {
  padding: 1px 8px;
  border-radius: 8px;
  font-size: 11px;
  font-weight: 500;
  color: #fff;
}
.dm__duty--day {
  background: #ff9800;
}
.dm__duty--night {
  background: #667eea;
}
.dm__duty--holiday {
  background: #52c41a;
}
.dm__info {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 12px;
}
.dm__info-card {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 14px;
  background: rgb(var(--container-bg-color, 255 255 255));
  border-radius: 8px;
  box-shadow: 0 1px 4px rgba(0, 0, 0, 0.04);
}
.dm__info-card--next {
  background: linear-gradient(135deg, #f0f7ff, #e6f0ff);
}
.dm__info-title {
  font-size: 14px;
  font-weight: 600;
  color: var(--text-1, rgb(26, 26, 26));
  margin-bottom: 4px;
}
.dm__type-badge {
  width: fit-content;
  padding: 3px 12px;
  border-radius: 4px;
  font-size: 12px;
  font-weight: 600;
  color: #fff;
}
.dm__type-badge--day {
  background: #ff9800;
}
.dm__type-badge--night {
  background: #667eea;
}
.dm__type-badge--holiday {
  background: #52c41a;
}
.dm__info-time {
  font-size: 13px;
  color: #666;
}
.dm__info-person {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 13px;
  color: var(--text-1, rgb(26, 26, 26));
}
.dm__avatar {
  display: inline-flex;
  width: 28px;
  height: 28px;
  align-items: center;
  justify-content: center;
  border-radius: 50%;
  color: #fff;
  font-size: 12px;
}
.dm__avatar--purple {
  background: #667eea;
}
.dm__avatar--green {
  background: #67c23a;
}
.dm__mask {
  position: fixed;
  inset: 0;
  z-index: 9999;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(0, 0, 0, 0.4);
}
.dm__dialog {
  width: 420px;
  max-width: calc(100vw - 32px);
  background: rgb(var(--container-bg-color, 255 255 255));
  border-radius: 8px;
  overflow: hidden;
  display: flex;
  flex-direction: column;
}
.dm__dialog-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 14px 16px;
  border-bottom: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));
  font-size: 15px;
  font-weight: 600;
  color: var(--text-1, rgb(26, 26, 26));
}
.dm__close {
  border: none;
  background: none;
  font-size: 20px;
  color: var(--text-3, rgb(136, 136, 136));
  cursor: pointer;
}
.dm__form {
  padding: 16px;
}
.dm__field {
  display: block;
  margin-bottom: 14px;
}
.dm__field-label {
  display: block;
  font-size: 13px;
  color: var(--text-1, rgb(26, 26, 26));
  margin-bottom: 6px;
}
.dm__input {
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
.dm__input:focus {
  border-color: #667eea;
}
.dm__textarea {
  resize: none;
}
.dm__dialog-footer {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  padding: 12px 16px;
  border-top: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));
}
.dm__btn {
  padding: 7px 14px;
  border: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));
  border-radius: 4px;
  background: rgb(var(--container-bg-color, 255 255 255));
  font-size: 13px;
  color: var(--text-2, rgb(102, 102, 102));
  cursor: pointer;
}
.dm__btn--primary {
  background: #667eea;
  border-color: #667eea;
  color: #fff;
}
</style>
