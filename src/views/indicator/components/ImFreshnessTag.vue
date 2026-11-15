<script setup lang="ts">
/**
 * 指标在线动态监测 — 数据新鲜度标签（规划文档 FE-P0-06 stale 标记）
 *
 * 依赖：../data/freshness.ts、naive-ui NTag
 * 被依赖：monitor.vue、detail.vue
 * 约束：① 正常态不显示任何标签（无噪音），只有临近超期/已超期才提示；
 *       ② 文案说明「多久没更新」，不解释原因（原因在指标详情里看采集链路）；
 *       ③ 颜色用 Naive 语义色，不自造色值。
 */
import { computed } from 'vue';
import { freshnessOf } from '../data/freshness';

const props = withDefaults(
  defineProps<{
    /** 最近一次数据更新时间 */
    updatedAt?: string;
    /** 采集周期（日/周/月/季/年） */
    cycle?: string;
  }>(),
  { updatedAt: '', cycle: '' }
);

const fresh = computed(() => freshnessOf({ updatedAt: props.updatedAt, cycle: props.cycle }));

const tagType = computed(() => {
  if (fresh.value.level === 'stale') return 'error';
  if (fresh.value.level === 'aging') return 'warning';
  return 'default';
});
</script>

<template>
  <NTag v-if="fresh.level !== 'fresh'" size="small" :type="tagType" :bordered="false" class="im-fresh">
    {{ fresh.label }}
  </NTag>
</template>

<style scoped>
.im-fresh {
  font-variant-numeric: tabular-nums;
}
</style>
