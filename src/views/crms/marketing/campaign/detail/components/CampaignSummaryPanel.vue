<script setup lang="ts">
/**
 * 活动详情 · 总结信息面板
 *
 * 20261030-chenweihua：原型这一块是活动结束后的复盘结论 ——
 * 总结人员 / 总结时间 / 实际成本 / 实际收入 / 实际成本率 / 实际回报率 / 总结描述。
 *
 * <p>两个比率的算法：实际成本率 = 实际成本 ÷ 预计成本，实际回报率 = 实际收入 ÷ 实际成本。
 * 分母缺失（预算没填、成本为 0）时显示「—」而不是 0% ——
 * 0% 会被读成「成本控制得极好 / 一分钱没赚」，实际是这项数据压根没有依据。
 *
 * <p>未总结时（summaryTime 为空）整块显示空态并给出「总结活动」入口，
 * 但按钮是否可用仍由权限决定；能否总结成功由后端按「是否负责人」判定。
 */
import { computed } from 'vue';
import type { CrmCampaign } from '@/types/api/crms';
import { formatCrmDateTime, formatCrmMoney, formatCrmPercent } from '@/views/crms/utils/format';
import { calcRatio } from '../campaignDetail';

interface Props {
  campaign: CrmCampaign | null;
  /** 是否有编辑权限（按钮显隐；真正拦截在后端） */
  editable: boolean;
}

const props = defineProps<Props>();

const emit = defineEmits<{
  summarize: [];
}>();

const summarized = computed(() => Boolean(props.campaign?.summaryTime));

/** 实际成本率：实际成本 / 预计成本 */
const costRate = computed(() => calcRatio(props.campaign?.actualCost, props.campaign?.budget));

/** 实际回报率：实际收入 / 实际成本 */
const roiRate = computed(() => calcRatio(props.campaign?.actualIncome, props.campaign?.actualCost));

const rows = computed<{ label: string; value: string }[]>(() => {
  const target = props.campaign;
  if (!target) return [];
  return [
    { label: '总结人员：', value: target.summaryByName || '—' },
    { label: '总结时间：', value: formatCrmDateTime(target.summaryTime) },
    { label: '实际成本：', value: formatCrmMoney(target.actualCost) },
    { label: '实际收入：', value: formatCrmMoney(target.actualIncome) },
    { label: '实际成本率：', value: formatCrmPercent(costRate.value) },
    { label: '实际回报率：', value: formatCrmPercent(roiRate.value) }
  ];
});

const summaryText = computed(() => props.campaign?.summary?.trim() || '—');
</script>

<template>
  <div class="campaign-summary">
    <div v-if="!summarized" class="campaign-summary__empty">
      <NEmpty size="small" description="本活动尚未总结">
        <template #extra>
          <NButton v-if="editable" size="small" type="primary" @click="emit('summarize')">总结活动</NButton>
        </template>
      </NEmpty>
      <p class="campaign-summary__hint">
        总结需要填写实际成本与实际收入，只有活动负责人可以提交；已作废的活动不支持总结。
      </p>
    </div>
    <template v-else>
      <div class="campaign-summary__head">
        <span class="campaign-summary__head-text">
          已由 {{ campaign?.summaryByName || '—' }} 于 {{ formatCrmDateTime(campaign?.summaryTime) }} 完成总结
        </span>
        <NButton v-if="editable" size="small" secondary @click="emit('summarize')">修改总结</NButton>
      </div>
      <dl class="campaign-summary__grid">
        <div v-for="row in rows" :key="row.label" class="campaign-summary__item">
          <dt class="campaign-summary__label">{{ row.label }}</dt>
          <dd class="campaign-summary__value">{{ row.value }}</dd>
        </div>
      </dl>
      <section class="campaign-summary__section">
        <h4 class="campaign-summary__section-title">总结描述</h4>
        <p class="campaign-summary__text">{{ summaryText }}</p>
      </section>
    </template>
  </div>
</template>

<style scoped>
.campaign-summary__empty {
  padding: 8px 0 4px;
}

.campaign-summary__hint {
  margin: 8px 0 0;
  font-size: 12px;
  text-align: center;
  opacity: 0.6;
}

.campaign-summary__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 12px;
}

.campaign-summary__head-text {
  font-size: 13px;
  opacity: 0.75;
}

.campaign-summary__grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
  gap: 10px 24px;
  margin: 0;
}

.campaign-summary__item {
  display: flex;
  gap: 8px;
  align-items: baseline;
  font-size: 13px;
  line-height: 1.6;
}

.campaign-summary__label {
  flex: 0 0 84px;
  opacity: 0.6;
}

.campaign-summary__value {
  margin: 0;
  font-variant-numeric: tabular-nums;
}

.campaign-summary__section {
  margin-top: 20px;
  padding-top: 16px;
  border-top: 1px solid var(--color-border-1, rgb(239 239 245));
}

.campaign-summary__section-title {
  margin: 0 0 8px;
  font-size: 13px;
  font-weight: 600;
}

.campaign-summary__text {
  margin: 0;
  font-size: 13px;
  line-height: 1.8;
  white-space: pre-wrap;
  opacity: 0.85;
}
</style>
