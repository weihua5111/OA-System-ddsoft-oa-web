<script setup lang="ts">
/**
 * 商机详情 · 销售阶段步骤条
 *
 * 20261029-chenweihua：原型《商机详情》在页头动作行与页签之间有一条四段步骤条
 * （初步洽谈 → 深入沟通 → 产品报价 → 成交商机），当前阶段高亮、已走过的阶段变浅色。
 * 页头的下拉只能「改」阶段，步骤条负责让人一眼看出商机走到哪一步了 ——
 * 两者缺一，阶段规则（加报价转「产品报价」/ 转订单转「成交商机」）就看不出结果。
 *
 * 20261029-chenweihua：「流失商机」不在步骤条的四段里 —— 原型没画它，
 * 走到流失的商机在步骤条上不点亮任何一段（阶段本身仍显示在页头下拉里）。
 */
import { computed } from 'vue';
import { CRM_OPPORTUNITY_STAGE_LABEL } from '@/types/api/crms';
import type { CrmOpportunityStage } from '@/types/api/crms';

interface Props {
  /** 当前销售阶段 */
  stage?: CrmOpportunityStage | null;
}

const props = defineProps<Props>();

/** 原型步骤条的四段（顺序即流程顺序） */
const STEPS: CrmOpportunityStage[] = ['initial', 'communicate', 'quote', 'won'];

/** 当前阶段落在第几段；-1 表示不在步骤条上（流失商机 / 未设阶段） */
const currentIndex = computed(() => (props.stage ? STEPS.indexOf(props.stage) : -1));

const stepList = computed(() =>
  STEPS.map((code, index) => ({
    code,
    label: CRM_OPPORTUNITY_STAGE_LABEL[code],
    active: currentIndex.value === index,
    passed: currentIndex.value > index
  }))
);
</script>

<template>
  <div class="crm-opp-stage-steps">
    <div
      v-for="(step, index) in stepList"
      :key="step.code"
      class="crm-opp-stage-steps__step"
      :class="{
        'crm-opp-stage-steps__step--active': step.active,
        'crm-opp-stage-steps__step--passed': step.passed
      }"
    >
      <span class="crm-opp-stage-steps__label">{{ step.label }}</span>
      <span v-if="index < stepList.length - 1" class="crm-opp-stage-steps__arrow">›</span>
    </div>
  </div>
</template>

<style scoped>
.crm-opp-stage-steps {
  display: flex;
  align-items: stretch;
  gap: 0;
  margin-bottom: 12px;
  border: 1px solid rgb(var(--n-border-color));
  border-radius: 4px;
  overflow: hidden;
  background: rgb(var(--n-color-embed));
}

.crm-opp-stage-steps__step {
  position: relative;
  display: flex;
  flex: 1;
  align-items: center;
  justify-content: center;
  min-height: 44px;
  padding: 0 12px;
  font-size: 14px;
  color: rgb(var(--n-text-color-3));
}

.crm-opp-stage-steps__step--active {
  font-weight: 600;
  color: #fff;
  background: rgb(var(--n-color-info));
}

/**
 * 20261029-chenweihua：已经走过的阶段保持高亮色 ——
 * 原型《商机详情》的步骤条上，走到「产品报价」时，
 * 「初步洽谈 / 深入沟通 / 产品报价」三段都是同一个高亮色，只有后面的段是灰的。
 */
.crm-opp-stage-steps__step--passed {
  color: #fff;
  background: rgb(var(--n-color-info));
}

.crm-opp-stage-steps__arrow {
  margin-left: auto;
  padding-left: 12px;
  font-size: 18px;
  color: rgb(var(--n-text-color-3));
}
</style>
