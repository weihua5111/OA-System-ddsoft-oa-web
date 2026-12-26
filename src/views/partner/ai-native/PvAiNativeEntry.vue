<script setup lang="ts">
/**
 * 伙伴域外壳级 AI 原生入口（v5 A.14 界面层级 / §4.2 同源双轨 / 兜底可降级）。
 * 依赖：./gateway（统一网关）、./task-cards（任务卡）、../../_business/ai-native-shell/AiNativeShell.vue。
 * 被依赖：partner-shell.vue（挂接一次，覆盖侧栏全部页面）。
 * 约束：只经网关做语义解析、白名单投影与同源导航，不承载业务规则、状态机与写操作；
 *       关闭 AI 或投影失败时经典页 100% 可办理，并可携带上下文人工接手。
 */
import { computed, ref, watch } from 'vue';
import { NButton, NDrawer, NDrawerContent, NInput, NSwitch } from 'naive-ui';
import type { HandoffContext } from '../../_business/ai-native-shell/contract';
import AiNativeShell from '../../_business/ai-native-shell/AiNativeShell.vue';
import { PARTNER_INTENTS, type PartnerIntent } from './contract';
import {
  type PartnerGatewayResult,
  gatewayContextOfRoute,
  interpretPartnerQuery,
  projectIntentThroughGateway
} from './gateway';
import { PARTNER_TASK_CARDS, type PartnerTaskCard } from './task-cards';

const props = withDefaults(defineProps<{ show: boolean; currentRoute?: string }>(), {
  currentRoute: '/partner/dashboard'
});

const emit = defineEmits<{
  'update:show': [value: boolean];
  navigate: [route: string];
}>();

defineOptions({ name: 'PvAiNativeEntry' });

const enabled = ref(true);
const query = ref('');
const result = ref<PartnerGatewayResult | null>(null);
const fallbackNotice = ref('');
const selectedCardId = ref<string | null>(null);

/** 当前路由所属分组的任务卡，决定首屏展示的意图分组 */
const currentCard = computed(() => gatewayContextOfRoute(props.currentRoute));

/** 选中的任务卡（默认当前路由所属卡），面板内可切换到其余 9 张卡 */
const activeCard = computed<PartnerTaskCard>(
  () => PARTNER_TASK_CARDS.find(c => c.taskId === selectedCardId.value) ?? currentCard.value
);

const cardIntents = computed<PartnerIntent[]>(() =>
  PARTNER_INTENTS.filter(i => activeCard.value.intentIds.includes(i.id))
);

watch(
  () => props.show,
  open => {
    if (open) {
      selectedCardId.value = null;
      fallbackNotice.value = '';
    }
  }
);

function noticeOf(next: PartnerGatewayResult | null): string {
  if (!next) return '未匹配到已登记的语义意图，请改用经典工作台或选择已登记意图。';
  return next.frontendExecutable ? '' : '投影超出前端可执行边界，请前往经典页面办理。';
}

function applyResult(next: PartnerGatewayResult | null): void {
  result.value = next;
  fallbackNotice.value = noticeOf(next);
}

function ask(): void {
  enabled.value = true;
  applyResult(interpretPartnerQuery(query.value));
}

function pickIntent(intent: PartnerIntent): void {
  enabled.value = true;
  query.value = intent.label;
  applyResult(projectIntentThroughGateway(intent));
}

function pickCard(card: PartnerTaskCard): void {
  selectedCardId.value = card.taskId;
  result.value = null;
  fallbackNotice.value = '';
}

function onToggle(value: boolean): void {
  enabled.value = value;
  fallbackNotice.value = '';
}

function go(route: string): void {
  emit('navigate', route);
  emit('update:show', false);
}

function onAction(): void {
  const r = result.value;
  if (r) go(r.fallbackRoute);
}

function onHandoff(context: HandoffContext): void {
  fallbackNotice.value = `已转人工接手：${context.reason}`;
  go(context.classicRoute);
}

function onFallback(route: string): void {
  go(route);
}
</script>

<template>
  <NDrawer :show="show" :width="620" placement="right" @update:show="(v: boolean) => emit('update:show', v)">
    <NDrawerContent title="生态伙伴平台 · 语义入口" closable>
      <div class="pv-ai-entry">
        <div class="entry-head">
          <span class="entry-desc">语义投影只读，办理仍走同源经典页</span>
          <div class="entry-toggle">
            <span>AI 入口</span>
            <NSwitch :value="enabled" size="small" @update:value="onToggle" />
          </div>
        </div>

        <p class="entry-scope">当前仅开放 L0 查询与同源导航；L1–L4 写入由后端 Policy Kernel 决策，在经典页办理。</p>

        <div v-if="enabled" class="entry-body">
          <div class="entry-ask">
            <NInput
              v-model:value="query"
              size="small"
              placeholder="输入业务问题，如：有哪些待审核的准入申请"
              @keyup.enter="ask"
            />
            <NButton size="small" type="primary" @click="ask">语义查询</NButton>
          </div>

          <div class="entry-section-title">任务卡片 · 按业务分组</div>
          <div class="entry-cards" role="tablist" aria-label="伙伴域任务卡分组">
            <button
              v-for="card in PARTNER_TASK_CARDS"
              :key="card.taskId"
              type="button"
              class="entry-card"
              :class="{ active: activeCard.taskId === card.taskId }"
              role="tab"
              :aria-selected="activeCard.taskId === card.taskId"
              @click="pickCard(card)"
            >
              <span class="entry-card-title">{{ card.title }}</span>
              <span class="entry-card-count">{{ card.intentIds.length }} 项</span>
            </button>
          </div>

          <div class="entry-section-title">{{ activeCard.title }} · 已登记意图</div>
          <div class="entry-chips">
            <button
              v-for="intent in cardIntents"
              :key="intent.id"
              type="button"
              class="entry-chip"
              :class="{ active: result?.intent.id === intent.id }"
              @click="pickIntent(intent)"
            >
              {{ intent.label }}
            </button>
          </div>

          <p v-if="fallbackNotice" class="entry-notice" role="status">{{ fallbackNotice }}</p>

          <AiNativeShell
            v-if="result"
            :schema="result.projection.schema"
            :ai-available="enabled && result.frontendExecutable"
            :failure-reason="fallbackNotice"
            @action="onAction"
            @handoff="onHandoff"
            @fallback="onFallback"
          />
        </div>

        <p v-else class="entry-off">AI 入口已关闭，全部经典工作台功能可完整办理。</p>
      </div>
    </NDrawerContent>
  </NDrawer>
</template>

<style scoped>
/* 抽屉内容经 teleport 挂载于 body，统一使用 :root 语义变量，随明暗主题自动切换 */
.entry-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding-bottom: 10px;
  border-bottom: 1px solid var(--line-color);
}
.entry-desc {
  font-size: 12px;
  color: var(--text-2);
}
.entry-toggle {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 12px;
  color: var(--text-2);
  flex: 0 0 auto;
}
.entry-scope {
  margin: 10px 0 0;
  font-size: 12px;
  color: var(--text-2);
}
.entry-body {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding-top: 12px;
}
.entry-ask {
  display: flex;
  gap: 8px;
}
.entry-section-title {
  font-size: 12px;
  font-weight: 600;
  color: var(--text-1);
  padding-top: 4px;
}
.entry-cards {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.entry-card {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 6px 10px;
  border: 1px solid var(--line-color);
  border-radius: 4px;
  background: var(--fill-2);
  color: var(--text-2);
  font-size: 12px;
  cursor: pointer;
  transition:
    border-color 0.15s,
    color 0.15s;
}
.entry-card:hover,
.entry-card.active {
  border-color: rgb(var(--primary-color));
  color: rgb(var(--primary-color));
}
.entry-card-title {
  font-weight: 500;
}
.entry-card-count {
  color: var(--text-3);
  font-size: 11px;
}
.entry-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.entry-chip {
  padding: 4px 10px;
  border: 1px solid var(--line-color);
  border-radius: 4px;
  background: var(--surface-bg-color);
  color: var(--text-2);
  font-size: 12px;
  cursor: pointer;
  transition:
    border-color 0.15s,
    color 0.15s;
}
.entry-chip:hover,
.entry-chip.active {
  border-color: rgb(var(--primary-color));
  color: rgb(var(--primary-color));
}
.entry-notice {
  margin: 0;
  font-size: 12px;
  color: var(--danger-text);
}
.entry-off {
  margin: 12px 0 0;
  font-size: 12px;
  color: var(--text-2);
}
</style>
