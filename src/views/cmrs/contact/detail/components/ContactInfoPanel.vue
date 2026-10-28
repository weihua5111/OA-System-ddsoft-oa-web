<script setup lang="ts">
/**
 * 联系人详情 —— 概况信息页签（基本信息 + 联系人动态）
 *
 * 20261028-chenweihua：原型《联系人详情》的「概况信息」页签是
 * 「基本信息（字段清单）+ 联系人动态（时间线）」两块。
 *
 * <p><b>基本信息</b>：原型列了 14 个字段，联系人表里只有一部分
 * （尊称 / 固定电话 / 传真号码 / QQ 号码 / 所在地区 / 详细地址 六个字段表上没有），
 * 缺的那几个保留字段位并显示「—」，不编造。
 *
 * <p><b>联系人动态</b>：原型的时间线条目都带「来自客户：XXX」，
 * 说明跟进是记在客户名下的 —— 与后端一致（跟进表挂客户 / 线索 / 商机 / 订单，联系人名下没有跟进流水），
 * 所以这里取的是该联系人所属客户的跟进记录。
 */
import { computed, ref } from 'vue';
import { NTimeline, NTimelineItem } from 'naive-ui';
import { CRM_FOLLOW_TYPE_LABEL } from '@/types/api/cmrs';
import { formatCrmDateTime, formatCrmText } from '@/views/cmrs/utils/format';
import { crmLabel } from '@/views/cmrs/utils/dict';
import type { CrmContact, CrmFollowup } from '@/types/api/cmrs';

interface Props {
  /** 联系人 */
  contact: CrmContact | null;
  /** 跟进记录（该联系人所属客户的） */
  followups: CrmFollowup[];
  /** 跟进加载中 */
  loading?: boolean;
}

const props = withDefaults(defineProps<Props>(), { loading: false });
const emit = defineEmits<{
  writeFollowup: [];
  viewFollowup: [row: CrmFollowup];
}>();

/** 「只看跟进」开关：原型上有这个复选框，关掉后时间线只留跟进类动态 */
const onlyFollowup = ref(true);

/** 动态条目：跟进记录 */
const timelineItems = computed(() =>
  props.followups.map(item => ({
    key: item.id,
    time: item.followTime,
    content: item.content,
    type: crmLabel(CRM_FOLLOW_TYPE_LABEL, item.followType),
    creator: item.creatorName ?? '—',
    source: item.bizName ?? '—',
    raw: item
  }))
);
</script>

<template>
  <div class="crm-contact-detail__overview">
    <NCard title="基本信息" size="small">
      <NDescriptions label-placement="left" :column="3" size="small" bordered>
        <NDescriptionsItem label="联系人姓名">{{ formatCrmText(props.contact?.contactName) }}</NDescriptionsItem>
        <NDescriptionsItem label="关联客户">{{ formatCrmText(props.contact?.customerName) }}</NDescriptionsItem>
        <NDescriptionsItem label="尊称">—</NDescriptionsItem>
        <NDescriptionsItem label="角色">{{ formatCrmText(props.contact?.role) }}</NDescriptionsItem>
        <NDescriptionsItem label="部门职务">{{ formatCrmText(props.contact?.position) }}</NDescriptionsItem>
        <NDescriptionsItem label="手机号码">{{ formatCrmText(props.contact?.phone) }}</NDescriptionsItem>
        <NDescriptionsItem label="固定电话">—</NDescriptionsItem>
        <NDescriptionsItem label="传真号码">—</NDescriptionsItem>
        <NDescriptionsItem label="电子邮箱">{{ formatCrmText(props.contact?.email) }}</NDescriptionsItem>
        <NDescriptionsItem label="微信账号">{{ formatCrmText(props.contact?.wechat) }}</NDescriptionsItem>
        <NDescriptionsItem label="QQ号码">—</NDescriptionsItem>
        <NDescriptionsItem label="所在地区">—</NDescriptionsItem>
        <NDescriptionsItem label="详细地址">—</NDescriptionsItem>
        <NDescriptionsItem label="备注信息">{{ formatCrmText(props.contact?.remark) }}</NDescriptionsItem>
      </NDescriptions>
    </NCard>

    <NCard title="联系人动态" size="small">
      <div class="crm-contact-detail__dynamic-head">
        <NButton size="small" type="primary" @click="emit('writeFollowup')">写跟进</NButton>
        <NCheckbox :checked="onlyFollowup" @update:checked="(v: boolean) => (onlyFollowup = v)">只看跟进</NCheckbox>
      </div>

      <NAlert type="info" :bordered="false" size="small" class="crm-contact-detail__dynamic-tip">
        跟进记录记在客户名下（后端跟进表挂的是客户 / 线索 / 商机 / 订单），这里列出的是该联系人所属客户的跟进。
      </NAlert>

      <NSpin v-if="props.loading" class="crm-contact-detail__timeline-loading" />
      <NTimeline v-else-if="timelineItems.length" class="crm-contact-detail__timeline">
        <NTimelineItem
          v-for="item in timelineItems"
          :key="item.key"
          :type="onlyFollowup ? 'default' : 'info'"
          :title="item.time ? formatCrmDateTime(item.time) : '—'"
        >
          <div class="crm-contact-detail__timeline-body">{{ item.content }}</div>
          <div class="crm-contact-detail__timeline-meta">
            <span>{{ item.creator }} 跟进({{ item.type }})</span>
            <span>来自客户：{{ item.source }}</span>
          </div>
          <div class="crm-contact-detail__timeline-actions">
            <NButton text type="primary" size="small" @click="emit('viewFollowup', item.raw)">详情</NButton>
          </div>
        </NTimelineItem>
      </NTimeline>
      <NEmpty v-else description="暂无动态" size="small" />
    </NCard>
  </div>
</template>

<style scoped>
.crm-contact-detail__overview {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.crm-contact-detail__dynamic-head {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 8px;
}

.crm-contact-detail__dynamic-tip {
  margin-bottom: 8px;
}

.crm-contact-detail__timeline-body {
  margin-bottom: 4px;
}

.crm-contact-detail__timeline-meta {
  display: flex;
  gap: 12px;
  font-size: 12px;
  opacity: 0.7;
  flex-wrap: wrap;
}

.crm-contact-detail__timeline-actions {
  margin-top: 4px;
}
</style>
