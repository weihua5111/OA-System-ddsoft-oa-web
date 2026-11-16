<script setup lang="ts">
// 20261116-chenweihua：数据查询系统列表页。
// 依赖：@/service/api/dataquery、@/types/api/dataquery。被依赖：/data-query/list 路由。
// 约束：删除/启停用是写操作，前端只负责发起；准入与次数口径全在后端（控制器带 @SaCheckPermission）。
import { computed, h, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import { NButton, NDataTable, NDrawer, NDrawerContent, NEmpty, NInput, NSpace, NSpin, NSwitch, NTag } from 'naive-ui';
import {
  changeDataQueryStatus,
  deleteDataQuery,
  fetchDataQueryDetail,
  fetchDataQueryList,
  fetchDataQueryLogs,
  fetchDataQueryOpenLink
} from '@/service/api/dataquery';
import type { DataQueryDetail, DataQueryListItem, DataQueryLogItem } from '@/types/api/dataquery';

const router = useRouter();

const loading = ref(false);
const rows = ref<DataQueryListItem[]>([]);
const total = ref(0);
const page = ref(1);
const pageSize = ref(10);
const keyword = ref('');

const OUTCOME_LABEL: Record<string, string> = {
  success: '查询成功',
  no_match: '未命中',
  limit_exceeded: '次数用完',
  expired: '已过截止',
  disabled: '已停用',
  bad_request: '条件不全',
  too_frequent: '过于频繁',
  login_required: '需登录'
};

async function loadList() {
  loading.value = true;
  try {
    const data = await fetchDataQueryList({
      pageNum: page.value,
      pageSize: pageSize.value,
      keyword: keyword.value || undefined
    });
    rows.value = data?.rows ?? [];
    total.value = data?.total ?? 0;
  } catch (error: any) {
    window.$message?.error(error?.message || '查询列表失败');
  } finally {
    loading.value = false;
  }
}

onMounted(loadList);

function search() {
  page.value = 1;
  loadList();
}

function onPage(value: number) {
  page.value = value;
  loadList();
}

function onPageSize(value: number) {
  pageSize.value = value;
  page.value = 1;
  loadList();
}

function goCreate() {
  router.push('/data-query/edit');
}

function goEdit(row: DataQueryListItem) {
  router.push({ path: '/data-query/edit', query: { id: row.id } });
}

function goDetail(row: DataQueryListItem) {
  router.push(`/data-query/detail/${row.id}`);
}

/** 「查询页面」= 新窗口打开公开链接（用户要求） */
async function openQueryPage(row: DataQueryListItem) {
  try {
    const path = await fetchDataQueryOpenLink(row.id);
    window.open(`${window.location.origin}${path}`, '_blank', 'noopener');
  } catch (error: any) {
    window.$message?.error(error?.message || '获取查询链接失败');
  }
}

async function toggleStatus(row: DataQueryListItem, enabled: boolean) {
  const next = enabled ? '1' : '0';
  try {
    await changeDataQueryStatus(row.id, next);
    row.status = next;
    window.$message?.success(enabled ? '已启用' : '已停用');
  } catch (error: any) {
    window.$message?.error(error?.message || '状态切换失败');
    await loadList();
  }
}

function confirmDelete(row: DataQueryListItem) {
  const run = async () => {
    try {
      await deleteDataQuery(row.id);
      window.$message?.success('已删除');
      if (rows.value.length === 1 && page.value > 1) {
        page.value -= 1;
      }
      await loadList();
    } catch (error: any) {
      window.$message?.error(error?.message || '删除失败');
    }
  };
  if (window.$dialog) {
    window.$dialog.warning({
      title: '删除确认',
      content: `删除「${row.sysName}」后，该系统的表格数据与查询链接一并失效，且不可恢复。`,
      positiveText: '删除',
      negativeText: '取消',
      onPositiveClick: run
    });
    return;
  }
  run();
}

// ---------------------------------------------------------------- 查询日志
const logVisible = ref(false);
const logLoading = ref(false);
const logRows = ref<DataQueryLogItem[]>([]);
const logTotal = ref(0);
const logPage = ref(1);
const logPageSize = ref(10);
const logTarget = ref<DataQueryListItem | null>(null);
const logDetail = ref<DataQueryDetail | null>(null);

const columnNameMap = computed(() => {
  const map = new Map<number, string>();
  logDetail.value?.queryColumns?.forEach(item => map.set(item.idx, item.name));
  return map;
});

async function openLogs(row: DataQueryListItem) {
  logTarget.value = row;
  logPage.value = 1;
  logVisible.value = true;
  logDetail.value = null;
  try {
    logDetail.value = await fetchDataQueryDetail(row.id);
  } catch {
    // 日志页不依赖详情也能看，失败不打扰
  }
  await loadLogs();
}

async function loadLogs() {
  if (!logTarget.value) return;
  logLoading.value = true;
  try {
    const data = await fetchDataQueryLogs({
      id: logTarget.value.id,
      pageNum: logPage.value,
      pageSize: logPageSize.value
    });
    logRows.value = data?.rows ?? [];
    logTotal.value = data?.total ?? 0;
  } catch (error: any) {
    window.$message?.error(error?.message || '查询日志失败');
  } finally {
    logLoading.value = false;
  }
}

function onLogPage(value: number) {
  logPage.value = value;
  loadLogs();
}

function onLogPageSize(value: number) {
  logPageSize.value = value;
  logPage.value = 1;
  loadLogs();
}

function formatConditions(item: DataQueryLogItem) {
  if (!item.conditions?.length) return '—';
  return item.conditions
    .map(condition => {
      // 日志表 conditions 是 jsonb：历史数据里 idx 可能是数字也可能是字符串，
      // 这里统一转数字再映射列名，映射不到时退回「第N列」而不是显示 undefined。
      const idx = Number(condition.idx);
      const name = columnNameMap.value.get(idx) || `第${Number.isNaN(idx) ? '?' : idx + 1}列`;
      return `${name}=${condition.value || ''}`;
    })
    .join('；');
}

const listColumns = [
  { key: 'sysName', title: '系统名', minWidth: 180, ellipsis: { tooltip: true } },
  {
    key: 'status',
    title: '状态',
    width: 92,
    render: (row: DataQueryListItem) =>
      h(NTag, { size: 'small', type: row.status === '1' ? 'success' : 'default', bordered: false }, () =>
        row.status === '1' ? '启用' : '停用'
      )
  },
  { key: 'dataRowCount', title: '数据行数', width: 96 },
  { key: 'createBy', title: '新建人', width: 110 },
  { key: 'createTime', title: '新建时间', width: 170 },
  {
    key: 'action',
    title: '操作',
    width: 380,
    render: (row: DataQueryListItem) =>
      h(NSpace, { size: 4, align: 'center' }, () => [
        h(
          NButton,
          { size: 'tiny', quaternary: true, type: 'primary', onClick: () => openQueryPage(row) },
          () => '查询页面'
        ),
        h(NSwitch, {
          size: 'small',
          value: row.status === '1',
          'onUpdate:value': (value: boolean) => toggleStatus(row, value)
        }),
        h(NButton, { size: 'tiny', quaternary: true, onClick: () => goEdit(row) }, () => '编辑'),
        h(NButton, { size: 'tiny', quaternary: true, onClick: () => openLogs(row) }, () => '日志'),
        h(NButton, { size: 'tiny', quaternary: true, onClick: () => goDetail(row) }, () => '详情'),
        h(NButton, { size: 'tiny', quaternary: true, type: 'error', onClick: () => confirmDelete(row) }, () => '删除')
      ])
  }
];

const logColumns = [
  { key: 'createTime', title: '时间', width: 165 },
  {
    key: 'subjectKey',
    title: '使用者',
    width: 140,
    render: (row: DataQueryLogItem) => `${row.subjectType === 'user' ? '用户' : 'IP'} ${row.subjectKey || '—'}`
  },
  {
    key: 'conditions',
    title: '查询条件',
    minWidth: 220,
    ellipsis: { tooltip: true },
    render: (row: DataQueryLogItem) => formatConditions(row)
  },
  { key: 'resultCount', title: '命中', width: 70 },
  {
    key: 'outcome',
    title: '结果',
    width: 100,
    render: (row: DataQueryLogItem) => OUTCOME_LABEL[row.outcome] || row.outcome
  },
  {
    key: 'deducted',
    title: '扣次',
    width: 70,
    render: (row: DataQueryLogItem) => (row.deducted ? '是' : '否')
  },
  {
    key: 'elapsedMs',
    title: '耗时',
    width: 80,
    render: (row: DataQueryLogItem) => (row.elapsedMs == null ? '—' : `${row.elapsedMs}ms`)
  }
];
</script>

<template>
  <div class="dq-page">
    <div class="dq-page__head">
      <div>
        <h2 class="dq-page__title">数据查询系统</h2>
        <p class="dq-page__tip">
          上传电子表格并配置表头与查询条件后，可用公开链接对外提供「条件全对才出数据」的查询页。
        </p>
      </div>
      <NSpace :size="10" align="center">
        <NInput
          v-model:value="keyword"
          placeholder="搜索系统名称"
          clearable
          style="width: 220px"
          @keyup.enter="search"
        />
        <NButton @click="search">搜索</NButton>
        <NButton type="primary" @click="goCreate">新建</NButton>
      </NSpace>
    </div>

    <div class="dq-card">
      <NSpin :show="loading">
        <NDataTable
          v-if="rows.length || loading"
          :columns="listColumns"
          :data="rows"
          :row-key="(row: DataQueryListItem) => row.id"
          :bordered="false"
          :pagination="{
            page,
            pageSize,
            itemCount: total,
            showSizePicker: true,
            pageSizes: [10, 20, 50],
            onUpdatePage: onPage,
            onUpdatePageSize: onPageSize
          }"
          remote
          size="small"
        />
        <NEmpty v-else description="还没有数据查询系统，点右上角「新建」开始配置" class="dq-empty" />
      </NSpin>
    </div>

    <NDrawer v-model:show="logVisible" :width="760" placement="right">
      <NDrawerContent :title="`查询日志 · ${logTarget?.sysName || ''}`" closable>
        <NSpin :show="logLoading">
          <NEmpty v-if="!logRows.length && !logLoading" description="暂无查询记录" />
          <NDataTable
            v-else
            :columns="logColumns"
            :data="logRows"
            :row-key="(row: DataQueryLogItem) => row.id"
            :bordered="false"
            :pagination="{
              page: logPage,
              pageSize: logPageSize,
              itemCount: logTotal,
              showSizePicker: true,
              pageSizes: [10, 20, 50],
              onUpdatePage: onLogPage,
              onUpdatePageSize: onLogPageSize
            }"
            remote
            size="small"
          />
        </NSpin>
      </NDrawerContent>
    </NDrawer>
  </div>
</template>

<style scoped>
.dq-page {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 16px;
  min-height: 100%;
  box-sizing: border-box;
}

.dq-page__head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
}

.dq-page__title {
  margin: 0;
  font-size: 18px;
  font-weight: 600;
  color: var(--text-color, #1f2d3d);
}

.dq-page__tip {
  margin: 6px 0 0;
  font-size: 12px;
  color: var(--text-color-3, #8a94a6);
}

.dq-card {
  flex: 1;
  min-height: 0;
  padding: 12px;
  border-radius: var(--app-radius, 6px);
  background: var(--container-bg-color, #fff);
  border: 1px solid var(--border-color, #eef0f3);
}

.dq-empty {
  padding: 48px 0;
}
</style>
