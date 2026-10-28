<script setup lang="ts">
/**
 * 线索详情 —— 概况信息页签（基本信息 + 线索动态）
 *
 * 20261028-chenweihua：原型《线索详情》的「概况信息」页签是
 * 「基本信息（字段清单）+ 线索动态（时间线）」两块。
 *
 * <p><b>基本信息</b>：原型列了 13 个字段，线索表里只有一部分
 * （尊称 / 角色 / 部门职务 / 固定电话 / 传真号码 / 微信账号 / QQ 号码 七个字段表上没有），
 * 缺的那几个保留字段位并显示「—」，不编造。
 *
 * <p><b>线索动态</b>：原型的时间线混着跟进记录与资料变更
 * （例如「线索归属由 陈小鹏 变为 赵小刚」）。归属变更没有流水表，
 * 后端线索补齐变更流水后会补上（进度总表 BP-10），这里先出跟进记录。
 */
import { computed } from 'vue';
import { NTimeline, NTimelineItem } from 'naive-ui';
import { CRM_CUSTOMER_SOURCE_LABEL, CRM_FOLLOW_TYPE_LABEL, CRM_LEAD_STATUS_LABEL } from '@/types/api/cmrs';
import { formatCrmDateTime, formatCrmText } from '@/views/cmrs/utils/format';
import { crmLabel } from '@/views/cmrs/utils/dict';
import type { CrmFollowup, CrmLead } from '@/types/api/cmrs';

interface Props {
  /** 线索 */
  lead: CrmLead | null;
  /** 跟进记录 */
  followups: CrmFollowup[];
  /** 跟进加载中 */
  loading?: boolean;
}

const props = withDefaults(defineProps<Props>(), { loading: false });

const emit = defineEmits<{
  writeFollowup: [];
}>();

/** 意向星级文案（原型用星星表示） */
const levelText = computed(() => {
  const level = props.lead?.level ?? 0;
  if (!level) return '—';
  return `${'★'.repeat(level)}${'☆'.repeat(Math.max(0, 5 - level))}`;
});

/** 动态条目 */
const timelineItems = computed(() =>
  props.followups.map(item => ({
    key: item.id,
    time: item.followTime,
    content: item.content,
    type: crmLabel(CRM_FOLLOW_TYPE_LABEL, item.followType),
    creator: item.creatorName ?? '—'
  }))
);
</script>

<template>
  <div class="crm-lead-detail__overview">
    <NCard title="基本信息" size="small">
      <NDescriptions label-placement="left" :column="3" size="small" bordered>
        <NDescriptionsItem label="客户名称">
          {{ formatCrmText(props.lead?.customerName || props.lead?.leadName) }}
        </NDescriptionsItem>
        <NDescriptionsItem label="尊称">—</NDescriptionsItem>
        <NDescriptionsItem label="角色">—</NDescriptionsItem>
        <NDescriptionsItem label="部门职务">—</NDescriptionsItem>
        <NDescriptionsItem label="手机号码">{{ formatCrmText(props.lead?.contactPhone) }}</NDescriptionsItem>
        <NDescriptionsItem label="固定电话">—</NDescriptionsItem>
        <NDescriptionsItem label="传真号码">—</NDescriptionsItem>
        <NDescriptionsItem label="电子邮箱">{{ formatCrmText(props.lead?.contactEmail) }}</NDescriptionsItem>
        <NDescriptionsItem label="微信账号">—</NDescriptionsItem>
        <NDescriptionsItem label="QQ号码">—</NDescriptionsItem>
        <NDescriptionsItem label="线索来源">
          {{ props.lead?.source ? crmLabel(CRM_CUSTOMER_SOURCE_LABEL, props.lead.source) : '—' }}
        </NDescriptionsItem>
        <NDescriptionsItem label="线索状态">
          {{ props.lead?.status ? crmLabel(CRM_LEAD_STATUS_LABEL, props.lead.status) : '—' }}
        </NDescriptionsItem>
        <NDescriptionsItem label="初步意向">{{ levelText }}</NDescriptionsItem>
      </NDescriptions>
    </NCard>

    <NCard title="线索动态" size="small">
      <div class="crm-lead-detail__dynamic-head">
        <NButton size="small" type="primary" @click="emit('writeFollowup')">写跟进</NButton>
        <NCheckbox checked disabled>只看跟进</NCheckbox>
      </div>

      <NSpin v-if="props.loading" class="crm-lead-detail__timeline-loading" />
      <NTimeline v-else-if="timelineItems.length" class="crm-lead-detail__timeline">
        <NTimelineItem
          v-for="item in timelineItems"
          :key="item.key"
          :title="item.time ? formatCrmDateTime(item.time) : '—'"
        >
          <div class="crm-lead-detail__timeline-body">{{ item.content }}</div>
          <div class="crm-lead-detail__timeline-meta">{{ item.creator }} 跟进({{ item.type }})</div>
        </NTimelineItem>
      </NTimeline>
      <NEmpty v-else description="暂无动态" size="small" />
    </NCard>
  </div>
</template>

<style scoped>
.crm-lead-detail__overview {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.crm-lead-detail__dynamic-head {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 8px;
}

.crm-lead-detail__timeline-body {
  margin-bottom: 4px;
}

.crm-lead-detail__timeline-meta {
  font-size: 12px;
  opacity: 0.7;
}
</style>
