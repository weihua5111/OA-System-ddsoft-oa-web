<script setup lang="ts">
/**
 * 20261007-chenweihua
 * 流程步骤条：节点列表由调用方按 ServiceRuntimeConfig 的 need* 裁剪后传入，本组件只负责渲染。
 * 迁移到 NaiveUI NSteps/NStep，status 映射：done→finish、current→process、pending→wait。
 */
import { computed } from 'vue';
import { NStep, NSteps } from 'naive-ui';

interface StepNode {
  key: string;
  label: string;
  status: 'done' | 'current' | 'pending';
  time?: string;
}

interface Props {
  steps: StepNode[];
}

const props = defineProps<Props>();

const activeIndex = computed(() => {
  const idx = props.steps.findIndex(s => s.status === 'current');
  return idx >= 0 ? idx + 1 : props.steps.length;
});

const STATUS_MAP: Record<StepNode['status'], 'finish' | 'process' | 'wait'> = {
  done: 'finish',
  current: 'process',
  pending: 'wait'
};
const nStatus = (s: StepNode['status']) => STATUS_MAP[s];
</script>

<template>
  <NSteps :current="activeIndex" size="small">
    <!--
      20261007-chenweihua（P4 审计修复）：原写法是 `<template #description>`，但当前
      naive-ui 版本的 NStep 只声明 default/icon/title 三个插槽，描述区取的是
      `this.$slots.default`（见 steps/src/Step.mjs 的 resolveWrappedSlot($slots.default, ...)）。
      也就是说 #description 会被**静默丢弃**——步骤时间从来没渲染出来过，
      同时 vue-tsc 报 TS2339。改用默认插槽，时间才真正显示。
    -->
    <NStep v-for="step in steps" :key="step.key" :title="step.label" :status="nStatus(step.status)">
      <span v-if="step.time" class="rsv-stepbar__time">{{ step.time }}</span>
    </NStep>
  </NSteps>
</template>

<style scoped>
.rsv-stepbar__time {
  font-size: 11px;
  color: var(--text-3);
  font-variant-numeric: tabular-nums;
}
</style>
