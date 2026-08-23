<script setup lang="ts">
import { ref, computed, onUnmounted } from 'vue';

interface Props {
  /** 防抖延迟时间（毫秒） */
  time?: number;
  /** 外部 loading 状态 */
  loading?: boolean;
  /** 禁用状态 */
  disabled?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  time: 2000,
  loading: false,
  disabled: false,
});

const emit = defineEmits<{
  (e: 'debounce-click', event: MouseEvent): void;
}>();

const internalLoading = ref(false);
let debounceTimer: ReturnType<typeof setTimeout> | null = null;

/** 是否处于禁用状态：外部 disabled 或内部 loading */
const isDisabled = computed(() => props.disabled || internalLoading.value);

/** 是否显示 loading：外部 loading 或内部 loading */
const isLoading = computed(() => props.loading || internalLoading.value);

/** 清除防抖定时器 */
function clearDebounceTimer() {
  if (debounceTimer !== null) {
    clearTimeout(debounceTimer);
    debounceTimer = null;
  }
}

/** 处理点击事件 */
function handleClick(event: MouseEvent) {
  if (isDisabled.value) return;

  internalLoading.value = true;
  emit('debounce-click', event);

  debounceTimer = setTimeout(() => {
    internalLoading.value = false;
  }, props.time);
}

/** 组件卸载时清空定时器 */
onUnmounted(() => {
  clearDebounceTimer();
});
</script>

<template>
  <el-button
    :disabled="isDisabled"
    :loading="isLoading"
    v-bind="$attrs"
    @click="handleClick"
  >
    <template v-for="(_, name) in ($slots as Record<string, () => any>)" #[name]>
      <slot :name="name" />
    </template>
  </el-button>
</template>
