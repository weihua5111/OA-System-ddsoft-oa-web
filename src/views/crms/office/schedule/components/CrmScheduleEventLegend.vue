<script setup lang="ts">
/**
 * 日程事件图例
 *
 * 20261030-chenweihua：原型《日程组件》把「类型 × 状态」的事件写法都画了出来，
 * 日历里的事件条就是按那张表渲染的（状态 + 类型 + 事件连写）。
 * 这里把同一张表以图例的形式摆在日历下方，一来告诉用户每种颜色是什么意思，
 * 二来格子里那个「查看全部」链接的出处也在图例里写清楚。
 */
import {
  SCHEDULE_EVENT_CELL_LIMIT,
  SCHEDULE_EVENT_MORE_TEXT,
  SCHEDULE_EVENT_SAMPLES
} from '@/views/crms/office/schedule/components/scheduleEventDict';

const TONE_CLASS: Record<string, string> = {
  pending: 'crm-schedule-legend__dot--pending',
  doing: 'crm-schedule-legend__dot--doing',
  timeout: 'crm-schedule-legend__dot--timeout',
  done: 'crm-schedule-legend__dot--done',
  cancelled: 'crm-schedule-legend__dot--cancelled'
};

/** 按类型分组，图例按原型《日程组件》的顺序排：普通任务 → 跟进任务 → 自定义日程 */
const groups = [
  { kind: '普通任务', items: SCHEDULE_EVENT_SAMPLES.filter(item => item.kind === '普通任务') },
  { kind: '跟进任务', items: SCHEDULE_EVENT_SAMPLES.filter(item => item.kind === '跟进任务') },
  { kind: '自定义日程', items: SCHEDULE_EVENT_SAMPLES.filter(item => item.kind === '自定义日程') }
];

/** 图例下方的口径说明（把「查看全部」的写法写清楚） */
const moreHint = `单格最多显示 ${SCHEDULE_EVENT_CELL_LIMIT} 条，超出的用「${SCHEDULE_EVENT_MORE_TEXT}」链接展开`;
</script>

<template>
  <div class="crm-schedule-legend">
    <div v-for="group in groups" :key="group.kind" class="crm-schedule-legend__group">
      <span class="crm-schedule-legend__kind">{{ group.kind }}</span>
      <span v-for="item in group.items" :key="item.text" class="crm-schedule-legend__item">
        <span class="crm-schedule-legend__dot" :class="TONE_CLASS[item.tone]" />
        {{ item.text }}
      </span>
    </div>
    <div class="crm-schedule-legend__hint">{{ moreHint }}</div>
  </div>
</template>

<style scoped>
.crm-schedule-legend {
  margin-top: 8px;
  font-size: 12px;
  line-height: 1.8;
}

.crm-schedule-legend__group {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 4px 12px;
}

.crm-schedule-legend__kind {
  min-width: 64px;
  font-weight: 600;
}

.crm-schedule-legend__item {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  opacity: 0.85;
}

.crm-schedule-legend__dot {
  display: inline-block;
  width: 8px;
  height: 8px;
  border-radius: 50%;
}

.crm-schedule-legend__dot--pending {
  background: rgb(var(--n-color-warning));
}

.crm-schedule-legend__dot--doing {
  background: rgb(var(--n-color-info));
}

.crm-schedule-legend__dot--timeout {
  background: rgb(var(--n-color-error));
}

.crm-schedule-legend__dot--done {
  background: rgb(var(--n-color-success));
}

.crm-schedule-legend__dot--cancelled {
  background: rgb(var(--n-color-3));
}

.crm-schedule-legend__hint {
  margin-top: 4px;
  opacity: 0.65;
}
</style>
