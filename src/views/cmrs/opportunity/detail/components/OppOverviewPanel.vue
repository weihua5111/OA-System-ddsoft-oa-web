<script setup lang="ts">
/**
 * 商机详情 · 概况信息（基本信息 / 系统信息 / 联系人动态）
 *
 * 20261029-chenweihua：原型的「概况信息」页签不是一块描述表，而是三段 ——
 * 「基本信息」「系统信息」两张两列表 + 一段「联系人动态」时间轴。
 * 早先的实现是一块三列描述表，字段名与原型也对不上（赢率 / 预计成交日期…），
 * 这里按原型逐项对齐：标签用原型原文，缺列的保留列位显示「—」。
 *
 * 20261029-chenweihua：联系人动态的条目只有「跟进」与「资料」两类有数据源 ——
 * 跟进来自跟进记录，资料来自商机/联系人自身的创建动作；
 * 「资料变更」这类需要变更流水表的条目后端没有，这里不造。
 */
import { computed, ref, watch } from 'vue';
import { NButton, NCheckbox, NEmpty } from 'naive-ui';
import { CRM_OPPORTUNITY_STAGE_LABEL, CRM_OPPORTUNITY_STATUS_LABEL } from '@/types/api/cmrs';
import type { CrmContact, CrmFollowup, CrmOpportunity, CrmOrder } from '@/types/api/cmrs';
import { crmLabel } from '@/views/cmrs/utils/dict';
import { formatCrmAmount, formatCrmDate, formatCrmDateTime, formatCrmText } from '@/views/cmrs/utils/format';
import CrmStatusTag from '@/views/cmrs/components/CrmStatusTag.vue';
import CrmListFooter from '@/views/cmrs/components/CrmListFooter.vue';

interface Props {
  /** 商机 */
  opportunity: CrmOpportunity | null;
  /** 关联联系人 */
  contact: CrmContact | null;
  /** 关联订单（基本信息里的「关联订单」取第一条） */
  orders: CrmOrder[];
  /** 跟进记录（联系人动态的「跟进」条目） */
  followups: CrmFollowup[];
  /** 写跟进 */
  onWriteFollowup: [];
  /** 打开订单详情 */
  onOpenOrder: [order: CrmOrder];
}

const props = defineProps<Props>();

const onlyFollowup = ref(false);
const page = ref(1);
const pageSize = 10;

/** 动态条目 */
interface DynamicItem {
  id: string;
  kindLabel: string;
  title: string;
  operator: string;
  time: string;
  isFollowup: boolean;
}

const dynamicItems = computed<DynamicItem[]>(() => {
  const list: DynamicItem[] = [];
  props.followups.forEach(row => {
    list.push({
      id: `f-${row.id}`,
      kindLabel: '跟进',
      title: row.content,
      operator: formatCrmText(row.creatorName),
      time: formatCrmDateTime(row.followTime),
      isFollowup: true
    });
  });
  const source = props.opportunity;
  if (source) {
    list.push({
      id: `o-${source.id}`,
      kindLabel: '资料',
      title: `新增商机 ${formatCrmText(source.customerName)}商机`,
      operator: formatCrmText(source.ownerName),
      time: formatCrmDateTime(source.createTime),
      isFollowup: false
    });
  }
  if (props.contact) {
    list.push({
      id: `c-${props.contact.id}`,
      kindLabel: '资料',
      title: `新增联系人 ${formatCrmText(props.contact.contactName)}`,
      operator: formatCrmText(props.contact.createBy),
      time: formatCrmDateTime(props.contact.createTime),
      isFollowup: false
    });
  }
  return list.sort((left, right) => (left.time < right.time ? 1 : -1));
});

/** 「只看跟进」打开后只留跟进类条目 */
const visibleItems = computed(() =>
  onlyFollowup.value ? dynamicItems.value.filter(item => item.isFollowup) : dynamicItems.value
);

/** 按日期分组（原型是 03-23 这样的日期小标题） */
const groups = computed(() => {
  const buckets = new Map<string, DynamicItem[]>();
  visibleItems.value.forEach(item => {
    const day = item.time.slice(0, 10);
    const bucket = buckets.get(day);
    if (bucket) {
      bucket.push(item);
      return;
    }
    buckets.set(day, [item]);
  });
  return [...buckets.entries()].map(([day, list]) => ({ day, label: day.slice(5), list }));
});

const total = computed(() => visibleItems.value.length);
const pagedGroups = computed(() => {
  const start = (page.value - 1) * pageSize;
  return groups.value.slice(start, start + pageSize);
});

watch(onlyFollowup, () => {
  page.value = 1;
});

/** 协作人姓名拼接（原型是「李小明、陈小红、曾小芳」） */
const teamNames = computed(() => (props.opportunity?.team ?? []).map(item => item.name).join('、'));

/** 关联订单取第一条 */
const firstOrder = computed(() => props.orders[0] ?? null);
</script>

<template>
  <div class="crm-opp-overview">
    <section class="crm-opp-overview__block">
      <h4 class="crm-opp-overview__heading">
        <span class="crm-opp-overview__flag" />
        基本信息
      </h4>
      <NDescriptions :column="2" label-placement="left" bordered size="small">
        <NDescriptionsItem label="商机标题">{{ formatCrmText(props.opportunity?.oppName) }}</NDescriptionsItem>
        <NDescriptionsItem label="关联客户">
          <NButton text type="primary" size="small">
            {{ formatCrmText(props.opportunity?.customerName) }}
          </NButton>
        </NDescriptionsItem>
        <NDescriptionsItem label="关联订单">
          <NButton v-if="firstOrder" text type="primary" size="small" @click="props.onOpenOrder(firstOrder)">
            {{ formatCrmText(firstOrder.orderName) }}
          </NButton>
          <template v-else>—</template>
        </NDescriptionsItem>
        <NDescriptionsItem label="主要联系人">
          <NButton text type="primary" size="small">
            {{ formatCrmText(props.opportunity?.contactName) }}
          </NButton>
        </NDescriptionsItem>
        <NDescriptionsItem label="预计销售金额">
          {{ formatCrmAmount(props.opportunity?.amount) }}
        </NDescriptionsItem>
        <NDescriptionsItem label="预计签单日期">
          {{ formatCrmDate(props.opportunity?.expectedCloseDate) }}
        </NDescriptionsItem>
        <NDescriptionsItem label="销售阶段">
          <CrmStatusTag
            :code="props.opportunity?.stage"
            :label="crmLabel(CRM_OPPORTUNITY_STAGE_LABEL, props.opportunity?.stage)"
          />
        </NDescriptionsItem>
        <NDescriptionsItem label="商机类型">
          {{ formatCrmText(props.opportunity?.oppType) }}
        </NDescriptionsItem>
        <NDescriptionsItem label="成交机率">{{ props.opportunity?.probability ?? 0 }}%</NDescriptionsItem>
        <NDescriptionsItem label="商机来源">
          {{ formatCrmText(props.opportunity?.source) }}
        </NDescriptionsItem>
        <NDescriptionsItem label="获取日期">{{ formatCrmDate(props.opportunity?.createTime) }}</NDescriptionsItem>
        <NDescriptionsItem label="归属人员">
          {{ formatCrmText(props.opportunity?.ownerName) }}
        </NDescriptionsItem>
        <NDescriptionsItem label="备注信息" :span="2">
          {{ formatCrmText(props.opportunity?.remark) }}
        </NDescriptionsItem>
        <NDescriptionsItem label="商机状态">
          <CrmStatusTag
            :code="props.opportunity?.status"
            :label="crmLabel(CRM_OPPORTUNITY_STATUS_LABEL, props.opportunity?.status)"
          />
        </NDescriptionsItem>
        <NDescriptionsItem label="实际成交日期">
          {{ formatCrmDate(props.opportunity?.actualCloseDate) }}
        </NDescriptionsItem>
      </NDescriptions>
    </section>

    <section class="crm-opp-overview__block">
      <h4 class="crm-opp-overview__heading">
        <span class="crm-opp-overview__flag" />
        系统信息
      </h4>
      <NDescriptions :column="2" label-placement="left" bordered size="small">
        <NDescriptionsItem label="系统编号">{{ formatCrmText(props.opportunity?.oppNo) }}</NDescriptionsItem>
        <NDescriptionsItem label="协作人员">{{ teamNames || '—' }}</NDescriptionsItem>
        <NDescriptionsItem label="所属部门">—</NDescriptionsItem>
        <NDescriptionsItem label="创建人员">—</NDescriptionsItem>
        <NDescriptionsItem label="前归属人">—</NDescriptionsItem>
        <NDescriptionsItem label="前所属部门">—</NDescriptionsItem>
        <NDescriptionsItem label="创建时间">
          {{ formatCrmDateTime(props.opportunity?.createTime) }}
        </NDescriptionsItem>
        <NDescriptionsItem label="更新时间">
          {{ formatCrmDateTime(props.opportunity?.updateTime) }}
        </NDescriptionsItem>
        <NDescriptionsItem label="最后跟进">
          {{ formatCrmDateTime(props.opportunity?.lastFollowupTime) }}
        </NDescriptionsItem>
        <NDescriptionsItem label="下次跟进">
          {{ formatCrmDateTime(props.opportunity?.nextFollowupTime) }}
        </NDescriptionsItem>
      </NDescriptions>
      <NAlert type="info" :bordered="false" size="small" class="crm-opp-overview__tip">
        所属部门 / 创建人员 / 前归属人 / 前所属部门后端未随商机返回，列位保留待接入。
      </NAlert>
    </section>

    <section class="crm-opp-overview__block">
      <h4 class="crm-opp-overview__heading">
        <span class="crm-opp-overview__flag" />
        联系人动态
      </h4>
      <div class="crm-opp-overview__dynamic-bar">
        <NCheckbox :checked="onlyFollowup" @update:checked="v => (onlyFollowup = v)">只看跟进</NCheckbox>
        <NButton size="small" type="primary" @click="props.onWriteFollowup">写跟进</NButton>
      </div>

      <NEmpty v-if="!pagedGroups.length" description="暂无联系人动态" size="small" />

      <section v-for="group in pagedGroups" :key="group.day" class="crm-opp-overview__group">
        <h5 class="crm-opp-overview__day">{{ group.label }}</h5>
        <NCard v-for="item in group.list" :key="item.id" size="small" class="crm-opp-overview__item">
          <div class="crm-opp-overview__item-head">
            <span class="crm-opp-overview__avatar">👤</span>
            <span>{{ item.operator }}</span>
            <NTag size="small" :bordered="false">{{ item.kindLabel }}</NTag>
            <span class="crm-opp-overview__item-time">{{ item.time }}</span>
          </div>
          <p class="crm-opp-overview__item-content">{{ item.title }}</p>
          <p class="crm-opp-overview__item-source">来自商机：{{ formatCrmText(props.opportunity?.oppName) }}</p>
        </NCard>
      </section>

      <CrmListFooter
        :page="page"
        :page-size="pageSize"
        :item-count="total"
        :show-select="false"
        @update:page="v => (page = v)"
      />
    </section>
  </div>
</template>

<style scoped>
.crm-opp-overview {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.crm-opp-overview__heading {
  display: flex;
  align-items: center;
  gap: 6px;
  margin: 0 0 8px;
  font-size: 14px;
  font-weight: 600;
}

.crm-opp-overview__flag {
  display: inline-block;
  width: 10px;
  height: 12px;
  background: rgb(var(--n-text-color-3));
}

.crm-opp-overview__tip {
  margin-top: 8px;
}

.crm-opp-overview__dynamic-bar {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 12px;
  margin-bottom: 8px;
}

.crm-opp-overview__group {
  margin-bottom: 8px;
}

.crm-opp-overview__day {
  display: inline-block;
  margin: 0 0 8px;
  padding: 2px 8px;
  font-size: 12px;
  color: #fff;
  background: rgb(var(--n-color-info));
  border-radius: 2px;
}

.crm-opp-overview__item {
  margin-bottom: 8px;
}

.crm-opp-overview__item-head {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 13px;
}

.crm-opp-overview__item-time {
  margin-left: auto;
  font-size: 12px;
  color: rgb(var(--n-text-color-3));
}

.crm-opp-overview__item-content {
  margin: 8px 0 4px;
  line-height: 1.6;
}

.crm-opp-overview__item-source {
  margin: 0;
  font-size: 12px;
  color: rgb(var(--n-text-color-3));
}
</style>
