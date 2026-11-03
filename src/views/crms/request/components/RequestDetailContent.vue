<script setup lang="ts">
/**
 * 申请单详情内容（基本信息 / 申请动态 / 审批信息）
 *
 * 20261103-chenweihua（BP-03）：
 * 原型的十张申请单详情页是**整页**版式，但列表页点「详情」在 CRM 里也更贴近「弹窗看一眼」。
 * 两种载体共用这一份内容组件 —— 版式外壳不同，里面那三块一模一样，
 * 各写一份必然出现「弹窗少了审批信息、独立页少了申请动态」。
 */
import { computed } from 'vue';
import { NDescriptions, NDescriptionsItem, NTimeline, NTimelineItem } from 'naive-ui';
import type { CrmApproval } from '@/types/api/crms';
import type { CrmApplyKind } from '@/views/crms/components/approval-fields';
import { buildApplyAuditInfo, buildApplyBaseInfo, buildApplyTimeline } from './detailSections';

interface Props {
  /** 审批单 */
  approval: CrmApproval | null;
  /** 申请类型：决定「基本信息」区渲染哪些字段 */
  kind: CrmApplyKind;
}

const props = defineProps<Props>();

const baseInfo = computed(() => buildApplyBaseInfo(props.approval, props.kind));
const auditInfo = computed(() => buildApplyAuditInfo(props.approval));
const timeline = computed(() => buildApplyTimeline(props.approval));
</script>

<template>
  <div class="crm-request-detail-content">
    <section>
      <h4 class="crm-request-detail-content__section">基本信息</h4>
      <NDescriptions label-placement="left" bordered :column="2" size="small">
        <NDescriptionsItem v-for="item in baseInfo" :key="item.key" :label="item.label">
          {{ item.value }}
        </NDescriptionsItem>
      </NDescriptions>
    </section>

    <section>
      <h4 class="crm-request-detail-content__section">申请动态</h4>
      <NTimeline>
        <NTimelineItem
          v-for="(item, index) in timeline"
          :key="index"
          :title="item.title"
          :content="item.content"
          :time="item.time"
        />
      </NTimeline>
    </section>

    <section>
      <h4 class="crm-request-detail-content__section">审批信息</h4>
      <NDescriptions label-placement="left" bordered :column="2" size="small">
        <NDescriptionsItem v-for="item in auditInfo" :key="item.key" :label="item.label">
          {{ item.value }}
        </NDescriptionsItem>
      </NDescriptions>
    </section>
  </div>
</template>

<style scoped>
.crm-request-detail-content {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.crm-request-detail-content__section {
  margin: 0 0 8px;
  font-size: 14px;
  font-weight: 600;
}
</style>
