<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { generateAiNativeSchema, validateAiNativeSchema } from '@/service/api/ai-native-shell';
import AiNativeShell from './AiNativeShell.vue';
import { adaptBackendSchema, derivePolicyDecisions } from './adapter';
import type { HandoffContext, PolicyDecision, RenderNode } from './contract';

// eslint-disable-next-line vue/component-definition-name-casing
defineOptions({ name: 'ai_native_shell' });

/**
 * 独立整屏页：把真实后端的 UI Schema 生成与校验响应接入白名单渲染器。
 * 授权与写入决策始终留在后端；本页只负责契约归一、降级展示与人工接手导航。
 */
const route = useRoute();
const router = useRouter();

const schema = ref<unknown>(null);
const policyDecisions = ref<Record<string, PolicyDecision>>({});
const loading = ref(true);
const aiAvailable = ref(true);
const failureReason = ref('');
const renderMeta = ref('');
const receipt = ref('');
const handoffContext = ref<HandoffContext | null>(null);

function queryText(key: string, fallback: string): string {
  const value = route.query[key];
  return typeof value === 'string' && value.trim() ? value.trim() : fallback;
}

async function loadSchema() {
  loading.value = true;
  aiAvailable.value = true;
  failureReason.value = '';
  receipt.value = '';
  handoffContext.value = null;

  const intent = queryText('intent', '为采购审批生成工作台');
  const taskType = queryText('taskType', 'procurement');

  try {
    const generated = await generateAiNativeSchema({ intent, taskType });
    // 后端只校验自己产出的原始 Schema；前端另对归一后的 Schema 执行同源白名单校验
    const backendValidation = await validateAiNativeSchema(generated.schema);
    const adapted = adaptBackendSchema(generated.schema, generated.fallbackRoute);

    schema.value = adapted.schema;
    policyDecisions.value = derivePolicyDecisions(backendValidation.actionPolicySource);
    renderMeta.value = `renderMode=${generated.renderMode || 'template'} · 策略=${backendValidation.actionPolicySource || 'unavailable'}`;
    aiAvailable.value = adapted.validation.valid && backendValidation.valid;
    if (!adapted.validation.valid) {
      failureReason.value = adapted.validation.errors[0] || '前端白名单校验未通过';
    } else if (!backendValidation.valid) {
      failureReason.value = backendValidation.errors[0] || '后端 Schema 校验未通过';
    }
  } catch (error) {
    schema.value = null;
    policyDecisions.value = {};
    aiAvailable.value = false;
    renderMeta.value = '';
    failureReason.value = error instanceof Error ? error.message : 'AI 原生接口暂不可用，已切换至传统工作台入口';
  } finally {
    loading.value = false;
  }
}

function handleAction(payload: { action: string; node: RenderNode; formValues: Record<string, unknown> }) {
  // 动作已通过白名单与高风险确认门禁；此处仅回显，不自发写入业务数据
  receipt.value = `已通过门禁：${payload.action}`;
}

function handleHandoff(context: HandoffContext) {
  handoffContext.value = context;
  receipt.value = `已生成人工接手上下文，回退入口 ${context.classicRoute}`;
}

function handleFallback(classicRoute: string) {
  router.push(classicRoute).catch(() => undefined);
}

onMounted(() => {
  loadSchema();
});
</script>

<template>
  <div class="ans-page">
    <header class="ans-page-bar">
      <div class="ans-page-title">AI 原生工作台 · 后端契约投影</div>
      <div class="ans-page-tools">
        <span v-if="renderMeta" class="ans-page-meta">{{ renderMeta }}</span>
        <button type="button" class="ans-page-btn" :disabled="loading" @click="loadSchema">重新加载</button>
      </div>
    </header>

    <div v-if="loading" class="ans-page-status" role="status">正在从后端生成并校验 UI Schema…</div>

    <div v-if="receipt" class="ans-page-receipt" role="status">{{ receipt }}</div>

    <div v-if="handoffContext" class="ans-page-handoff">
      <span>人工接手原因：{{ handoffContext.reason }}</span>
      <button type="button" class="ans-page-btn" @click="handleFallback(handoffContext.classicRoute)">
        前往 {{ handoffContext.classicRoute }}
      </button>
    </div>

    <AiNativeShell
      v-if="!loading"
      :schema="schema"
      :ai-available="aiAvailable"
      :failure-reason="failureReason"
      :policy-decisions="policyDecisions"
      @action="handleAction"
      @handoff="handleHandoff"
      @fallback="handleFallback"
    />
  </div>
</template>

<style scoped>
.ans-page {
  --ans-page-bg: var(--fill-2);
  --ans-page-surface: var(--mix-base);
  --ans-page-ink: var(--text-1);
  --ans-page-muted: var(--text-2);
  --ans-page-line: var(--line-color);
  --ans-page-accent: rgb(var(--primary-color));
  min-height: 100dvh;
  padding: 16px;
  display: flex;
  flex-direction: column;
  gap: 12px;
  background: var(--ans-page-bg);
  color: var(--ans-page-ink);
  font:
    13px/1.6 -apple-system,
    'Segoe UI',
    'Microsoft YaHei',
    sans-serif;
}
.ans-page-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 10px 16px;
  background: var(--ans-page-surface);
  border: 1px solid var(--ans-page-line);
  border-radius: 8px;
}
.ans-page-title {
  font-size: 15px;
  font-weight: 600;
}
.ans-page-tools {
  display: flex;
  align-items: center;
  gap: 10px;
}
.ans-page-meta {
  color: var(--ans-page-muted);
  font-size: 12px;
}
.ans-page-btn {
  height: 30px;
  padding: 0 12px;
  border-radius: 5px;
  border: 1px solid var(--ans-page-line);
  background: var(--ans-page-surface);
  color: var(--ans-page-ink);
  font: inherit;
  font-size: 12.5px;
  cursor: pointer;
  transition:
    color 150ms cubic-bezier(0.4, 0, 0.2, 1),
    background-color 150ms cubic-bezier(0.4, 0, 0.2, 1);
}
.ans-page-btn:hover:not(:disabled) {
  background: var(--hover-strong);
}
.ans-page-btn:focus-visible {
  outline: 2px solid var(--ans-page-accent);
  outline-offset: 2px;
}
.ans-page-btn:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}
.ans-page-status,
.ans-page-receipt,
.ans-page-handoff {
  padding: 8px 16px;
  background: var(--ans-page-surface);
  border: 1px solid var(--ans-page-line);
  border-radius: 8px;
}
.ans-page-receipt {
  color: var(--ans-page-accent);
}
.ans-page-handoff {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}
@media (prefers-reduced-motion: reduce) {
  .ans-page-btn {
    transition: none;
  }
}
</style>
