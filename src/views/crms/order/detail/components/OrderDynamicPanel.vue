<script setup lang="ts">
/**
 * 订单详情 · 订单动态（时间轴）
 *
 * 20261029-chenweihua：
 * - 原型的动态条目有四类来源：跟进记录、新增订单、审批动作（提交 / 通过 / 否决 / 驳回 / 撤销）；
 *   后端只有一条审批记录（没有多级轨迹），所以审批动作最多拼出一条，
 *   拼不出来的那几条不造 —— 宁可少一条，也不要编一条审批记录出来；
 * - 跟进类条目在原型上有「详情 / 评论」两个行内动作，资料类条目没有；
 * - 「只看跟进 / 写跟进」两个控件只有已通过分支有。
 */
import { computed, ref, watch } from 'vue';
import { NButton, NCard, NCheckbox, NEmpty, NTag } from 'naive-ui';
import { CRM_FOLLOW_TYPE_LABEL } from '@/types/api/crms';
import type { CrmApproval, CrmApprovalFlow, CrmFollowup, CrmOrder } from '@/types/api/crms';
import { crmLabel } from '@/views/crms/utils/dict';
import { formatCrmDateTime, formatCrmText } from '@/views/crms/utils/format';
import CrmListFooter from '@/views/crms/components/CrmListFooter.vue';
import type { OrderDynamicItem } from '../detailTypes';

interface Props {
  /** 订单 */
  order: CrmOrder | null;
  /** 跟进记录 */
  followups: CrmFollowup[];
  /** 审批记录 */
  approval: CrmApproval | null;
  /**
   * 审批动作轨迹（BP-04）。
   *
   * 20261104-chenweihua：此前审批动作最多拼出一条（后端只有一条审批记录），
   * 拼不出来的那几条不造。现在后端有轨迹表，每个动作一条，逐条还原。
   */
  flow?: CrmApprovalFlow[];
  /** 是否给「只看跟进 / 写跟进」工具条 */
  showToolbar?: boolean;
  /** 写跟进 */
  onWriteFollowup: () => void;
  /** 看跟进详情 */
  onOpenDetail: (followupId: string) => void;
  /** 看评论 */
  onOpenComment: (followupId: string) => void;
}

const props = withDefaults(defineProps<Props>(), { showToolbar: false, flow: () => [] });

const onlyFollowup = ref(false);
const page = ref(1);
const pageSize = 10;

/**
 * 审批动作条目：按轨迹逐条还原（BP-04）。
 *
 * 20261104-chenweihua：文案照原型（「1级审批人 X 审批通过，审批完成 原因备注：…」），
 * 但动作、级次、操作人、意见、时间全部来自真实轨迹，不再从审批单的当前状态反推。
 */
function flowTitle(row: CrmApprovalFlow): string {
  const remark = formatCrmText(row.remark);
  const operator = formatCrmText(row.operatorName);
  const level = row.stepName ?? '审批';
  if (row.action === 'submit') return `已提交审批，等待${level}`;
  if (row.action === 'approve') return `${level}人 ${operator} 审批通过，审批完成 原因备注：${remark}`;
  if (row.action === 'reject') return `否决了订单审批，原因备注：${remark}`;
  if (row.action === 'return') return `驳回订单，原因备注：${remark}`;
  if (row.action === 'revoke') return `撤销了订单审批，撤销原因：${remark}`;
  if (row.action === 'transfer') return `${level}已转他人审批（${operator}）`;
  return remark === '—' ? level : `${level}，原因备注：${remark}`;
}

/** 轨迹条目 */
function flowItems(): OrderDynamicItem[] {
  const source = `来自订单：${formatCrmText(props.order?.orderName)}`;
  const list: OrderDynamicItem[] = props.flow.map(row => ({
    id: `flow-${row.id}`,
    kindLabel: '资料',
    title: flowTitle(row),
    operator: formatCrmText(row.operatorName),
    time: formatCrmDateTime(row.operateTime),
    source,
    isFollowup: false
  }));
  // 还在流转中：补一条「等待下一级审批」——
  // 轨迹里只有已经发生的动作，「现在轮到谁」是尚未发生的事，得单独说。
  const record = props.approval;
  const settled = props.flow.some(row => row.action !== 'submit');
  if (record?.status === 'approving' && !settled) {
    list.push({
      id: `approval-${record.id}`,
      kindLabel: '资料',
      title: `已提交审批，等待1级审批（${formatCrmText(record.currentApproverName)}）`,
      operator: formatCrmText(record.applicantName),
      time: formatCrmDateTime(record.applyTime),
      source,
      isFollowup: false
    });
  }
  return list;
}

/** 全部动态条目（按时间倒序） */
const items = computed<OrderDynamicItem[]>(() => {
  const list: OrderDynamicItem[] = [];
  const orderName = formatCrmText(props.order?.orderName);
  props.followups.forEach(row => {
    list.push({
      id: `f-${row.id}`,
      kindLabel: `跟进(${crmLabel(CRM_FOLLOW_TYPE_LABEL, row.followType)})`,
      title: row.content,
      operator: formatCrmText(row.creatorName),
      time: formatCrmDateTime(row.followTime),
      source: `来自订单：${orderName}`,
      isFollowup: true,
      followupId: row.id
    });
  });
  if (props.order) {
    list.push({
      id: `d-${props.order.id}`,
      kindLabel: '资料',
      title: `新增订单 ${formatCrmText(props.order.customerName)}订单`,
      operator: formatCrmText(props.order.ownerName),
      time: formatCrmDateTime(props.order.createTime),
      source: `来自客户：${formatCrmText(props.order.customerName)}`,
      isFollowup: false
    });
  }
  flowItems().forEach(item => list.push(item));
  return list.sort((left, right) => (left.time < right.time ? 1 : -1));
});

/** 「只看跟进」打开后只留跟进类条目 */
const visibleItems = computed(() => (onlyFollowup.value ? items.value.filter(item => item.isFollowup) : items.value));

/** 按日期分组（原型是 03-23 这样的日期小标题） */
const groups = computed(() => {
  const buckets = new Map<string, OrderDynamicItem[]>();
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
</script>

<template>
  <section class="crm-order-dynamic">
    <div class="crm-order-dynamic__head">
      <h4 class="crm-order-dynamic__heading">
        <span class="crm-order-dynamic__flag" />
        订单动态
      </h4>
      <div v-if="props.showToolbar" class="crm-order-dynamic__bar">
        <NCheckbox :checked="onlyFollowup" @update:checked="v => (onlyFollowup = v)">只看跟进</NCheckbox>
        <NButton size="small" type="primary" @click="props.onWriteFollowup">写跟进</NButton>
      </div>
    </div>

    <NEmpty v-if="!pagedGroups.length" description="未查询到相关数据" size="small" />

    <section v-for="group in pagedGroups" :key="group.day" class="crm-order-dynamic__group">
      <h5 class="crm-order-dynamic__day">{{ group.label }}</h5>
      <NCard v-for="item in group.list" :key="item.id" size="small" class="crm-order-dynamic__item">
        <div class="crm-order-dynamic__item-head">
          <span class="crm-order-dynamic__avatar">👤</span>
          <span>{{ item.operator }}</span>
          <NTag size="small" :bordered="false">{{ item.kindLabel }}</NTag>
          <span class="crm-order-dynamic__item-time">{{ item.time }}</span>
        </div>
        <p class="crm-order-dynamic__item-content">{{ item.title }}</p>
        <p class="crm-order-dynamic__item-source">{{ item.source }}</p>
        <NSpace v-if="item.isFollowup" justify="end" :size="8" class="crm-order-dynamic__item-actions">
          <NButton size="small" text type="primary" @click="props.onOpenDetail(item.followupId ?? '')">详情</NButton>
          <NButton size="small" text type="primary" @click="props.onOpenComment(item.followupId ?? '')">评论</NButton>
        </NSpace>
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
</template>

<style scoped>
.crm-order-dynamic__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 8px;
}

.crm-order-dynamic__heading {
  display: flex;
  align-items: center;
  gap: 6px;
  margin: 0;
  font-size: 14px;
  font-weight: 600;
}

.crm-order-dynamic__flag {
  display: inline-block;
  width: 10px;
  height: 12px;
  background: rgb(var(--n-text-color-3));
}

.crm-order-dynamic__bar {
  display: flex;
  align-items: center;
  gap: 12px;
}

.crm-order-dynamic__group {
  margin-bottom: 8px;
}

.crm-order-dynamic__day {
  display: inline-block;
  margin: 0 0 8px;
  padding: 2px 8px;
  font-size: 12px;
  color: #fff;
  background: rgb(var(--n-color-info));
  border-radius: 2px;
}

.crm-order-dynamic__item {
  margin-bottom: 8px;
}

.crm-order-dynamic__item-head {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 13px;
}

.crm-order-dynamic__item-time {
  margin-left: auto;
  font-size: 12px;
  color: rgb(var(--n-text-color-3));
}

.crm-order-dynamic__item-content {
  margin: 8px 0 4px;
  line-height: 1.6;
}

.crm-order-dynamic__item-source {
  margin: 0;
  font-size: 12px;
  color: rgb(var(--n-text-color-3));
}

.crm-order-dynamic__item-actions {
  margin-top: 6px;
}
</style>
