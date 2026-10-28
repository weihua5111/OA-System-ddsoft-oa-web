<script setup lang="ts">
/**
 * 考勤日历（结构级 1:1 对齐原型《考勤日历》）
 *
 * 20261027-chenweihua：原型版面 = 月份标题（居中）+ 右侧「今天 / ‹ / ›」→
 * 周一~周日 七列月历 → 每格里逐条列出当天的打卡记录。
 * 每条记录两行：第一行「签到 09:00」，第二行「使用考勤机签到」——
 * 也就是「类型 + 时刻」与「用什么设备打的」分开写。
 *
 * <p>20261027-chenweihua：**后端一天存两条记录**（上班一条、下班一条），
 * 所以「签到」与「签退」是两条独立记录，不是同一条记录的两个字段。
 *
 * <p>20261027-chenweihua：原型格子里还有「农历 / 节日 / 放假」标记，
 * 后端没有节假日日历表（BP 包），这一行留空 —— 编一个农历出来只会误导人。
 */
import { computed, onMounted, ref } from 'vue';
import { NSpace } from 'naive-ui';
import { fetchMonthRecords } from '@/service/api/modules/attendance';
import type { AttendanceMonthRecord } from '@/service/api/modules/attendance';

const WEEK_HEADERS = ['周一', '周二', '周三', '周四', '周五', '周六', '周日'];

const loading = ref(false);
/** 当前月份的第一天（ISO 日期） */
const monthStart = ref('');
const records = ref<AttendanceMonthRecord[]>([]);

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

/** 月份标题：「2026年10月」 */
const monthTitle = computed(() => {
  if (!monthStart.value) return '';
  const date = parseDate(monthStart.value);
  return `${date.getFullYear()}年${date.getMonth() + 1}月`;
});

/** 当月最后一天 */
function lastDayOfMonth(start: Date): Date {
  return new Date(start.getFullYear(), start.getMonth() + 1, 0);
}

/** 当月第一天是周几（0 = 周一 … 6 = 周日） */
function firstWeekdayIndex(start: Date): number {
  const day = start.getDay();
  return day === 0 ? 6 : day - 1;
}

/** 六周 × 七天的格子（月初那周补上上月末，月末那周补下月初） */
const cells = computed(() => {
  if (!monthStart.value) return [];
  const start = parseDate(monthStart.value);
  const offset = firstWeekdayIndex(start);
  const gridStart = new Date(start.getFullYear(), start.getMonth(), start.getDate() - offset);
  const result: { date: string; day: number; inMonth: boolean }[] = [];
  for (let index = 0; index < 42; index += 1) {
    const date = new Date(gridStart.getFullYear(), gridStart.getMonth(), gridStart.getDate() + index);
    result.push({
      date: formatDate(date),
      day: date.getDate(),
      inMonth: date.getMonth() === start.getMonth()
    });
  }
  return result;
});

/** 按日期分组的打卡记录 */
const recordsByDate = computed(() => {
  const map = new Map<string, AttendanceMonthRecord[]>();
  records.value.forEach(record => {
    const bucket = map.get(record.checkInDate);
    if (bucket) {
      bucket.push(record);
      return;
    }
    map.set(record.checkInDate, [record]);
  });
  return map;
});

/** 取某天的记录（按时间排序） */
function recordsOf(date: string): AttendanceMonthRecord[] {
  const list = recordsByDate.value.get(date) ?? [];
  return [...list].sort((left, right) => left.checkInTime.localeCompare(right.checkInTime));
}

/** 「上班打卡」在原型里写作「签到」，「下班打卡」写作「签退」 */
function typeLabel(record: AttendanceMonthRecord): string {
  return record.checkInType === '2' ? '签退' : '签到';
}

/** 第二行：「使用考勤机签到」这种写法 */
function deviceLabel(record: AttendanceMonthRecord): string {
  const device = record.deviceName || '未知设备';
  return `使用${device}${typeLabel(record)}`;
}

/** 异常状态（迟到 / 早退）才显示，正常的不显示 */
function abnormalLabel(record: AttendanceMonthRecord): string {
  if (record.status && record.status !== '正常') return record.status;
  return '';
}

async function loadRecords(): Promise<void> {
  if (!monthStart.value) return;
  loading.value = true;
  try {
    const start = parseDate(monthStart.value);
    const end = lastDayOfMonth(start);
    records.value = (await fetchMonthRecords(formatDate(start), formatDate(end))) ?? [];
  } catch {
    // 20261027-chenweihua：请求层已把失败冒到全局提示；这里保留上一屏数据不塞空月历。
  } finally {
    loading.value = false;
  }
}

/** 翻月 */
function shiftMonth(offset: number): void {
  const start = parseDate(monthStart.value);
  monthStart.value = formatDate(new Date(start.getFullYear(), start.getMonth() + offset, 1));
  loadRecords().catch(() => undefined);
}

/** 回到本月 */
function goToday(): void {
  const now = new Date();
  monthStart.value = formatDate(new Date(now.getFullYear(), now.getMonth(), 1));
  loadRecords().catch(() => undefined);
}

onMounted(() => {
  const now = new Date();
  monthStart.value = formatDate(new Date(now.getFullYear(), now.getMonth(), 1));
  loadRecords().catch(() => undefined);
});
</script>

<template>
  <div class="crm-attendance-calendar">
    <div class="crm-attendance-calendar__bar">
      <span class="crm-attendance-calendar__title">{{ monthTitle }}</span>
      <NSpace :size="8" align="center">
        <NButton size="small" @click="goToday">今天</NButton>
        <NButton size="small" @click="shiftMonth(-1)">‹</NButton>
        <NButton size="small" @click="shiftMonth(1)">›</NButton>
      </NSpace>
    </div>

    <NSpin :show="loading">
      <div class="crm-attendance-calendar__grid">
        <div v-for="head in WEEK_HEADERS" :key="head" class="crm-attendance-calendar__head">{{ head }}</div>
        <div
          v-for="cell in cells"
          :key="cell.date"
          class="crm-attendance-calendar__cell"
          :class="{ 'crm-attendance-calendar__cell--out': !cell.inMonth }"
        >
          <div class="crm-attendance-calendar__day">{{ cell.day }}</div>
          <div v-for="record in recordsOf(cell.date)" :key="record.id" class="crm-attendance-calendar__record">
            <span class="crm-attendance-calendar__time">
              {{ typeLabel(record) }} {{ record.checkInTime }}
              <NTag v-if="abnormalLabel(record)" size="tiny" type="warning" :bordered="false">
                {{ abnormalLabel(record) }}
              </NTag>
            </span>
            <span class="crm-attendance-calendar__device">{{ deviceLabel(record) }}</span>
          </div>
        </div>
      </div>
    </NSpin>

    <NAlert type="info" :bordered="false" size="small" class="crm-attendance-calendar__tip">
      打卡记录来自考勤模块（当前登录人自己的记录）；原型的农历 / 节日 / 放假标记需要节假日日历表，随 BP 包补齐。
    </NAlert>
  </div>
</template>

<style scoped>
.crm-attendance-calendar__bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  margin-bottom: 12px;
}

.crm-attendance-calendar__title {
  flex: 1;
  text-align: center;
  font-size: 16px;
  font-weight: 600;
}

.crm-attendance-calendar__grid {
  display: grid;
  grid-template-columns: repeat(7, minmax(0, 1fr));
  border-top: 1px solid rgb(var(--n-border-color, 224, 224, 230));
  border-left: 1px solid rgb(var(--n-border-color, 224, 224, 230));
}

.crm-attendance-calendar__head {
  padding: 8px;
  text-align: center;
  font-weight: 600;
  border-right: 1px solid rgb(var(--n-border-color, 224, 224, 230));
  border-bottom: 1px solid rgb(var(--n-border-color, 224, 224, 230));
}

.crm-attendance-calendar__cell {
  min-height: 96px;
  padding: 6px;
  border-right: 1px solid rgb(var(--n-border-color, 224, 224, 230));
  border-bottom: 1px solid rgb(var(--n-border-color, 224, 224, 230));
}

.crm-attendance-calendar__cell--out {
  opacity: 0.45;
}

.crm-attendance-calendar__day {
  font-weight: 600;
  margin-bottom: 4px;
}

.crm-attendance-calendar__record {
  display: flex;
  flex-direction: column;
  line-height: 1.5;
  font-size: 12px;
}

.crm-attendance-calendar__time {
  color: var(--n-text-color-1);
}

.crm-attendance-calendar__device {
  color: var(--n-text-color-3);
}

.crm-attendance-calendar__tip {
  margin-top: 12px;
}
</style>
