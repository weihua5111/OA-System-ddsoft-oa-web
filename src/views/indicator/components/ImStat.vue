<script setup lang="ts">
/**
 * 指标在线动态监测 — KPI 统计卡
 * 依赖：../utils、@vicons/ionicons5（图标由调用方传入）
 * 被依赖：首页
 */
import { computed } from 'vue';
import type { Component } from 'vue';
import { fmtNum } from '../utils';

const props = withDefaults(
  defineProps<{
    label: string;
    /** 数值；使用 value 插槽自定义展示时可省略 */
    value?: number | string;
    unit?: string;
    digits?: number;
    extra?: string;
    /** 20261115-chenweihua：图标与配色可选，传入后按状态卡样式（左图标 + 右数值）渲染 */
    icon?: Component;
    color?: string;
    bg?: string;
  }>(),
  { value: '', unit: '', digits: 0, extra: '', icon: undefined, color: '', bg: '' }
);

const display = computed(() =>
  typeof props.value === 'number' ? fmtNum(props.value, props.digits) : (props.value ?? '')
);
</script>

<template>
  <NCard size="small" :bordered="false" hoverable class="im-stat">
    <div class="im-stat__inner">
      <div v-if="icon" class="im-stat__icon" :style="{ background: bg || 'rgb(var(--primary-color) / 0.08)' }">
        <NIcon :component="icon" :size="20" :color="color || 'rgb(var(--primary-color))'" aria-hidden="true" />
      </div>
      <div class="im-stat__body">
        <div class="im-stat__label">{{ label }}</div>
        <div class="im-stat__value" :style="color ? { color } : undefined">
          <slot name="value">{{ display }}</slot>
          <small v-if="unit">{{ unit }}</small>
        </div>
        <div v-if="$slots.extra || extra" class="im-stat__extra">
          <slot name="extra">{{ extra }}</slot>
        </div>
      </div>
    </div>
  </NCard>
</template>

<style scoped>
.im-stat {
  height: 100%;
}

.im-stat__inner {
  display: flex;
  flex-direction: row;
  align-items: center;
  gap: 10px;
}

.im-stat__icon {
  flex: none;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 38px;
  height: 38px;
  border-radius: 10px;
}

.im-stat__body {
  flex: 1 1 auto;
  min-width: 0;
}

.im-stat__label {
  font-size: 13px;
  line-height: 1.4;
  color: rgb(var(--base-text-color) / 0.65);
}

.im-stat__value {
  margin-top: 2px;
  font-size: 20px;
  font-weight: 600;
  line-height: 1.3;
  font-variant-numeric: tabular-nums;
  color: rgb(var(--base-text-color));
}

.im-stat__value small {
  margin-left: 3px;
  font-size: 11px;
  font-weight: 400;
  color: rgb(var(--base-text-color) / 0.55);
}

.im-stat__extra {
  margin-top: 2px;
  overflow: hidden;
  font-size: 11px;
  color: rgb(var(--base-text-color) / 0.45);
  white-space: nowrap;
  text-overflow: ellipsis;
}
</style>
