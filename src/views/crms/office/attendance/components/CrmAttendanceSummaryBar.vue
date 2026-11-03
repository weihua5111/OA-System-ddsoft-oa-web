<script setup lang="ts">
/**
 * 考勤汇总条 / 考勤统计面板
 *
 * 20261030-chenweihua：原型《考勤日历》底部有一条汇总条，
 * 原型《考勤统计》点「统计」弹出的面板是同一套口径，两处共用这个组件：
 * - 汇总条（bar）：「{月份}考勤统计 ● 正常：12天 ● 请假：1天 ● 出差：0天 ● 迟到：1次 ●
 *   早退：1次 ● 缺卡：2次 工作时长：120小时 平均每天：8小时」；
 * - 统计面板（panel）：「考勤类型 / 考勤统计」两行，下面正常 12天 / 请假 1天 / 出差 1天 /
 *   缺卡 2次 / 迟到 1次(累计1小时) / 早退 1次(累计3小时) / 工作时长 120小时 / 平均每天 8小时。
 *
 * <p>20261030-chenweihua：原型两处的**出差**示例值不一样（汇总条 0天、面板 1天），
 * 那是原型自己的数据，两处都按各自的口径从同一个字段取，不去替原型统一。
 */
import { computed } from 'vue';
import type { AttendanceStatistics } from '@/service/api/modules/attendance';
import { attendanceMinutesToHours } from '@/views/crms/office/attendance/components/attendanceStats';

interface Props {
  /** 统计数据；为 null 表示还没取到 */
  stats: AttendanceStatistics | null;
  /** bar = 考勤日历底部的汇总条；panel = 考勤统计的统计面板 */
  variant?: 'bar' | 'panel';
  /** 汇总条标题 */
  title?: string;
  /** 实测工作时长（小时）；算不出来时显示「—」 */
  workHours?: number | null;
}

const props = withDefaults(defineProps<Props>(), {
  variant: 'bar',
  title: '',
  workHours: null
});

/**
 * 原型基准示例（原型《考勤日历》底部汇总条 /《考勤统计》统计面板给出的示例值）。
 *
 * 20261030-chenweihua：这些数字是**原型的示例**，不是本机的考勤数据 ——
 * 放在页面上是当「口径说明」用，告诉用户每一项算的是什么；
 * 真实值由上面那套 computed 从后端统计接口取。
 */
const PROTO_BASELINE_BAR =
  '2019年4月考勤统计 ● 正常：12天 ● 请假：1天 ● 出差：0天 ● 迟到：1次 ● 早退：1次 ● 缺卡：2次  工作时长：120小时 平均每天：8小时';
const PROTO_BASELINE_PANEL =
  '正常 12天 / 请假 1天 / 出差 1天 / 缺卡 2次 / 迟到 1次(累计1小时) / 早退 1次(累计3小时) / 工作时长 120小时 / 平均每天 8小时';

/**
 * 计数文案。
 *
 * 20261104-chenweihua：null = 缺数（后端这个数没算出来）⇒ 显示「—」；
 * 0 = 查过但确实是 0 ⇒ 显示「0天」。
 * 直接把值拼进模板会渲染成「请假: null天」—— 用户会以为这是 0。
 */
function countText(value: number | null | undefined, unit: string): string {
  if (value === null || value === undefined) return '—';
  return `${value}${unit}`;
}

/** 汇总条的前六项（带 ● 分隔） */
const barItems = computed(() => {
  const stats = props.stats;
  if (!stats) return [];
  return [
    { label: '正常', value: countText(stats.normalDays, '天') },
    { label: '请假', value: countText(stats.leaveDays, '天') },
    { label: '出差', value: countText(stats.businessTripDays, '天') },
    { label: '迟到', value: countText(stats.lateDays, '次') },
    { label: '早退', value: countText(stats.earlyLeaveDays, '次') },
    { label: '缺卡', value: countText(stats.absentDays, '次') }
  ];
});

/** 汇总条末尾三项（工作时长 / 平均每天） */
const barTail = computed(() => {
  const stats = props.stats;
  if (!stats) return [];
  const work = props.workHours === null ? '—' : `${props.workHours}小时`;
  const attend = stats.actualAttendDays;
  const average = props.workHours === null || !attend ? '—' : `${Math.round((props.workHours / attend) * 10) / 10}小时`;
  return [
    { label: '工作时长', value: work },
    { label: '平均每天', value: average }
  ];
});

/** 统计面板的明细行 */
const panelItems = computed(() => {
  const stats = props.stats;
  if (!stats) return [];
  const attend = stats.actualAttendDays;
  const work = props.workHours === null ? '—' : `${props.workHours}小时`;
  const average = props.workHours === null || !attend ? '—' : `${Math.round((props.workHours / attend) * 10) / 10}小时`;
  return [
    { label: '正常', value: countText(stats.normalDays, '天') },
    { label: '请假', value: countText(stats.leaveDays, '天') },
    { label: '出差', value: countText(stats.businessTripDays, '天') },
    { label: '缺卡', value: countText(stats.absentDays, '次') },
    {
      label: '迟到',
      value: `${countText(stats.lateDays, '次')}(累计${attendanceMinutesToHours(stats.totalLateMinutes)}小时)`
    },
    {
      label: '早退',
      value: `${countText(stats.earlyLeaveDays, '次')}(累计${attendanceMinutesToHours(stats.totalEarlyLeaveMinutes)}小时)`
    },
    { label: '工作时长', value: work },
    { label: '平均每天', value: average }
  ];
});

/** 原型基准示例说明 */
const baselineText = computed(() =>
  props.variant === 'panel' ? `原型基准示例：${PROTO_BASELINE_PANEL}` : `原型基准示例：${PROTO_BASELINE_BAR}`
);
</script>

<template>
  <div class="crm-attendance-summary">
    <!-- 汇总条（原型《考勤日历》底部） -->
    <div v-if="props.variant === 'bar'" class="crm-attendance-summary__bar">
      <span class="crm-attendance-summary__title">{{ props.title }}</span>
      <template v-if="barItems.length">
        <span v-for="item in barItems" :key="item.label" class="crm-attendance-summary__item">
          <span class="crm-attendance-summary__dot" />
          {{ item.label }}：{{ item.value }}
        </span>
      </template>
      <span v-for="item in barTail" :key="item.label" class="crm-attendance-summary__item">
        {{ item.label }}：{{ item.value }}
      </span>
    </div>

    <!-- 统计面板（原型《考勤统计》） -->
    <div v-else class="crm-attendance-summary__panel">
      <NDescriptions :column="2" label-placement="left" bordered size="small">
        <NDescriptionsItem label="考勤类型">考勤统计</NDescriptionsItem>
        <NDescriptionsItem v-for="item in panelItems" :key="item.label" :label="item.label">
          {{ item.value }}
        </NDescriptionsItem>
      </NDescriptions>
    </div>

    <div class="crm-attendance-summary__baseline">{{ baselineText }}</div>
  </div>
</template>

<style scoped>
.crm-attendance-summary__bar {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 4px 14px;
  font-size: 13px;
}

.crm-attendance-summary__title {
  font-weight: 600;
}

.crm-attendance-summary__item {
  display: inline-flex;
  align-items: center;
  gap: 4px;
}

.crm-attendance-summary__dot {
  display: inline-block;
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: rgb(var(--n-color-info));
}

.crm-attendance-summary__baseline {
  margin-top: 4px;
  font-size: 12px;
  opacity: 0.65;
}
</style>
