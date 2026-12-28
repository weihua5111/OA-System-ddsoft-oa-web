<script setup lang="ts">
/**
 * 工作台右侧上下文检查器：运行信息、计划步骤、待确认/审批提案、来源引用、最近事件。
 */
import { computed } from 'vue';
import type { AgentRun } from '../agent/types';
import { eventText, stageLabelOf } from './presenters';

const props = defineProps<{
  run: AgentRun | null;
  plannerId: string;
  narrow: boolean;
  panelOpen: boolean;
  desktopOpen: boolean;
}>();

const emit = defineEmits<{
  (e: 'toggle'): void;
  (e: 'route', route: string | undefined): void;
}>();

defineOptions({ name: 'WorkspaceContextPanel' });

const isOpen = computed(() => (props.narrow ? props.panelOpen : props.desktopOpen));
const isCollapsed = computed(() => !props.narrow && !props.desktopOpen);
const stageLabel = computed(() => stageLabelOf(props.run?.status || 'idle'));
const contextLabel = computed(() => (props.run ? props.run.prompt : '暂无运行上下文'));
const activeElapsed = computed(() => props.run?.meta?.elapsedMs ?? null);
const activePlan = computed(() => props.run?.plan ?? []);
const activePlanCount = computed(() => activePlan.value.length);
const activeRunIdText = computed(() => props.run?.id || '—');
const pendingProposal = computed(() => props.run?.pendingProposal ?? null);
const pendingPreviewEntries = computed(() => Object.entries(pendingProposal.value?.paramsPreview ?? {}));
const activeSourceRefs = computed(() => props.run?.sourceRefs ?? []);
const recentEvents = computed(() => (props.run?.events ?? []).slice(-10).reverse());

function onToggleContext(): void {
  emit('toggle');
}

function onRoute(route: string | undefined): void {
  emit('route', route);
}
</script>

<template>
  <aside class="wfaw-context" :class="{ 'is-open': isOpen, 'is-collapsed': isCollapsed }" aria-label="上下文检查器">
    <div class="wfaw-context-head">
      <strong>上下文检查器</strong>
      <button type="button" class="wfaw-link-btn" aria-label="收起上下文检查器" @click="onToggleContext">收起</button>
    </div>
    <template v-if="run">
      <section class="wfaw-ctx-section">
        <h4>运行信息</h4>
        <dl class="wfaw-kv">
          <div>
            <dt>任务</dt>
            <dd>{{ contextLabel }}</dd>
          </div>
          <div>
            <dt>Planner</dt>
            <dd>{{ plannerId }}</dd>
          </div>
          <div>
            <dt>模式</dt>
            <dd>确定性规则（未接入模型）</dd>
          </div>
          <div>
            <dt>状态</dt>
            <dd>{{ stageLabel }}</dd>
          </div>
          <div>
            <dt>耗时</dt>
            <dd>{{ activeElapsed ?? '—' }} ms</dd>
          </div>
          <div>
            <dt>计划步数</dt>
            <dd>{{ activePlanCount }}</dd>
          </div>
          <div>
            <dt>Run ID</dt>
            <dd class="wfaw-mono">{{ activeRunIdText }}</dd>
          </div>
        </dl>
      </section>

      <section class="wfaw-ctx-section">
        <h4>计划步骤</h4>
        <ul v-if="activePlan.length" class="wfaw-ctx-list">
          <li v-for="step in activePlan" :key="step.stepId">
            <span class="wfaw-mono">{{ step.stepId }}</span>
            <strong>{{ step.capabilityId }}</strong>
            <span class="wfaw-ctx-muted">{{ step.reason }}</span>
          </li>
        </ul>
        <p v-else class="wfaw-ctx-muted">尚无计划。</p>
      </section>

      <section class="wfaw-ctx-section">
        <h4>待确认 / 审批提案</h4>
        <template v-if="pendingProposal">
          <dl class="wfaw-kv">
            <div>
              <dt>能力</dt>
              <dd class="wfaw-mono">{{ pendingProposal.capabilityId }}</dd>
            </div>
            <div>
              <dt>风险</dt>
              <dd>{{ pendingProposal.riskLevel }}</dd>
            </div>
            <div>
              <dt>状态</dt>
              <dd>{{ pendingProposal.state }}</dd>
            </div>
            <div v-if="pendingProposal.hitlId !== undefined">
              <dt>确认单</dt>
              <dd>{{ pendingProposal.hitlId }}</dd>
            </div>
            <div>
              <dt>幂等键</dt>
              <dd class="wfaw-mono">{{ pendingProposal.idempotencyKey }}</dd>
            </div>
          </dl>
          <dl class="wfaw-kv">
            <div v-for="[label, value] in pendingPreviewEntries" :key="label">
              <dt>{{ label }}</dt>
              <dd>{{ value }}</dd>
            </div>
          </dl>
        </template>
        <p v-else class="wfaw-ctx-muted">当前无待确认或待审批提案。</p>
      </section>

      <section class="wfaw-ctx-section">
        <h4>来源引用</h4>
        <div v-if="activeSourceRefs.length" class="wfaw-ctx-refs">
          <button
            v-for="sourceRef in activeSourceRefs"
            :key="`${sourceRef.type}-${sourceRef.id}`"
            type="button"
            class="wfaw-link-btn"
            :disabled="!sourceRef.route"
            :title="sourceRef.route || `${sourceRef.type}/${sourceRef.id}`"
            @click="onRoute(sourceRef.route)"
          >
            {{ sourceRef.title || `${sourceRef.type}/${sourceRef.id}` }}
          </button>
        </div>
        <p v-else class="wfaw-ctx-muted">暂无来源引用。</p>
      </section>

      <section class="wfaw-ctx-section">
        <h4>最近事件</h4>
        <ul v-if="recentEvents.length" class="wfaw-ctx-events">
          <li v-for="(event, index) in recentEvents" :key="index" class="wfaw-mono">{{ eventText(event) }}</li>
        </ul>
        <p v-else class="wfaw-ctx-muted">暂无事件。</p>
      </section>
    </template>
    <p v-else class="wfaw-ctx-muted">发起任务后，这里会展示 Planner、计划步骤、确认单、来源引用与事件轨迹。</p>
  </aside>
</template>
