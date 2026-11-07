<script setup lang="ts">
/**
 * 20261107-chenweihua-重复规则联动选择器
 *
 * 需求：
 *  - 每周：支持勾选星期几（可多选）；
 *  - 每月：支持「每月 N 日」或「每月第 M 周的周 X」；
 *  - 每年：支持「每年 A 月 B 日」或「每年 A 月第 M 周的周 X」或「每年第 Q 季第 D 天」。
 *
 * 依赖：naive-ui、../utils/recurrence（取值 / 选项 / 校验）、@/locales
 * 被依赖：components/CalendarEventEditor.vue（recurrenceRule 非 NONE 时显示）
 * 约束：
 *  1. 只负责「重复明细」这一块联动表单，重复规则主下拉仍在编辑器里
 *     （规则与时间的默认填充逻辑在编辑器，避免状态两头写）；
 *  2. detail 用 v-model 双向绑定，内部改动即时回写；规则切换时由编辑器负责 seed；
 *  3. naive-ui 未配置自动导入，所有组件显式 import。
 */
import { computed } from 'vue';
import { NInputNumber, NRadioButton, NRadioGroup, NSelect } from 'naive-ui';
import type { CalendarRecurrenceDetail } from '@/service/api/oa/calendar';
import { $t } from '@/locales';
import {
  MONTH_VALUES,
  QUARTER_VALUES,
  WEEKDAY_PICK_VALUES,
  WEEK_ORDINAL_VALUES,
  monthLabel,
  monthlyByOptions,
  quarterLabel,
  weekOrdinalLabel,
  weekdayLabel,
  yearlyByOptions
} from '../utils/recurrence';

interface Props {
  /** 重复规则（WEEKLY / MONTHLY / YEARLY 时渲染对应联动项） */
  rule: string;
  /** 重复明细（v-model） */
  modelValue: CalendarRecurrenceDetail;
}

const props = defineProps<Props>();

const emit = defineEmits<{
  'update:modelValue': [detail: CalendarRecurrenceDetail];
}>();

function patch(partial: Partial<CalendarRecurrenceDetail>) {
  emit('update:modelValue', { ...props.modelValue, ...partial });
}

/** ---------- 每周：星期多选（勾选形态，与参考页一致） ---------- */
const weekdayPick = computed(() => WEEKDAY_PICK_VALUES.map(value => ({ value, label: weekdayLabel(value) })));

function toggleWeekday(value: number) {
  const picked = props.modelValue.weekdays.includes(value)
    ? props.modelValue.weekdays.filter(item => item !== value)
    : [...props.modelValue.weekdays, value];
  // 顺序固定按周一到周日排，避免点选顺序影响展示
  const sorted = [...picked].sort((a, b) => (a === 0 ? 7 : a) - (b === 0 ? 7 : b));
  patch({ weekdays: sorted });
}

/** ---------- 每月 / 每年：定位方式 ---------- */
const monthlyBy = computed(() => monthlyByOptions());
const yearlyBy = computed(() => yearlyByOptions());

const dayOfMonthOptions = computed(() =>
  Array.from({ length: 31 }, (_, i) => ({ value: i + 1, label: $t('calendar.recurDayN', { n: i + 1 }) }))
);

const monthOptions = computed(() => MONTH_VALUES.map(value => ({ value, label: monthLabel(value) })));
const quarterOptions = computed(() => QUARTER_VALUES.map(value => ({ value, label: quarterLabel(value) })));
const weekOrdinalOptions = computed(() =>
  WEEK_ORDINAL_VALUES.map(value => ({ value, label: weekOrdinalLabel(value) }))
);
const weekdayOptions = computed(() => WEEKDAY_PICK_VALUES.map(value => ({ value, label: weekdayLabel(value) })));

/** 每季度天数（非闰年口径；1/4 季 92 天、2/3 季 91 天） */
const quarterMaxDay = computed(() => (props.modelValue.quarter === 1 || props.modelValue.quarter === 4 ? 92 : 91));

const showWeekly = computed(() => props.rule === 'WEEKLY');
const showMonthly = computed(() => props.rule === 'MONTHLY');
const showYearly = computed(() => props.rule === 'YEARLY');
</script>

<template>
  <div v-if="showWeekly || showMonthly || showYearly" class="calendar-recur-picker">
    <!-- 每周：勾选星期 -->
    <div v-if="showWeekly" class="calendar-recur-row">
      <span class="calendar-recur-row-label">{{ $t('calendar.recurOnWeekday') }}</span>
      <div class="calendar-recur-weekdays">
        <button
          v-for="option in weekdayPick"
          :key="option.value"
          type="button"
          class="calendar-recur-weekday"
          :class="{ picked: modelValue.weekdays.includes(option.value) }"
          @click="toggleWeekday(option.value)"
        >
          {{ option.label }}
        </button>
      </div>
    </div>

    <!-- 每月：定位方式与「几日 / 第几周周几」放同一行，窄屏时自动换行 -->
    <div v-if="showMonthly" class="calendar-recur-row">
      <span class="calendar-recur-row-label">{{ $t('calendar.recurMonthlyBy') }}</span>
      <NRadioGroup
        :value="modelValue.byType === 'weekDay' ? 'weekDay' : 'monthDay'"
        size="small"
        @update:value="patch({ byType: $event as 'monthDay' | 'weekDay' })"
      >
        <NRadioButton v-for="option in monthlyBy" :key="option.value" :value="option.value" :label="option.label" />
      </NRadioGroup>
      <template v-if="modelValue.byType === 'weekDay'">
        <NSelect
          class="calendar-recur-ctrl"
          :value="modelValue.weekOfMonth"
          :options="weekOrdinalOptions"
          @update:value="patch({ weekOfMonth: $event })"
        />
        <NSelect
          class="calendar-recur-ctrl"
          :value="modelValue.weekday"
          :options="weekdayOptions"
          @update:value="patch({ weekday: $event })"
        />
      </template>
      <NSelect
        v-else
        class="calendar-recur-ctrl"
        :value="modelValue.dayOfMonth"
        :options="dayOfMonthOptions"
        @update:value="patch({ dayOfMonth: $event })"
      />
    </div>

    <!-- 每年：定位方式与「月份 / 第几周 / 星期 / 几日 / 季度日」同一行，窄屏自动换行 -->
    <div v-if="showYearly" class="calendar-recur-row">
      <span class="calendar-recur-row-label">{{ $t('calendar.recurYearlyBy') }}</span>
      <NRadioGroup
        :value="
          modelValue.byType === 'quarterDay' ? 'quarterDay' : modelValue.byType === 'weekDay' ? 'weekDay' : 'monthDay'
        "
        size="small"
        @update:value="patch({ byType: $event as 'monthDay' | 'weekDay' | 'quarterDay' })"
      >
        <NRadioButton v-for="option in yearlyBy" :key="option.value" :value="option.value" :label="option.label" />
      </NRadioGroup>

      <!-- 按几月第几周星期：月份 + 第几周 + 星期 -->
      <template v-if="modelValue.byType === 'weekDay'">
        <NSelect
          class="calendar-recur-ctrl"
          :value="modelValue.month"
          :options="monthOptions"
          @update:value="patch({ month: $event })"
        />
        <NSelect
          class="calendar-recur-ctrl"
          :value="modelValue.weekOrdinal"
          :options="weekOrdinalOptions"
          @update:value="patch({ weekOrdinal: $event })"
        />
        <NSelect
          class="calendar-recur-ctrl"
          :value="modelValue.weekday"
          :options="weekdayOptions"
          @update:value="patch({ weekday: $event })"
        />
      </template>

      <!-- 按第几季第几天：季度 + 季度内第几天 + 上限提示 -->
      <template v-else-if="modelValue.byType === 'quarterDay'">
        <NSelect
          class="calendar-recur-ctrl"
          :value="modelValue.quarter"
          :options="quarterOptions"
          @update:value="
            patch({
              quarter: $event,
              dayOfQuarter: Math.min(modelValue.dayOfQuarter, $event === 1 || $event === 4 ? 92 : 91)
            })
          "
        />
        <NInputNumber
          class="calendar-recur-ctrl"
          :value="modelValue.dayOfQuarter"
          :min="1"
          :max="quarterMaxDay"
          :show-button="false"
          @update:value="patch({ dayOfQuarter: $event ?? 1 })"
        />
        <span class="calendar-recur-hint">{{ $t('calendar.recurQuarterDayHint', { max: quarterMaxDay }) }}</span>
      </template>

      <!-- 按几月几日：月份 + 日 -->
      <template v-else>
        <NSelect
          class="calendar-recur-ctrl"
          :value="modelValue.month"
          :options="monthOptions"
          @update:value="patch({ month: $event })"
        />
        <NSelect
          class="calendar-recur-ctrl"
          :value="Math.min(modelValue.dayOfMonth, 31)"
          :options="dayOfMonthOptions"
          @update:value="patch({ dayOfMonth: $event })"
        />
      </template>
    </div>
  </div>
</template>

<style scoped lang="scss">
.calendar-recur-picker {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 10px 12px;
  background: var(--rili-bg-panel, #f7f8fb);
  border-radius: 6px;
}

.calendar-recur-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  min-height: 28px;
}

.calendar-recur-row-label {
  flex-shrink: 0;
  min-width: 72px;
  font-size: 12px;
  color: var(--rili-text-3, #6b7280);
}

.calendar-recur-ctrl {
  width: 130px;
  flex-shrink: 0;
}

/* 提示文案不折行：折行会被挤到下一行，破坏「同一行」的排版；空间不足时整行换行而不是拆开 */
.calendar-recur-hint {
  flex-shrink: 0;
  font-size: 12px;
  white-space: nowrap;
  color: var(--rili-text-3, #9ca3af);
}

/* 星期勾选：小圆角标签按钮，选中主色底 */
.calendar-recur-weekdays {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.calendar-recur-weekday {
  padding: 2px 10px;
  font-family: inherit;
  font-size: 12px;
  color: var(--rili-text-2, #4b5563);
  cursor: pointer;
  background: var(--rili-bg-elevated, #fff);
  border: 1px solid var(--rili-line-5, rgb(0 20 92 / 8%));
  border-radius: 3px;
}

.calendar-recur-weekday.picked {
  color: var(--rili-on-primary, #fff);
  background: var(--rili-primary-solid, #0e62ff);
  border-color: var(--rili-primary-solid, #0e62ff);
}
</style>
