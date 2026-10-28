<script setup lang="ts">
/**
 * 订单详情 · 概况信息（基本信息 / 回款信息 / 系统信息 / 订单动态）
 *
 * 20261029-chenweihua：原型的「概况信息」页签是四段 ——
 * 「基本信息」「回款信息」「系统信息」三张两列表 + 一段「订单动态」时间轴。
 * 早先的实现是「基本信息 / 审批信息 / 系统信息」三块三列表，
 * 字段名与原型也对不上，这里按原型逐项对齐：标签用原型原文，缺列的保留列位显示「—」。
 *
 * 20261029-chenweihua：订单动态的条目只有「跟进」与「资料」两类有数据源 ——
 * 跟进来自跟进记录，资料来自订单自身的创建动作；
 * 「资料变更」这类需要变更流水表的条目后端没有，这里不造。
 */
import { computed, ref, watch } from 'vue';
import { NButton, NCheckbox, NEmpty } from 'naive-ui';
import {
  CRM_APPROVAL_STATUS_LABEL,
  CRM_DELIVERY_STATUS_LABEL,
  CRM_ORDER_STATUS_LABEL,
  CRM_PAY_STATUS_LABEL
} from '@/types/api/cmrs';
import type { CrmApproval, CrmFollowup, CrmOrder, CrmPaymentPlan } from '@/types/api/cmrs';
import { crmLabel } from '@/views/cmrs/utils/dict';
import { formatCrmAmount, formatCrmDate, formatCrmDateTime, formatCrmText } from '@/views/cmrs/utils/format';
import CrmStatusTag from '@/views/cmrs/components/CrmStatusTag.vue';
import CrmListFooter from '@/views/cmrs/components/CrmListFooter.vue';

interface Props {
  /** 订单 */
  order: CrmOrder | null;
  /** 回款计划（回款信息段用） */
  plans: CrmPaymentPlan[];
  /** 跟进记录（订单动态的「跟进」条目） */
  followups: CrmFollowup[];
  /** 审批记录（审批信息段用） */
  approval: CrmApproval | null;
  /** 写跟进 */
  onWriteFollowup: [];
  /** 打开关联商机 */
  onOpenOpportunity: [order: CrmOrder];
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
  const source = props.order;
  if (source) {
    list.push({
      id: `d-${source.id}`,
      kindLabel: '资料',
      title: `新增订单 ${formatCrmText(source.customerName)}订单`,
      operator: formatCrmText(source.ownerName),
      time: formatCrmDateTime(source.createTime),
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
const teamNames = computed(() => (props.order?.team ?? []).map(item => item.name).join('、'));

/** 回款计划期数 */
const planCount = computed(() => `${props.plans.length}期`);

/** 回款截止日期：计划里最晚的一期 */
const planDeadline = computed(() => {
  const dates = props.plans.map(item => item.planDate).filter(Boolean);
  if (!dates.length) return '—';
  return formatCrmDate(dates.sort().at(-1) ?? null);
});

/** 已完成计划（已回款的期数） */
const donePlanCount = computed(() => `${props.plans.filter(item => item.status === 'received').length}期`);

/** 已逾期计划 */
const overduePlanCount = computed(() => `${props.plans.filter(item => item.status === 'overdue').length}期`);

/** 未回款金额 = 订单总金额 - 已回款金额 */
const unpaidAmount = computed(() => {
  const amount = props.order?.amount ?? 0;
  const paid = props.order?.paidAmount ?? 0;
  return formatCrmAmount(amount - paid);
});

/** 未开票金额 = 订单总金额 - 已开票金额 */
const uninvoicedAmount = computed(() => {
  const amount = props.order?.amount ?? 0;
  const invoiced = props.order?.invoicedAmount ?? 0;
  return formatCrmAmount(amount - invoiced);
});
</script>

<template>
  <div class="crm-order-overview">
    <section class="crm-order-overview__block">
      <h4 class="crm-order-overview__heading">
        <span class="crm-order-overview__flag" />
        基本信息
      </h4>
      <NDescriptions :column="2" label-placement="left" bordered size="small">
        <NDescriptionsItem label="订单标题">{{ formatCrmText(props.order?.orderName) }}</NDescriptionsItem>
        <NDescriptionsItem label="关联客户">
          <NButton text type="primary" size="small">
            {{ formatCrmText(props.order?.customerName) }}
          </NButton>
        </NDescriptionsItem>
        <NDescriptionsItem label="关联商机">
          <NButton v-if="props.order" text type="primary" size="small" @click="props.onOpenOpportunity(props.order)">
            {{ formatCrmText(props.order.opportunityName) }}
          </NButton>
          <template v-else>—</template>
        </NDescriptionsItem>
        <NDescriptionsItem label="产品记录">{{ props.order?.products?.length ?? 0 }}条</NDescriptionsItem>
        <NDescriptionsItem label="订单总金额">
          {{ formatCrmAmount(props.order?.amount) }}
        </NDescriptionsItem>
        <NDescriptionsItem label="签单日期">{{ formatCrmDate(props.order?.orderDate) }}</NDescriptionsItem>
        <NDescriptionsItem label="订单类型">—</NDescriptionsItem>
        <NDescriptionsItem label="开始日期">—</NDescriptionsItem>
        <NDescriptionsItem label="到期日期">—</NDescriptionsItem>
        <NDescriptionsItem label="客户签约人">—</NDescriptionsItem>
        <NDescriptionsItem label="我方签约人">—</NDescriptionsItem>
        <NDescriptionsItem label="付款方式">—</NDescriptionsItem>
        <NDescriptionsItem label="归属人员">{{ formatCrmText(props.order?.ownerName) }}</NDescriptionsItem>
        <NDescriptionsItem label="备注信息">{{ formatCrmText(props.order?.remark) }}</NDescriptionsItem>
        <NDescriptionsItem label="订单状态">
          <CrmStatusTag
            :code="props.order?.orderStatus"
            :label="crmLabel(CRM_ORDER_STATUS_LABEL, props.order?.orderStatus)"
          />
        </NDescriptionsItem>
        <NDescriptionsItem label="付款状态">
          <CrmStatusTag
            :code="props.order?.payStatus"
            :label="crmLabel(CRM_PAY_STATUS_LABEL, props.order?.payStatus)"
          />
        </NDescriptionsItem>
        <NDescriptionsItem label="交付状态">
          <CrmStatusTag
            :code="props.order?.deliveryStatus"
            :label="crmLabel(CRM_DELIVERY_STATUS_LABEL, props.order?.deliveryStatus)"
          />
        </NDescriptionsItem>
        <NDescriptionsItem label="交付日期">{{ formatCrmDate(props.order?.deliveryDate) }}</NDescriptionsItem>
      </NDescriptions>
      <NAlert type="info" :bordered="false" size="small" class="crm-order-overview__tip">
        订单类型 / 开始日期 / 到期日期 / 客户签约人 / 我方签约人 / 付款方式后端未随订单返回，列位保留待接入。
      </NAlert>
    </section>

    <section class="crm-order-overview__block">
      <h4 class="crm-order-overview__heading">
        <span class="crm-order-overview__flag" />
        回款信息
      </h4>
      <NDescriptions :column="2" label-placement="left" bordered size="small">
        <NDescriptionsItem label="回款计划">{{ planCount }}</NDescriptionsItem>
        <NDescriptionsItem label="回款截止日期">{{ planDeadline }}</NDescriptionsItem>
        <NDescriptionsItem label="已完成计划">{{ donePlanCount }}</NDescriptionsItem>
        <NDescriptionsItem label="已逾期计划">{{ overduePlanCount }}</NDescriptionsItem>
        <NDescriptionsItem label="已回款金额">
          {{ formatCrmAmount(props.order?.paidAmount) }}
        </NDescriptionsItem>
        <NDescriptionsItem label="未回款金额">{{ unpaidAmount }}</NDescriptionsItem>
        <NDescriptionsItem label="已开票金额">
          {{ formatCrmAmount(props.order?.invoicedAmount) }}
        </NDescriptionsItem>
        <NDescriptionsItem label="未开票金额">{{ uninvoicedAmount }}</NDescriptionsItem>
      </NDescriptions>
    </section>

    <section class="crm-order-overview__block">
      <h4 class="crm-order-overview__heading">
        <span class="crm-order-overview__flag" />
        系统信息
      </h4>
      <NDescriptions :column="2" label-placement="left" bordered size="small">
        <NDescriptionsItem label="系统编号">{{ formatCrmText(props.order?.orderNo) }}</NDescriptionsItem>
        <NDescriptionsItem label="协作人员">{{ teamNames || '—' }}</NDescriptionsItem>
        <NDescriptionsItem label="所属部门">—</NDescriptionsItem>
        <NDescriptionsItem label="创建人员">—</NDescriptionsItem>
        <NDescriptionsItem label="前归属人">—</NDescriptionsItem>
        <NDescriptionsItem label="前所属部门">—</NDescriptionsItem>
        <NDescriptionsItem label="创建时间">{{ formatCrmDateTime(props.order?.createTime) }}</NDescriptionsItem>
        <NDescriptionsItem label="更新时间">{{ formatCrmDateTime(props.order?.updateTime) }}</NDescriptionsItem>
        <NDescriptionsItem label="最后跟进">—</NDescriptionsItem>
        <NDescriptionsItem label="下次跟进">—</NDescriptionsItem>
      </NDescriptions>
    </section>

    <section class="crm-order-overview__block">
      <h4 class="crm-order-overview__heading">
        <span class="crm-order-overview__flag" />
        审批信息
      </h4>
      <NDescriptions :column="2" label-placement="left" bordered size="small">
        <NDescriptionsItem label="提交人员">{{ formatCrmText(props.approval?.applicantName) }}</NDescriptionsItem>
        <NDescriptionsItem label="提交时间">{{ formatCrmDateTime(props.approval?.applyTime) }}</NDescriptionsItem>
        <NDescriptionsItem label="1级审批">—</NDescriptionsItem>
        <NDescriptionsItem label="2级审批">—</NDescriptionsItem>
        <NDescriptionsItem label="当前审批人">
          {{ formatCrmText(props.approval?.currentApproverName) }}
        </NDescriptionsItem>
        <NDescriptionsItem label="通知他人">—</NDescriptionsItem>
        <NDescriptionsItem label="审批状态">
          <CrmStatusTag
            :code="props.approval?.status"
            :label="props.approval?.status ? crmLabel(CRM_APPROVAL_STATUS_LABEL, props.approval.status) : '—'"
          />
        </NDescriptionsItem>
        <NDescriptionsItem label="审批完成时间">
          {{ formatCrmDateTime(props.approval?.approveTime) }}
        </NDescriptionsItem>
        <NDescriptionsItem label="审批意见">{{ formatCrmText(props.approval?.approveRemark) }}</NDescriptionsItem>
      </NDescriptions>
      <NAlert type="info" :bordered="false" size="small" class="crm-order-overview__tip">
        1 级 / 2 级审批人与「通知他人」需要多级审批轨迹，后端目前只有一条审批记录（进度总表 BP-04）。
      </NAlert>
    </section>

    <section class="crm-order-overview__block">
      <h4 class="crm-order-overview__heading">
        <span class="crm-order-overview__flag" />
        订单动态
      </h4>
      <div class="crm-order-overview__dynamic-bar">
        <NCheckbox :checked="onlyFollowup" @update:checked="v => (onlyFollowup = v)">只看跟进</NCheckbox>
        <NButton size="small" type="primary" @click="props.onWriteFollowup">写跟进</NButton>
      </div>

      <NEmpty v-if="!pagedGroups.length" description="暂无订单动态" size="small" />

      <section v-for="group in pagedGroups" :key="group.day" class="crm-order-overview__group">
        <h5 class="crm-order-overview__day">{{ group.label }}</h5>
        <NCard v-for="item in group.list" :key="item.id" size="small" class="crm-order-overview__item">
          <div class="crm-order-overview__item-head">
            <span class="crm-order-overview__avatar">👤</span>
            <span>{{ item.operator }}</span>
            <NTag size="small" :bordered="false">{{ item.kindLabel }}</NTag>
            <span class="crm-order-overview__item-time">{{ item.time }}</span>
          </div>
          <p class="crm-order-overview__item-content">{{ item.title }}</p>
          <p class="crm-order-overview__item-source">来自订单：{{ formatCrmText(props.order?.orderName) }}</p>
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
.crm-order-overview {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.crm-order-overview__heading {
  display: flex;
  align-items: center;
  gap: 6px;
  margin: 0 0 8px;
  font-size: 14px;
  font-weight: 600;
}

.crm-order-overview__flag {
  display: inline-block;
  width: 10px;
  height: 12px;
  background: rgb(var(--n-text-color-3));
}

.crm-order-overview__tip {
  margin-top: 8px;
}

.crm-order-overview__dynamic-bar {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 12px;
  margin-bottom: 8px;
}

.crm-order-overview__group {
  margin-bottom: 8px;
}

.crm-order-overview__day {
  display: inline-block;
  margin: 0 0 8px;
  padding: 2px 8px;
  font-size: 12px;
  color: #fff;
  background: rgb(var(--n-color-info));
  border-radius: 2px;
}

.crm-order-overview__item {
  margin-bottom: 8px;
}

.crm-order-overview__item-head {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 13px;
}

.crm-order-overview__item-time {
  margin-left: auto;
  font-size: 12px;
  color: rgb(var(--n-text-color-3));
}

.crm-order-overview__item-content {
  margin: 8px 0 4px;
  line-height: 1.6;
}

.crm-order-overview__item-source {
  margin: 0;
  font-size: 12px;
  color: rgb(var(--n-text-color-3));
}
</style>
