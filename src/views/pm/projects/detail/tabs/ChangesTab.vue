<script setup lang="ts">
// 20261127-chenweihua：变更 tab——变更请求表 + 新建（影响五项必填）+ 详情抽屉 + CCB 决议；
// 批准后提示去基线 tab 重设留痕（契约：批准的范围/进度变更触发重设基线）。
import { h, onMounted, reactive, ref } from 'vue';
import { useRouter } from 'vue-router';
import { NButton, NPopconfirm, NSpace, NTag, useDialog, useMessage } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import dayjs from 'dayjs';
import { RefreshOutline } from '@vicons/ionicons5';
import { pmChangeApi } from '@/service/api/pm';
import { requestErrorText } from '@/utils/info';
import type { PmChange } from '@/types/api/pm';
import { pmSettle } from '../../components/pm-data';
import ChangeFormModal from '../components/risk/ChangeFormModal.vue';
import ChangeDetailDrawer from '../components/risk/ChangeDetailDrawer.vue';
import ChangeDecideModal from '../components/risk/ChangeDecideModal.vue';
import { CHANGE_STATUS_OPTIONS, changeStatusTagType, cnOf } from '../components/risk/riskShared';

const props = defineProps<{ projectId: string }>();
const message = useMessage();
const dialog = useDialog();
const router = useRouter();

const loading = ref(false);
const loadFailed = ref(false);
const rows = ref<PmChange[]>([]);
const statusFilter = ref<string | null>(null);
const formShow = ref(false);
const editing = ref<PmChange | null>(null);
const drawerShow = ref(false);
const detailId = ref<string | null>(null);
const decideShow = ref(false);
const deciding = ref<PmChange | null>(null);

const pagination = reactive({
  page: 1,
  pageSize: 20,
  itemCount: 0,
  showSizePicker: true,
  pageSizes: [10, 20, 50],
  prefix: (info: { itemCount?: number }) => `共 ${info.itemCount ?? 0} 项`
});

async function load() {
  loading.value = true;
  loadFailed.value = false;
  const res = await pmSettle(() =>
    pmChangeApi.page({
      projectId: props.projectId,
      pageNum: pagination.page,
      pageSize: pagination.pageSize,
      status: statusFilter.value || undefined
    })
  );
  loading.value = false;
  if (!res.ok) {
    loadFailed.value = true;
    return;
  }
  rows.value = res.data?.rows ?? [];
  pagination.itemCount = Number(res.data?.total ?? 0);
}

function reloadFromFirst() {
  pagination.page = 1;
  load();
}

function onPageChange(page: number) {
  pagination.page = page;
  load();
}

function onPageSizeChange(pageSize: number) {
  pagination.pageSize = pageSize;
  pagination.page = 1;
  load();
}

function openCreate() {
  editing.value = null;
  formShow.value = true;
}

function openEdit(row: PmChange) {
  editing.value = row;
  formShow.value = true;
}

function openDetail(row: PmChange) {
  detailId.value = String(row.id);
  drawerShow.value = true;
}

function openDecide(row: PmChange) {
  deciding.value = row;
  decideShow.value = true;
}

function onDecided(result: string) {
  load();
  if (result === 'approved') {
    dialog.success({
      title: '变更已批准',
      content: '涉及范围/进度变化的变更需重设基线留痕（版本 +1），可去「基线」tab 执行重设。',
      positiveText: '去基线 tab',
      negativeText: '稍后处理',
      onPositiveClick: () => {
        router.push(`/pm/projects/detail/${props.projectId}?tab=baselines`);
      }
    });
  }
}

async function doRemove(row: PmChange) {
  const res = await pmSettle(() => pmChangeApi.remove(String(row.id)));
  if (!res.ok) {
    message.error(requestErrorText(res.error, '删除失败'));
    return;
  }
  message.success('变更已删除');
  await load();
}

// 渲染函数里 N 组件必须显式 import（unplugin 只解析模板），与 task 簇 taskColumns 同口径
const columns: DataTableColumns<PmChange> = [
  { title: '编号', key: 'changeCode', width: 88 },
  {
    title: '标题',
    key: 'title',
    minWidth: 220,
    ellipsis: { tooltip: true },
    render: r => h(NButton, { text: true, size: 'small', onClick: () => openDetail(r) }, () => r.title)
  },
  { title: '来源', key: 'source', width: 120, render: r => r.source || '—' },
  {
    title: '状态',
    key: 'status',
    width: 90,
    render: r =>
      h(NTag, { size: 'small', bordered: false, type: changeStatusTagType(r.status) }, () =>
        cnOf(CHANGE_STATUS_OPTIONS, r.status)
      )
  },
  { title: '决议人', key: 'decidedName', width: 90, render: r => r.decidedName || '—' },
  {
    title: '决议时间',
    key: 'decidedAt',
    width: 150,
    render: r => (r.decidedAt ? dayjs(r.decidedAt).format('YYYY-MM-DD HH:mm') : '—')
  },
  {
    title: '操作',
    key: 'actions',
    width: 210,
    fixed: 'right',
    render: r =>
      h(NSpace, { size: 4 }, () => [
        h(NButton, { size: 'tiny', quaternary: true, onClick: () => openDetail(r) }, () => '详情'),
        r.status === 'pending'
          ? h(NButton, { size: 'tiny', quaternary: true, type: 'primary', onClick: () => openDecide(r) }, () => '决议')
          : null,
        r.status === 'pending'
          ? h(NButton, { size: 'tiny', quaternary: true, onClick: () => openEdit(r) }, () => '编辑')
          : null,
        h(
          NPopconfirm,
          { onPositiveClick: () => doRemove(r) },
          {
            trigger: () => h(NButton, { size: 'tiny', quaternary: true, type: 'error' }, () => '删除'),
            default: () => '确认删除该变更请求？'
          }
        )
      ])
  }
];

onMounted(() => {
  load();
});
</script>

<template>
  <div class="changes-tab pv-panel">
    <div class="toolbar">
      <NSelect
        v-model:value="statusFilter"
        :options="CHANGE_STATUS_OPTIONS"
        placeholder="全部状态"
        clearable
        class="filter-select"
        @update:value="reloadFromFirst"
      />
      <span class="toolbar-hint">影响分析五项必填；仅待决议的变更可编辑/决议</span>
      <NButton size="small" quaternary :loading="loading" @click="load">
        <template #icon>
          <NIcon><RefreshOutline /></NIcon>
        </template>
        刷新
      </NButton>
      <NButton size="small" type="primary" @click="openCreate">新建变更</NButton>
    </div>

    <NSpin :show="loading">
      <div class="table-body">
        <NResult v-if="loadFailed" status="error" title="变更请求加载失败" description="网络或服务异常，请重试">
          <template #footer>
            <NButton @click="load">重试</NButton>
          </template>
        </NResult>
        <NEmpty v-else-if="!loading && rows.length === 0" description="暂无变更请求，范围/进度/成本变化走变更单">
          <template #extra>
            <NButton size="small" type="primary" @click="openCreate">新建变更</NButton>
          </template>
        </NEmpty>
        <NDataTable
          v-else
          remote
          :columns="columns"
          :data="rows"
          :pagination="pagination"
          :bordered="false"
          :scroll-x="1060"
          size="small"
          :row-key="(r: PmChange) => String(r.id)"
          @update:page="onPageChange"
          @update:page-size="onPageSizeChange"
        />
      </div>
    </NSpin>

    <ChangeFormModal v-model:show="formShow" :project-id="projectId" :change="editing" @saved="load" />
    <ChangeDetailDrawer v-model:show="drawerShow" :change-id="detailId" />
    <ChangeDecideModal v-model:show="decideShow" :change="deciding" @decided="onDecided" />
  </div>
</template>

<style scoped>
.toolbar {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 12px;
  flex-wrap: wrap;
}
.filter-select {
  width: 160px;
}
.toolbar-hint {
  flex: 1;
  font-size: 12px;
  color: var(--text-3);
  text-align: right;
}
.table-body {
  min-height: 200px;
}
.changes-tab :deep(.n-data-table .n-data-table-td) {
  padding-top: 12px;
  padding-bottom: 12px;
}
</style>
