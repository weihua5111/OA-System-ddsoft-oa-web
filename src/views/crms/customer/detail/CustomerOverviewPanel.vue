<script setup lang="ts">
/**
 * 客户详情 · 基本信息 / 首联系人 / 相关数据
 *
 * 20261029-chenweihua：原型的「概况信息」分四块：
 * ① 基本信息（客户名称 / 系统编号 / 客户类型 / 所属行业 / 客户星级 / 客户来源 / 客户状态 / 客户归属）
 * ② 首联系人（一张表 + 编辑 / 详情 / 拨打 / 短信 / 发送邮件）
 * ③ 相关数据（14 个「XX条」指标块）
 * ④ 客户动态（时间轴，写在 CustomerDynamicTimeline 里）
 *
 * 20261123-chenweihua：前三块从「概况信息」页签挪到顶部客户卡片的操作按钮行下方
 * （由 index.vue 挂载），打开详情即可见；「客户动态」仍留在「概况信息」页签
 * （CustomerDetailTabs 直接挂 CustomerDynamicTimeline），本组件不再包含它。
 *
 * 20261123-chenweihua：「相关数据」14 个指标块改卡片样式（表面色 + 发丝描边 + 8px 圆角 + 轻阴影，
 * 左对齐、数值加大加粗），与工作台指标卡视觉统一；列数随容器宽度自适应。
 */
import { computed, onMounted, ref, watch } from 'vue';
import { useMessage } from 'naive-ui';
import {
  crmCallRecordApi,
  crmContactApi,
  crmExpenseApi,
  crmFollowupApi,
  crmInvoiceApi,
  crmOpportunityApi,
  crmOrderApi,
  crmRefundApi,
  crmSmsRecordApi,
  crmTaskApi,
  crmWorkOrderApi
} from '@/service/api/crms';
import { CRM_CUSTOMER_SOURCE_LABEL, CRM_CUSTOMER_STATUS_LABEL, CRM_CUSTOMER_TYPE_LABEL } from '@/types/api/crms';
import { crmLabel } from '@/views/crms/utils/dict';
import { formatCrmDate, formatCrmText } from '@/views/crms/utils/format';
import type { CrmContact, CrmCustomer } from '@/types/api/crms';
import { fetchCustomerContacts, fetchCustomerFollowups } from './useCrmCustomerRelated';

interface Props {
  customer: CrmCustomer | null;
}

const props = defineProps<Props>();

const message = useMessage();

/** 首联系人 */
const firstContact = ref<CrmContact | null>(null);

/** 相关数据的计数 */
const counts = ref<Record<string, number>>({
  contact: 0,
  followup: 0,
  call: 0,
  sms: 0,
  task: 0,
  workOrder: 0,
  refund: 0,
  opportunity: 0,
  order: 0,
  invoice: 0,
  expense: 0,
  attachment: 0,
  ownership: 0,
  oplog: 0
});

/** 首联系人：按客户取联系人列表，优先匹配客户卡片上的首联系人 */
async function loadContact(): Promise<void> {
  const customerId = props.customer?.id;
  if (!customerId) return;
  try {
    // 与动态时间线共用一次查询（同样的 customerId + 前 50 行），不再各打一遍
    const rows = await fetchCustomerContacts(customerId);
    const name = props.customer?.firstContactName;
    firstContact.value = rows.find(row => row.contactName === name) ?? rows[0] ?? null;
  } catch {
    // 20261029-chenweihua：请求层已冒泡，这里保留原值不塞空对象。
  }
}

/**
 * 相关数据计数。
 *
 * 20261029-chenweihua：每项只取第一页（pageSize=1）拿 total ——
 * 原型这一段要的是「有多少条」，不是明细。
 *
 * 20261106-chenweihua（审计 F3）：跟进这一项原来按 pageSize=50 拉整页，只为了数附件，
 * 而动态时间线同一次挂载里也用 pageSize=50 拉同一批 ⇒ 普查里这条出现两次。
 * 现在计数只取 total（pageSize=1），附件数复用时间线那一份前 50 条，
 * 两条查询各自回到自己该在的重量级。
 */
async function loadCounts(): Promise<void> {
  const customerId = props.customer?.id;
  if (!customerId) return;
  try {
    const [contact, followup, followupRows, call, sms, task, workOrder, refund, opportunity, order, invoice, expense] =
      await Promise.all([
        crmContactApi.page({ customerId, pageNum: 1, pageSize: 1 }),
        crmFollowupApi.page({ bizType: 'customer', bizId: customerId, pageNum: 1, pageSize: 1 }),
        fetchCustomerFollowups(customerId),
        crmCallRecordApi.page({ bizType: 'customer', bizId: customerId, pageNum: 1, pageSize: 1 }),
        crmSmsRecordApi.page({ bizType: 'customer', bizId: customerId, pageNum: 1, pageSize: 1 }),
        crmTaskApi.page({ bizType: 'customer', bizId: customerId, pageNum: 1, pageSize: 1 }),
        crmWorkOrderApi.page({ customerId, pageNum: 1, pageSize: 1 }),
        crmRefundApi.page({ customerId, pageNum: 1, pageSize: 1 }),
        crmOpportunityApi.page({ customerId, pageNum: 1, pageSize: 1 }),
        crmOrderApi.page({ customerId, pageNum: 1, pageSize: 1 }),
        crmInvoiceApi.page({ customerId, pageNum: 1, pageSize: 1 }),
        crmExpenseApi.page({ customerId, pageNum: 1, pageSize: 1 })
      ]);
    const attachments = followupRows.reduce((sum, row) => sum + (row.attachments ?? []).length, 0);
    counts.value = {
      contact: contact.total,
      followup: followup.total,
      call: call.total,
      sms: sms.total,
      task: task.total,
      workOrder: workOrder.total,
      refund: refund.total,
      opportunity: opportunity.total,
      order: order.total,
      invoice: invoice.total,
      expense: expense.total,
      attachment: attachments,
      ownership: 1,
      oplog: 0
    };
  } catch {
    // 20261029-chenweihua：请求层已冒泡，这里保留上一次计数。
  }
}

/** 指标块（卡片式「名称 + N条」，列数随容器宽度自适应） */
const tiles = computed(() => [
  { key: 'contact', label: '联系人' },
  { key: 'followup', label: '跟进记录' },
  { key: 'call', label: '电话记录' },
  { key: 'sms', label: '短信记录' },
  { key: 'task', label: '任务记录' },
  { key: 'workOrder', label: '工单记录' },
  { key: 'refund', label: '退款记录' },
  { key: 'opportunity', label: '商机记录' },
  { key: 'order', label: '订单记录' },
  { key: 'invoice', label: '发票记录' },
  { key: 'expense', label: '费用记录' },
  { key: 'attachment', label: '相关附件' },
  { key: 'ownership', label: '归属记录' },
  { key: 'oplog', label: '操作日志' }
]);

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

watch(
  () => props.customer?.id,
  () => {
    loadContact().catch(() => undefined);
    loadCounts().catch(() => undefined);
  }
);

onMounted(() => {
  loadContact().catch(() => undefined);
  loadCounts().catch(() => undefined);
});
</script>

<template>
  <div class="crm-customer-overview">
    <section>
      <h4 class="crm-customer-overview__title">基本信息</h4>
      <NDescriptions :column="2" bordered size="small" label-placement="left">
        <NDescriptionsItem label="客户名称：">{{ formatCrmText(customer?.customerName) }}</NDescriptionsItem>
        <NDescriptionsItem label="系统编号：">{{ formatCrmText(customer?.customerNo) }}</NDescriptionsItem>
        <NDescriptionsItem label="客户类型：">
          {{ customer ? crmLabel(CRM_CUSTOMER_TYPE_LABEL, customer.customerType) : '—' }}
        </NDescriptionsItem>
        <NDescriptionsItem label="所属行业：">{{ formatCrmText(customer?.industry) }}</NDescriptionsItem>
        <NDescriptionsItem label="客户星级：">{{ levelText }}</NDescriptionsItem>
        <NDescriptionsItem label="客户来源：">
          {{ customer?.source ? crmLabel(CRM_CUSTOMER_SOURCE_LABEL, customer.source) : '—' }}
        </NDescriptionsItem>
        <NDescriptionsItem label="客户状态：">
          {{ customer ? crmLabel(CRM_CUSTOMER_STATUS_LABEL, customer.status) : '—' }}
        </NDescriptionsItem>
        <NDescriptionsItem label="客户归属：">{{ ownerText }}</NDescriptionsItem>
      </NDescriptions>
    </section>

    <section>
      <h4 class="crm-customer-overview__title">首联系人</h4>
      <NDescriptions :column="2" bordered size="small" label-placement="left">
        <NDescriptionsItem label="联系人姓名：">
          <NSpace :size="8" align="center">
            <span>{{ formatCrmText(firstContact?.contactName ?? customer?.firstContactName) }}</span>
            <NButton size="tiny" text type="primary" @click="message.info('联系人编辑请到「联系人」页签')">
              编辑
            </NButton>
            <NButton size="tiny" text type="primary" @click="message.info('联系人详情请到「联系人」页签')">
              详情
            </NButton>
          </NSpace>
        </NDescriptionsItem>
        <NDescriptionsItem label="手机号码：">
          <NSpace :size="8" align="center">
            <span>{{ formatCrmText(firstContact?.phone ?? customer?.firstContactPhone) }}</span>
            <NButton size="tiny" text type="primary" @click="message.info('拨号需要呼叫中心通道，本轮未接入')">
              拨打
            </NButton>
            <NButton size="tiny" text type="primary" @click="message.info('请到「营销工具 / 短信群发」发送短信')">
              短信
            </NButton>
          </NSpace>
        </NDescriptionsItem>
        <NDescriptionsItem label="角色：">{{ formatCrmText(firstContact?.role) }}</NDescriptionsItem>
        <NDescriptionsItem label="部门职务：">{{ formatCrmText(firstContact?.position) }}</NDescriptionsItem>
        <NDescriptionsItem label="生日：">{{ formatCrmDate(firstContact?.birthday) }}</NDescriptionsItem>
        <NDescriptionsItem label="电子邮箱：">
          <NSpace :size="8" align="center">
            <span>{{ formatCrmText(firstContact?.email) }}</span>
            <NButton size="tiny" text type="primary" @click="message.info('请到「营销工具 / 邮件群发」发送邮件')">
              发送邮件
            </NButton>
          </NSpace>
        </NDescriptionsItem>
        <NDescriptionsItem label="固定电话">—</NDescriptionsItem>
        <NDescriptionsItem label="传真号码：">—</NDescriptionsItem>
      </NDescriptions>
    </section>

    <section>
      <h4 class="crm-customer-overview__title">相关数据</h4>
      <div class="crm-customer-overview__stats">
        <div v-for="tile in tiles" :key="tile.key" class="crm-customer-overview__tile">
          <NText depth="3">{{ tile.label }}</NText>
          <NText class="crm-customer-overview__count">{{ counts[tile.key] }}条</NText>
        </div>
      </div>
    </section>
  </div>
</template>

<style scoped>
.crm-customer-overview__title {
  padding: 4px 0;
  margin: 0 0 8px;
  font-size: 14px;
}

/* 20261123-chenweihua：列数随容器宽度自适应（原固定 7 列，窄屏会挤破） */
.crm-customer-overview__stats {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(128px, 1fr));
  gap: 12px;
}

/* 20261123-chenweihua：指标块改卡片，与工作台指标卡同口径（CRM 表面色 + 发丝描边 + 8px 圆角 + 轻阴影）。
   原 rgb(var(--n-border-color)) 是 Naive 组件内部变量，普通 div 上取不到导致描边失效，
   改用 crm-theme.css 的全局变量（暗色自动适配）；内容改左对齐 */
.crm-customer-overview__tile {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 6px;
  padding: 12px 14px;
  border: 1px solid var(--crm-hairline);
  border-radius: 8px;
  background: var(--crm-surface);
  box-shadow: 0 1px 2px rgb(0 0 0 / 4%);
}

/* 20261123-chenweihua：数值加大加粗（原 rgb(var(--n-info-color)) 同样取不到），等宽数字对齐 */
.crm-customer-overview__count {
  font-size: 20px;
  font-weight: 700;
  color: var(--crm-text);
  font-variant-numeric: tabular-nums;
}
</style>
