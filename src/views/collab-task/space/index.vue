<script setup lang="ts">
/**
 * 项目空间（20261116 T0-09，ct 重构视图容器）
 * M0：列表视图 + 状态筛选 + 新建/编辑抽屉 + 分页；看板/甘特/日历同源切换在 T1-02 接入。
 * setId 经路由 query 传入（缺省=全部可见任务）。
 */
import { computed, h, onMounted, reactive, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { NButton, NDataTable, NSelect, NSpace, NTag, useMessage } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import { deleteCtTasks, fetchCtTaskPage } from '@/service/api/ct';
import type { CtStatusCode, CtTask } from '@/types/api/ct';
import { CT_STATUS_COLOR, CT_STATUS_LABEL } from '@/types/api/ct';
import CtTaskFormDrawer from '../components/CtTaskFormDrawer.vue';

const route = useRoute();
const router = useRouter();
const message = useMessage();

const setId = computed(() => String(route.query.setId ?? ''));
const loading = ref(false);
const rows = ref<CtTask[]>([]);
const total = ref(0);
const statusFilter = ref<CtStatusCode | null>(null);
const drawerShow = ref(false);
const editing = ref<CtTask | null>(null);

const pagination = reactive({ page: 1, pageSize: 20, showSizePicker: true, pageSizes: [20, 50, 100] });

const statusOptions = (Object.keys(CT_STATUS_LABEL) as CtStatusCode[]).map(code => ({
  label: CT_STATUS_LABEL[code],
  value: code
}));

async function load() {
  loading.value = true;
  try {
    const page = await fetchCtTaskPage({
      setId: setId.value || undefined,
      statusCodes: statusFilter.value ? [statusFilter.value] : undefined,
      pageNum: pagination.page,
      pageSize: pagination.pageSize
    });
    rows.value = page.rows;
    total.value = page.total;
  } catch (e) {
    message.error(e instanceof Error ? e.message : '加载失败');
  } finally {
    loading.value = false;
  }
}

function openDetail(row: CtTask) {
  router.push(`/collab-task/task/detail/${row.id}`);
}

function openCreate() {
  editing.value = null;
  drawerShow.value = true;
}

function openEdit(row: CtTask) {
  editing.value = row;
  drawerShow.value = true;
}

async function remove(row: CtTask) {
  try {
    await deleteCtTasks([row.id]);
    message.success('已删除');
    load();
  } catch (e) {
    message.error(e instanceof Error ? e.message : '删除失败');
  }
}

const columns = computed<DataTableColumns<CtTask>>(() => [
  {
    title: '标题',
    key: 'title',
    ellipsis: { tooltip: true },
    render: row => h('a', { class: 'cursor-pointer text-primary', onClick: () => openDetail(row) }, row.title)
  },
  {
    title: '状态',
    key: 'statusCode',
    width: 100,
    render: row =>
      h(
        NTag,
        {
          size: 'small',
          bordered: false,
          color: { color: `${CT_STATUS_COLOR[row.statusCode]}22`, textColor: CT_STATUS_COLOR[row.statusCode] }
        },
        () => CT_STATUS_LABEL[row.statusCode]
      )
  },
  {
    title: '优先级',
    key: 'priority',
    width: 80,
    render: row => ['低', '中', '高', '紧急'][row.priority - 1] ?? '中'
  },
  { title: '进度', key: 'progress', width: 80, render: row => `${row.progress}%` },
  { title: '截止', key: 'dueDate', width: 110, render: row => (row.dueDate ? row.dueDate.slice(0, 10) : '—') },
  {
    title: '操作',
    key: 'actions',
    width: 130,
    render: row =>
      h(NSpace, { size: 4 }, () => [
        h(NButton, { size: 'tiny', quaternary: true, onClick: () => openEdit(row) }, () => '编辑'),
        h(NButton, { size: 'tiny', quaternary: true, type: 'error', onClick: () => remove(row) }, () => '删除')
      ])
  }
]);

function onPageChange(page: number) {
  pagination.page = page;
  load();
}

function onPageSizeChange(size: number) {
  pagination.pageSize = size;
  pagination.page = 1;
  load();
}

function onSaved() {
  load();
}

onMounted(load);
</script>

<template>
  <div class="min-h-500px flex-col gap-12px p-16px">
    <div class="flex items-center justify-between">
      <h2 class="m-0 text-18px font-600">项目空间{{ setId ? `（任务集 ${setId}）` : '' }}</h2>
      <NSpace>
        <NSelect
          v-model:value="statusFilter"
          :options="statusOptions"
          placeholder="全部状态"
          clearable
          style="width: 140px"
          @update:value="
            () => {
              pagination.page = 1;
              load();
            }
          "
        />
        <NButton type="primary" @click="openCreate">新建任务</NButton>
      </NSpace>
    </div>
    <NDataTable
      remote
      :columns="columns"
      :data="rows"
      :loading="loading"
      :row-key="(row: CtTask) => row.id"
      :pagination="{
        page: pagination.page,
        pageSize: pagination.pageSize,
        itemCount: total,
        showSizePicker: pagination.showSizePicker,
        pageSizes: pagination.pageSizes,
        onUpdatePage: onPageChange,
        onUpdatePageSize: onPageSizeChange
      }"
    />
    <CtTaskFormDrawer v-model:show="drawerShow" :task="editing" :default-set-id="setId" @saved="onSaved" />
  </div>
</template>
