<script setup lang="ts">
/**
 * 客户详情的页签面板区（原型《客户详情》的 16 个页签）
 *
 * 20261029-chenweihua：页签区本身有 16 个页签、二十来个子组件，
 * 全部塞在 index.vue 里会让那个文件超过 500 行上限（项目规范），
 * 所以把页签区整体抽成组件 —— index.vue 只留取数、状态与弹窗宿主。
 *
 * <p><b>页签顺序照原型截图</b>（概况信息 → 资料详情 → 联系人 → 下级客户 → 跟进记录 →
 * 联系记录 → 任务记录 → 工单记录 → 商机记录 → 订单记录 → 发票记录 → 退款记录 →
 * 费用记录 → 相关附件 → 归属记录 → 操作日志），不是 Axure 的 DOM 顺序。
 */
import type { CrmCustomer, CrmFollowup } from '@/types/api/crms';
import CustomerAttachmentPanel from './CustomerAttachmentPanel.vue';
import CustomerBizPanel from './CustomerBizPanel.vue';
import CustomerContactPanel from './CustomerContactPanel.vue';
import CustomerDynamicTimeline from './CustomerDynamicTimeline.vue';
import CustomerFollowupPanel from './CustomerFollowupPanel.vue';
import CustomerInfoPanel from './CustomerInfoPanel.vue';
import CustomerOpLogPanel from './CustomerOpLogPanel.vue';
import CustomerOwnershipPanel from './CustomerOwnershipPanel.vue';
import CustomerRecordPanel from './CustomerRecordPanel.vue';
import CustomerSubordinatePanel from './CustomerSubordinatePanel.vue';

interface Props {
  /** 当前页签 */
  tab: string;
  /** 客户主档 */
  customer: CrmCustomer | null;
  /** 客户 id */
  customerId: string;
  /** 跟进记录（跟进记录页签 + 相关附件页签共用一次请求） */
  followups: CrmFollowup[];
  /** 跟进记录加载中 */
  followupLoading: boolean;
}

defineProps<Props>();

const emit = defineEmits<{
  'update:tab': [value: string];
  'open-activity': [];
  'write-followup': [];
  edit: [];
  add: [kind: string];
}>();
</script>

<template>
  <NTabs :value="tab" type="line" @update:value="v => emit('update:tab', String(v))">
    <NTabPane name="overview" tab="概况信息">
      <!-- 20261123-chenweihua：基本信息/首联系人/相关数据已挪到顶部客户卡片按钮行下方（index.vue），本页签只留客户动态时间轴 -->
      <CustomerDynamicTimeline
        :customer-id="customerId"
        :customer-name="customer?.customerName"
        @open-activity="emit('open-activity')"
        @write-followup="emit('write-followup')"
      />
    </NTabPane>
    <NTabPane name="profile" tab="资料详情">
      <CustomerInfoPanel :customer="customer" @edit="emit('edit')" />
    </NTabPane>
    <NTabPane name="contact" tab="联系人" display-directive="if">
      <CustomerContactPanel :customer-id="customerId" :customer-name="customer?.customerName" />
    </NTabPane>
    <NTabPane name="subordinate" tab="下级客户" display-directive="if">
      <CustomerSubordinatePanel :customer-id="customerId" />
    </NTabPane>
    <NTabPane name="followup" tab="跟进记录" display-directive="if">
      <CustomerFollowupPanel
        :rows="followups"
        :loading="followupLoading"
        :customer-id="customerId"
        :customer-name="customer?.customerName"
      />
    </NTabPane>
    <NTabPane name="call" tab="联系记录" display-directive="if">
      <CustomerRecordPanel kind="call" :customer-id="customerId" :customer-name="customer?.customerName" />
    </NTabPane>
    <NTabPane name="task" tab="任务记录" display-directive="if">
      <CustomerRecordPanel
        kind="task"
        :customer-id="customerId"
        :customer-name="customer?.customerName"
        @add="kind => emit('add', kind)"
      />
    </NTabPane>
    <NTabPane name="workOrder" tab="工单记录" display-directive="if">
      <CustomerRecordPanel kind="workOrder" :customer-id="customerId" :customer-name="customer?.customerName" />
    </NTabPane>
    <NTabPane name="opportunity" tab="商机记录" display-directive="if">
      <CustomerBizPanel kind="opportunity" :customer-id="customerId" :customer-name="customer?.customerName" />
    </NTabPane>
    <NTabPane name="order" tab="订单记录" display-directive="if">
      <CustomerBizPanel kind="order" :customer-id="customerId" :customer-name="customer?.customerName" />
    </NTabPane>
    <NTabPane name="invoice" tab="发票记录" display-directive="if">
      <CustomerRecordPanel kind="invoice" :customer-id="customerId" :customer-name="customer?.customerName" />
    </NTabPane>
    <NTabPane name="refund" tab="退款记录" display-directive="if">
      <CustomerRecordPanel kind="refund" :customer-id="customerId" :customer-name="customer?.customerName" />
    </NTabPane>
    <NTabPane name="expense" tab="费用记录" display-directive="if">
      <CustomerRecordPanel
        kind="expense"
        :customer-id="customerId"
        :customer-name="customer?.customerName"
        @add="kind => emit('add', kind)"
      />
    </NTabPane>
    <NTabPane name="attachment" tab="相关附件" display-directive="if">
      <CustomerAttachmentPanel :rows="followups" />
    </NTabPane>
    <NTabPane name="ownership" tab="归属记录" display-directive="if">
      <CustomerOwnershipPanel :customer-id="customerId" />
    </NTabPane>
    <NTabPane name="oplog" tab="操作日志" display-directive="if">
      <CustomerOpLogPanel :customer-id="customerId" />
    </NTabPane>
  </NTabs>
</template>
