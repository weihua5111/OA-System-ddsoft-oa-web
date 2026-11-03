<script setup lang="ts">
/**
 * 月历框架（周一 ~ 周日 七列 × 六周）
 *
 * 20261030-chenweihua：原型《日程管理》的月视图与原型《考勤日历》是同一套月历框架 ——
 * 七列（周一 ~ 周日）、六周、每格左上角是日期 + 农历/节日标注、右上角是「放假 / 上班」。
 * 所以框架抽到这里，日程页放事件条、考勤页放打卡记录，格子内容用插槽塞进来。
 *
 * <p>标注取自 {@link officeMonthMarkOf}（原型基准月 2019年4月的字典），
 * 基准月之外没有标注就只显示日期数字 —— 后端还没有节假日日历表。
 */
import { computed } from 'vue';
import { officeMonthMarkOf, officeMonthWorkMarkOf } from '@/views/crms/office/components/officeMonthMarks';
import type { OfficeMonthCell } from '@/views/crms/office/components/officeMonthGrid';

interface Props {
  /** 当前月份的第一天（'YYYY-MM-DD'） */
  monthStart: string;
  /** 加载中 */
  loading?: boolean;
}

const props = withDefaults(defineProps<Props>(), { loading: false });

defineSlots<{
  /** 格子内容 */
  cell: (props: { cell: OfficeMonthCell }) => unknown;
}>();

const WEEK_HEADERS = ['周一', '周二', '周三', '周四', '周五', '周六', '周日'];

function parseDate(value: string): Date {
  const parts = value.split('-').map(part => Number(part));
  return new Date(parts[0] ?? 1970, (parts[1] ?? 1) - 1, parts[2] ?? 1);
}

function formatDate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/** 当月第一天是周几（0 = 周一 … 6 = 周日） */
function firstWeekdayIndex(start: Date): number {
  const day = start.getDay();
  return day === 0 ? 6 : day - 1;
}

/**
 * 把原型写法拆成「日期数字 + 农历/节日」两段。
 *
 * 20261030-chenweihua：原型格子里「01 愚人节」是一整段文字（数字大、节日小），
 * 标注字典里存的也是整段，这里按第一个空格切开，两段分开上样式。
 */
function splitMark(mark: string, day: number): { dayText: string; markText: string } {
  if (!mark) return { dayText: String(day), markText: '' };
  const at = mark.indexOf(' ');
  if (at < 0) return { dayText: String(day), markText: mark };
  return { dayText: mark.slice(0, at), markText: mark.slice(at + 1) };
}

const cells = computed<OfficeMonthCell[]>(() => {
  if (!props.monthStart) return [];
  const start = parseDate(props.monthStart);
  const offset = firstWeekdayIndex(start);
  const gridStart = new Date(start.getFullYear(), start.getMonth(), start.getDate() - offset);
  const result: OfficeMonthCell[] = [];
  for (let index = 0; index < 42; index += 1) {
    const date = new Date(gridStart.getFullYear(), gridStart.getMonth(), gridStart.getDate() + index);
    const key = formatDate(date);
    const mark = officeMonthMarkOf(key);
    const split = splitMark(mark, date.getDate());
    result.push({
      date: key,
      day: date.getDate(),
      inMonth: date.getMonth() === start.getMonth(),
      dayText: split.dayText,
      markText: split.markText,
      workText: officeMonthWorkMarkOf(key)
    });
  }
  return result;
});
</script>

<template>
  <div class="crm-office-month-grid">
    <div class="crm-office-month-grid__head">
      <div v-for="head in WEEK_HEADERS" :key="head" class="crm-office-month-grid__weekday">{{ head }}</div>
    </div>
    <NSpin :show="props.loading">
      <div class="crm-office-month-grid__body">
        <div
          v-for="cell in cells"
          :key="cell.date"
          class="crm-office-month-grid__cell"
          :class="{ 'crm-office-month-grid__cell--out': !cell.inMonth }"
        >
          <div class="crm-office-month-grid__cell-head">
            <span class="crm-office-month-grid__day">{{ cell.dayText }}</span>
            <span v-if="cell.markText" class="crm-office-month-grid__mark">{{ cell.markText }}</span>
            <span v-if="cell.workText" class="crm-office-month-grid__work">{{ cell.workText }}</span>
          </div>
          <div class="crm-office-month-grid__cell-body">
            <slot name="cell" :cell="cell" />
          </div>
        </div>
      </div>
    </NSpin>
  </div>
</template>

<style scoped>
.crm-office-month-grid {
  border-top: 1px solid rgb(var(--n-border-color));
  border-left: 1px solid rgb(var(--n-border-color));
}

.crm-office-month-grid__head {
  display: grid;
  grid-template-columns: repeat(7, minmax(0, 1fr));
}

.crm-office-month-grid__weekday {
  padding: 8px;
  text-align: center;
  font-weight: 600;
  border-right: 1px solid rgb(var(--n-border-color));
  border-bottom: 1px solid rgb(var(--n-border-color));
}

.crm-office-month-grid__body {
  display: grid;
  grid-template-columns: repeat(7, minmax(0, 1fr));
}

.crm-office-month-grid__cell {
  min-height: 110px;
  padding: 4px 6px;
  border-right: 1px solid rgb(var(--n-border-color));
  border-bottom: 1px solid rgb(var(--n-border-color));
  box-sizing: border-box;
}

.crm-office-month-grid__cell--out {
  opacity: 0.45;
}

.crm-office-month-grid__cell-head {
  display: flex;
  align-items: center;
  gap: 4px;
  line-height: 1.6;
}

.crm-office-month-grid__day {
  font-weight: 600;
}

.crm-office-month-grid__mark {
  font-size: 12px;
  opacity: 0.75;
}

.crm-office-month-grid__work {
  margin-left: auto;
  font-size: 12px;
  color: rgb(var(--n-color-warning));
}

.crm-office-month-grid__cell-body {
  margin-top: 2px;
}
</style>
