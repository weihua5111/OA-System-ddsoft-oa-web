<script setup lang="ts">
/**
 * 订单详情 · 概况面板（基本信息 / 回款信息 / 审批信息 / 系统信息 + 订单动态）
 *
 * 20261029-chenweihua：原型的概况区**按状态变体给不同的段落** ——
 * 已通过：基本信息 / 回款信息 / 系统信息 / 订单动态；
 * 待审批、审批中、被否决：基本信息 / 审批信息 / 系统信息 / 订单动态；
 * 未提交、被驳回、已撤销：基本信息 / 系统信息 / 订单动态。
 * 早先把五段一股脑全渲染，哪个状态都多出两段与原型对不上的内容。
 */
import { computed } from 'vue';
import type { CrmApproval, CrmApprovalFlow, CrmFollowup, CrmOrder, CrmPaymentPlan } from '@/types/api/crms';
import {
  buildApprovalInfoSection,
  buildBasicInfoSection,
  buildPaymentInfoSection,
  buildSystemInfoSection
} from '../detailSections';
import type { OrderInfoSection } from '../detailTypes';
import OrderDynamicPanel from './OrderDynamicPanel.vue';
import OrderInfoPanel from './OrderInfoPanel.vue';

interface Props {
  /** 订单 */
  order: CrmOrder | null;
  /** 回款计划 */
  plans: CrmPaymentPlan[];
  /** 跟进记录 */
  followups: CrmFollowup[];
  /** 审批记录 */
  approval: CrmApproval | null;
  /** 审批动作轨迹（BP-04） */
  flow?: CrmApprovalFlow[];
  /** 是否给「回款信息」段（原型只有已通过分支有） */
  showPaymentInfo?: boolean;
  /** 是否给「审批信息」段（原型待审批 / 审批中 / 被否决三个分支有） */
  showApprovalInfo?: boolean;
  /** 订单动态上是否给「只看跟进 / 写跟进」（原型只有已通过分支有） */
  showDynamicToolbar?: boolean;
  /** 写跟进 */
  onWriteFollowup: () => void;
  /** 看跟进详情 */
  onOpenDetail: (followupId: string) => void;
  /** 看评论 */
  onOpenComment: (followupId: string) => void;
  /** 点关联客户 / 关联商机 */
  onLinkClick: (kind: 'customer' | 'opportunity') => void;
}

const props = withDefaults(defineProps<Props>(), {
  showPaymentInfo: false,
  showApprovalInfo: false,
  showDynamicToolbar: false
});

/** 要渲染的段落（顺序与原型一致：基本信息 → 回款信息 → 审批信息 → 系统信息） */
const sections = computed<OrderInfoSection[]>(() => {
  const list: OrderInfoSection[] = [buildBasicInfoSection(props.order)];
  if (props.showPaymentInfo) list.push(buildPaymentInfoSection(props.order, props.plans));
  if (props.showApprovalInfo) list.push(buildApprovalInfoSection(props.approval));
  list.push(buildSystemInfoSection(props.order, props.followups));
  return list;
});
</script>

<template>
  <div class="crm-order-overview">
    <OrderInfoPanel :sections="sections" @linkClick="kind => props.onLinkClick(kind)" />
    <OrderDynamicPanel
      :order="props.order"
      :followups="props.followups"
      :approval="props.approval"
      :flow="props.flow"
      :show-toolbar="props.showDynamicToolbar"
      :on-write-followup="props.onWriteFollowup"
      :on-open-detail="props.onOpenDetail"
      :on-open-comment="props.onOpenComment"
    />
  </div>
</template>

<style scoped>
.crm-order-overview {
  display: flex;
  flex-direction: column;
  gap: 16px;
}
</style>
