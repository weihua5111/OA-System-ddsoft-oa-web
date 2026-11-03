<script setup lang="ts">
/**
 * 客户详情 · 联系人页签
 *
 * 20261029-chenweihua：原型的列是
 * 联系人姓名 / 手机号码 / 角色 / 部门职务 / 生日 / 操作（拨打 · 短信 · 详情 · 删除），
 * 工具栏是 添加 / 发送短信 / 导出 / 删除，底栏是 全选 / 反选 + 分页器。
 *
 * <p>联系人自带 customerId 维度，接口直接按客户过滤，
 * 这里不缓存全量联系人 —— 一个客户可能有几十个联系人，全量拉会让详情页首屏变慢。
 */
import { computed, onMounted, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import { useMessage } from 'naive-ui';
import { crmContactApi } from '@/service/api/crms';
import CrmExportDropdown from '@/views/crms/components/CrmExportDropdown.vue';
import CrmContactFormModal from '@/views/crms/contact/components/CrmContactFormModal.vue';
import type { CrmContact } from '@/types/api/crms';
import { buildContactColumns, toExportColumns } from './detailColumns';
import { useCustomerDetailRemove } from './detailActions';
import CustomerDetailTablePanel from './CustomerDetailTablePanel.vue';
import type { CustomerDetailHandlers } from './detailTypes';

interface Props {
  /** 客户 id */
  customerId: string;
  /** 客户名称（新增联系人时预置关联客户） */
  customerName?: string;
}

const props = defineProps<Props>();

const router = useRouter();
const message = useMessage();
const { removeChecked } = useCustomerDetailRemove();

const rows = ref<CrmContact[]>([]);
const total = ref(0);
const loading = ref(false);
const page = ref(1);
const pageSize = ref(10);
const checkedRowKeys = ref<string[]>([]);
const formShow = ref(false);

async function loadData(): Promise<void> {
  loading.value = true;
  try {
    const res = await crmContactApi.page({
      customerId: props.customerId,
      pageNum: page.value,
      pageSize: pageSize.value
    });
    rows.value = res.rows;
    total.value = res.total;
  } catch {
    // 20261029-chenweihua：请求层已冒泡，这里保留原列表不塞空数组。
  } finally {
    loading.value = false;
  }
}

/** 拨打：交给系统拨号器（与联系人列表页同一口径） */
function handleCall(phone?: string | null): void {
  if (!phone) {
    message.warning('该联系人没有登记手机号');
    return;
  }
  window.location.href = `tel:${phone}`;
}

/** 短信：跳到短信任务页并带上收件人 */
function handleSms(id: string): void {
  router.push({ path: '/crms/marketing/sms-task', query: { targetType: 'contact', targetIds: id } });
}

/** 删除单条 */
async function removeOne(id: string): Promise<void> {
  await crmContactApi.remove(id);
  loadData().catch(() => undefined);
}

/** 行内动作 */
const handlers = computed<CustomerDetailHandlers>(() => ({
  onCall: phone => handleCall(phone),
  onSms: phone => handleSms(phone ?? ''),
  onDetail: id => router.push({ path: '/crms/contact/detail', query: { id } }),
  onRemove: id => {
    removeOne(id).catch(() => undefined);
  }
}));

const columns = computed(() => buildContactColumns(handlers.value));
const exportColumns = computed(() => toExportColumns(columns.value));
const exportQuery = computed<Record<string, unknown>>(() => ({ customerId: props.customerId }));

/** 工具栏「发送短信」：勾选一行才能发 */
function handleSendSms(): void {
  const row = rows.value.find(item => checkedRowKeys.value.includes(item.id));
  if (!row) {
    message.warning('请先勾选一位联系人');
    return;
  }
  handleSms(row.id);
}

/** 工具栏「删除」 */
function handleBatchRemove(): void {
  removeChecked({
    keys: checkedRowKeys.value,
    label: '联系人',
    remove: removeOne,
    onDone: () => {
      checkedRowKeys.value = [];
      loadData().catch(() => undefined);
    }
  });
}

/** 底栏「全选」 */
function handleSelectAll(): void {
  checkedRowKeys.value = rows.value.map(row => row.id);
}

/** 底栏「反选」 */
function handleInvert(): void {
  const selected = new Set(checkedRowKeys.value);
  checkedRowKeys.value = rows.value.filter(row => !selected.has(row.id)).map(row => row.id);
}

function handlePageChange(next: number): void {
  page.value = next;
  loadData().catch(() => undefined);
}

function handlePageSizeChange(next: number): void {
  pageSize.value = next;
  page.value = 1;
  loadData().catch(() => undefined);
}

/**
 * 新增联系人时的预置对象。
 *
 * 20261029-chenweihua：弹窗以 `contact.id` 判断新增 / 编辑，
 * 这里给一个**没有 id** 的对象就能走「新增」分支，同时把关联客户预置好 ——
 * 用户不用在一大堆客户里再找一次当前客户。
 */
const presetContact = computed(
  () =>
    ({
      id: undefined,
      customerId: props.customerId,
      customerName: props.customerName ?? '',
      contactName: '',
      isKey: false
    }) as unknown as CrmContact
);

watch(
  () => props.customerId,
  () => {
    page.value = 1;
    checkedRowKeys.value = [];
    loadData().catch(() => undefined);
  }
);

onMounted(() => loadData().catch(() => undefined));
</script>

<template>
  <div>
    <CustomerDetailTablePanel
      title="联系人"
      :columns="columns"
      :data="rows"
      :loading="loading"
      :page="page"
      :page-size="pageSize"
      :total="total"
      :checked-row-keys="checkedRowKeys"
      :scroll-x="880"
      @update:checked-row-keys="v => (checkedRowKeys = v)"
      @update:page="handlePageChange"
      @update:page-size="handlePageSizeChange"
      @select-all="handleSelectAll"
      @invert="handleInvert"
    >
      <template #toolbar>
        <NButton type="primary" @click="formShow = true">添加</NButton>
        <NButton type="primary" @click="handleSendSms">发送短信 ▾</NButton>
        <CrmExportDropdown module="contact" :query="exportQuery" :columns="exportColumns" file-name="客户联系人" />
        <NButton type="primary" @click="handleBatchRemove">删除</NButton>
      </template>
    </CustomerDetailTablePanel>

    <CrmContactFormModal
      :show="formShow"
      :contact="presetContact"
      @update:show="v => (formShow = v)"
      @saved="loadData"
    />
  </div>
</template>
