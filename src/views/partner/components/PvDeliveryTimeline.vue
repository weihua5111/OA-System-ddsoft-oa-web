<script setup lang="ts">
// 20261114-chenweihua：订单交付里程碑时间轴（计划 vs 实际，延期天数由数据层派生）。
// 依赖：naive-ui、demo/fulfillment（字典与延期口径）。被依赖：PvOrderDetail。
// 约束：延期天数与状态色一律取数据层，组件不自己算天数。
import { computed } from 'vue';
import { NTag, NTimeline, NTimelineItem } from 'naive-ui';
import {
  type DeliveryMilestone,
  milestoneDelayDays,
  milestoneStatusLabel,
  milestoneStatusTagType
} from '../demo/fulfillment';

const props = defineProps<{ milestones: DeliveryMilestone[] }>();

const items = computed(() =>
  props.milestones.map(m => ({
    ...m,
    delay: milestoneDelayDays(m),
    label: milestoneStatusLabel[m.status],
    tagType: milestoneStatusTagType[m.status]
  }))
);

/** 有延期风险的里程碑数：未完成且已超计划日期 */
const delayedCount = computed(() => items.value.filter(i => i.status !== 'done' && i.delay > 0).length);
</script>

<template>
  <div class="ms">
    <div class="ms-head">
      <span class="ms-title">交付里程碑</span>
      <NTag v-if="delayedCount" size="small" type="error" :bordered="false">{{ delayedCount }} 项超期未完成</NTag>
      <span v-else class="ms-ok">全部里程碑在计划内</span>
    </div>

    <NTimeline v-if="items.length">
      <NTimelineItem
        v-for="m in items"
        :key="m.id"
        :type="m.tagType"
        :title="m.name"
        :content="`计划 ${m.planDate}｜实际 ${m.actualDate ?? '未开始'}`"
      >
        <div class="ms-meta">
          <NTag size="small" :type="m.tagType" :bordered="false">{{ m.label }}</NTag>
          <span class="ms-owner">{{ m.owner }}</span>
          <NTag v-if="m.delay > 0" size="small" type="error" :bordered="false">超期 {{ m.delay }} 天</NTag>
        </div>
      </NTimelineItem>
    </NTimeline>
    <p v-else class="ms-empty">该订单尚未登记交付里程碑。</p>
  </div>
</template>

<style scoped>
.ms {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.ms-head {
  display: flex;
  gap: 8px;
  align-items: center;
}
.ms-title {
  font-size: 13px;
  font-weight: 600;
  color: var(--pv-text);
}
.ms-ok {
  font-size: 12px;
  color: var(--pv-muted);
}
.ms-meta {
  display: flex;
  gap: 8px;
  align-items: center;
  margin-top: 4px;
}
.ms-owner {
  font-size: 12px;
  color: var(--pv-muted);
}
.ms-empty {
  margin: 0;
  font-size: 12px;
  color: var(--pv-faint);
}
</style>
