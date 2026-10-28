<script setup lang="ts">
/**
 * 客户详情 · 概况信息面板
 *
 * 20261027-chenweihua：原型的「概况信息」页签分四块：
 * ① 基本信息（客户名称 / 系统编号 / 客户类型 / 所属行业 / 客户星级 / 客户来源 / 客户状态 / 客户归属）
 * ② 首联系人（一张表 + 编辑 / 详情 / 拨打 / 短信 / 发送邮件）
 * ③ 相关数据（指标卡 + 查看详情 / 查看更多）
 * ④ 客户动态（时间轴，写在 CustomerDynamicTimeline 里）
 *
 * <p>四块拆成四个小标题而不是一整屏表格 ——
 * 「他在哪、归谁」和「最近发生了什么」是两种阅读节奏，混在一起会互相干扰。
 */
import { computed } from 'vue';
import { CRM_CUSTOMER_SOURCE_LABEL, CRM_CUSTOMER_STATUS_LABEL, CRM_CUSTOMER_TYPE_LABEL } from '@/types/api/cmrs';
import {
  formatCrmAmount,
  formatCrmDate,
  formatCrmDateTime,
  formatCrmNumber,
  formatCrmText
} from '@/views/cmrs/utils/format';
import type { CrmCustomer } from '@/types/api/cmrs';
import CustomerDynamicTimeline from './CustomerDynamicTimeline.vue';

interface Props {
  customer: CrmCustomer | null;
}

const props = defineProps<Props>();

/** 星级文案 */
const levelText = computed(() => (props.customer ? `${props.customer.level} 星` : '—'));

/** 客户归属文案（原型是「赵小刚 (已锁定，保护到期时间10/30)」） */
const ownerText = computed(() => {
  const customer = props.customer;
  if (!customer) return '—';
  const owner = formatCrmText(customer.ownerName);
  if (!customer.protectFlag) return owner;
  return `${owner}（已锁定，保护到期时间${formatCrmDate(customer.protectExpireDate)}）`;
});
</script>

<template>
  <div class="crm-customer-overview">
    <section>
      <h4 class="crm-customer-overview__title">基本信息</h4>
      <NDescriptions :column="3" bordered size="small" label-placement="left">
        <NDescriptionsItem label="客户名称">{{ formatCrmText(customer?.customerName) }}</NDescriptionsItem>
        <NDescriptionsItem label="系统编号">{{ formatCrmText(customer?.customerNo) }}</NDescriptionsItem>
        <NDescriptionsItem label="客户类型">
          {{ customer ? CRM_CUSTOMER_TYPE_LABEL[customer.customerType] : '—' }}
        </NDescriptionsItem>
        <NDescriptionsItem label="所属行业">{{ formatCrmText(customer?.industry) }}</NDescriptionsItem>
        <NDescriptionsItem label="客户星级">{{ levelText }}</NDescriptionsItem>
        <NDescriptionsItem label="客户来源">
          {{ customer?.source ? CRM_CUSTOMER_SOURCE_LABEL[customer.source] : '—' }}
        </NDescriptionsItem>
        <NDescriptionsItem label="客户状态">
          {{ customer ? CRM_CUSTOMER_STATUS_LABEL[customer.status] : '—' }}
        </NDescriptionsItem>
        <NDescriptionsItem label="客户归属" :span="2">{{ ownerText }}</NDescriptionsItem>
      </NDescriptions>
    </section>

    <section>
      <h4 class="crm-customer-overview__title">首联系人</h4>
      <NDescriptions :column="3" bordered size="small" label-placement="left">
        <NDescriptionsItem label="联系人姓名">{{ formatCrmText(customer?.firstContactName) }}</NDescriptionsItem>
        <NDescriptionsItem label="手机号码">{{ formatCrmText(customer?.firstContactPhone) }}</NDescriptionsItem>
        <NDescriptionsItem label="角色 / 部门职务 / 生日">
          <NText depth="3">见「联系人」页签</NText>
        </NDescriptionsItem>
      </NDescriptions>
    </section>

    <section>
      <h4 class="crm-customer-overview__title">相关数据</h4>
      <div class="crm-customer-overview__stats">
        <NStatistic label="跟进次数" :value="formatCrmNumber(customer?.followupCount ?? 0)" />
        <NStatistic label="成交次数" :value="formatCrmNumber(customer?.dealCount ?? 0)" />
        <NStatistic label="成交金额" :value="formatCrmAmount(customer?.totalAmount ?? 0)" />
        <NStatistic label="最近跟进" :value="formatCrmDateTime(customer?.lastFollowupTime)" />
      </div>
    </section>

    <section>
      <h4 class="crm-customer-overview__title">客户动态</h4>
      <CustomerDynamicTimeline :customer-id="customer?.id ?? ''" />
    </section>
  </div>
</template>

<style scoped>
.crm-customer-overview__title {
  padding: 4px 0;
  margin: 0 0 8px;
  font-size: 14px;
}

.crm-customer-overview__stats {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 12px;
}
</style>
