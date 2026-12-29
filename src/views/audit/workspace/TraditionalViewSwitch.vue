<script setup lang="ts">
/**
 * 20261228-AUDIT-100：AI 原生工作台 ↔ 全部 AI 页面目录 可见切换（全页面 AI 原生）。
 * - switch 模式：工作台头部常驻按钮，testid=workspace-traditional-switch；
 * - fallback 模式：runtime 失败 / AI 关闭时的非阻断提示条，主 CTA testid=runtime-fallback-switch；
 * - 工作台点击打开「全部 AI 页面」目录（AllToolsDrawer）；AI 路由页顶栏可一键回 /audit/workspace。
 */
import { computed } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useAuditI18n } from '../locales';
import { openAllTools } from './tools-bus';
import { useTraditionalView } from './useTraditionalView';
import WsIcon from './WsIcon.vue';

withDefaults(
  defineProps<{
    mode?: 'switch' | 'fallback' | 'ai-disabled';
    /** fallback 模式下是否显示重试按钮 */
    retryable?: boolean;
  }>(),
  { mode: 'switch', retryable: false }
);

const emit = defineEmits<{
  (e: 'retry'): void;
}>();

const route = useRoute();
const router = useRouter();
const { messages } = useAuditI18n();
// 20261228-AUDIT-FALLBACK：fallback / ai-disabled 主 CTA 进入显式传统兜底视图；
// switch 模式仍使用本组件 goTraditional（打开全部 AI 页面目录），语义不变。
const { goTraditionalFallback } = useTraditionalView();

const isWorkspace = computed(() => route.path === '/audit/workspace' || route.name === 'audit_workspace');

const label = computed(() =>
  isWorkspace.value ? messages.value.workspace.traditional.switchTo : messages.value.workspace.traditional.switchBack
);

function goTraditional() {
  openAllTools();
}

function goWorkspace() {
  if (!isWorkspace.value) router.push('/audit/workspace').catch(() => undefined);
}

function onClick() {
  if (isWorkspace.value) goTraditional();
  else goWorkspace();
}
</script>

<template>
  <!-- 常驻切换按钮（工作台头部 / 侧栏底部复用） -->
  <button
    v-if="mode === 'switch'"
    type="button"
    class="tv-switch"
    data-testid="workspace-traditional-switch"
    :aria-label="label"
    @click="onClick"
  >
    <WsIcon :name="isWorkspace ? 'menu' : 'dashboard'" :size="15" />
    <span>{{ label }}</span>
  </button>

  <!-- 兜底提示条：runtime 不可用 / AI 关闭，不阻断全部 AI 页面目录 -->
  <div v-else class="tv-fallback" :class="`tv-fallback--${mode}`" role="alert" data-testid="runtime-fallback-banner">
    <div class="tv-fallback__icon" aria-hidden="true">
      <WsIcon name="warning" :size="18" />
    </div>
    <div class="tv-fallback__body">
      <p class="tv-fallback__title">
        {{
          mode === 'ai-disabled'
            ? messages.workspace.traditional.aiDisabledTitle
            : messages.workspace.traditional.fallbackTitle
        }}
      </p>
      <p class="tv-fallback__desc">
        {{
          mode === 'ai-disabled'
            ? messages.workspace.traditional.aiDisabledDesc
            : messages.workspace.traditional.fallbackDesc
        }}
      </p>
      <div class="tv-fallback__actions">
        <button
          type="button"
          class="tv-fallback__primary"
          data-testid="runtime-fallback-switch"
          @click="goTraditionalFallback"
        >
          <WsIcon name="menu" :size="14" />
          {{ messages.workspace.traditional.openTraditional }}
        </button>
        <button
          v-if="retryable"
          type="button"
          class="tv-fallback__retry"
          data-testid="runtime-fallback-retry"
          @click="emit('retry')"
        >
          <WsIcon name="refresh" :size="14" />
          {{ messages.workspace.traditional.fallbackRetry }}
        </button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.tv-switch {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 30px;
  padding: 0 12px;
  border-radius: 8px;
  border: 1px solid var(--pv-border, #e3e8f0);
  background: var(--pv-surface, #fff);
  color: var(--pv-text, #1f2937);
  font-size: 13px;
  cursor: pointer;
  white-space: nowrap;
  transition:
    border-color 0.15s ease,
    background 0.15s ease;
}
.tv-switch:hover {
  border-color: var(--pv-primary, #2563eb);
  color: var(--pv-primary, #2563eb);
}
.tv-fallback {
  display: flex;
  gap: 10px;
  padding: 12px 14px;
  border-radius: 10px;
  border: 1px solid color-mix(in srgb, var(--pv-warning, #d97706) 35%, var(--pv-border, #e3e8f0));
  background: color-mix(in srgb, var(--pv-warning, #d97706) 8%, var(--pv-surface, #fff));
}
.tv-fallback--ai-disabled {
  border-color: color-mix(in srgb, var(--pv-primary, #2563eb) 35%, var(--pv-border, #e3e8f0));
  background: color-mix(in srgb, var(--pv-primary, #2563eb) 7%, var(--pv-surface, #fff));
}
.tv-fallback__icon {
  color: var(--pv-warning, #d97706);
  margin-top: 1px;
}
.tv-fallback--ai-disabled .tv-fallback__icon {
  color: var(--pv-primary, #2563eb);
}
.tv-fallback__body {
  min-width: 0;
  flex: 1;
}
.tv-fallback__title {
  margin: 0 0 4px;
  font-size: 13.5px;
  font-weight: 600;
  color: var(--pv-text, #1f2937);
}
.tv-fallback__desc {
  margin: 0 0 10px;
  font-size: 12.5px;
  line-height: 1.6;
  color: var(--pv-text-secondary, #64748b);
}
.tv-fallback__actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.tv-fallback__primary,
.tv-fallback__retry {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 30px;
  padding: 0 12px;
  border-radius: 8px;
  font-size: 12.5px;
  cursor: pointer;
}
.tv-fallback__primary {
  border: 1px solid var(--pv-primary, #2563eb);
  background: var(--pv-primary, #2563eb);
  color: #fff;
}
.tv-fallback__primary:hover {
  filter: brightness(1.05);
}
.tv-fallback__retry {
  border: 1px solid var(--pv-border, #e3e8f0);
  background: var(--pv-surface, #fff);
  color: var(--pv-text, #1f2937);
}
</style>
