<script setup lang="ts">
/**
 * 20261228-chenweihua
 * 周期预约期次预览卡：开始/预计结束日期 + 逐期日期标签 + 空态提示。
 */
import { NTag } from 'naive-ui';
import RsvEmpty from '../components/RsvEmpty.vue';
import RsvIcon from '../components/RsvIcon.vue';

defineProps<{
  startDate: string;
  previewEnd: string;
  previewDates: string[];
}>();
</script>

<template>
  <section class="rsv-panel preview">
    <div class="rsv-panel__head">
      <span class="rsv-panel__title">
        <RsvIcon name="calplus" :size="16" />
        期次预览
      </span>
      <span class="rsv-chip rsv-chip--primary">预计 {{ previewDates.length }} 期</span>
    </div>
    <div class="rsv-panel__body">
      <p class="preview__range">开始 {{ startDate || '--' }} · 预计结束 {{ previewEnd || '--' }}</p>
      <div v-if="previewDates.length" class="preview__tags">
        <NTag v-for="d in previewDates" :key="d" size="small" :bordered="false" type="primary" round>
          {{ d }}
        </NTag>
      </div>
      <RsvEmpty
        v-else
        icon="calplus"
        title="暂无可预览期次"
        description="请填写合法的开始日期并选择星期，或切换为每天"
      />
    </div>
  </section>
</template>

<style scoped>
.preview__range {
  margin: 0 0 10px;
  font-size: 12px;
  color: var(--pv-muted);
  font-variant-numeric: tabular-nums;
}
.preview__tags {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
</style>
