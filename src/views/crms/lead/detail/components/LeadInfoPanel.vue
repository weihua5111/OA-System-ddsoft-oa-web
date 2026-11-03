<script setup lang="ts">
/**
 * 线索详情 —— 概况信息页签（基本信息 + 线索动态）
 *
 * 20261028-chenweihua：原型《线索详情》的「概况信息」页签是
 * 「基本信息（字段清单）+ 线索动态（时间线）」两块。
 *
 * <p><b>基本信息</b>：原型列了 13 个字段，此前线索表里只有一部分
 * （尊称 / 角色 / 部门职务 / 固定电话 / 传真号码 / 微信账号 / QQ号码 七个字段表上没有），
 * 缺的那几个保留字段位并显示「—」，不编造。
 *
 * <p>20261102-chenweihua（BP-12）：那七个字段已由迁移 V20261102_01 补上，
 * 这里接真实值 —— 值确实为空时仍然显示「—」，**不拿默认值充数**。
 *
 * <p><b>线索动态</b>：原型的时间线混着跟进记录与资料变更
 * （例如「线索归属由 陈小鹏 变为 赵小刚」）。归属变更没有流水表，
 * 后端线索补齐变更流水后会补上（进度总表 BP-12），这里先出跟进记录。
 */
import { computed } from 'vue';
import { NTimeline, NTimelineItem } from 'naive-ui';
import {
  CRM_CUSTOMER_SOURCE_LABEL,
  CRM_FOLLOW_TYPE_LABEL,
  CRM_HONORIFIC_LABEL,
  CRM_LEAD_ROLE_LABEL,
  CRM_LEAD_STATUS_LABEL
} from '@/types/api/crms';
import { formatCrmDateTime, formatCrmText } from '@/views/crms/utils/format';
import { crmLabel } from '@/views/crms/utils/dict';
import type { CrmFollowup, CrmLead } from '@/types/api/crms';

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

/** 尊称文案（BP-12：线索表已有 honorific 列） */
const honorificText = computed(() =>
  props.lead?.honorific ? crmLabel(CRM_HONORIFIC_LABEL, props.lead.honorific) : '—'
);

/** 角色文案（BP-12：线索表已有 role 列） */
const roleText = computed(() => (props.lead?.role ? crmLabel(CRM_LEAD_ROLE_LABEL, props.lead.role) : '—'));
</script>

<template>
  <div class="crm-lead-detail__overview">
    <NCard title="基本信息" size="small">
      <NDescriptions label-placement="left" :column="3" size="small" bordered>
        <NDescriptionsItem label="客户名称">
          {{ formatCrmText(props.lead?.customerName || props.lead?.leadName) }}
        </NDescriptionsItem>
        <NDescriptionsItem label="尊称">{{ honorificText }}</NDescriptionsItem>
        <NDescriptionsItem label="角色">{{ roleText }}</NDescriptionsItem>
        <NDescriptionsItem label="部门职务">{{ formatCrmText(props.lead?.position) }}</NDescriptionsItem>
        <NDescriptionsItem label="手机号码">{{ formatCrmText(props.lead?.contactPhone) }}</NDescriptionsItem>
        <NDescriptionsItem label="固定电话">{{ formatCrmText(props.lead?.tel) }}</NDescriptionsItem>
        <NDescriptionsItem label="传真号码">{{ formatCrmText(props.lead?.fax) }}</NDescriptionsItem>
        <NDescriptionsItem label="电子邮箱">{{ formatCrmText(props.lead?.contactEmail) }}</NDescriptionsItem>
        <NDescriptionsItem label="微信账号">{{ formatCrmText(props.lead?.wechat) }}</NDescriptionsItem>
        <NDescriptionsItem label="QQ号码">{{ formatCrmText(props.lead?.qq) }}</NDescriptionsItem>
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
          <div class="crm-lead-detail__timeline-source">来自线索：{{ props.lead?.leadName ?? '—' }}</div>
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
