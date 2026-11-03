<script setup lang="ts">
/**
 * 考勤日历（结构级 1:1 对齐原型《考勤日历》）
 *
 * 20261027-chenweihua：原型版面 = 月份标题（居中）+ 右侧「今天 / ‹ / ›」→
 * 周一~周日 七列月历 → 每格里逐条列出当天的打卡记录 → 底部一条考勤汇总。
 *
 * <p>20261030-chenweihua：每条记录两行 ——
 * 第一行「签到 09:00」「签退 16:00」（类型 + 时刻），
 * 第二行「使用考勤机签到」「使用考勤机签退」（用什么设备打的）。
 * 只打了一次卡的当天，格子底部补一个提示：没打上班卡写「未签到打卡」，
 * 没打下班卡写「未签退打卡」。
 *
 * <p>20261027-chenweihua：**数据来自考勤模块，不是 CRM 模块** ——
 * CRM 契约 §4.5 只覆盖任务 / 日程 / 工作报告，但 oa-service 里本来就有
 * flowengine-attendance-* 这一套（打卡记录 / 考勤统计 / 考勤地点 / 考勤规则），
 * 直接复用它，日历就有真数据了，不用再排一个 BP 包。
 *
 * <p>20261027-chenweihua：考勤模块的打卡记录接口**只返回当前登录人自己的**，
 * 所以这一页展示的是「我的考勤日历」；
 * 「按部门 / 按人员看别人」的考勤统计与移动签到在另两页（考勤统计 / 移动签到）。
 */
import { computed, onMounted, ref } from 'vue';
import { NSpace } from 'naive-ui';
import { fetchAttendanceStatistics, fetchMonthRecords } from '@/service/api/modules/attendance';
import type { AttendanceMonthRecord, AttendanceStatistics } from '@/service/api/modules/attendance';
import CrmOfficeMonthGrid from '@/views/crms/office/components/CrmOfficeMonthGrid.vue';
import CrmAttendanceSummaryBar from '@/views/crms/office/attendance/components/CrmAttendanceSummaryBar.vue';
import {
  attendanceMinutesToHours,
  attendanceWorkHours
} from '@/views/crms/office/attendance/components/attendanceStats';

const loading = ref(false);
/** 当前月份的第一天（ISO 日期） */
const monthStart = ref('');
/** 当月打卡记录 */
const records = ref<AttendanceMonthRecord[]>([]);
/** 当月考勤统计 */
const stats = ref<AttendanceStatistics | null>(null);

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

/** 第二行：「使用考勤机签到」「使用考勤机签退」这种写法 */
function deviceLabel(record: AttendanceMonthRecord): string {
  const device = record.deviceName || '未知设备';
  return `使用${device}${typeLabel(record)}`;
}

/** 第一行：「签到 09:00」「签退 16:00」这种写法 */
function recordLine(record: AttendanceMonthRecord): string {
  return `${typeLabel(record)} ${record.checkInTime}`;
}

/** 异常状态（迟到 / 早退）才显示，正常的不显示 */
function abnormalLabel(record: AttendanceMonthRecord): string {
  if (!record.status || record.status === '正常') return '';
  if (!record.abnormalMinutes) return record.status;
  return `${record.status}${attendanceMinutesToHours(record.abnormalMinutes)}小时`;
}

/**
 * 只打了一次卡的提示。
 *
 * 20261030-chenweihua：后端一天存两条记录（上班一条、下班一条），
 * 只回来一条就说明另一半没打上 —— 有下班没上班是「未签到打卡」，
 * 有上班没下班是「未签退打卡」。
 */
function missingLabel(date: string): string {
  const list = recordsOf(date);
  if (!list.length) return '';
  const hasCheckIn = list.some(item => item.checkInType !== '2');
  const hasCheckOut = list.some(item => item.checkInType === '2');
  if (hasCheckOut && !hasCheckIn) return '未签到打卡';
  if (hasCheckIn && !hasCheckOut) return '未签退打卡';
  return '';
}

/** 实测工作时长（小时） */
const workHours = computed(() => attendanceWorkHours(records.value));

/** 汇总条标题：「{月份}考勤统计」 */
const summaryTitle = computed(() => `${monthTitle.value}考勤统计`);

async function loadRecords(): Promise<void> {
  if (!monthStart.value) return;
  loading.value = true;
  try {
    const start = parseDate(monthStart.value);
    const end = lastDayOfMonth(start);
    records.value = (await fetchMonthRecords(formatDate(start), formatDate(end))) ?? [];
    stats.value = await fetchAttendanceStatistics(formatDate(start), formatDate(end));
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

    <CrmOfficeMonthGrid :month-start="monthStart" :loading="loading">
      <template #cell="{ cell }">
        <div v-for="record in recordsOf(cell.date)" :key="record.id" class="crm-attendance-calendar__record">
          <span class="crm-attendance-calendar__time">
            {{ recordLine(record) }}
            <NTag v-if="abnormalLabel(record)" size="tiny" type="warning" :bordered="false">
              {{ abnormalLabel(record) }}
            </NTag>
          </span>
          <span class="crm-attendance-calendar__device">{{ deviceLabel(record) }}</span>
        </div>
        <div v-if="missingLabel(cell.date)" class="crm-attendance-calendar__missing">
          {{ missingLabel(cell.date) }}
        </div>
      </template>
    </CrmOfficeMonthGrid>

    <CrmAttendanceSummaryBar
      class="crm-attendance-calendar__summary"
      :stats="stats"
      variant="bar"
      :title="summaryTitle"
      :work-hours="workHours"
    />

    <NAlert type="info" :bordered="false" size="small" class="crm-attendance-calendar__tip">
      打卡记录来自考勤模块（当前登录人自己的记录）；格子里「未签到打卡 /
      未签退打卡」是当天只回来一条打卡记录时给出的提示。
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

.crm-attendance-calendar__missing {
  margin-top: 2px;
  font-size: 12px;
  color: rgb(var(--n-color-error));
}

.crm-attendance-calendar__summary {
  margin-top: 12px;
}

.crm-attendance-calendar__tip {
  margin-top: 12px;
}
</style>
