<script setup lang="ts">
/**
 * 20261228-chenweihua
 * 预约向导步骤条：序号 + 名称 + 完成/当前/待办态，步骤名经 usePortalText 取。
 */
import { usePortalText } from '@/hooks/reservation';
import RsvIcon from '../components/RsvIcon.vue';

defineProps<{
  steps: string[];
  current: number;
}>();

const { t } = usePortalText();
</script>

<template>
  <ol class="steps" aria-label="预约步骤">
    <li
      v-for="(k, i) in steps"
      :key="k"
      class="step"
      :class="{ 'is-done': i < current, 'is-active': i === current, 'is-todo': i > current }"
    >
      <span class="step__no" aria-hidden="true">
        <RsvIcon v-if="i < current" name="check" :size="13" />
        <template v-else>{{ i + 1 }}</template>
      </span>
      <span class="step__label">{{ t('nav', `step_${k}`) }}</span>
    </li>
  </ol>
</template>

<style scoped>
.steps {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  margin: 0;
  padding: 12px 16px;
  list-style: none;
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: calc(var(--pv-radius) + 4px);
  box-shadow: var(--pv-shadow-sm);
}
.step {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  padding: 4px 12px 4px 6px;
  border-radius: 999px;
  color: var(--pv-muted);
  background: transparent;
  font-size: 12.5px;
}
.step:not(:last-child)::after {
  content: '';
  width: 18px;
  height: 1px;
  margin-left: 8px;
  background: var(--pv-border);
}
.step__no {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 22px;
  height: 22px;
  flex: none;
  border-radius: 50%;
  font-size: 11.5px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  color: var(--pv-muted);
  background: var(--pv-fill);
}
.step.is-active {
  color: var(--pv-primary);
  background: var(--pv-primary-soft);
  font-weight: 600;
}
.step.is-active .step__no {
  color: rgb(255 255 255 / 0.96);
  background: var(--pv-primary);
}
.step.is-done {
  color: var(--pv-success);
}
.step.is-done .step__no {
  color: var(--pv-success);
  background: var(--pv-success-soft);
}
.step.is-todo {
  color: var(--pv-faint);
}
</style>
