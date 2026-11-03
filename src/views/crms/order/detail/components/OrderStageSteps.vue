<script setup lang="ts">
/**
 * 订单详情 · 审批流程步骤条
 *
 * 20261029-chenweihua：原型在页头与基本信息之间有一条四段步骤条
 * （提交审批 → 1级审批 → 2级审批 → 审批完成），走过的段落是高亮色、当前段也是高亮色、后面的是灰的。
 * 这里只做**只读展示**：审批流转本身属于审批域，本轮不接多级审批轨迹，
 * 步骤条按状态变体定位到某一段。
 */
import { computed } from 'vue';
import { ORDER_STAGE_STEPS, ORDER_VARIANT_META } from '../detailVariants';
import type { OrderDetailVariant } from '../detailTypes';

interface Props {
  /** 状态变体 */
  variant: OrderDetailVariant;
}

const props = defineProps<Props>();

/** 每一段的文案与状态 */
const stepList = computed(() => {
  const states = ORDER_VARIANT_META[props.variant].stepStates;
  return ORDER_STAGE_STEPS.map((label, index) => ({
    label,
    state: states[index] ?? 'todo'
  }));
});
</script>

<template>
  <div class="crm-order-stage-steps">
    <div
      v-for="(step, index) in stepList"
      :key="step.label"
      class="crm-order-stage-steps__step"
      :class="`crm-order-stage-steps__step--${step.state}`"
    >
      <span class="crm-order-stage-steps__label">{{ step.label }}</span>
      <span v-if="index < stepList.length - 1" class="crm-order-stage-steps__arrow">›</span>
    </div>
  </div>
</template>

<style scoped>
.crm-order-stage-steps {
  display: flex;
  align-items: stretch;
  gap: 0;
  margin-bottom: 12px;
  border: 1px solid rgb(var(--n-border-color));
  border-radius: 4px;
  overflow: hidden;
  background: rgb(var(--n-color-embed));
}

.crm-order-stage-steps__step {
  display: flex;
  flex: 1;
  align-items: center;
  justify-content: center;
  min-height: 44px;
  padding: 0 12px;
  font-size: 14px;
  color: rgb(var(--n-text-color-3));
}

/**
 * 20261029-chenweihua：已经走过的阶段保持高亮色 ——
 * 原型《订单详情_待审批_》的步骤条上，「提交审批 / 1级审批」两段都是同一个高亮色，
 * 只有后面的「2级审批 / 审批完成」是灰的。
 */
.crm-order-stage-steps__step--done,
.crm-order-stage-steps__step--active {
  font-weight: 600;
  color: #fff;
  background: rgb(var(--n-color-info));
}

.crm-order-stage-steps__arrow {
  margin-left: auto;
  padding-left: 12px;
  font-size: 18px;
  color: rgb(var(--n-text-color-3));
}
</style>
