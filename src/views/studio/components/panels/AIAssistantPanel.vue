<script setup lang="ts">
/**
 * Studio 左栏 AI 助手入口（STUDIO-FE-04 升级为 AI 生成工作台）。
 * 职责：解析 feature flag 灰度（按租户/用户白名单）→ 启用时渲染 AI 生成工作台；
 * 关闭时降级回传统编辑器（一键切回左栏「结构」页签），不发起生成/历史请求、不报错。
 * 保留 defineExpose({ reloadModels }) 供 PanelLeft 在 AI 配置保存后刷新模型列表。
 * 20261228-chenweihua STUDIO-FE-04
 */

import { computed, onMounted, ref } from 'vue';
import { useUiStore } from '../../stores';
import { type WorkbenchFlagState, resolveWorkbenchFlag } from '../../core/ai/workbenchFlag';
import GenerationWorkbench from '../ai/GenerationWorkbench.vue';

defineOptions({ name: 'StudioAIAssistantPanel' });

const ui = useUiStore();

const flagLoading = ref(true);
const flagState = ref<WorkbenchFlagState>({
  enabled: true,
  source: 'default',
  reason: '默认启用'
});
const fallbackError = ref('');
const workbenchRef = ref<InstanceType<typeof GenerationWorkbench> | null>(null);

const workbenchEnabled = computed(() => flagState.value.enabled);

async function reloadModels() {
  await workbenchRef.value?.reloadModels?.();
}

async function initFlag() {
  flagLoading.value = true;
  try {
    flagState.value = await resolveWorkbenchFlag();
  } catch {
    // 灰度解析异常一律按默认启用降级，不阻断传统编辑器
    flagState.value = { enabled: true, source: 'default', reason: '灰度配置解析异常，按默认启用' };
  } finally {
    flagLoading.value = false;
  }
}

function onFallbackToLegacy() {
  fallbackError.value = '';
  try {
    ui.setLeftTab('structure');
  } catch {
    fallbackError.value = '切换回传统编辑器失败，请点击左栏「结构」页签继续编辑';
  }
}

onMounted(() => {
  void initFlag();
});

defineExpose({ reloadModels });
</script>

<template>
  <div class="studio-ai-panel" data-role="ai-assistant-panel">
    <p v-if="flagLoading" class="studio-ai-panel__loading" data-role="workbench-flag-loading">
      正在读取 AI 生成工作台灰度配置…
    </p>

    <template v-else-if="workbenchEnabled">
      <GenerationWorkbench ref="workbenchRef" />
    </template>

    <section v-else class="studio-ai-panel__disabled" data-role="workbench-disabled">
      <strong>AI 生成工作台未开启</strong>
      <p class="studio-ai-panel__hint">{{ flagState.reason }}</p>
      <p class="studio-ai-panel__hint">
        当前租户/用户未纳入灰度，传统编辑器全部功能不受影响；生成入口已停用，不会发起生成与历史请求。
      </p>
      <button type="button" class="studio-ai-panel__btn" data-role="fallback-legacy" @click="onFallbackToLegacy">
        回传统编辑器
      </button>
      <p v-if="fallbackError" class="studio-ai-panel__error">{{ fallbackError }}</p>
    </section>
  </div>
</template>

<style scoped>
.studio-ai-panel {
  display: flex;
  flex-direction: column;
  min-height: 0;
  font-size: 12px;
}
.studio-ai-panel__loading,
.studio-ai-panel__hint {
  margin: 0;
  padding: 8px 10px 0;
  color: var(--studio-fg-muted, #64748b);
  font-size: 12px;
}
.studio-ai-panel__disabled {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 12px 10px;
  font-size: 12px;
}
.studio-ai-panel__btn {
  align-self: flex-start;
  border: 1px solid var(--studio-border, #e2e8f0);
  background: var(--studio-surface, #fff);
  color: var(--studio-fg, #0f172a);
  border-radius: 6px;
  padding: 6px 10px;
  font-size: 12px;
  cursor: pointer;
}
.studio-ai-panel__error {
  margin: 0;
  color: #dc2626;
}
</style>
