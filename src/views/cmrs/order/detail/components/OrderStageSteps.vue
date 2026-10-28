<script setup lang="ts">
/**
 * 订单详情 · 审批流程步骤条
 *
 * 20261029-chenweihua：原型《订单详情_*》在页头卡面与页签之间有一条四段步骤条
 * （提交审批 → 1级审批 → 2级审批 → 审批完成），当前走到的那一段高亮。
 * 这里只做**只读展示**：审批流转本身属于审批域，本轮不接多级审批轨迹，
 * 步骤条按订单状态定位到某一段，走过的段落标灰。
 */
import { computed } from 'vue';

interface Props {
  /** 订单状态 */
  orderStatus?: string | null;
}

const props = defineProps<Props>();

/** 原型步骤条的四段 */
const STEPS = ['提交审批', '1级审批', '2级审批', '审批完成'];

/**
 * 当前走到第几段。
 *
 * 20261029-chenweihua：-1 表示还没提交（未提交态四段全灰，与原型一致）。
 */
const currentIndex = computed(() => {
  switch (props.orderStatus) {
    case 'approving':
      return 1;
    case 'approved':
      return 3;
    case 'revoked':
    case 'rejected':
    case 'returned':
      return 0;
    default:
      return -1;
  }
});

const stepList = computed(() =>
  STEPS.map((label, index) => ({
    label,
    active: currentIndex.value === index,
    passed: currentIndex.value > index
  }))
);
</script>

<template>
  <div class="crm-order-stage-steps">
    <div
      v-for="(step, index) in stepList"
      :key="step.label"
      class="crm-order-stage-steps__step"
      :class="{
        'crm-order-stage-steps__step--active': step.active,
        'crm-order-stage-steps__step--passed': step.passed
      }"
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

.crm-order-stage-steps__step--active {
  font-weight: 600;
  color: #fff;
  background: rgb(var(--n-color-info));
}

.crm-order-stage-steps__step--passed {
  color: rgb(var(--n-text-color-1));
}

.crm-order-stage-steps__arrow {
  margin-left: auto;
  padding-left: 12px;
  font-size: 18px;
  color: rgb(var(--n-text-color-3));
}
</style>
