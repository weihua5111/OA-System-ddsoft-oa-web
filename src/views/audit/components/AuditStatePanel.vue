<script setup lang="ts">
// 20261227-chenweihua：审计端统一状态面板（空态 / 错误 / 无权限 / 提示）。
// 与既有 audit 卡片风格一致（--pv-* 变量、6px 圆角、1px 浅边），供 ErrorBoundary、
// 外壳无权限分支及各页面按需复用；不强制改造既有页面自带的空态/错误写法。
import { computed } from 'vue';
import { useAuditI18n } from '../locales';
import type { AuditMessages } from '../locales/zh-CN';

export type AuditStateType = 'empty' | 'error' | 'forbidden' | 'info';

const props = withDefaults(
  defineProps<{
    type?: AuditStateType;
    title?: string;
    description?: string;
    /** 错误摘要（如 Error.name + message），仅 error 类型展示 */
    errorSummary?: string;
    /** 错误堆栈（可选，折叠展示） */
    errorStack?: string;
  }>(),
  {
    type: 'empty',
    title: '',
    description: '',
    errorSummary: '',
    errorStack: ''
  }
);

const { messages } = useAuditI18n();

const titleMap: Record<AuditStateType, keyof AuditMessages['state']> = {
  empty: 'emptyTitle',
  error: 'errorTitle',
  forbidden: 'forbiddenTitle',
  info: 'infoTitle'
};

const resolvedTitle = computed(() => props.title || messages.value.state[titleMap[props.type]]);

const resolvedDescription = computed(() => {
  if (props.description) return props.description;
  if (props.type === 'error') return messages.value.state.errorDesc;
  if (props.type === 'empty') return messages.value.state.emptyDesc;
  return '';
});

const roleAttr = computed(() => (props.type === 'error' || props.type === 'forbidden' ? 'alert' : 'status'));
</script>

<template>
  <div class="audit-state-panel" :class="`is-${type}`" :role="roleAttr">
    <div class="asp-icon" aria-hidden="true">
      <!-- 空态：空盒 -->
      <svg
        v-if="type === 'empty'"
        viewBox="0 0 24 24"
        width="26"
        height="26"
        fill="none"
        stroke="currentColor"
        stroke-width="1.7"
        stroke-linecap="round"
        stroke-linejoin="round"
      >
        <path d="M21 8l-9-5-9 5v8l9 5 9-5V8z" />
        <path d="M3 8l9 5 9-5M12 13v8" />
      </svg>
      <!-- 错误：警示三角 -->
      <svg
        v-else-if="type === 'error'"
        viewBox="0 0 24 24"
        width="26"
        height="26"
        fill="none"
        stroke="currentColor"
        stroke-width="1.7"
        stroke-linecap="round"
        stroke-linejoin="round"
      >
        <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
        <path d="M12 9v4M12 17h.01" />
      </svg>
      <!-- 无权限：锁 -->
      <svg
        v-else-if="type === 'forbidden'"
        viewBox="0 0 24 24"
        width="26"
        height="26"
        fill="none"
        stroke="currentColor"
        stroke-width="1.7"
        stroke-linecap="round"
        stroke-linejoin="round"
      >
        <rect x="4" y="11" width="16" height="10" rx="2" />
        <path d="M8 11V7a4 4 0 0 1 8 0v4" />
        <path d="M12 15v2" />
      </svg>
      <!-- 提示：信息 -->
      <svg
        v-else
        viewBox="0 0 24 24"
        width="26"
        height="26"
        fill="none"
        stroke="currentColor"
        stroke-width="1.7"
        stroke-linecap="round"
        stroke-linejoin="round"
      >
        <circle cx="12" cy="12" r="9" />
        <path d="M12 16v-4M12 8h.01" />
      </svg>
    </div>

    <div class="asp-body">
      <h3 class="asp-title">{{ resolvedTitle }}</h3>
      <p v-if="resolvedDescription" class="asp-desc">{{ resolvedDescription }}</p>

      <div v-if="errorSummary" class="asp-error-block">
        <div class="asp-error-label">{{ messages.state.errorSummary }}</div>
        <pre class="asp-error-summary">{{ errorSummary }}</pre>
        <details v-if="errorStack" class="asp-stack">
          <summary>Stack</summary>
          <pre>{{ errorStack }}</pre>
        </details>
      </div>

      <div v-if="$slots.default" class="asp-actions">
        <slot />
      </div>
    </div>
  </div>
</template>

<style scoped>
.audit-state-panel {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 14px;
  width: 100%;
  min-height: 320px;
  padding: 40px 24px;
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  text-align: center;
  box-sizing: border-box;
}
.asp-icon {
  display: grid;
  place-items: center;
  width: 56px;
  height: 56px;
  border-radius: 50%;
  color: var(--pv-muted);
  background: var(--pv-fill);
}
.audit-state-panel.is-error .asp-icon {
  color: var(--pv-error);
  background: color-mix(in srgb, var(--pv-error) 12%, transparent);
}
.audit-state-panel.is-forbidden .asp-icon {
  color: var(--pv-warning);
  background: color-mix(in srgb, var(--pv-warning) 14%, transparent);
}
.audit-state-panel.is-info .asp-icon {
  color: var(--pv-info);
  background: color-mix(in srgb, var(--pv-info) 12%, transparent);
}
.asp-body {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
  max-width: 620px;
  min-width: 0;
}
.asp-title {
  margin: 0;
  font-size: 16px;
  font-weight: 600;
  color: var(--pv-text);
}
.asp-desc {
  margin: 0;
  font-size: 13px;
  line-height: 1.7;
  color: var(--pv-text-2);
}
.asp-error-block {
  width: 100%;
  margin-top: 4px;
  text-align: left;
}
.asp-error-label {
  margin-bottom: 6px;
  font-size: 12px;
  font-weight: 600;
  color: var(--pv-error);
}
.asp-error-summary,
.asp-stack pre {
  margin: 0;
  padding: 10px 12px;
  border-radius: var(--pv-radius-sm);
  background: color-mix(in srgb, var(--pv-error) 8%, var(--pv-surface));
  border: 1px solid color-mix(in srgb, var(--pv-error) 24%, var(--pv-border-soft));
  color: var(--pv-text);
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 12px;
  line-height: 1.6;
  white-space: pre-wrap;
  word-break: break-all;
  max-height: 180px;
  overflow: auto;
}
.asp-stack {
  margin-top: 8px;
  font-size: 12px;
  color: var(--pv-muted);
}
.asp-stack summary {
  cursor: pointer;
  margin-bottom: 6px;
}
.asp-actions {
  display: flex;
  align-items: center;
  justify-content: center;
  flex-wrap: wrap;
  gap: 10px;
  margin-top: 8px;
}
</style>
