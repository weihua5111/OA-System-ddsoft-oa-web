<script setup lang="ts">
/**
 * 生成计划卡（STUDIO-FE-04）：展示 plan 事件的原型/区块/组件/数据需求/假设/待澄清问题。
 * 计划为非阻塞参考：生成继续自动进行；可修改需求后重新生成。
 * 20261228-chenweihua STUDIO-FE-04
 */
import type { GenerationPlanPayload } from '../../core/ai/generationTypes';

defineProps<{
  plan: GenerationPlanPayload | null;
  busy: boolean;
}>();

defineEmits<{
  (e: 'regenerate'): void;
}>();
</script>

<template>
  <section v-if="plan" class="wb-plan" data-role="plan-card">
    <header class="wb-plan__head">
      <strong>生成计划</strong>
      <span class="wb-plan__tag">{{ plan.archetype || '通用页面' }}</span>
    </header>
    <p class="wb-plan__note">计划为参考信息，生成会自动继续；可修改需求描述后重新生成。</p>
    <div v-if="plan.sections.length" class="wb-plan__group">
      <span class="wb-plan__label">区块</span>
      <ul class="wb-plan__list">
        <li v-for="(item, index) in plan.sections" :key="`s-${index}`">{{ item }}</li>
      </ul>
    </div>
    <div v-if="plan.components.length" class="wb-plan__group">
      <span class="wb-plan__label">组件</span>
      <div class="wb-plan__chips">
        <span v-for="(item, index) in plan.components" :key="`c-${index}`" class="wb-plan__chip">{{ item }}</span>
      </div>
    </div>
    <div v-if="plan.dataNeeds.length" class="wb-plan__group">
      <span class="wb-plan__label">数据需求</span>
      <div class="wb-plan__chips">
        <span v-for="(item, index) in plan.dataNeeds" :key="`d-${index}`" class="wb-plan__chip">{{ item }}</span>
      </div>
    </div>
    <div v-if="plan.assumptions.length" class="wb-plan__group">
      <span class="wb-plan__label">假设</span>
      <ul class="wb-plan__list">
        <li v-for="(item, index) in plan.assumptions" :key="`a-${index}`">{{ item }}</li>
      </ul>
    </div>
    <div v-if="plan.questions.length" class="wb-plan__group is-question">
      <span class="wb-plan__label">待澄清问题</span>
      <ul class="wb-plan__list">
        <li v-for="(item, index) in plan.questions" :key="`q-${index}`">{{ item }}</li>
      </ul>
    </div>
    <div class="wb-plan__actions">
      <button type="button" class="wb-btn" :disabled="busy" @click="$emit('regenerate')">修改需求并重新生成</button>
    </div>
  </section>
</template>

<style scoped>
.wb-plan {
  border: 1px solid var(--studio-border, #e2e8f0);
  border-radius: 8px;
  padding: 10px;
  display: flex;
  flex-direction: column;
  gap: 8px;
  font-size: 12px;
}
.wb-plan__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
.wb-plan__tag {
  border: 1px solid var(--studio-border, #e2e8f0);
  border-radius: 999px;
  padding: 1px 8px;
  color: var(--studio-fg-muted, #64748b);
}
.wb-plan__note {
  margin: 0;
  color: var(--studio-fg-muted, #64748b);
}
.wb-plan__group {
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.wb-plan__label {
  color: var(--studio-fg-muted, #64748b);
}
.wb-plan__list {
  margin: 0;
  padding-left: 16px;
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.wb-plan__chips {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
}
.wb-plan__chip {
  background: var(--studio-muted, #f1f5f9);
  border-radius: 4px;
  padding: 1px 6px;
}
.wb-plan__group.is-question .wb-plan__label {
  color: #b45309;
}
.wb-plan__actions {
  display: flex;
  gap: 8px;
}
.wb-btn {
  border: 1px solid var(--studio-border, #e2e8f0);
  background: var(--studio-surface, #fff);
  color: var(--studio-fg, #0f172a);
  border-radius: 6px;
  padding: 4px 10px;
  font-size: 12px;
  cursor: pointer;
}
.wb-btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}
</style>
