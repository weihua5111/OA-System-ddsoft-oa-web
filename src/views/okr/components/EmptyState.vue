<script setup lang="ts">
/**
 * OKR 统一空态
 * 20261104-chenweihua:各页面散落的 <NEmpty description="暂无..." size="small" /> 收敛为一个组件，
 * 后续若要统一换空态插画或文案策略，只改这一处即可。
 */
withDefaults(
  defineProps<{
    /** 空态描述文案 */
    description?: string;
    /** 尺寸：small=表格内嵌 / medium=区块默认 / large=全屏页 */
    size?: 'small' | 'medium' | 'large';
  }>(),
  { description: '暂无数据', size: 'medium' }
);
</script>

<template>
  <NEmpty :description="description" :size="size" class="okr-empty-state" />
</template>

<style scoped>
.okr-empty-state {
  padding: var(--okr-space-section) 0;
}
</style>
