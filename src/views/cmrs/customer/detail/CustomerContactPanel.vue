<script setup lang="ts">
/**
 * 客户联系人面板
 *
 * 20261026-chenweihua：联系人自带 customerId 维度，接口直接按客户过滤，
 * 这里不缓存全量联系人 —— 一个客户可能有几十个联系人，全量拉会让详情页首屏变慢。
 */
import { computed, onMounted, ref } from 'vue';
import type { DataTableColumns } from 'naive-ui';
import { crmContactApi } from '@/service/api/cmrs';
import { CRM_GENDER_LABEL } from '@/types/api/cmrs';
import { formatCrmDateTime, formatCrmText } from '@/views/cmrs/utils/format';
import type { CrmContact } from '@/types/api/cmrs';

interface Props {
  customerId: string;
}

const props = defineProps<Props>();

const rows = ref<CrmContact[]>([]);
const total = ref(0);
const loading = ref(false);
const page = ref(1);
const pageSize = ref(10);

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
    // 20261026-chenweihua：请求层已把失败冒到全局提示；这里保留原列表不塞空数组。
  } finally {
    loading.value = false;
  }
}

const columns = computed<DataTableColumns<CrmContact>>(() => [
  { title: '联系人', key: 'contactName', width: 120 },
  {
    title: '性别',
    key: 'gender',
    width: 80,
    render: (row: CrmContact) => (row.gender ? CRM_GENDER_LABEL[row.gender] : '—')
  },
  { title: '职位', key: 'position', width: 140, render: (row: CrmContact) => formatCrmText(row.position) },
  { title: '手机', key: 'phone', width: 140, render: (row: CrmContact) => formatCrmText(row.phone) },
  { title: '微信', key: 'wechat', width: 140, render: (row: CrmContact) => formatCrmText(row.wechat) },
  { title: '邮箱', key: 'email', width: 200, render: (row: CrmContact) => formatCrmText(row.email) },
  { title: '关键联系人', key: 'isKey', width: 100, render: (row: CrmContact) => (row.isKey ? '是' : '否') },
  {
    title: '创建时间',
    key: 'createTime',
    width: 160,
    render: (row: CrmContact) => formatCrmDateTime(row.createTime)
  }
]);

const rowKey = (row: CrmContact): string => row.id;

function handlePageChange(next: number): void {
  page.value = next;
  loadData().catch(() => undefined);
}

function handlePageSizeChange(next: number): void {
  pageSize.value = next;
  page.value = 1;
  loadData().catch(() => undefined);
}

const pagination = computed(() => ({
  page: page.value,
  pageSize: pageSize.value,
  itemCount: total.value,
  showSizePicker: true,
  pageSizes: [10, 20, 50],
  onChange: handlePageChange,
  onUpdatePageSize: handlePageSizeChange
}));

onMounted(() => loadData().catch(() => undefined));
</script>

<template>
  <NDataTable
    :columns="columns"
    :data="rows"
    :loading="loading"
    :row-key="rowKey"
    :scroll-x="1100"
    remote
    :pagination="pagination"
  />
</template>
