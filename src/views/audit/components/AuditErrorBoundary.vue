<script setup lang="ts">
// 20261227-chenweihua：审计内容区渲染错误边界（L5 异常恢复）。
// onErrorCaptured 捕获 RouterView 子树渲染错误，展示统一错误状态卡 + 重试 / 返回工作台 / 刷新；
// resetKey（路由 path + 数据源 epoch）变化时自动清除错误并重挂页面，避免错误态卡死。
// 20261227：补「返回工作台」出口 —— 目标页反复失败时用户无需刷新整页即可离开故障页（push 后 resetKey 变化自动清错）。
import { computed, onErrorCaptured, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import { NButton } from 'naive-ui';
import { useAuditI18n } from '../locales';
import AuditStatePanel from './AuditStatePanel.vue';

const props = defineProps<{
  /** 变化时自动复位错误态（通常为 `${route.path}:${dataEpoch}`） */
  resetKey?: string;
}>();

const { messages } = useAuditI18n();
const router = useRouter();

const error = ref<unknown>(null);
const retryKey = ref(0);

const errorSummary = computed(() => {
  const err = error.value;
  if (err instanceof Error) return `${err.name}: ${err.message}`;
  return err == null ? '' : String(err);
});

const errorStack = computed(() => (error.value instanceof Error ? error.value.stack || '' : ''));

onErrorCaptured(err => {
  error.value = err;
  // 阻止错误继续向上冒泡到全局错误处理，由本边界渲染兜底 UI
  return false;
});

watch(
  () => props.resetKey,
  () => {
    error.value = null;
  }
);

function retry(): void {
  error.value = null;
  // 强制替换包裹节点，确保失败的页面子树整体重新挂载
  retryKey.value += 1;
}

function goWorkbench(): void {
  // 20261227-W5：错误态统一返回 AI 原生工作台
  router.push('/audit/workspace');
}

function refresh(): void {
  window.location.reload();
}
</script>

<template>
  <AuditStatePanel v-if="error" type="error" :error-summary="errorSummary" :error-stack="errorStack">
    <NButton type="primary" @click="retry">
      {{ messages.actions.retry }}
    </NButton>
    <NButton @click="goWorkbench">
      {{ messages.state.backHome }}
    </NButton>
    <NButton @click="refresh">
      {{ messages.actions.refresh }}
    </NButton>
  </AuditStatePanel>
  <!-- display:contents 让包裹层不产生额外盒模型，保持壳层既有 flex 撑满布局与 .ap-body 选择器 -->
  <div v-else :key="retryKey" class="aeb-slot">
    <slot />
  </div>
</template>

<style scoped>
.aeb-slot {
  display: contents;
}
</style>
