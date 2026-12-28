<script setup lang="ts">
// AUDIT-TOP-TIER 3.0 L2-B：危险/状态流转操作统一二次确认按钮（NPopconfirm）。
// 确认后才触发 @confirm；取消不执行原逻辑。
import { NButton, NPopconfirm } from 'naive-ui';

withDefaults(
  defineProps<{
    text?: string;
    title?: string;
    confirmText?: string;
    cancelText?: string;
    type?: 'default' | 'primary' | 'info' | 'success' | 'warning' | 'error';
    size?: 'tiny' | 'small' | 'medium' | 'large';
    disabled?: boolean;
    ghost?: boolean;
    block?: boolean;
  }>(),
  {
    text: '操作',
    title: '确认执行该操作？该操作仅作用于当前页面内存态，刷新后复位。',
    confirmText: '确认',
    cancelText: '取消',
    type: 'error',
    size: 'tiny',
    disabled: false,
    ghost: false,
    block: false
  }
);

const emit = defineEmits<{
  (e: 'confirm'): void;
}>();
</script>

<template>
  <NPopconfirm :positive-text="confirmText" :negative-text="cancelText" @positive-click="emit('confirm')">
    <template #trigger>
      <NButton :size="size" :type="type" :ghost="ghost" :disabled="disabled" :block="block">
        {{ text }}
      </NButton>
    </template>
    {{ title }}
  </NPopconfirm>
</template>
