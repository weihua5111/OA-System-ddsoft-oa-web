<script setup lang="ts">
/**
 * 工单详情 · 工单动态时间轴
 *
 * 20261027-chenweihua：原型《工单详情》最后一块是按日期分组的时间轴，
 * 每条写明「谁 · 什么时候 · 做了什么」，例如
 * 「发起工单 工单标题 处理人员：李小明」「退回工单给发起人 赵小刚，共间隔 12 小时 30 分钟」
 * 「完结工单，共耗时：1 小时 16 分钟 原因备注：无」。
 *
 * <p>20261027-chenweihua：**后端没有工单流水表**（一张工单一条记录），
 * 所以这里只能从工单本身的三处痕迹还原动态 ——
 * 发起（create_time + handler）、退回（remark）、完结（finish_time + process_result）。
 * 「转交他人处理」「变更联系人」这两类动作后端没有留痕，
 * 页面下方写明多级流水待后端补表（BP 包），不编造记录。
 */
import { computed } from 'vue';
import { formatCrmDateTime, formatCrmText } from '@/views/cmrs/utils/format';
import type { CrmWorkOrder } from '@/types/api/cmrs';

interface Props {
  workOrder: CrmWorkOrder | null;
}

const props = defineProps<Props>();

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

const entries = computed<TimelineEntry[]>(() => {
  const order = props.workOrder;
  if (!order) return [];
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

    <NAlert type="info" :bordered="false" size="small" class="crm-wo-timeline__tip">
      后端目前没有工单流水表，动态区只还原「发起 / 退回 / 完结」三类痕迹；
      「转交他人处理」「变更联系人」等动作待后端补流水表后展示（BP 包）。
    </NAlert>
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
