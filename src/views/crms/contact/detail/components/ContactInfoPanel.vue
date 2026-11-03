<script setup lang="ts">
/**
 * 联系人详情 —— 概况信息页签（基本信息 + 联系人动态）
 *
 * 20261028-chenweihua：原型《联系人详情》的「概况信息」页签是
 * 「基本信息（字段清单）+ 联系人动态（时间线）」两块。
 *
 * <p><b>基本信息</b>：原型列了 14 个字段，此前联系人表里只有一部分
 * （尊称 / 固定电话 / 传真号码 / QQ号码 / 所在地区 / 详细地址 六个字段表上没有），
 * 缺的那几个保留字段位并显示「—」，不编造。
 *
 * <p><b>联系人动态</b>：原型的时间线条目都带「来自客户：XXX」，
 * 说明跟进是记在客户名下的 —— 与后端一致（跟进表挂客户 / 线索 / 商机 / 订单，联系人名下没有跟进流水），
 * 所以这里取的是该联系人所属客户的跟进记录。
 *
 * <p>20261102-chenweihua（BP-12）：
 * - 那六个字段已由迁移 V20261102_01 补上，这里接真实值；
 * - 跟进可以直接挂在联系人名下（bizType='contact'），
 *   「联系人动态」只显示与**这个联系人**相关的跟进；
 * - 动态里额外合并「资料变更」条目（后端 `GET /crm/contact/{id}/op-log`）——
 *   原型上的「只看跟进」复选框本来就是用来在这两类条目之间切换的。
 *   跟进本身也会落一条 changeType='followup' 的流水，那类条目**要过滤掉**，
 *   否则同一次跟进会在时间线上出现两遍。
 */
import { computed, ref } from 'vue';
import { NTimeline, NTimelineItem } from 'naive-ui';
import {
  CRM_CHANGE_TYPE_LABEL,
  CRM_CONTACT_FIELD_LABEL,
  CRM_CONTACT_HONORIFIC_LABEL,
  CRM_FOLLOW_TYPE_LABEL
} from '@/types/api/crms';
import { CRM_CONTACT_ROLE_LABEL } from '@/views/crms/contact/components/contactColumns';
import { formatCrmDateTime, formatCrmText } from '@/views/crms/utils/format';
import { crmLabel } from '@/views/crms/utils/dict';
import type { CrmBizChangeLog, CrmContact, CrmFollowup } from '@/types/api/crms';

interface Props {
  /** 联系人 */
  contact: CrmContact | null;
  /** 跟进记录（这个联系人名下的） */
  followups: CrmFollowup[];
  /** 资料变更流水（BP-12） */
  opLogs?: CrmBizChangeLog[];
  /** 跟进加载中 */
  loading?: boolean;
  /** 流水加载中 */
  opLogLoading?: boolean;
}

const props = withDefaults(defineProps<Props>(), { loading: false, opLogLoading: false, opLogs: () => [] });

const emit = defineEmits<{
  writeFollowup: [];
  viewFollowup: [row: CrmFollowup];
}>();

/** 「只看跟进」开关：原型上有这个复选框，关掉后时间线只留跟进类动态 */
const onlyFollowup = ref(true);

/** 时间线条目 */
interface TimelineItem {
  key: string;
  time: string;
  content: string;
  type: string;
  creator: string;
  source: string;
  /** 跟进条目才有「详情」按钮；资料变更条目没有弹窗 */
  followup: CrmFollowup | null;
}

/**
 * 字段值转文案。
 *
 * 20261102-chenweihua：尊称与角色存的是 code，直接显示 code 用户看不懂。
 */
function fieldValue(field: string, value: string | null | undefined): string {
  if (value === null || value === undefined || value === '') return '（空）';
  if (field === 'gender') return CRM_CONTACT_HONORIFIC_LABEL[value] ?? value;
  if (field === 'role') return CRM_CONTACT_ROLE_LABEL[value] ?? value;
  return value;
}

/**
 * 资料变更条目文案。
 *
 * @param item 流水
 */
function changeContent(item: CrmBizChangeLog): string {
  if (item.changeType === 'create') return `新建联系人「${item.bizName ?? ''}」`;
  const field = item.changeField ?? '';
  if (!field) return formatCrmText(item.newValue);
  const label = CRM_CONTACT_FIELD_LABEL[field] ?? field;
  return `${label}：${fieldValue(field, item.oldValue)} → ${fieldValue(field, item.newValue)}`;
}

/**
 * 时间倒序比较。
 *
 * 20261102-chenweihua：内联写嵌套三元会被 eslint 的 no-nested-ternary 拦下，
 * 抽成函数后一眼能看懂「新的在前」。
 */
function compareTimeDesc(a: string, b: string): number {
  if (a === b) return 0;
  return a < b ? 1 : -1;
}

/** 动态条目：跟进 + 资料变更，按时间倒序 */
const timelineItems = computed<TimelineItem[]>(() => {
  const followupItems = props.followups.map(item => ({
    key: `followup-${item.id}`,
    time: item.followTime ?? '',
    content: item.content,
    type: crmLabel(CRM_FOLLOW_TYPE_LABEL, item.followType),
    creator: item.creatorName ?? '—',
    source: item.bizName ?? '—',
    followup: item
  }));
  // 跟进本身也会落一条 changeType='followup' 的流水，过滤掉，否则同一次跟进显示两遍
  const changeItems = props.opLogs
    .filter(item => item.changeType !== 'followup')
    .map(item => ({
      key: `log-${item.id}`,
      time: item.createTime ?? '',
      content: changeContent(item),
      type: crmLabel(CRM_CHANGE_TYPE_LABEL, item.changeType),
      creator: item.operatorName ?? '—',
      source: '资料变更',
      followup: null
    }));
  const all = [...followupItems, ...changeItems];
  return all.sort((a, b) => compareTimeDesc(a.time, b.time));
});

/** 「只看跟进」打开时只留跟进类条目 */
const visibleItems = computed(() => (onlyFollowup.value ? timelineItems.value.filter(item => item.followup) : timelineItems.value));

/** 尊称文案（落在 gender 列上） */
const honorificText = computed(() => {
  const gender = props.contact?.gender;
  if (!gender) return '—';
  return CRM_CONTACT_HONORIFIC_LABEL[gender] ?? gender;
});

/** 角色文案 */
const roleText = computed(() => {
  const role = props.contact?.role;
  if (!role) return '—';
  return CRM_CONTACT_ROLE_LABEL[role] ?? role;
});
</script>

<template>
  <div class="crm-contact-detail__overview">
    <NCard title="基本信息" size="small">
      <NDescriptions label-placement="left" :column="3" size="small" bordered>
        <NDescriptionsItem label="联系人姓名">{{ formatCrmText(props.contact?.contactName) }}</NDescriptionsItem>
        <NDescriptionsItem label="关联客户">{{ formatCrmText(props.contact?.customerName) }}</NDescriptionsItem>
        <NDescriptionsItem label="尊称">{{ honorificText }}</NDescriptionsItem>
        <NDescriptionsItem label="角色">{{ roleText }}</NDescriptionsItem>
        <NDescriptionsItem label="部门职务">{{ formatCrmText(props.contact?.position) }}</NDescriptionsItem>
        <NDescriptionsItem label="手机号码">{{ formatCrmText(props.contact?.phone) }}</NDescriptionsItem>
        <NDescriptionsItem label="固定电话">{{ formatCrmText(props.contact?.tel) }}</NDescriptionsItem>
        <NDescriptionsItem label="传真号码">{{ formatCrmText(props.contact?.fax) }}</NDescriptionsItem>
        <NDescriptionsItem label="电子邮箱">{{ formatCrmText(props.contact?.email) }}</NDescriptionsItem>
        <NDescriptionsItem label="微信账号">{{ formatCrmText(props.contact?.wechat) }}</NDescriptionsItem>
        <NDescriptionsItem label="QQ号码">{{ formatCrmText(props.contact?.qq) }}</NDescriptionsItem>
        <NDescriptionsItem label="所在地区">{{ formatCrmText(props.contact?.region) }}</NDescriptionsItem>
        <NDescriptionsItem label="详细地址">{{ formatCrmText(props.contact?.address) }}</NDescriptionsItem>
        <NDescriptionsItem label="备注信息">{{ formatCrmText(props.contact?.remark) }}</NDescriptionsItem>
      </NDescriptions>
    </NCard>

    <NCard title="联系人动态" size="small">
      <div class="crm-contact-detail__dynamic-head">
        <NButton size="small" type="primary" @click="emit('writeFollowup')">写跟进</NButton>
        <NCheckbox :checked="onlyFollowup" @update:checked="(v: boolean) => (onlyFollowup = v)">只看跟进</NCheckbox>
      </div>

      <NAlert type="info" :bordered="false" size="small" class="crm-contact-detail__dynamic-tip">
        跟进记录记在这个联系人名下；资料变更（改了什么字段、由谁改的）来自操作日志流水。
      </NAlert>

      <NSpin v-if="props.loading || props.opLogLoading" class="crm-contact-detail__timeline-loading" />
      <NTimeline v-else-if="visibleItems.length" class="crm-contact-detail__timeline">
        <NTimelineItem
          v-for="item in visibleItems"
          :key="item.key"
          :type="onlyFollowup ? 'default' : 'info'"
          :title="item.time ? formatCrmDateTime(item.time) : '—'"
        >
          <div class="crm-contact-detail__timeline-body">{{ item.content }}</div>
          <div class="crm-contact-detail__timeline-meta">
            <span>{{ item.creator }} {{ item.type }}</span>
            <span v-if="item.followup">来自客户：{{ item.source }}</span>
            <span v-else>来自资料变更</span>
          </div>
          <div v-if="item.followup" class="crm-contact-detail__timeline-actions">
            <NButton text type="primary" size="small" @click="emit('viewFollowup', item.followup)">详情</NButton>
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
