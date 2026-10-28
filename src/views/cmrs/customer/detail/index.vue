<script setup lang="ts">
/**
 * 客户详情（结构级 1:1 对齐 Axure 原型《概况信息》等 12 张客户详情页）
 *
 * 20261027-chenweihua：原型的客户详情是「一张客户卡片 + 16 个页签」：
 *
 * <p><b>客户卡片</b>：客户名 / 客户归属：X / 下次跟进 / 首联系人，
 * 卡面上是 移入公海 / 转移客户 / 添加协作 / 删除客户 / 编辑客户 / 重点关注 / 客户网络资讯 /
 * 写新跟进 / 发送短信 / 新建任务 / 添加⌄。
 *
 * <p><b>页签（16 个，顺序按原型）</b>：
 * 资料详情 / 跟进记录 / 概况信息 / 任务记录 / 商机记录 / 订单记录 / 费用记录 / 联系人 /
 * 下级客户 / 归属记录 / 发票记录 / 操作日志 / 联系记录 / 相关附件 / 工单记录 / 退款记录。
 *
 * <p>「跟进记录」与「相关附件」共用同一份跟进数据（附件挂在跟进记录上），
 * 所以这两页签的数据由本页统一取一次再分发，避免两份时间点不一致的快照。
 *
 * <p><b>已知差距</b>：
 * ① 「归属记录」需要归属变更流水表（后端包 BP-10），当前只显示该客户的当前归属；
 * ② 「客户网络资讯」无数据源，点开会明确说明；
 * ③ 「资料变更 / 合同」两类动态没有变更流水表与合同表，客户动态里只出跟进/商机/订单/联系人。
 */
import { computed, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useDialog, useMessage } from 'naive-ui';
import { crmCustomerApi, crmFollowupApi, moveCrmCustomerToPublic, setCrmCustomerKey } from '@/service/api/cmrs';
import { useCrmStore } from '@/store/modules/cmrs';
import { useAuth } from '@/hooks/business/auth';
import CrmPageShell from '@/views/cmrs/components/CrmPageShell.vue';
import CrmCustomerFormModal from '@/views/cmrs/customer/components/CrmCustomerFormModal.vue';
import CrmCustomerTransferModal from '@/views/cmrs/customer/components/CrmCustomerTransferModal.vue';
import OpportunityTeamModal from '@/views/cmrs/opportunity/list/components/OpportunityTeamModal.vue';
import CrmFollowupFormModal from '@/views/cmrs/followup/components/CrmFollowupFormModal.vue';
import { CUSTOMER_PERMS } from '@/views/cmrs/customer/perms';
import { FOLLOWUP_PERMS } from '@/views/cmrs/followup/perms';
import { fetchCrmUserOptions } from '@/views/cmrs/utils/crm-picker';
import type { CrmPickerOption } from '@/views/cmrs/utils/crm-picker';
import type { CrmCustomer, CrmFollowup, CrmTeamMember } from '@/types/api/cmrs';
import CustomerAttachmentPanel from './CustomerAttachmentPanel.vue';
import CustomerBizPanel from './CustomerBizPanel.vue';
import CustomerContactPanel from './CustomerContactPanel.vue';
import CustomerFollowupPanel from './CustomerFollowupPanel.vue';
import CustomerInfoPanel from './CustomerInfoPanel.vue';
import CustomerOpLogPanel from './CustomerOpLogPanel.vue';
import CustomerOverviewPanel from './CustomerOverviewPanel.vue';
import CustomerOwnershipPanel from './CustomerOwnershipPanel.vue';
import CustomerRecordPanel from './CustomerRecordPanel.vue';
import CustomerSubordinatePanel from './CustomerSubordinatePanel.vue';

defineOptions({ name: 'CrmCustomerDetail' });

const route = useRoute();
const router = useRouter();
const dialog = useDialog();
const message = useMessage();
const store = useCrmStore();
const { hasAuth } = useAuth();

const customerId = computed(() => {
  const raw = route.query.id;
  const value = Array.isArray(raw) ? raw[0] : raw;
  return typeof value === 'string' ? value : '';
});

const customer = ref<CrmCustomer | null>(null);
const loading = ref(false);
/**
 * 当前页签。
 *
 * 20261027-chenweihua：支持从路由 query 带进来（?tab=contact）——
 * 客户关怀页的「联系人详情 / 跟进记录」两个行内动作要直接落到对应的页签，
 * 否则用户点过去还得自己再点一次页签。
 */
const tab = ref(typeof route.query.tab === 'string' ? route.query.tab : 'overview');
const formShow = ref(false);
const followupShow = ref(false);
const transferShow = ref(false);
const teamShow = ref(false);
/** 协作人弹窗提交中 */
const teamSubmitting = ref(false);

const followups = ref<CrmFollowup[]>([]);
const followupLoading = ref(false);
const followupLoaded = ref(false);
const userOptions = ref<CrmPickerOption[]>([]);

async function loadCustomer(): Promise<void> {
  if (!customerId.value) return;
  loading.value = true;
  try {
    customer.value = await crmCustomerApi.detail(customerId.value);
  } catch {
    // 20261027-chenweihua：请求层已把失败冒到全局提示；这里保留原数据不塞空对象。
  } finally {
    loading.value = false;
  }
}

async function loadFollowups(force = false): Promise<void> {
  if (!customerId.value || (followupLoaded.value && !force)) return;
  followupLoading.value = true;
  try {
    const res = await crmFollowupApi.page({
      bizType: 'customer',
      bizId: customerId.value,
      pageNum: 1,
      pageSize: 50
    });
    followups.value = res.rows;
    followupLoaded.value = true;
  } catch {
    // 20261027-chenweihua：请求层已把失败冒到全局提示；这里保留原列表不塞空数组。
  } finally {
    followupLoading.value = false;
  }
}

/** 写操作后 bump：客户列表等页面 watch 到版本变化会一起刷新 */
function handleCustomerSaved(): void {
  loadCustomer().catch(() => undefined);
  store.bump();
}

function handleFollowupSaved(): void {
  loadFollowups(true).catch(() => undefined);
  store.bump();
}

function handleTabChange(value: string | number): void {
  const name = String(value);
  // 附件页签的数据也来自跟进记录，两个页签共用一次请求
  if (name === 'followup' || name === 'attachment') loadFollowups().catch(() => undefined);
}

function openEdit(): void {
  formShow.value = true;
}

function openFollowup(): void {
  followupShow.value = true;
}

function openTransfer(): void {
  transferShow.value = true;
}

function openTeam(): void {
  teamShow.value = true;
}

function goTask(): void {
  router.push({
    path: '/cmrs/office/task',
    query: {
      bizType: 'customer',
      bizId: customerId.value,
      bizName: customer.value?.customerName ?? ''
    }
  });
}

function goSms(): void {
  router.push({
    path: '/cmrs/marketing/sms-task',
    query: { targetType: 'customer', targetIds: customerId.value }
  });
}

/** 「客户网络资讯」本轮无数据源，点开明确说明而不是弹一个空白框 */
function showNews(): void {
  message.info('客户网络资讯本轮无数据源，未接入');
}

/** 移入公海 */
function handleToPublic(): void {
  const target = customer.value;
  if (!target) return;
  dialog.warning({
    title: '移入公海',
    content: `确认把客户「${target.customerName}」移入公海？移入后其他同事可领取该客户。`,
    positiveText: '确认移入',
    negativeText: '取消',
    onPositiveClick: async () => {
      try {
        await moveCrmCustomerToPublic(target.id);
        message.success('客户已移入公海');
        handleCustomerSaved();
      } catch {
        // 20261027-chenweihua：请求层已冒泡。
      }
    }
  });
}

/** 删除客户 */
function handleRemove(): void {
  const target = customer.value;
  if (!target) return;
  dialog.warning({
    title: '删除客户',
    content: `确认删除客户「${target.customerName}」？删除后不可恢复。`,
    positiveText: '确认删除',
    negativeText: '取消',
    onPositiveClick: async () => {
      try {
        await crmCustomerApi.remove(target.id);
        message.success('客户已删除');
        store.bump();
        router.push('/cmrs/customer/list');
      } catch {
        // 20261027-chenweihua：请求层已冒泡。
      }
    }
  });
}

/** 重点关注（重点客户标记） */
async function handleToggleKey(): Promise<void> {
  const target = customer.value;
  if (!target) return;
  try {
    await setCrmCustomerKey(target.id, !target.isKey);
    message.success(target.isKey ? '已取消重点关注' : '已设为重点关注');
    handleCustomerSaved();
  } catch {
    // 20261027-chenweihua：请求层已冒泡。
  }
}

/** 添加⌄ 下拉项 */
const addOptions = [
  { label: '添加联系人', key: 'contact' },
  { label: '添加商机', key: 'opportunity' },
  { label: '添加订单', key: 'order' },
  { label: '添加任务', key: 'task' }
];

function handleAdd(key: string): void {
  if (key === 'contact') {
    router.push({ path: '/cmrs/contact/list', query: { customerId: customerId.value } });
    return;
  }
  if (key === 'opportunity') {
    router.push({ path: '/cmrs/opportunity/list', query: { customerId: customerId.value } });
    return;
  }
  if (key === 'order') {
    router.push({ path: '/cmrs/order/list', query: { customerId: customerId.value } });
    return;
  }
  goTask();
}

/** 添加协作 */
async function submitTeam(team: CrmTeamMember[]): Promise<void> {
  const target = customer.value;
  if (!target) return;
  teamSubmitting.value = true;
  try {
    await crmCustomerApi.update({ id: target.id, team });
    message.success('协作人已更新');
    teamShow.value = false;
    handleCustomerSaved();
  } catch {
    // 20261027-chenweihua：请求层已冒泡。
  } finally {
    teamSubmitting.value = false;
  }
}

watch(customerId, () => {
  followupLoaded.value = false;
  followups.value = [];
  loadCustomer().catch(() => undefined);
});

onMounted(() => {
  fetchCrmUserOptions()
    .then(options => {
      userOptions.value = options;
    })
    .catch(() => {
      // 20261027-chenweihua：失败已冒泡，不塞空数组假装「没有可选人员」。
    });
  loadCustomer().catch(() => undefined);
});
</script>

<template>
  <CrmPageShell
    :title="customer?.customerName ?? '客户详情'"
    description="客户的资料、联系人、跟进与成交单据都集中在这里。"
  >
    <template #extra>
      <NButton size="small" @click="router.push('/cmrs/customer/list')">返回列表</NButton>
    </template>

    <!-- 原型的客户卡片 -->
    <NCard class="crm-customer-detail__card" size="small">
      <div class="crm-customer-detail__head">
        <div class="crm-customer-detail__identity">
          <h3 class="crm-customer-detail__name">{{ customer?.customerName ?? '—' }}</h3>
          <NText depth="3">客户归属：{{ customer?.ownerName ?? '—' }}</NText>
          <NText depth="3">下次跟进：{{ customer?.nextFollowupTime ?? '—' }}</NText>
          <NText depth="3">首联系人：{{ customer?.firstContactName ?? '—' }}</NText>
        </div>
        <NSpace :size="8" align="center" :wrap="true">
          <NButton v-if="hasAuth(CUSTOMER_PERMS.transfer.code)" size="small" @click="handleToPublic">移入公海</NButton>
          <NButton v-if="hasAuth(CUSTOMER_PERMS.transfer.code)" size="small" @click="openTransfer">转移客户</NButton>
          <NButton size="small" @click="openTeam">添加协作</NButton>
          <NButton v-if="hasAuth(CUSTOMER_PERMS.remove.code)" size="small" @click="handleRemove">删除客户</NButton>
          <NButton v-if="hasAuth(CUSTOMER_PERMS.edit.code)" size="small" @click="openEdit">编辑客户</NButton>
          <NButton size="small" @click="handleToggleKey">重点关注</NButton>
          <NButton size="small" @click="showNews">客户网络资讯</NButton>
          <NButton v-if="hasAuth(FOLLOWUP_PERMS.add.code)" size="small" type="primary" @click="openFollowup">
            写新跟进
          </NButton>
          <NButton size="small" @click="goSms">发送短信</NButton>
          <NButton size="small" @click="goTask">新建任务</NButton>
          <NDropdown :options="addOptions" @select="handleAdd">
            <NButton size="small">添加</NButton>
          </NDropdown>
        </NSpace>
      </div>
    </NCard>

    <!-- 原型的 16 个页签 -->
    <NTabs
      :value="tab"
      type="line"
      @update:value="
        v => {
          tab = String(v);
          handleTabChange(v);
        }
      "
    >
      <NTabPane name="profile" tab="资料详情">
        <CustomerInfoPanel :customer="customer" section="profile" />
      </NTabPane>
      <NTabPane name="followup" tab="跟进记录">
        <CustomerFollowupPanel :rows="followups" :loading="followupLoading" />
      </NTabPane>
      <NTabPane name="overview" tab="概况信息">
        <CustomerOverviewPanel :customer="customer" />
      </NTabPane>
      <NTabPane name="task" tab="任务记录" display-directive="if">
        <CustomerRecordPanel kind="task" :customer-id="customerId" />
      </NTabPane>
      <NTabPane name="opportunity" tab="商机记录" display-directive="if">
        <CustomerBizPanel kind="opportunity" :customer-id="customerId" />
      </NTabPane>
      <NTabPane name="order" tab="订单记录" display-directive="if">
        <CustomerBizPanel kind="order" :customer-id="customerId" />
      </NTabPane>
      <NTabPane name="expense" tab="费用记录" display-directive="if">
        <CustomerRecordPanel kind="expense" :customer-id="customerId" />
      </NTabPane>
      <NTabPane name="contact" tab="联系人" display-directive="if">
        <CustomerContactPanel :customer-id="customerId" />
      </NTabPane>
      <NTabPane name="subordinate" tab="下级客户" display-directive="if">
        <CustomerSubordinatePanel :customer-id="customerId" />
      </NTabPane>
      <NTabPane name="ownership" tab="归属记录" display-directive="if">
        <CustomerOwnershipPanel :customer="customer" />
      </NTabPane>
      <NTabPane name="invoice" tab="发票记录" display-directive="if">
        <CustomerRecordPanel kind="invoice" :customer-id="customerId" />
      </NTabPane>
      <NTabPane name="oplog" tab="操作日志" display-directive="if">
        <CustomerOpLogPanel />
      </NTabPane>
      <NTabPane name="call" tab="联系记录" display-directive="if">
        <CustomerRecordPanel kind="call" :customer-id="customerId" />
      </NTabPane>
      <NTabPane name="attachment" tab="相关附件" display-directive="if">
        <CustomerAttachmentPanel :rows="followups" />
      </NTabPane>
      <NTabPane name="workOrder" tab="工单记录" display-directive="if">
        <CustomerRecordPanel kind="workOrder" :customer-id="customerId" />
      </NTabPane>
      <NTabPane name="refund" tab="退款记录" display-directive="if">
        <CustomerRecordPanel kind="refund" :customer-id="customerId" />
      </NTabPane>
    </NTabs>

    <CrmCustomerFormModal
      :show="formShow"
      :customer="customer"
      @update:show="v => (formShow = v)"
      @saved="handleCustomerSaved"
    />
    <CrmCustomerTransferModal
      :show="transferShow"
      :customer="customer"
      @update:show="v => (transferShow = v)"
      @saved="handleCustomerSaved"
    />
    <OpportunityTeamModal
      :show="teamShow"
      :team="customer?.team ?? []"
      :user-options="userOptions"
      :submitting="teamSubmitting"
      @update:show="v => (teamShow = v)"
      @submit="submitTeam"
    />
    <CrmFollowupFormModal
      :show="followupShow"
      biz-type="customer"
      :biz-id="customerId"
      :biz-name="customer?.customerName"
      @update:show="v => (followupShow = v)"
      @saved="handleFollowupSaved"
    />
  </CrmPageShell>
</template>

<style scoped>
.crm-customer-detail__card {
  margin-bottom: 12px;
}

.crm-customer-detail__head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.crm-customer-detail__identity {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 16px;
}

.crm-customer-detail__name {
  margin: 0;
  font-size: 18px;
}
</style>
