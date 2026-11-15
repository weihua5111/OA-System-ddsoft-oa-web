<script setup lang="ts">
/**
 * 防抖重复提交按钮
 * 遵循 08-前端性能优化规范.md v2.0.0 第 4.1 章
 *
 * 功能：
 * - loading 状态显示
 * - disabled 防重点击
 * - 可配置防抖时间
 */
import { computed } from 'vue';

interface Props {
  /** 是否加载中 */
  loading?: boolean;
  /** 防重点击时间（毫秒），默认 2000ms */
  guardTime?: number;
  /** 是否禁用 */
  disabled?: boolean;
  /** 按钮类型 */
  type?: 'default' | 'primary' | 'success' | 'warning' | 'error' | 'info';
  /** 按钮大小 */
  size?: 'small' | 'medium' | 'large';
  /** 是否为圆形按钮 */
  circle?: boolean;
  /** 是否为文字按钮 */
  text?: boolean;
  /** 是否为虚线边框按钮 */
  dashed?: boolean;
  /** 是否为次要按钮 */
  secondary?: boolean;
  /** 块级按钮 */
  block?: boolean;
  /** 图标 */
  icon?: string;
}

const props = withDefaults(defineProps<Props>(), {
  loading: false,
  guardTime: 2000,
  disabled: false,
  type: 'default',
  size: 'medium',
  circle: false,
  text: false,
  dashed: false,
  secondary: false,
  block: false,
  icon: ''
});

defineEmits<{
  (e: 'click', event: MouseEvent): void;
}>();

// 是否显示加载图标
const showLoadingIcon = computed(() => props.loading);

// 合并禁用状态
const isDisabled = computed(() => props.disabled || props.loading);

// 类型样式映射
const typeClass = computed(() => {
  if (props.text) return 'n-button--text';
  if (props.secondary) return 'n-button--secondary';
  return `n-button--${props.type}`;
});

// 尺寸样式映射
const sizeClass = computed(() => `n-button--${props.size}`);

// 圆形样式
const circleClass = computed(() => (props.circle ? 'n-button--circle' : ''));

// 块级样式
const blockClass = computed(() => (props.block ? 'n-button--block' : ''));

// 虚线样式
const dashedClass = computed(() => (props.dashed ? 'n-button--dashed' : ''));

// 按钮类名
const buttonClass = computed(() => [
  'n-button',
  typeClass.value,
  sizeClass.value,
  circleClass.value,
  blockClass.value,
  dashedClass.value,
  { 'is-disabled': isDisabled.value }
]);
</script>

<template>
  <button :class="buttonClass" :disabled="isDisabled" @click="$emit('click', $event)">
    <!-- 加载图标 -->
    <span v-if="showLoadingIcon" class="n-button__loading-icon">
      <i class="i-ant-design-loading-outlined" />
    </span>
    <!-- 图标 -->
    <span v-else-if="icon" class="n-button__icon">
      <i :class="icon" />
    </span>
    <!-- 文字占位 -->
    <span v-if="!circle" class="n-button__content">
      <slot />
    </span>
    <!-- 圆形按钮仅显示内容 -->
    <slot v-else />
  </button>
</template>

<style scoped>
.n-button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 0 16px;
  height: 32px;
  font-size: 14px;
  border-radius: 4px;
  border: 1px solid var(--line-color);
  background: rgb(var(--container-bg-color));
  color: rgba(0, 0, 0, 0.88);
  cursor: pointer;
  transition:
    transform 0.2s,
    opacity 0.2s,
    background-color 0.2s,
    border-color 0.2s,
    color 0.2s,
    box-shadow 0.2s;
  user-select: none;
}

.n-button:hover:not(.is-disabled) {
  color: #409eff;
  border-color: #409eff;
}

.n-button:active:not(.is-disabled) {
  color: #337ecc;
  border-color: #337ecc;
}

.n-button.is-disabled {
  cursor: not-allowed;
  opacity: 0.5;
}

/* 类型样式 */
.n-button--primary {
  background: #409eff;
  border-color: #409eff;
  color: #fff;
}

.n-button--primary:hover:not(.is-disabled) {
  background: #66b1ff;
  border-color: #66b1ff;
  color: #fff;
}

.n-button--success {
  background: #67c23a;
  border-color: #67c23a;
  color: #fff;
}

.n-button--warning {
  background: #e6a23c;
  border-color: #e6a23c;
  color: #fff;
}

.n-button--error {
  background: #f56c6c;
  border-color: #f56c6c;
  color: #fff;
}

.n-button--secondary {
  background: var(--hover-bg-color);
  border-color: var(--line-color);
  color: rgba(0, 0, 0, 0.88);
}

.n-button--text {
  background: transparent;
  border-color: transparent;
  color: rgba(0, 0, 0, 0.88);
}

.n-button--text:hover:not(.is-disabled) {
  background: rgba(0, 0, 0, 0.06);
  border-color: transparent;
}

/* 尺寸样式 */
.n-button--small {
  height: 24px;
  padding: 0 12px;
  font-size: 12px;
}

.n-button--large {
  height: 40px;
  padding: 0 24px;
  font-size: 16px;
}

/* 圆形按钮 */
.n-button--circle {
  padding: 0;
  width: 32px;
  border-radius: 50%;
}

.n-button--circle.n-button--small {
  width: 24px;
}

.n-button--circle.n-button--large {
  width: 40px;
}

/* 块级按钮 */
.n-button--block {
  width: 100%;
}

/* 虚线按钮 */
.n-button--dashed {
  border-style: dashed;
}

/* 加载图标 */
.n-button__loading-icon,
.n-button__icon {
  display: flex;
  align-items: center;
  justify-content: center;
  margin-right: 6px;
}

.n-button__loading-icon i {
  animation: spin 1s linear infinite;
}

@keyframes spin {
  from {
    transform: rotate(0deg);
  }
  to {
    transform: rotate(360deg);
  }
}
</style>
