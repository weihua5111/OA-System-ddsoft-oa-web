<script setup lang="ts">
/**
 * 客户详情（结构级 1:1 对齐 Axure 原型《概况信息》等 17 张客户详情页）
 *
 * 20261029-chenweihua：原型的客户详情是「一张客户卡片 + 16 个页签」：
 *
 * <p><b>客户卡片</b>：客户名 / 客户归属：X / 首联系人 / 下次跟进，
 * 卡面上是 添加 / 写新跟进 / 新建任务 / 转移客户 / 移入公海 / 添加协作 /
 * 发送短信 / 重点关注 / 编辑客户 / 删除客户（顺序按原型截图，DOM 顺序与视觉顺序不一致）。
 *
 * <p><b>页签（16 个，顺序按原型截图）</b>：
 * 概况信息 / 资料详情 / 联系人 / 下级客户 / 跟进记录 / 联系记录 / 任务记录 / 工单记录 /
 * 商机记录 / 订单记录 / 发票记录 / 退款记录 / 费用记录 / 相关附件 / 归属记录 / 操作日志。
 *
 * <p>原型里另有三张不是页签而是独立页：活动详情、资料详情_1（对手资料）、添加资料（添加对手）。
 * 活动详情做成弹窗（先列活动再进详情），对手资料与添加对手挂在「资料详情」页签里。
 *
 * <p>「跟进记录」与「相关附件」共用同一份跟进数据（附件挂在跟进记录上），
 * 所以这两页签的数据由本页统一取一次再分发，避免两份时间点不一致的快照。
 *
 * <p><b>已知差距</b>：
 * ① 「归属记录」需要归属变更流水表（后端包 BP-10），当前只显示该客户的当前归属；
 * ② 「操作日志」需要变更流水表（后端包 BP-10），当前保留列位并说明没有数据源；
 * ③ 「客户网络资讯」无数据源，点开会明确说明。
 */
import { computed, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useDialog, useMessage } from 'naive-ui';
import { crmCustomerApi, setCrmCustomerKey, trashCrmCustomer } from '@/service/api/crms';
import { useCrmStore } from '@/store/modules/crms';
import { useAuth } from '@/hooks/business/auth';
import CrmPageShell from '@/views/crms/components/CrmPageShell.vue';
import CrmCustomerFormModal from '@/views/crms/customer/components/CrmCustomerFormModal.vue';
import { CUSTOMER_PERMS } from '@/views/crms/customer/perms';
import { FOLLOWUP_PERMS } from '@/views/crms/followup/perms';
import { fetchCrmUserOptions } from '@/views/crms/utils/crm-picker';
import type { CrmPickerOption } from '@/views/crms/utils/crm-picker';
import type { CrmCustomer, CrmFollowup } from '@/types/api/crms';
import { fetchCustomerFollowups } from './useCrmCustomerRelated';
import CustomerActivityDetailModal from './CustomerActivityDetailModal.vue';
import CustomerDetailTabs from './CustomerDetailTabs.vue';
import CustomerCardModals from './CustomerCardModals.vue';
import CustomerCompetitorFormModal from './CustomerCompetitorFormModal.vue';
import CustomerFollowupWriteModal from './CustomerFollowupWriteModal.vue';
import CustomerOverviewPanel from './CustomerOverviewPanel.vue';
import CustomerRecordFormModal from './CustomerRecordFormModal.vue';
import CustomerTaskFormModal from './CustomerTaskFormModal.vue';
import CustomerUploadModal from './CustomerUploadModal.vue';
import CustomerWorkOrderFormModal from './CustomerWorkOrderFormModal.vue';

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
const followups = ref<CrmFollowup[]>([]);
const followupLoading = ref(false);
const followupLoaded = ref(false);
const userOptions = ref<CrmPickerOption[]>([]);

/** 弹窗状态 */
const formShow = ref(false);
const transferShow = ref(false);
const publicShow = ref(false);
const teamShow = ref(false);
const followupWriteShow = ref(false);
const activityShow = ref(false);
const uploadShow = ref(false);
const competitorFormShow = ref(false);
const recordFormShow = ref(false);
const recordFormKind = ref<'invoice' | 'expense'>('invoice');
const workOrderFormShow = ref(false);
const taskFormShow = ref(false);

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
    // 与概览面板/动态时间线共用一次查询；写操作后 force=true 一定重新打
    followups.value = await fetchCustomerFollowups(customerId.value, force);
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

/** 「客户网络资讯」本轮无数据源，点开明确说明而不是弹一个空白框 */
function showNews(): void {
  message.info('客户网络资讯本轮无数据源，未接入');
}

/** 移入公海 */
function handleToPublic(): void {
  publicShow.value = true;
}

/**
 * 移入垃圾客户池（BP-10）。
 *
 * 20261103-chenweihua：原型《客户流转与保护核心模型》「删除（删除至垃圾客户池）」——
 * 客户作废后不删数据，留在垃圾池里等人领取或移回公海。
 * 保护期内的客户后端会拦（保护期的语义是「这段时间内不准动它」）。
 */
function handleTrash(): void {
  const target = customer.value;
  if (!target) return;
  dialog.warning({
    title: '移入垃圾客户池',
    content: `确认把客户「${target.customerName}」移入垃圾客户池？移入后它会从「我的客户」列表消失，可在垃圾客户页被领取或移回公海。`,
    positiveText: '确认移入',
    negativeText: '取消',
    onPositiveClick: async () => {
      try {
        await trashCrmCustomer(target.id);
        message.success('客户已移入垃圾客户池');
        handleCustomerSaved();
        router.push('/crms/customer/trash');
      } catch {
        // 20261103-chenweihua：请求层已冒泡。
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
        router.push('/crms/customer/list');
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

/**
 * 卡片「添加 ▾」的下拉项。
 *
 * 20261029-chenweihua：原型的「添加」是一个下拉，Axure 没给具体项；
 * 这里给的是客户详情页真的能做的动作（不编造点不动的入口）。
 */
const addOptions = [
  { label: '添加联系人', key: 'contact' },
  { label: '添加商机', key: 'opportunity' },
  { label: '添加订单', key: 'order' },
  { label: '添加任务', key: 'task' },
  { label: '添加发票记录', key: 'invoice' },
  { label: '添加费用记录', key: 'expense' },
  { label: '发起工单', key: 'workOrder' },
  { label: '添加资料（对手）', key: 'competitor' },
  { label: '上传附件', key: 'attachment' }
];

/** 「新建任务 ▾」的下拉项 */
const taskOptions = [
  { label: '新建任务', key: 'normal' },
  { label: '新建跟进任务', key: 'followup' }
];

function handleAdd(key: string): void {
  if (key === 'contact') {
    router.push({ path: '/crms/contact/list', query: { customerId: customerId.value } });
    return;
  }
  if (key === 'opportunity') {
    router.push({ path: '/crms/opportunity/list', query: { customerId: customerId.value } });
    return;
  }
  if (key === 'order') {
    router.push({ path: '/crms/order/list', query: { customerId: customerId.value } });
    return;
  }
  if (key === 'task') {
    taskFormShow.value = true;
    return;
  }
  if (key === 'invoice') {
    recordFormKind.value = 'invoice';
    recordFormShow.value = true;
    return;
  }
  if (key === 'expense') {
    recordFormKind.value = 'expense';
    recordFormShow.value = true;
    return;
  }
  if (key === 'workOrder') {
    workOrderFormShow.value = true;
    return;
  }
  if (key === 'competitor') {
    competitorFormShow.value = true;
    return;
  }
  uploadShow.value = true;
}

/** 「新建任务 ▾」 */
function handleTaskCreate(): void {
  taskFormShow.value = true;
}

/** 记录页签点「添加」：不同记录类型走不同的新增表单 */
function handleRecordAdd(kind: string): void {
  if (kind === 'task') {
    taskFormShow.value = true;
    return;
  }
  if (kind === 'expense') {
    recordFormKind.value = 'expense';
    recordFormShow.value = true;
  }
}

/** 资料详情页签点「编辑」 */
function handleEdit(): void {
  formShow.value = true;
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
      <NButton size="small" @click="router.push('/crms/customer/list')">返回列表</NButton>
    </template>

    <!--
      原型的客户卡片
      20261104-chenweihua：crm-detail-header-card 让这张概览卡按内容高度走，
      不被 global.css 的 `.page-host > div > div > div > .n-card { flex:1 }` 撑高
      （否则卡片被拉高，页签表格被顶下去，中间凭空一大块空白）。
    -->
    <NCard class="crm-customer-detail__card crm-detail-header-card" size="small">
      <div class="crm-customer-detail__head">
        <div class="crm-customer-detail__identity">
          <h3 class="crm-customer-detail__name">{{ customer?.customerName ?? '—' }}</h3>
          <NButton size="small" text type="primary" @click="showNews">客户网络资讯 ▾</NButton>
        </div>
        <div class="crm-customer-detail__meta">
          <NText depth="3">客户归属：{{ customer?.ownerName ?? '—' }}</NText>
          <NText depth="3">首联系人：{{ customer?.firstContactName ?? '—' }}</NText>
          <NText depth="3">下次跟进：{{ customer?.nextFollowupTime ?? '—' }}</NText>
        </div>
      </div>
      <NSpace :size="8" align="center" :wrap="true" class="crm-customer-detail__actions">
        <NDropdown :options="addOptions" @select="handleAdd">
          <NButton size="small">添加 ▾</NButton>
        </NDropdown>
        <NButton v-if="hasAuth(FOLLOWUP_PERMS.add.code)" size="small" type="primary" @click="followupWriteShow = true">
          写新跟进
        </NButton>
        <NDropdown :options="taskOptions" @select="handleTaskCreate">
          <NButton size="small">新建任务 ▾</NButton>
        </NDropdown>
        <NButton v-if="hasAuth(CUSTOMER_PERMS.transfer.code)" size="small" @click="transferShow = true">
          转移客户
        </NButton>
        <NButton v-if="hasAuth(CUSTOMER_PERMS.transfer.code)" size="small" @click="handleToPublic">移入公海</NButton>
        <NButton v-if="hasAuth(CUSTOMER_PERMS.transfer.code)" size="small" @click="handleTrash">移入垃圾池</NButton>
        <NButton size="small" @click="teamShow = true">添加协作</NButton>
        <NButton size="small" @click="router.push('/crms/marketing/sms-task')">发送短信 ▾</NButton>
        <NButton size="small" @click="handleToggleKey">重点关注</NButton>
        <NButton v-if="hasAuth(CUSTOMER_PERMS.edit.code)" size="small" @click="handleEdit">编辑客户</NButton>
        <NButton v-if="hasAuth(CUSTOMER_PERMS.remove.code)" size="small" @click="handleRemove">删除客户</NButton>
      </NSpace>
      <!-- 20261123-chenweihua：基本信息/首联系人/相关数据三块从「概况信息」页签挪到操作按钮行下方，打开详情即可见 -->
      <CustomerOverviewPanel class="crm-customer-detail__overview" :customer="customer" />
    </NCard>

    <!-- 原型的 16 个页签（顺序按原型截图，不是 DOM 顺序） -->
    <CustomerDetailTabs
      :tab="tab"
      :customer="customer"
      :customer-id="customerId"
      :followups="followups"
      :followup-loading="followupLoading"
      @update:tab="
        v => {
          tab = v;
          handleTabChange(v);
        }
      "
      @open-activity="activityShow = true"
      @write-followup="followupWriteShow = true"
      @edit="handleEdit"
      @add="kind => handleRecordAdd(kind)"
    />

    <!-- 弹窗宿主 -->
    <CrmCustomerFormModal
      :show="formShow"
      :customer="customer"
      @update:show="v => (formShow = v)"
      @saved="handleCustomerSaved"
    />
    <CustomerCardModals
      :customer="customer"
      :user-options="userOptions"
      :show-transfer="transferShow"
      :show-public="publicShow"
      :show-team="teamShow"
      @update:show-transfer="v => (transferShow = v)"
      @update:show-public="v => (publicShow = v)"
      @update:show-team="v => (teamShow = v)"
      @saved="handleCustomerSaved"
    />
    <CustomerFollowupWriteModal
      :show="followupWriteShow"
      :customer-id="customerId"
      :customer-name="customer?.customerName"
      :customer-status="customer?.status"
      @update:show="v => (followupWriteShow = v)"
      @saved="handleFollowupSaved"
    />

    <CustomerActivityDetailModal :show="activityShow" @update:show="v => (activityShow = v)" />
    <CustomerUploadModal :show="uploadShow" @update:show="v => (uploadShow = v)" />
    <CustomerCompetitorFormModal :show="competitorFormShow" @update:show="v => (competitorFormShow = v)" />
    <CustomerRecordFormModal
      :show="recordFormShow"
      :kind="recordFormKind"
      :customer-id="customerId"
      :customer-name="customer?.customerName"
      @update:show="v => (recordFormShow = v)"
      @saved="handleCustomerSaved"
    />
    <CustomerTaskFormModal
      :show="taskFormShow"
      :customer-id="customerId"
      :customer-name="customer?.customerName"
      @update:show="v => (taskFormShow = v)"
      @saved="handleCustomerSaved"
    />
    <CustomerWorkOrderFormModal
      :show="workOrderFormShow"
      :customer-id="customerId"
      :customer-name="customer?.customerName"
      @update:show="v => (workOrderFormShow = v)"
      @saved="handleCustomerSaved"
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
  align-items: center;
  gap: 12px;
}

.crm-customer-detail__meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 16px;
}

.crm-customer-detail__actions {
  margin-top: 12px;
}

/* 20261123-chenweihua：三块概况信息与上方按钮行留出间距 */
.crm-customer-detail__overview {
  margin-top: 12px;
}

.crm-customer-detail__name {
  margin: 0;
  font-size: 18px;
}
</style>
