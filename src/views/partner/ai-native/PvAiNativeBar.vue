<script setup lang="ts">
/**
 * 伙伴域 AI 原生语义入口（v5 §4.2 同源双轨 / 兜底可降级；工作台首屏）。
 * 依赖：./gateway（伙伴域 Interaction Gateway）、../../_business/ai-native-shell/AiNativeShell.vue（白名单渲染器）。
 * 被依赖：dashboard.vue。
 * 约束：入口只经网关做语义解析、白名单投影与同源导航，不承载业务规则与写操作；
 *       关闭 AI 或投影失败时经典工作台 100% 可办理，并可携带上下文人工接手。
 */
import { computed, ref } from 'vue';
import { useRouter } from 'vue-router';
import { NButton, NInput, NSwitch } from 'naive-ui';
import AiNativeShell from '../../_business/ai-native-shell/AiNativeShell.vue';
import type { HandoffContext } from '../../_business/ai-native-shell/contract';
import { PARTNER_INTENTS, type PartnerIntent } from './contract';
import { type PartnerGatewayResult, interpretPartnerQuery, projectIntentThroughGateway } from './gateway';

defineOptions({ name: 'PvAiNativeBar' });

const router = useRouter();
const enabled = ref(true);
const query = ref('');
const gatewayResult = ref<PartnerGatewayResult | null>(null);
const fallbackNotice = ref('');
const showAllIntents = ref(false);

/** 首屏只露出高频意图，其余经自然语言或「展开全部」触达，避免 40+ 芯片压走行动栏 */
const visibleIntents = computed(() => (showAllIntents.value ? PARTNER_INTENTS : PARTNER_INTENTS.slice(0, 5)));

/** 双轨投影签名只用于展示一致性，不参与任何业务判断 */
const dualTrackNote = computed(() => {
  const r = gatewayResult.value;
  if (!r || !r.frontendExecutable) return '';
  return `同源双轨 · ${r.projection.dualTrack.actionCount} 个动作 · ${r.capability.label}（${r.v5Schema.mode}）`;
});

function noticeOf(result: PartnerGatewayResult | null): string {
  if (!result) return '未匹配到已登记的语义意图，请改用下方经典工作台或选择快捷意图。';
  return result.frontendExecutable ? '' : '投影超出前端可执行边界，请前往经典页面办理。';
}

function applyResult(result: PartnerGatewayResult | null): void {
  gatewayResult.value = result;
  fallbackNotice.value = noticeOf(result);
}

function pickIntent(intent: PartnerIntent): void {
  enabled.value = true;
  query.value = intent.label;
  applyResult(projectIntentThroughGateway(intent));
}

function ask(): void {
  applyResult(interpretPartnerQuery(query.value));
}

function onToggle(value: boolean): void {
  enabled.value = value;
  fallbackNotice.value = '';
}

function onAction(): void {
  const result = gatewayResult.value;
  if (result) router.push(result.fallbackRoute).catch(() => undefined);
}

function onHandoff(context: HandoffContext): void {
  fallbackNotice.value = `已转人工接手：${context.reason}`;
  router.push(context.classicRoute).catch(() => undefined);
}

function onFallback(route: string): void {
  router.push(route).catch(() => undefined);
}
</script>

<template>
  <section class="pv-panel ai-bar">
    <div class="ai-bar-head">
      <div class="ai-bar-title">
        语义入口
        <span class="ai-bar-sub">意图投影 · 办理仍走经典页</span>
      </div>

      <!-- 20261226-chenweihua：输入框收进页头行，与标题、开关同排；宽度封顶，不再拉满整条 -->
      <div v-if="enabled" class="ai-bar-ask">
        <div class="ai-bar-input">
          <NInput
            v-model:value="query"
            size="small"
            placeholder="输入业务问题，如：有哪些待审核的准入申请"
            @keyup.enter="ask"
          />
        </div>
        <NButton size="small" type="primary" @click="ask">语义查询</NButton>
      </div>

      <div class="ai-bar-toggle">
        <span>AI 入口</span>
        <NSwitch :value="enabled" size="small" @update:value="onToggle" />
      </div>
    </div>

    <div v-if="enabled" class="ai-bar-body">
      <div class="ai-bar-chips">
        <button
          v-for="i in visibleIntents"
          :key="i.id"
          type="button"
          class="ai-chip"
          :class="{ active: gatewayResult?.intent.id === i.id }"
          @click="pickIntent(i)"
        >
          {{ i.label }}
        </button>
        <button type="button" class="ai-chip ai-chip-more" @click="showAllIntents = !showAllIntents">
          {{ showAllIntents ? '收起' : `全部 ${PARTNER_INTENTS.length} 项` }}
        </button>
      </div>

      <p v-if="fallbackNotice" class="ai-bar-notice" role="status">{{ fallbackNotice }}</p>
      <p v-if="dualTrackNote" class="ai-bar-meta">{{ dualTrackNote }}</p>

      <AiNativeShell
        v-if="gatewayResult"
        :schema="gatewayResult.projection.schema"
        :ai-available="enabled && gatewayResult.frontendExecutable"
        :failure-reason="fallbackNotice"
        @action="onAction"
        @handoff="onHandoff"
        @fallback="onFallback"
      />
    </div>

    <p v-else class="ai-bar-off">AI 入口已关闭，下方经典工作台可完整办理全部业务。</p>
  </section>
</template>

<style scoped>
.ai-bar-head {
  display: flex;
  align-items: center;
  gap: 12px;
  padding-bottom: 12px;
  border-bottom: 1px solid var(--pv-border-soft);
}
.ai-bar-title {
  display: flex;
  flex: 0 0 auto;
  align-items: baseline;
  gap: 10px;
  font-size: 15px;
  font-weight: 600;
  color: var(--pv-text);
}
.ai-bar-sub {
  font-size: 12px;
  font-weight: 400;
  color: var(--pv-muted);
}
/*
  20261226-chenweihua：查询区收进页头行，靠右排在开关之前。
  flex 1 1 auto + justify-content: flex-end 让它吃掉标题与开关之间的留白；
  输入框封顶 320px（原先是拉满整条面板的超长输入框），窄屏再往下压，最小 140px。
*/
.ai-bar-ask {
  display: flex;
  flex: 1 1 auto;
  align-items: center;
  justify-content: flex-end;
  gap: 8px;
  min-width: 0;
}
.ai-bar-input {
  flex: 0 1 320px;
  min-width: 140px;
}
.ai-bar-toggle {
  display: flex;
  align-items: center;
  gap: 8px;
  flex: 0 0 auto;
  margin-left: auto;
  font-size: 12px;
  color: var(--pv-muted);
}
.ai-bar-body {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding-top: 12px;
}
.ai-bar-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.ai-chip {
  padding: 4px 10px;
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius-sm);
  background: var(--pv-fill);
  color: var(--pv-text-2);
  font-size: 12px;
  cursor: pointer;
  transition:
    border-color 0.15s,
    color 0.15s;
}
.ai-chip:hover,
.ai-chip.active {
  border-color: var(--pv-primary);
  color: var(--pv-primary);
}
.ai-chip-more {
  color: var(--pv-primary);
  border-style: dashed;
}
.ai-bar-notice {
  margin: 0;
  font-size: 12px;
  color: var(--pv-warning);
}
.ai-bar-meta {
  margin: 0;
  font-size: 12px;
  color: var(--pv-muted);
}
.ai-bar-off {
  margin: 12px 0 0;
  font-size: 12px;
  color: var(--pv-muted);
}
</style>
