<script setup lang="ts">
/**
 * 工单详情顶部进度条
 *
 * 20261027-chenweihua：原型《工单详情》的第一块是「创建 → 处理」的一条进度条：
 * 左端是发起人 + 发起时间，右端是处理人 + 处理时间/状态，
 * 中间那段横线上写当前耗时文案。
 *
 * <p>四种状态下的中间文案（原型各不相同）：
 * - 待处理：已等待 12 小时 30 分钟；
 * - 被退回：已间隔 2 小时 30 分钟；
 * - 已完结：共耗时 12 小时 30 分钟。
 * 这里是按原型逐字对齐的，不是同一句套三种状态。
 */
import { computed } from 'vue';
import { formatCrmDateTime, formatCrmText } from '@/views/crms/utils/format';
import type { CrmWorkOrder } from '@/types/api/crms';

interface Props {
  workOrder: CrmWorkOrder | null;
  /** 当前时间（毫秒）；默认取当前时间，用于算「已等待」 */
  now?: number;
}

const props = withDefaults(defineProps<Props>(), {
  now: () => Date.now()
});

/** 时长文案：小时 + 分钟 */
function formatDuration(ms: number): string {
  if (!Number.isFinite(ms) || ms <= 0) return '0 小时 0 分钟';
  const minutes = Math.floor(ms / 60000);
  const hours = Math.floor(minutes / 60);
  return `${hours} 小时 ${minutes % 60} 分钟`;
}

const createTime = computed(() => props.workOrder?.createTime ?? null);

/** 中间的耗时文案 */
const durationText = computed(() => {
  const order = props.workOrder;
  if (!order || !createTime.value) return '';
  const start = new Date(createTime.value).getTime();
  if (Number.isNaN(start)) return '';
  if (order.status === 'finished' && order.finishTime) {
    const end = new Date(order.finishTime).getTime();
    if (!Number.isNaN(end)) return `共耗时${formatDuration(end - start)}`;
  }
  const prefix = order.status === 'returned' ? '已间隔' : '已等待';
  return `${prefix}${formatDuration(props.now - start)}`;
});

/** 右端状态文案 */
const endLabel = computed(() => {
  const order = props.workOrder;
  if (!order) return '';
  if (order.status === 'finished') return '完成';
  if (order.status === 'returned') return '被退回';
  return '处理';
});

/** 右端时间：已完结显示完结时间，其余显示当前状态 */
const endTime = computed(() => {
  const order = props.workOrder;
  if (!order) return '';
  if (order.status === 'finished') return formatCrmDateTime(order.finishTime);
  return '';
});
</script>

<template>
  <div class="crm-wo-progress">
    <div class="crm-wo-progress__side">
      <span class="crm-wo-progress__tag crm-wo-progress__tag--create">创建</span>
      <div class="crm-wo-progress__avatar">🕒</div>
      <div class="crm-wo-progress__name">{{ formatCrmText(props.workOrder?.creatorName) }}</div>
      <div class="crm-wo-progress__time">{{ formatCrmDateTime(createTime) }}</div>
    </div>

    <div class="crm-wo-progress__bar">
      <div class="crm-wo-progress__line" />
      <span class="crm-wo-progress__duration">{{ durationText }}</span>
    </div>

    <div class="crm-wo-progress__side crm-wo-progress__side--right">
      <span
        class="crm-wo-progress__tag"
        :class="{
          'crm-wo-progress__tag--done': props.workOrder?.status === 'finished',
          'crm-wo-progress__tag--returned': props.workOrder?.status === 'returned'
        }"
      >
        {{ endLabel }}
      </span>
      <div class="crm-wo-progress__avatar">🕒</div>
      <div class="crm-wo-progress__name">{{ formatCrmText(props.workOrder?.handlerName) }}</div>
      <div class="crm-wo-progress__time">{{ endTime }}</div>
    </div>
  </div>
</template>

<style scoped>
.crm-wo-progress {
  display: flex;
  align-items: center;
  gap: 16px;
  padding: 16px 20px;
  border-bottom: 1px solid rgb(var(--n-border-color));
}

.crm-wo-progress__side {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 4px;
  min-width: 120px;
}

.crm-wo-progress__side--right {
  align-items: flex-end;
}

.crm-wo-progress__tag {
  padding: 1px 8px;
  border-radius: 3px;
  font-size: 12px;
  color: #fff;
  background: rgb(var(--n-color-info));
}

.crm-wo-progress__tag--create {
  background: rgb(var(--n-color-success));
}

.crm-wo-progress__tag--done {
  background: rgb(var(--n-color-success));
}

.crm-wo-progress__tag--returned {
  background: rgb(var(--n-color-warning));
}

.crm-wo-progress__avatar {
  font-size: 20px;
  line-height: 1;
}

.crm-wo-progress__name {
  font-size: 13px;
  font-weight: 500;
}

.crm-wo-progress__time {
  font-size: 12px;
  opacity: 0.65;
}

.crm-wo-progress__bar {
  position: relative;
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  padding-top: 18px;
}

.crm-wo-progress__line {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  height: 3px;
  background: rgb(var(--n-color-success));
}

.crm-wo-progress__duration {
  font-size: 12px;
  opacity: 0.75;
}
</style>
