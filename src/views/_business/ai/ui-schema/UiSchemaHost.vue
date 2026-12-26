<script setup lang="ts">
/**
 * UI Schema 宿主组件。20261224：页面传入 uiSchemaId，自动拉取并渲染契约视图；
 * 契约缺失/无权限/组件未知/内容不合法时走 fallback：
 *   - classicRoute 在路由白名单且当前用户有权限 → 提供「前往经典页面」按钮；
 *   - 已处于经典页面 → 仅展示降级提示；
 *   - 经典路由也不可用 → 显式提示卡片，不渲染伪组件、不静默失败。
 */
import { computed } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { NButton, NTag, useMessage } from 'naive-ui';
import { useAuth } from '@/hooks/business/auth';
import { guardAiNavigate } from '../embed/navigateGuard';
import { useActionExecutor, type ActionReceipt } from '../../ai-native-shell/useActionExecutor';
import { buildFallbackResolution } from './runtime';
import { useUiSchema } from './useUiSchema';
import UiSchemaRenderer from './UiSchemaRenderer.vue';

const props = withDefaults(
  defineProps<{
    uiSchemaId: string;
    compact?: boolean;
  }>(),
  { compact: false }
);

const route = useRoute();
const router = useRouter();
const message = useMessage();
const { hasAuth, hasRole } = useAuth();
const { loading, resolution } = useUiSchema(() => props.uiSchemaId);
const {
  executing: actionExecuting,
  pending: pendingAction,
  receipt: actionReceiptState,
  execute: executeAction,
  approvePending,
  rejectPending
} = useActionExecutor();

function notify(receipt: ActionReceipt | null): void {
  if (!receipt) return;
  if (receipt.status === 'FAILED') message.error(receipt.message);
  else if (receipt.status === 'PENDING_CONFIRMATION') message.warning(receipt.message);
  else if (receipt.status === 'SUCCESS') message.success(receipt.message);
  else message.info(receipt.message);
}

const fallbackRoute = computed(() => resolution.value?.fallbackRoute || '');
const isCurrentFallbackRoute = computed(() => Boolean(fallbackRoute.value) && route.path === fallbackRoute.value);
const fallbackGuard = computed<{ ok: boolean; reason: string; fullPath: string }>(() => {
  if (!fallbackRoute.value) {
    // 无经典降级路径时展示对照表里写明的原因，不伪造跳转目标
    const disposition = resolution.value?.contract?.disposition;
    return { ok: false, reason: disposition || '契约未声明可用的经典降级路由，需人工补', fullPath: '' };
  }
  const result = guardAiNavigate(fallbackRoute.value, { router, hasAuth, hasRole });
  return result.ok
    ? { ok: true, reason: '', fullPath: result.fullPath }
    : { ok: false, reason: result.reason, fullPath: '' };
});
const persistedViewLabel = computed(() => {
  const res = resolution.value;
  if (!res || res.source !== 'persisted') return '';
  return `持久化视图${res.viewId !== null ? ` #${res.viewId}` : ''}`;
});

function goFallback(): void {
  const guard = fallbackGuard.value;
  if (!guard.ok) {
    message.warning(guard.reason);
    return;
  }
  if (isCurrentFallbackRoute.value) return;
  router.push(guard.fullPath);
}

async function onAction(event: {
  action: string;
  payload: Record<string, unknown>;
  label: string;
  fallbackRoute?: string;
}): Promise<void> {
  if (event.action === 'none') {
    if (event.fallbackRoute) {
      const guard = guardAiNavigate(event.fallbackRoute, { router, hasAuth, hasRole });
      if (!guard.ok) {
        message.warning(guard.reason);
        return;
      }
      router.push(guard.fullPath);
      return;
    }
    message.info(`「${event.label}」未绑定可执行动作`);
    return;
  }
  notify(await executeAction(event.action, event.payload));
}

async function approveAction(): Promise<void> {
  notify(await approvePending());
}

async function rejectAction(): Promise<void> {
  notify(await rejectPending());
}

function onRendererFallback(info: { component: string; path: string }): void {
  resolution.value = buildFallbackResolution(
    props.uiSchemaId,
    `渲染阶段发现未知组件「${info.component || '空'}」（${info.path}），已降级到 fallback`
  );
}
</script>

<template>
  <div class="ui-schema-host" :class="{ 'is-compact': compact }">
    <div v-if="loading" class="uis-host-loading">正在加载 UI Schema 契约…</div>

    <template v-else-if="resolution?.source === 'persisted' && resolution.schema">
      <div class="uis-host-head">
        <span class="uis-host-title">UI Schema · {{ resolution.uiSchemaId }}</span>
        <NTag size="small" type="success" round>{{ persistedViewLabel }}</NTag>
      </div>
      <div
        v-if="actionReceiptState"
        class="uis-host-receipt"
        :class="{ 'is-error': actionReceiptState.status === 'FAILED' }"
        role="status"
      >
        {{ actionReceiptState.message }}
      </div>
      <div v-if="pendingAction" class="uis-host-confirm" role="alertdialog" aria-label="动作执行确认">
        <div class="uis-host-confirm-head">
          <strong>{{ pendingAction.confirmCard?.displayName || pendingAction.action }}</strong>
          <NTag size="small" type="warning" round>
            风险 {{ pendingAction.risk || pendingAction.confirmCard?.risk || '未知' }}
          </NTag>
        </div>
        <div v-if="pendingAction.confirmCard?.businessDefinition" class="uis-host-reason">
          {{ pendingAction.confirmCard.businessDefinition }}
        </div>
        <div class="uis-host-actions">
          <NButton size="tiny" :disabled="actionExecuting" @click="rejectAction">拒绝</NButton>
          <NButton size="tiny" type="primary" :loading="actionExecuting" @click="approveAction">确认执行</NButton>
        </div>
      </div>
      <UiSchemaRenderer :node="resolution.schema" @action="onAction" @fallback="onRendererFallback" />
    </template>

    <template v-else>
      <div class="uis-host-head">
        <span class="uis-host-title">UI Schema 降级</span>
        <NTag size="small" type="warning" round>{{ resolution?.uiSchemaId || uiSchemaId }}</NTag>
      </div>
      <div class="uis-host-reason">{{ resolution?.reason || '契约缺失，已降级' }}</div>
      <div v-if="fallbackRoute" class="uis-host-route">经典路由：{{ fallbackRoute }}</div>
      <div class="uis-host-actions">
        <span v-if="isCurrentFallbackRoute" class="uis-host-hint">当前已在经典页面</span>
        <template v-else-if="fallbackGuard.ok">
          <NButton size="tiny" type="primary" @click="goFallback">前往经典页面</NButton>
        </template>
        <span v-else class="uis-host-hint">{{ fallbackGuard.reason }}</span>
      </div>
    </template>
  </div>
</template>

<style scoped>
.ui-schema-host {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 10px 12px;
  font-size: 12px;
  background: rgb(var(--base-text-color, 31 41 55) / 0.025);
  border: 1px solid rgb(var(--base-text-color, 31 41 55) / 0.1);
  border-radius: 10px;
}
.ui-schema-host.is-compact {
  padding: 8px 10px;
}
.uis-host-loading {
  opacity: 0.65;
}
.uis-host-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
.uis-host-title {
  font-weight: 600;
}
.uis-host-reason,
.uis-host-route,
.uis-host-hint {
  line-height: 1.55;
  color: rgb(var(--base-text-color, 31 41 55) / 0.66);
  word-break: break-all;
}
.uis-host-actions {
  display: flex;
  align-items: center;
  gap: 8px;
}
.uis-host-receipt {
  color: rgb(var(--primary-color, 24 144 255));
  line-height: 1.55;
  word-break: break-word;
}
.uis-host-receipt.is-error {
  color: rgb(var(--error-color, 208 48 80));
}
.uis-host-confirm {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 8px 10px;
  border: 1px solid rgb(var(--warning-color, 240 160 32) / 0.45);
  border-radius: 8px;
  background: rgb(var(--warning-color, 240 160 32) / 0.06);
}
.uis-host-confirm-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
</style>
