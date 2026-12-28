<script setup lang="ts">
/**
 * 20261228-chenweihua
 * 预约子系统统一页头：图标 + 标题 + 问号说明 + 中间插槽 + 右侧操作/统计插槽。
 * 20261228-chenweihua：删除眉标 span 与副标题 p，副标题改为标题右侧问号悬浮提示。
 */
import { NIcon, NTooltip } from 'naive-ui';
import { HelpCircleOutline } from '@vicons/ionicons5';
import RsvIcon from './RsvIcon.vue';

withDefaults(
  defineProps<{
    title: string;
    subtitle?: string;
    icon?: string;
  }>(),
  { subtitle: '', icon: 'grid' }
);
</script>

<template>
  <header class="rsv-head">
    <div class="rsv-head__main">
      <span class="rsv-head__ico" aria-hidden="true">
        <RsvIcon :name="icon" :size="22" />
      </span>
      <div class="rsv-head__text">
        <h1 class="rsv-head__title">{{ title }}</h1>
        <!-- 20261228-chenweihua：副标题不直接展示，收进标题右侧问号图标的悬浮提示 -->
        <NTooltip v-if="subtitle" trigger="hover" :keep-alive-on-hover="false">
          <template #trigger>
            <NIcon class="rsv-head__help" :component="HelpCircleOutline" :size="16" />
          </template>
          <span class="rsv-head__help-text">{{ subtitle }}</span>
        </NTooltip>
      </div>
    </div>
    <div v-if="$slots.center" class="rsv-head__center">
      <slot name="center" />
    </div>
    <div v-if="$slots.actions" class="rsv-head__actions">
      <slot name="actions" />
    </div>
  </header>
</template>

<style scoped>
.rsv-head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}
/* 20261228-chenweihua：主区与右侧操作区等宽伸缩，让中间插槽（分段器）严格居中 */
.rsv-head__main {
  flex: 1;
  display: flex;
  align-items: center;
  gap: 12px;
  min-width: 0;
}
.rsv-head__center {
  flex: none;
}
.rsv-head__ico {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 44px;
  height: 44px;
  flex: none;
  border-radius: calc(var(--pv-radius) + 2px);
  color: var(--pv-primary);
  background: var(--pv-primary-soft);
}
.rsv-head__text {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px 6px;
  min-width: 0;
}
.rsv-head__title {
  margin: 0;
  font-size: 20px;
  font-weight: 700;
  line-height: 1.35;
  color: var(--pv-text);
}
.rsv-head__help {
  flex: none;
  color: rgb(var(--base-text-color) / 0.4);
  cursor: help;
  vertical-align: middle;
}
.rsv-head__help-text {
  display: inline-block;
  max-width: 260px;
  white-space: normal;
  line-height: 1.6;
}
.rsv-head__actions {
  flex: 1;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: flex-end;
  gap: 8px;
}
</style>
