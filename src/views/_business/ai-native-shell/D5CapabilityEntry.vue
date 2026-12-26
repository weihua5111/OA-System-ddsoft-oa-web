<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
import AiNativeShell from './AiNativeShell.vue';
import { derivePolicyDecisions } from './adapter';
import type { HandoffContext, PolicyDecision, RenderNode } from './contract';
import {
  type D5TaskCard,
  D5_TASK_CARDS,
  getD5Card,
  mergeD5CardsWithManifest,
  projectD5Capability,
  resolveD5Handoff,
  resolveD5Intent
} from './d5Projection';
import { fetchActionManifest } from '@/service/api/ai-action';

/**
 * D5 八张任务卡的能力投影入口：仅做意图映射与经典路由回退，
 * 实际投影一律交由 AiNativeShell 白名单渲染器，策略结论取自后端 validate 响应。
 */
const props = withDefaults(
  defineProps<{
    policySource?: string;
    aiAvailable?: boolean;
    failureReason?: string;
    initialCardId?: string;
  }>(),
  { policySource: '', aiAvailable: true, failureReason: '', initialCardId: 'D5-01-01' }
);

const emit = defineEmits<{
  action: [payload: { action: string; node: RenderNode; formValues: Record<string, unknown> }];
  handoff: [context: HandoffContext];
  fallback: [classicRoute: string];
}>();

const selectedCardId = ref('');
const intentText = ref('');
const d5Cards = ref<D5TaskCard[]>([...D5_TASK_CARDS]);
const manifestState = ref<'loading' | 'synced' | 'fallback'>('loading');
const manifestNote = computed(() => {
  if (manifestState.value === 'loading') return '正在同步 Action Manifest…';
  if (manifestState.value === 'synced') {
    const count = d5Cards.value.reduce((sum, card) => sum + card.actions.length, 0);
    return `Action Manifest 已同步 · ${d5Cards.value.length} 张卡 / ${count} 个已注册动作`;
  }
  return 'Action Manifest 暂不可用，沿用同源静态契约';
});
const matchedIntent = computed(() =>
  intentText.value.trim() ? resolveD5Intent(intentText.value, d5Cards.value) : null
);
const projection = computed(() => projectD5Capability(selectedCardId.value, props.policySource, d5Cards.value));
const policyDecisions = computed<Record<string, PolicyDecision>>(() => derivePolicyDecisions(props.policySource));
const effectiveAiAvailable = computed(() => props.aiAvailable && Boolean(projection.value?.validation.valid));
const effectiveFailureReason = computed(
  () =>
    props.failureReason ||
    (projection.value?.validation.valid ? '' : projection.value?.validation.errors[0] || 'UI Schema 未通过白名单校验')
);

watch(
  () => props.initialCardId,
  value => {
    selectedCardId.value = value;
  },
  { immediate: true }
);

onMounted(async () => {
  try {
    const manifest = await fetchActionManifest();
    const merged = mergeD5CardsWithManifest(manifest.actions || []);
    if (!merged.length) {
      manifestState.value = 'fallback';
      return;
    }
    d5Cards.value = merged;
    manifestState.value = 'synced';
    if (!getD5Card(selectedCardId.value, merged)) {
      selectedCardId.value = merged[0].taskId;
    }
  } catch {
    manifestState.value = 'fallback';
  }
});

function selectCard(card: D5TaskCard) {
  selectedCardId.value = card.taskId;
}

function selectMatched() {
  if (matchedIntent.value) selectedCardId.value = matchedIntent.value.card.taskId;
}

function handoffSelected() {
  const context = resolveD5Handoff(selectedCardId.value, '人工接手', {}, d5Cards.value);
  if (context) handleHandoff(context);
}

function handleHandoff(context: HandoffContext) {
  emit('handoff', context);
  emit('fallback', context.classicRoute);
}
</script>

<template>
  <div class="d5-entry">
    <div class="d5-entry-head">
      <div>
        <div class="d5-entry-title">D5 能力投影</div>
        <div class="d5-entry-sub">八张任务卡 · {{ manifestNote }}</div>
      </div>
      <div class="d5-entry-intent">
        <NInput
          v-model:value="intentText"
          size="small"
          placeholder="输入意图，如：查询项目 / 指标归因"
          @keyup.enter="selectMatched"
        />
        <NButton size="small" @click="selectMatched">匹配意图</NButton>
      </div>
    </div>

    <div v-if="matchedIntent" class="d5-entry-match" role="status">
      意图「{{ intentText }}」→ {{ matchedIntent.action.label }}（{{ matchedIntent.action.action }}）· 经典入口
      {{ matchedIntent.classicRoute }}
    </div>

    <div class="d5-cards">
      <button
        v-for="card in d5Cards"
        :key="card.taskId"
        type="button"
        class="d5-card"
        :class="{ 'd5-card-active': card.taskId === selectedCardId }"
        :aria-pressed="card.taskId === selectedCardId"
        @click="selectCard(card)"
      >
        <span class="d5-card-id">{{ card.taskId }}</span>
        <span class="d5-card-title">{{ card.title }}</span>
        <span class="d5-card-intent">{{ card.intent }}</span>
        <span class="d5-card-route">{{ card.fallback.classicRoute }}</span>
      </button>
    </div>

    <div
      v-if="projection"
      class="d5-projection"
      :data-d5-card="projection.card.taskId"
      :data-classic-route="projection.fallbackRoute"
    >
      <div class="d5-projection-bar">
        <span>{{ projection.card.taskId }} · {{ projection.dualTrack.actionCount }} 个同源动作</span>
        <NButton size="small" @click="handoffSelected">打开经典页面</NButton>
      </div>
      <AiNativeShell
        :schema="projection.schema"
        :ai-available="effectiveAiAvailable"
        :failure-reason="effectiveFailureReason"
        :policy-decisions="policyDecisions"
        @action="emit('action', $event)"
        @handoff="handleHandoff"
        @fallback="emit('fallback', $event)"
      />
    </div>
  </div>
</template>

<style scoped>
.d5-entry {
  --d5-line: var(--line-color);
  --d5-surface: var(--surface-bg-color);
  --d5-ink: var(--text-1);
  --d5-muted: var(--text-2);
  --d5-accent: rgb(var(--primary-color));
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 16px;
  border: 1px solid var(--d5-line);
  border-radius: 6px;
  background: var(--d5-surface);
  color: var(--d5-ink);
}
.d5-entry-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding-bottom: 12px;
  border-bottom: 1px solid var(--d5-line);
}
.d5-entry-title {
  font-size: 15px;
  font-weight: 600;
}
.d5-entry-sub {
  color: var(--d5-muted);
  font-size: 12px;
}
.d5-entry-intent {
  display: flex;
  align-items: center;
  gap: 8px;
}
.d5-entry-match {
  color: var(--d5-accent);
  font-size: 12px;
}
.d5-cards {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: 8px;
}
.d5-card {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 4px;
  padding: 10px 12px;
  border: 1px solid var(--d5-line);
  border-radius: 6px;
  background: var(--d5-surface);
  color: var(--d5-ink);
  font: inherit;
  text-align: left;
  cursor: pointer;
  transition:
    background-color 0.15s ease,
    border-color 0.15s ease;
}
.d5-card:hover {
  background: var(--hover-bg-color);
}
.d5-card-active {
  border-color: var(--d5-accent);
}
.d5-card-id {
  color: var(--d5-muted);
  font-size: 12px;
}
.d5-card-title {
  font-size: 14px;
  font-weight: 600;
}
.d5-card-intent {
  color: var(--d5-muted);
  font-size: 12px;
}
.d5-card-route {
  color: var(--d5-muted);
  font-size: 12px;
}
.d5-projection {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.d5-projection-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  font-size: 12px;
  color: var(--d5-muted);
}
@media (prefers-reduced-motion: reduce) {
  .d5-card {
    transition: none;
  }
}
</style>
