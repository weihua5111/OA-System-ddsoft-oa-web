<script setup lang="ts">
/**
 * 子树错误边界：后代渲染/生命周期异常时降级展示，避免整页白屏。
 *
 * 20260922-chenweihua
 * 依赖：core/errorBoundary.ts
 * 被依赖：editor/index.vue
 * 约束：
 *   1. 默认吞掉错误（return false），保住边界外的壳；需要上报时用 @error。
 *   2. 重试靠 epoch 强制重挂子树；包装层 display:contents，不破坏三栏布局。
 *   3. 捕不到：边界自身、异步裸 Promise、与 Vue 无关的原生事件。
 */

import { onErrorCaptured, ref, shallowRef } from 'vue';
import { formatBoundaryError } from '../core/errorBoundary';

const props = withDefaults(
  defineProps<{
    /** 降级标题 */
    title?: string;
    /** true：继续向上冒泡（画布层保持 false，避免顶掉整壳） */
    rethrow?: boolean;
  }>(),
  {
    title: '这部分出了问题',
    rethrow: false
  }
);

const emit = defineEmits<{
  (e: 'error', err: unknown): void;
}>();

defineOptions({ name: 'StudioErrorBoundary' });

const failed = ref(false);
const detail = shallowRef('');
/** 每次重试 +1，逼子树重新挂载 */
const epoch = ref(0);

onErrorCaptured((err, instance, info) => {
  failed.value = true;
  detail.value = formatBoundaryError(err);
  // 20260929-chenweihua：边界默认吞掉异常（下面 return false），控制台不留任何痕迹，
  // 排查时只剩界面上那一句 message，看不出是谁崩的、崩在哪个阶段。
  // 这里补一条自解释日志：边界名 / 阶段（render、setup 等）/ 来源组件 / 原始错误对象（含栈）。
  const componentName = instance?.$options.name || '(未命名组件)';
  console.error(`[studio] 错误边界「${props.title}」捕获异常｜阶段：${info}｜来源组件：${componentName}`, err);
  emit('error', err);
  return props.rethrow;
});

function retry() {
  failed.value = false;
  detail.value = '';
  epoch.value += 1;
}
</script>

<template>
  <div v-if="failed" class="studio-error-boundary" role="alert">
    <p class="studio-error-boundary__title">
      <span class="i-lucide-triangle-alert" aria-hidden="true" />
      {{ title }}
    </p>
    <p class="studio-error-boundary__detail">{{ detail }}</p>
    <button type="button" class="studio-text-btn" @click="retry">重试</button>
  </div>
  <!-- contents：不占 flex/grid 格子，子树布局与未包边界时一致 -->
  <div v-else :key="epoch" class="studio-error-boundary__host">
    <slot />
  </div>
</template>
