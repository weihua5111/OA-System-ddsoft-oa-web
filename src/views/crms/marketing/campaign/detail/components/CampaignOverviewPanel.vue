<script setup lang="ts">
/**
 * 活动详情 · 概况信息面板
 *
 * 20261030-chenweihua：字段与顺序照原型《活动详情》的概况信息区：
 * 开始/结束时间、预计成本、预计收入、活动类型、活动地址、负责人员、参与人员、创建时间、最后更新；
 * 下方是活动描述（对应库表 content 列）。原型没有「状态」「目标人数」这两项，
 * 状态已在页头标签展示，目标人数属列表口径，不在这块重复。
 */
import { computed } from 'vue';
import type { CrmCampaign } from '@/types/api/crms';
import { formatCrmDateTime, formatCrmMoney, formatCrmText } from '@/views/crms/utils/format';

interface Props {
  campaign: CrmCampaign | null;
}

const props = defineProps<Props>();

/** 概况字段：值一律走格式化工具，「—」表示后端没有这一列或用户没填 */
const rows = computed<{ label: string; value: string }[]>(() => {
  const target = props.campaign;
  if (!target) return [];
  return [
    { label: '开始时间：', value: formatCrmDateTime(target.startTime) },
    { label: '结束时间：', value: formatCrmDateTime(target.endTime) },
    { label: '预计成本：', value: formatCrmMoney(target.budget) },
    { label: '预计收入：', value: formatCrmMoney(target.expectedIncome) },
    { label: '活动类型：', value: formatCrmText(target.campaignType) },
    { label: '活动地址：', value: formatCrmText(target.address) },
    { label: '负责人员：', value: formatCrmText(target.ownerName) },
    { label: '参与人员：', value: formatCrmText(target.participants) },
    { label: '创建时间：', value: formatCrmDateTime(target.createTime) },
    { label: '最后更新：', value: formatCrmDateTime(target.updateTime) }
  ];
});

const content = computed(() => formatCrmText(props.campaign?.content));
</script>

<template>
  <div class="campaign-overview">
    <dl class="campaign-overview__grid">
      <div v-for="row in rows" :key="row.label" class="campaign-overview__item">
        <dt class="campaign-overview__label">{{ row.label }}</dt>
        <dd class="campaign-overview__value">{{ row.value }}</dd>
      </div>
    </dl>
    <section class="campaign-overview__section">
      <h4 class="campaign-overview__section-title">活动描述</h4>
      <p class="campaign-overview__text">{{ content }}</p>
    </section>
  </div>
</template>

<style scoped>
.campaign-overview__grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
  gap: 10px 24px;
  margin: 0;
}

.campaign-overview__item {
  display: flex;
  gap: 8px;
  align-items: baseline;
  font-size: 13px;
  line-height: 1.6;
}

.campaign-overview__label {
  flex: 0 0 84px;
  opacity: 0.6;
}

.campaign-overview__value {
  margin: 0;
  font-variant-numeric: tabular-nums;
  word-break: break-all;
}

.campaign-overview__section {
  margin-top: 20px;
  padding-top: 16px;
  border-top: 1px solid var(--color-border-1, rgb(239 239 245));
}

.campaign-overview__section-title {
  margin: 0 0 8px;
  font-size: 13px;
  font-weight: 600;
}

.campaign-overview__text {
  margin: 0;
  font-size: 13px;
  line-height: 1.8;
  white-space: pre-wrap;
  opacity: 0.85;
}
</style>
