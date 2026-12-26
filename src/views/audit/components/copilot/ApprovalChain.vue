<script setup lang="ts">
// 20261225-chenweihua：AI 写操作闭环链路条：建议生成 → 待审批 → 已批准 → 已执行；驳回在审批节点标红。
import { computed } from 'vue';
import type { ApprovalStatus } from '../../demo/ext/copilot-global';

const props = defineProps<{ status: ApprovalStatus; size?: 'small' | 'normal' }>();

type StepState = 'done' | 'active' | 'wait' | 'error';
const steps = computed<Array<{ label: string; state: StepState }>>(() => {
  const s = props.status;
  if (s === 'PENDING_APPROVAL') {
    return [
      { label: '建议生成', state: 'done' },
      { label: '待审批', state: 'active' },
      { label: '已批准', state: 'wait' },
      { label: '已执行', state: 'wait' }
    ];
  }
  if (s === 'APPROVED') {
    return [
      { label: '建议生成', state: 'done' },
      { label: '审批通过', state: 'done' },
      { label: '待执行', state: 'active' },
      { label: '已执行', state: 'wait' }
    ];
  }
  if (s === 'EXECUTED') {
    return [
      { label: '建议生成', state: 'done' },
      { label: '审批通过', state: 'done' },
      { label: '已批准', state: 'done' },
      { label: '已执行', state: 'done' }
    ];
  }
  return [
    { label: '建议生成', state: 'done' },
    { label: '已驳回', state: 'error' },
    { label: '已批准', state: 'wait' },
    { label: '已执行', state: 'wait' }
  ];
});
</script>

<template>
  <div class="chain" :class="size === 'small' ? 'is-small' : ''">
    <template v-for="(step, i) in steps" :key="step.label">
      <div class="chain-step" :class="`is-${step.state}`">
        <span class="chain-dot">
          <svg
            v-if="step.state === 'done'"
            viewBox="0 0 24 24"
            width="10"
            height="10"
            fill="none"
            stroke="currentColor"
            stroke-width="3.2"
            stroke-linecap="round"
            stroke-linejoin="round"
          >
            <path d="M5 12l5 5L20 7" />
          </svg>
          <span v-else-if="step.state === 'error'" class="chain-x">×</span>
          <span v-else class="chain-num">{{ i + 1 }}</span>
        </span>
        <span class="chain-label">{{ step.label }}</span>
      </div>
      <span v-if="i < steps.length - 1" class="chain-line" :class="{ 'is-done': step.state === 'done' }" />
    </template>
  </div>
</template>

<style scoped>
.chain {
  display: flex;
  align-items: center;
  gap: 4px;
  min-width: 0;
}
.chain-step {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  flex: 0 0 auto;
}
.chain-dot {
  display: inline-grid;
  place-items: center;
  width: 16px;
  height: 16px;
  border-radius: 50%;
  border: 1px solid var(--pv-border);
  background: var(--pv-fill);
  color: var(--pv-muted);
  font-size: 11px;
  line-height: 1;
}
.chain-label {
  font-size: 11px;
  color: var(--pv-muted);
  white-space: nowrap;
}
.chain-step.is-done .chain-dot {
  border-color: var(--pv-success);
  background: var(--pv-success);
  color: #fff;
}
.chain-step.is-done .chain-label {
  color: var(--pv-text-2);
}
.chain-step.is-active .chain-dot {
  border-color: var(--pv-warning);
  background: rgb(var(--warning-color) / 0.14);
  color: var(--pv-warning);
}
.chain-step.is-active .chain-label {
  color: var(--pv-warning);
  font-weight: 600;
}
.chain-step.is-error .chain-dot {
  border-color: var(--pv-error);
  background: rgb(var(--error-color) / 0.14);
  color: var(--pv-error);
}
.chain-step.is-error .chain-label {
  color: var(--pv-error);
  font-weight: 600;
}
.chain-x {
  font-size: 12px;
  font-weight: 700;
  line-height: 1;
}
.chain-line {
  flex: 1 1 8px;
  min-width: 8px;
  height: 1px;
  background: var(--pv-border);
}
.chain-line.is-done {
  background: var(--pv-success);
}
.is-small .chain-label {
  font-size: 11px;
}
</style>
