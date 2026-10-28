<script setup lang="ts">
/**
 * 客户概况 / 资料面板
 *
 * 20261026-chenweihua：概况放「现在怎么样」（状态、跟进、成交），资料放「他是谁」（工商与地址），
 * 两块混在一起会让销售在跟进前还要在一堆地址里找状态。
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

interface Props {
  customer: CrmCustomer | null;
  /** overview = 概况；profile = 客户资料 */
  section: 'overview' | 'profile';
}

const props = defineProps<Props>();

const teamText = computed(() => (props.customer?.team ?? []).map(member => member.name).join('、') || '—');
</script>

<template>
  <div class="crm-customer-info">
    <template v-if="section === 'overview'">
      <NDescriptions :column="3" bordered size="small" label-placement="left">
        <NDescriptionsItem label="客户编号">{{ customer?.customerNo ?? '—' }}</NDescriptionsItem>
        <NDescriptionsItem label="客户名称">{{ customer?.customerName ?? '—' }}</NDescriptionsItem>
        <NDescriptionsItem label="客户类型">
          {{ customer ? CRM_CUSTOMER_TYPE_LABEL[customer.customerType] : '—' }}
        </NDescriptionsItem>
        <NDescriptionsItem label="客户状态">
          {{ customer ? CRM_CUSTOMER_STATUS_LABEL[customer.status] : '—' }}
        </NDescriptionsItem>
        <NDescriptionsItem label="客户来源">
          {{ customer?.source ? CRM_CUSTOMER_SOURCE_LABEL[customer.source] : '—' }}
        </NDescriptionsItem>
        <NDescriptionsItem label="客户星级">{{ customer ? `${customer.level} 星` : '—' }}</NDescriptionsItem>
        <NDescriptionsItem label="负责人">{{ formatCrmText(customer?.ownerName) }}</NDescriptionsItem>
        <NDescriptionsItem label="所属部门">{{ formatCrmText(customer?.deptName) }}</NDescriptionsItem>
        <NDescriptionsItem label="协作人">{{ teamText }}</NDescriptionsItem>
        <NDescriptionsItem label="重点客户">{{ customer?.isKey ? '是' : '否' }}</NDescriptionsItem>
        <NDescriptionsItem label="公海客户">{{ customer?.isPublic ? '是' : '否' }}</NDescriptionsItem>
        <NDescriptionsItem label="保护客户">
          {{ customer?.protectFlag ? `是（至 ${formatCrmDate(customer.protectExpireDate)}）` : '否' }}
        </NDescriptionsItem>
        <NDescriptionsItem label="最近跟进">{{ formatCrmDateTime(customer?.lastFollowupTime) }}</NDescriptionsItem>
        <NDescriptionsItem label="下次跟进">{{ formatCrmDateTime(customer?.nextFollowupTime) }}</NDescriptionsItem>
        <NDescriptionsItem label="创建时间">{{ formatCrmDateTime(customer?.createTime) }}</NDescriptionsItem>
      </NDescriptions>

      <div class="crm-customer-info__stats">
        <NStatistic label="跟进次数" :value="formatCrmNumber(customer?.followupCount ?? 0)" />
        <NStatistic label="成交次数" :value="formatCrmNumber(customer?.dealCount ?? 0)" />
        <NStatistic label="成交金额" :value="formatCrmAmount(customer?.totalAmount ?? 0)" />
      </div>
    </template>

    <template v-else>
      <NDescriptions :column="3" bordered size="small" label-placement="left">
        <NDescriptionsItem label="所属行业">{{ formatCrmText(customer?.industry) }}</NDescriptionsItem>
        <NDescriptionsItem label="企业规模">{{ formatCrmText(customer?.scale) }}</NDescriptionsItem>
        <NDescriptionsItem label="法定代表人">{{ formatCrmText(customer?.legalPerson) }}</NDescriptionsItem>
        <NDescriptionsItem label="注册资本">
          {{
            customer?.registerCapital === null || customer?.registerCapital === undefined
              ? '—'
              : formatCrmAmount(customer.registerCapital)
          }}
        </NDescriptionsItem>
        <NDescriptionsItem label="成立日期">{{ formatCrmDate(customer?.establishDate) }}</NDescriptionsItem>
        <NDescriptionsItem label="税号">{{ formatCrmText(customer?.taxNo) }}</NDescriptionsItem>
        <NDescriptionsItem label="开户银行">{{ formatCrmText(customer?.bankName) }}</NDescriptionsItem>
        <NDescriptionsItem label="银行账号">{{ formatCrmText(customer?.bankAccount) }}</NDescriptionsItem>
        <NDescriptionsItem label="官网">{{ formatCrmText(customer?.website) }}</NDescriptionsItem>
        <NDescriptionsItem label="省份">{{ formatCrmText(customer?.province) }}</NDescriptionsItem>
        <NDescriptionsItem label="城市">{{ formatCrmText(customer?.city) }}</NDescriptionsItem>
        <NDescriptionsItem label="区县">{{ formatCrmText(customer?.district) }}</NDescriptionsItem>
        <NDescriptionsItem label="详细地址" :span="3">{{ formatCrmText(customer?.address) }}</NDescriptionsItem>
        <NDescriptionsItem label="备注" :span="3">{{ formatCrmText(customer?.remark) }}</NDescriptionsItem>
      </NDescriptions>
    </template>
  </div>
</template>

<style scoped>
.crm-customer-info__stats {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 12px;
  margin-top: 16px;
}
</style>
