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
    <NStep v-for="step in steps" :key="step.key" :title="step.label" :status="nStatus(step.status) as any">
      <template v-if="step.time" #description>
        <span class="rsv-stepbar__time">{{ step.time }}</span>
      </template>
    </NStep>
  </NSteps>
</template>

<style scoped>
.rsv-stepbar__time {
  font-size: 11px;
  color: #94a3b8;
  font-variant-numeric: tabular-nums;
}
</style>
