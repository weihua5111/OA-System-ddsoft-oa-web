<script setup lang="ts">
/**
 * 工单详情 · 工单动态时间轴
 *
 * 20261027-chenweihua：原型《工单详情》最后一块是按日期分组的时间轴，
 * 每条写明「谁 · 什么时候 · 做了什么」，例如
 * 「发起工单 工单标题 处理人员：李小明」「退回工单给发起人 赵小刚，共间隔 12 小时 30 分钟」
 * 「完结工单，共耗时：1 小时 16 分钟 原因备注：无」。
 *
 * <p>20261030-chenweihua：原型还有一条「工单转交给 XXX 处理」，
 * 后端没有流水表就还原不出这一条，页面下方的说明里写清了它的原型写法。
 *
 * <p>20261104-chenweihua（BP-04）：后端补了**工单操作流水**，
 * 每一次完结 / 退回 / 转办都留一条（动作、步骤名、操作人、意见、时间），
 * 这一区改为直接渲染真实流水，不再从工单本身的三处痕迹反推。
 * 只有历史工单（补表之前建的、库里没有流水）才回落到旧的还原口径。
 */
import { computed } from 'vue';
import { formatCrmDateTime, formatCrmText } from '@/views/crms/utils/format';
import type { CrmApprovalFlow, CrmWorkOrder } from '@/types/api/crms';

interface Props {
  workOrder: CrmWorkOrder | null;
  /** 工单操作流水（BP-04） */
  flow?: CrmApprovalFlow[];
}

const props = withDefaults(defineProps<Props>(), { flow: () => [] });

interface TimelineEntry {
  /** 事件描述 */
  text: string;
  /** 操作人 */
  operator: string;
  /** 发生时间 */
  time: string;
  /** 日期分组键（yyyy-MM-dd） */
  day: string;
}

/** 时长文案 */
function formatDuration(ms: number): string {
  if (!Number.isFinite(ms) || ms <= 0) return '0 小时 0 分钟';
  const minutes = Math.floor(ms / 60000);
  const hours = Math.floor(minutes / 60);
  return `${hours} 小时 ${minutes % 60} 分钟`;
}

/** 取日期分组键 */
function dayOf(value?: string | null): string {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${month}-${day}`;
}

/**
 * 流水条目文案（BP-04）。
 *
 * 原型的写法：发起工单 X 处理人员：Y / 退回工单给发起人 Z，共间隔 N 备注原因：R /
 * 完结工单，共耗时：N 原因备注：R / 工单转交给 XXX 处理。
 * 流水里的动作与意见都是真实的，间隔与耗时由工单本身算。
 */
function flowText(row: CrmApprovalFlow, order: CrmWorkOrder): string {
  const step = row.stepName ?? row.action;
  const remark = formatCrmText(row.remark);
  if (row.action === 'transfer_handler') return `工单${remark}`;
  if (row.action === 'return_order') {
    return `退回工单给发起人 ${formatCrmText(order.creatorName)} 备注原因：${remark}`;
  }
  if (row.action === 'finish') {
    const start = order.createTime ? new Date(order.createTime).getTime() : 0;
    const end = order.finishTime ? new Date(order.finishTime).getTime() : 0;
    const cost = start && end ? formatDuration(end - start) : '';
    return `完结工单${cost ? `，共耗时：${cost}` : ''} 原因备注：${remark}`;
  }
  return remark === '—' ? step : `${step}，原因备注：${remark}`;
}

const entries = computed<TimelineEntry[]>(() => {
  const order = props.workOrder;
  if (!order) return [];
  // 20261104-chenweihua（BP-04）：有流水就渲染流水，一条动作一条，
  // 「转交他人处理」这类以前还原不出来的记录现在能逐条列出来。
  if (props.flow.length) {
    return props.flow
      .map(row => ({
        text: flowText(row, order),
        operator: formatCrmText(row.operatorName),
        time: formatCrmDateTime(row.operateTime),
        day: dayOf(row.operateTime)
      }))
      .sort((left, right) => (left.time < right.time ? 1 : -1));
  }

  // 历史工单（补流水表之前建的）：仍从工单本身的三处痕迹还原
  const result: TimelineEntry[] = [];
  const start = order.createTime ? new Date(order.createTime).getTime() : 0;

  if (order.createTime) {
    result.push({
      text: `发起工单 ${order.title} 处理人员：${formatCrmText(order.handlerName)}`,
      operator: formatCrmText(order.creatorName),
      time: formatCrmDateTime(order.createTime),
      day: dayOf(order.createTime)
    });
  }

  // 退回痕迹：状态是「被退回」或备注里有内容时展示
  if (order.status === 'returned' && order.remark) {
    const interval = start ? formatDuration(Date.now() - start) : '';
    result.push({
      text: `退回工单给发起人 ${formatCrmText(order.creatorName)}${interval ? `，共间隔${interval}` : ''} 备注原因：${order.remark}`,
      operator: formatCrmText(order.handlerName),
      time: formatCrmDateTime(order.updateTime ?? order.createTime),
      day: dayOf(order.updateTime ?? order.createTime)
    });
  }

  if (order.status === 'finished' && order.finishTime) {
    const end = new Date(order.finishTime).getTime();
    const cost = start && end ? formatDuration(end - start) : '';
    result.push({
      text: `完结工单${cost ? `，共耗时：${cost}` : ''} 原因备注：${formatCrmText(order.processResult)}`,
      operator: formatCrmText(order.handlerName),
      time: formatCrmDateTime(order.finishTime),
      day: dayOf(order.finishTime)
    });
  }

  return result.sort((left, right) => (left.time < right.time ? 1 : -1));
});

/** 按日期分组 */
const groups = computed(() => {
  const map = new Map<string, TimelineEntry[]>();
  entries.value.forEach(entry => {
    const bucket = map.get(entry.day) ?? [];
    bucket.push(entry);
    map.set(entry.day, bucket);
  });
  return [...map.entries()].map(([day, items]) => ({ day, items }));
});
</script>

<template>
  <div class="crm-wo-timeline">
    <template v-if="groups.length">
      <div v-for="group in groups" :key="group.day" class="crm-wo-timeline__group">
        <div class="crm-wo-timeline__day">{{ group.day }}</div>
        <NTimeline>
          <NTimelineItem
            v-for="(entry, index) in group.items"
            :key="`${group.day}-${index}`"
            :title="entry.operator"
            :time="entry.time"
            type="info"
          >
            <div class="crm-wo-timeline__text">{{ entry.text }}</div>
            <div class="crm-wo-timeline__source">来自工单：{{ formatCrmText(props.workOrder?.title) }}</div>
          </NTimelineItem>
        </NTimeline>
      </div>
    </template>
    <NAlert v-else type="info" :bordered="false" title="暂无动态">工单还没有产生处理记录。</NAlert>
  </div>
</template>

<style scoped>
.crm-wo-timeline__group + .crm-wo-timeline__group {
  margin-top: 12px;
}

.crm-wo-timeline__day {
  display: inline-block;
  padding: 1px 10px;
  border-radius: 3px;
  font-size: 12px;
  color: #fff;
  background: rgb(var(--n-color-primary));
}

.crm-wo-timeline__text {
  font-size: 13px;
}

.crm-wo-timeline__source {
  margin-top: 4px;
  font-size: 12px;
  opacity: 0.7;
}

.crm-wo-timeline__tip {
  margin-top: 12px;
}
</style>
