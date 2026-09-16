<!--
  2026-09-16 chenweihua：包装 Element Plus ElColorPicker。
  面板内拖选/点色通过 active-change 立即写入 v-model 并触发 change，无需再点「确定」。
-->
<script lang="ts" setup>
import { computed, useAttrs } from 'vue';
import { ElColorPicker as EpColorPicker } from 'element-plus';

const props = defineProps<{
  modelValue?: string | null;
  popperClass?: string | string[] | Record<string, boolean>;
}>();

const emit = defineEmits<{
  (e: 'update:modelValue', v: string | null): void;
  (e: 'change', v: string | null): void;
  (e: 'active-change', v: string | null): void;
  (e: 'activeChange', v: string | null): void;
  (e: 'clear'): void;
  (e: 'focus', ev: FocusEvent): void;
  (e: 'blur', ev: FocusEvent): void;
}>();

defineOptions({
  name: 'ElColorPicker',
  inheritAttrs: false
});

const attrs = useAttrs();

const mergedPopperClass = computed(() => {
  const base = 'live-color-picker-popper';
  const extra = props.popperClass;
  if (!extra) return base;
  if (Array.isArray(extra)) return [base, ...extra];
  if (typeof extra === 'object') return [base, extra];
  return `${base} ${extra}`;
});

/** 拖选过程中实时落值（与点「确定」同效果） */
const onActiveChange = (color: string | null) => {
  emit('active-change', color);
  emit('activeChange', color);
  if (color == null || color === '') return;
  emit('update:modelValue', color);
  emit('change', color);
};

const onUpdate = (color: string | null) => {
  emit('update:modelValue', color);
};

const onChange = (color: string | null) => {
  emit('change', color);
};
</script>

<template>
  <EpColorPicker
    v-bind="attrs"
    :model-value="modelValue"
    :popper-class="mergedPopperClass"
    @update:model-value="onUpdate"
    @change="onChange"
    @active-change="onActiveChange"
    @clear="emit('clear')"
    @focus="emit('focus', $event)"
    @blur="emit('blur', $event)"
  />
</template>

<style>
/* teleported 到 body，须全局样式；只藏清空/确定，保留色值输入 */
.live-color-picker-popper .el-color-footer__btn,
.live-color-picker-popper .el-color-footer__link-btn {
  display: none !important;
}
</style>
