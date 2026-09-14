<script lang="ts" setup>
import { computed } from 'vue';

const props = withDefaults(
  defineProps<{
    logoUrl?: string;
    title?: string;
    titleColor?: string;
    /** 允许 string：旧配置落库可能是 "20" */
    titleFontSize?: number | string;
    /** 侧栏时纵向排列品牌区 */
    side?: boolean;
  }>(),
  {
    logoUrl: '',
    title: '',
    titleColor: '#303133',
    titleFontSize: 16,
    side: false
  }
);

const visible = computed(() => Boolean(props.logoUrl || props.title));

/** 20260915-chenweihua-字号统一为数字，避免 prop 类型告警与样式异常 */
const titleFontSizePx = computed(() => {
  const n = Number(props.titleFontSize);
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : 16;
});

defineOptions({ name: 'LayoutNavBrand' });
</script>

<template>
  <!-- 20260914-chenweihua-菜单前 Logo + 系统名称（顶栏左侧 / 侧栏上方） -->
  <div v-if="visible" class="lc-nav-brand" :class="{ 'lc-nav-brand--side': side }">
    <img v-if="logoUrl" class="lc-nav-brand__logo" :src="logoUrl" alt="" />
    <span v-if="title" class="lc-nav-brand__title" :style="{ color: titleColor, fontSize: `${titleFontSizePx}px` }">
      {{ title }}
    </span>
  </div>
</template>

<style scoped>
.lc-nav-brand {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-shrink: 0;
  padding: 0 12px;
  max-width: 40%;
  box-sizing: border-box;
}

.lc-nav-brand--side {
  max-width: 100%;
  width: 100%;
  padding: 12px;
  border-bottom: 1px solid #ebeef5;
}

.lc-nav-brand__logo {
  height: 28px;
  width: auto;
  max-width: 120px;
  object-fit: contain;
  display: block;
}

.lc-nav-brand__title {
  font-weight: 600;
  line-height: 1.2;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
</style>
