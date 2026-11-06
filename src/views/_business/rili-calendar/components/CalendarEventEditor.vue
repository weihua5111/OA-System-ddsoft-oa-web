<script setup lang="ts">
/**
 * 20261106-chenweihua-日历日程编辑器
 *
 * 依赖：naive-ui（NModal / NInput / NSelect / NDatePicker / NSwitch / NPopconfirm）、
 *      @/service/api/oa/calendar（类型）、../constants（类型与重复规则选项）
 * 被依赖：views/_business/rili-calendar/index.vue
 * 约束：
 *  1. 组件只做表单与本地校验，不发请求：保存 / 删除由页面层调用 API，
 *     这样编辑器的打开关闭与列表刷新由同一个地方控制；
 *  2. 全天日程只让用户选日期，提交时补 00:00:00 / 23:59:59（与后端归一化口径一致）；
 *  3. naive-ui 未配置自动导入，所有组件必须显式 import。
 */
import { computed, ref, watch } from 'vue';
import { NDatePicker, NInput, NModal, NPopconfirm, NSelect, NSwitch } from 'naive-ui';
import type { CalendarEventSavePayload, PersonalCalendarEvent } from '@/service/api/oa/calendar';
import { $t } from '@/locales';
import { parseLocalTime } from '../utils/flowEvents';
import { EVENT_TYPE_COLORS } from '../utils/calendarItems';
import { EVENT_TYPE_OPTION_KEYS, RECURRENCE_OPTION_KEYS, REMIND_OPTION_KEYS } from '../constants';

interface Props {
  /** 是否显示 */
  visible: boolean;
  /** 编辑的日程；null = 新建 */
  event?: PersonalCalendarEvent | null;
  /** 新建时的默认日期（yyyy-MM-dd） */
  defaultDateIso?: string;
  /** 保存 / 删除请求进行中（禁用按钮，避免重复提交） */
  saving?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  event: null,
  defaultDateIso: '',
  saving: false
});

const emit = defineEmits<{
  'update:visible': [visible: boolean];
  /** 提交表单：id 为空表示新建 */
  submit: [payload: CalendarEventSavePayload, id: string | null];
  /** 删除整个序列 */
  remove: [id: string];
}>();

defineOptions({ name: 'RiliCalendarEventEditor' });

/**
 * NSelect 的 value 不接受 null；「不提醒」用一个哨兵字符串占位，
 * 提交前再由 onRemindChange 还原成 null（后端用 null 表示不提醒）。
 */
const REMIND_NONE = 'none';

/** 表单状态 */
interface EditorForm {
  title: string;
  eventType: string;
  allDay: boolean;
  startMs: number | null;
  endMs: number | null;
  location: string;
  remindMinutes: number | null;
  recurrenceRule: string;
  color: string;
  content: string;
}

const form = ref<EditorForm>(createEmptyForm());
const errorText = ref('');

/** 空表单：默认开始时间为「今天 09:00」，结束 10:00（用户打开即可保存） */
function createEmptyForm(): EditorForm {
  const base = props.defaultDateIso ? parseLocalTime(`${props.defaultDateIso} 09:00:00`) : null;
  const start = base ?? defaultStart();
  const end = new Date(start.getTime() + 60 * 60000);
  return {
    title: '',
    eventType: 'personal',
    allDay: false,
    startMs: start.getTime(),
    endMs: end.getTime(),
    location: '',
    remindMinutes: 15,
    recurrenceRule: 'NONE',
    color: EVENT_TYPE_COLORS.personal,
    content: ''
  };
}

function defaultStart(): Date {
  const now = new Date();
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 9, 0, 0);
  return start;
}

/** 编辑已有日程时回填表单 */
function fillFromEvent(event: PersonalCalendarEvent) {
  // 重复日程回填「序列锚点」而不是这次发生的时刻：否则保存会把整条序列挪到被点中的那一次
  const start = parseLocalTime(event.seriesStartTime || event.startTime) ?? defaultStart();
  const seriesEnd = parseLocalTime(event.seriesEndTime || event.endTime);
  const eventType = event.eventType || 'personal';
  form.value = {
    title: event.title,
    eventType,
    allDay: Boolean(event.allDay),
    startMs: start.getTime(),
    endMs: seriesEnd ? seriesEnd.getTime() : new Date(start.getTime() + 60 * 60000).getTime(),
    location: event.location || '',
    remindMinutes: numOrNull(event.remindMinutes),
    recurrenceRule: event.recurrenceRule || 'NONE',
    color: event.color || EVENT_TYPE_COLORS[eventType] || EVENT_TYPE_COLORS.personal,
    content: event.content || ''
  };
}

watch(
  () => props.visible,
  visible => {
    if (!visible) return;
    errorText.value = '';
    if (props.event) fillFromEvent(props.event);
    else form.value = createEmptyForm();
  }
);

/** 切换日程类型时同步主题色（用户手动选过颜色后不再覆盖） */
function onTypeChange(type: string | null) {
  const value = type || 'personal';
  const previousDefault = EVENT_TYPE_COLORS[form.value.eventType] || EVENT_TYPE_COLORS.personal;
  form.value.eventType = value;
  // 只有当前颜色仍是「上一类型的默认色」时才跟随切换，用户自选的颜色保持不动
  if (!form.value.color || form.value.color === previousDefault) {
    form.value.color = EVENT_TYPE_COLORS[value] || EVENT_TYPE_COLORS.personal;
  }
}

/** NSelect 的 update:value 是宽类型，这里就地收窄 */
function onRecurrenceChange(value: string | null) {
  form.value.recurrenceRule = value || 'NONE';
}

function onRemindChange(value: string | number | null) {
  form.value.remindMinutes = value === null || value === '' || value === REMIND_NONE ? null : Number(value);
}

/** 全天开关：打开时把时间对齐到当天边界，关掉时恢复 09:00-10:00 */
function onAllDayChange(allDay: boolean) {
  form.value.allDay = allDay;
  const start = form.value.startMs ? new Date(form.value.startMs) : defaultStart();
  if (allDay) {
    const dateStart = new Date(start.getFullYear(), start.getMonth(), start.getDate()).getTime();
    form.value.startMs = dateStart;
    form.value.endMs = dateStart;
  } else if (start.getHours() === 0 && start.getMinutes() === 0) {
    const nine = new Date(start.getFullYear(), start.getMonth(), start.getDate(), 9, 0, 0).getTime();
    form.value.startMs = nine;
    form.value.endMs = nine + 60 * 60000;
  }
}

/** 开始时间变化：结束时间早于开始时顺延一小时，避免出现负时长 */
function onStartChange(value: number | null) {
  form.value.startMs = value;
  if (value === null) return;
  if (form.value.endMs === null || form.value.endMs < value) {
    form.value.endMs = value + 60 * 60000;
  }
}

const titleLength = computed(() => form.value.title.trim().length);
const canSubmit = computed(() => titleLength.value > 0 && titleLength.value <= 200 && form.value.startMs !== null);

/** 本地校验 + 组装请求体 */
function buildPayload(): CalendarEventSavePayload | null {
  const title = form.value.title.trim();
  if (!title) {
    errorText.value = $t('calendar.editorTitleRequired');
    return null;
  }
  if (title.length > 200) {
    errorText.value = $t('calendar.editorTitleTooLong');
    return null;
  }
  if (form.value.startMs === null) {
    errorText.value = $t('calendar.editorStartRequired');
    return null;
  }
  const start = new Date(form.value.startMs);
  const end = form.value.endMs === null ? null : new Date(form.value.endMs);
  if (end && end.getTime() < start.getTime()) {
    errorText.value = $t('calendar.editorEndBeforeStart');
    return null;
  }

  const allDay = form.value.allDay;
  let endText: string | null = null;
  if (allDay) {
    endText = formatDate(end ?? start, true);
  } else if (end) {
    endText = formatDateTime(end);
  }

  return {
    title,
    startTime: allDay ? formatDate(start, false) : formatDateTime(start),
    endTime: endText,
    allDay,
    eventType: form.value.eventType,
    location: form.value.location.trim() || null,
    color: form.value.color,
    remindMinutes: form.value.remindMinutes,
    recurrenceRule: form.value.recurrenceRule,
    content: form.value.content.trim() || null
  };
}

function handleSubmit() {
  const payload = buildPayload();
  if (!payload) return;
  emit('submit', payload, props.event?.seriesId || props.event?.id || null);
}

function handleRemove() {
  const id = props.event?.seriesId || props.event?.id;
  if (id) emit('remove', id);
}

/** Date → yyyy-MM-dd HH:mm:ss（本地时区） */
function formatDateTime(date: Date): string {
  const pad = (n: number) => `${n}`.padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
}

/** Date → yyyy-MM-dd 00:00:00（全天开始） / yyyy-MM-dd 23:59:59（全天结束） */
function formatDate(date: Date, endOfDay: boolean): string {
  const pad = (n: number) => `${n}`.padStart(2, '0');
  const iso = `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
  return `${iso} ${endOfDay ? '23:59:59' : '00:00:00'}`;
}

function numOrNull(value: number | string | null | undefined): number | null {
  if (value === null || value === undefined || value === '') return null;
  const parsed = Number(value);
  return Number.isNaN(parsed) ? null : parsed;
}

/** 颜色可选值：与日程类型默认色一致 */
const COLOR_OPTIONS = Object.values(EVENT_TYPE_COLORS);

/** NModal 通过 Teleport 挂到 body，scoped 样式够不到卡片，宽度只能走 style 绑定 */
const MODAL_STYLE = { width: '560px', maxWidth: '92vw' };

/** 选项文案按当前语言解析 */
const typeOptions = computed(() =>
  EVENT_TYPE_OPTION_KEYS.map(item => ({ value: item.value, label: $t(item.labelKey) }))
);
const recurrenceOptions = computed(() =>
  RECURRENCE_OPTION_KEYS.map(item => ({ value: item.value, label: $t(item.labelKey) }))
);
const remindOptions = computed(() =>
  REMIND_OPTION_KEYS.map(item => ({ value: item.value ?? REMIND_NONE, label: $t(item.labelKey) }))
);
const remindValue = computed(() => form.value.remindMinutes ?? REMIND_NONE);
</script>

<template>
  <NModal
    :show="visible"
    preset="card"
    class="calendar-editor"
    :title="event ? $t('calendar.editorEditTitle') : $t('calendar.editorCreateTitle')"
    :style="MODAL_STYLE"
    :mask-closable="true"
    @update:show="emit('update:visible', $event)"
  >
    <div class="calendar-editor-form">
      <NInput
        :value="form.title"
        :maxlength="200"
        show-count
        :placeholder="$t('calendar.editorTitlePlaceholder')"
        @update:value="form.title = $event"
      />

      <div v-if="event?.recurring" class="calendar-editor-series-hint">
        {{ $t('calendar.editorSeriesHint') }}
      </div>

      <div class="calendar-editor-row">
        <label class="calendar-editor-field">
          <span class="calendar-editor-field-label">{{ $t('calendar.editorType') }}</span>
          <NSelect
            class="calendar-editor-col"
            :value="form.eventType"
            :options="typeOptions"
            @update:value="onTypeChange"
          />
        </label>
        <label class="calendar-editor-field">
          <span class="calendar-editor-field-label">{{ $t('calendar.editorRecurrence') }}</span>
          <NSelect
            class="calendar-editor-col"
            :value="form.recurrenceRule"
            :options="recurrenceOptions"
            @update:value="onRecurrenceChange"
          />
        </label>
        <label class="calendar-editor-field">
          <span class="calendar-editor-field-label">{{ $t('calendar.editorRemind') }}</span>
          <NSelect
            class="calendar-editor-col"
            :value="remindValue"
            :options="remindOptions"
            @update:value="onRemindChange"
          />
        </label>
      </div>

      <div class="calendar-editor-line">
        <span class="calendar-editor-label">{{ $t('calendar.editorAllDay') }}</span>
        <NSwitch :value="form.allDay" @update:value="onAllDayChange" />
      </div>

      <div class="calendar-editor-row">
        <label class="calendar-editor-field">
          <span class="calendar-editor-field-label">{{ $t('calendar.editorStart') }}</span>
          <NDatePicker
            class="calendar-editor-col"
            :value="form.startMs"
            :type="form.allDay ? 'date' : 'datetime'"
            :placeholder="$t('calendar.editorStart')"
            @update:value="onStartChange"
          />
        </label>
        <label class="calendar-editor-field">
          <span class="calendar-editor-field-label">{{ $t('calendar.editorEnd') }}</span>
          <NDatePicker
            class="calendar-editor-col"
            :value="form.endMs"
            :type="form.allDay ? 'date' : 'datetime'"
            :placeholder="$t('calendar.editorEnd')"
            @update:value="form.endMs = $event"
          />
        </label>
      </div>

      <NInput
        :value="form.location"
        :maxlength="200"
        :placeholder="$t('calendar.editorLocation')"
        @update:value="form.location = $event"
      />

      <div class="calendar-editor-line">
        <span class="calendar-editor-label">{{ $t('calendar.editorColor') }}</span>
        <div class="calendar-editor-colors">
          <button
            v-for="color in COLOR_OPTIONS"
            :key="color"
            type="button"
            class="calendar-editor-color"
            :class="{ selected: form.color === color }"
            :style="{ backgroundColor: color }"
            :aria-label="color"
            @click="form.color = color"
          />
        </div>
      </div>

      <NInput
        :value="form.content"
        type="textarea"
        :autosize="{ minRows: 3, maxRows: 6 }"
        :maxlength="500"
        :placeholder="$t('calendar.editorContent')"
        @update:value="form.content = $event"
      />

      <div v-if="errorText" class="calendar-editor-error">{{ errorText }}</div>
    </div>

    <template #footer>
      <div class="calendar-editor-footer">
        <NPopconfirm v-if="event" @positive-click="handleRemove">
          <template #trigger>
            <button type="button" class="calendar-editor-btn danger" :disabled="saving">
              {{ $t('calendar.editorDelete') }}
            </button>
          </template>
          {{ event.recurring ? $t('calendar.editorDeleteSeriesConfirm') : $t('calendar.editorDeleteConfirm') }}
        </NPopconfirm>
        <div class="calendar-editor-footer-right">
          <button type="button" class="calendar-editor-btn" @click="emit('update:visible', false)">
            {{ $t('calendar.editorCancel') }}
          </button>
          <button
            type="button"
            class="calendar-editor-btn primary"
            :disabled="!canSubmit || saving"
            @click="handleSubmit"
          >
            {{ saving ? $t('calendar.editorSaving') : $t('calendar.editorSave') }}
          </button>
        </div>
      </div>
    </template>
  </NModal>
</template>

<style scoped lang="scss">
.calendar-editor-form {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.calendar-editor-row {
  display: flex;
  gap: 8px;
}

/* 类型 / 重复 / 提醒：每个下拉都带一行小标签，避免「三个无名下拉框」 */
.calendar-editor-field {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
}

.calendar-editor-field-label {
  font-size: 12px;
  line-height: 16px;
  color: var(--rili-text-3, #6b7280);
}

.calendar-editor-col {
  flex: 1;
  min-width: 0;
}

.calendar-editor-line {
  display: flex;
  align-items: center;
  gap: 12px;
  min-height: 34px;
}

.calendar-editor-label {
  font-size: 14px;
  color: var(--rili-text-2, #4b5563);
  flex-shrink: 0;
}

.calendar-editor-colors {
  display: flex;
  gap: 8px;
}

.calendar-editor-color {
  width: 22px;
  height: 22px;
  padding: 0;
  border: 2px solid transparent;
  border-radius: 50%;
  cursor: pointer;
  box-shadow: inset 0 0 0 1px rgb(0 0 0 / 8%);
}

.calendar-editor-color.selected {
  border-color: var(--rili-text-1, #1f2937);
}

.calendar-editor-error {
  font-size: 13px;
  color: var(--rili-badge-work, #ff434d);
}

.calendar-editor-series-hint {
  margin-top: -4px;
  font-size: 12px;
  color: var(--rili-flow-warning-text, #b45309);
}

.calendar-editor-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.calendar-editor-footer-right {
  display: flex;
  gap: 8px;
  margin-left: auto;
}

.calendar-editor-btn {
  padding: 6px 16px;
  font-size: 14px;
  color: var(--rili-text-1, #1f2937);
  cursor: pointer;
  background: var(--rili-bg-panel, #f7f8fb);
  border: 1px solid var(--rili-line-5, rgb(0 20 92 / 8%));
  border-radius: 3px;
}

.calendar-editor-btn.primary {
  color: #fff;
  background: var(--rili-primary-solid, #0e62ff);
  border-color: var(--rili-primary-solid, #0e62ff);
}

.calendar-editor-btn.primary:disabled {
  cursor: not-allowed;
  opacity: 0.5;
}

.calendar-editor-btn.danger {
  color: var(--rili-badge-work, #ff434d);
  background: transparent;
  border-color: var(--rili-badge-work, #ff434d);
}
</style>
