<script setup lang="ts">
// 20261115-mavis：招标项目管理列表（内部作业台）。
// 依赖：demo/procurement（项目/标段/字典）、PvPage/PvSearchBar。被依赖：路由 /partner/procurement/projects。
// 约束：状态与枚举一律经字典映射中文；页面只读演示数据，不新增项目实体。
import { type ComponentPublicInstance, computed, h, reactive, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import { type DataTableColumns, NButton, NSpace, NTag } from 'naive-ui';
import PvPage from '../../components/PvPage.vue';
import PvSearchBar from '../../components/PvSearchBar.vue';
// 20261226-chenweihua：每页条数按表格可用高度自适应，行填满一屏再翻页
import { useFitPageSize } from '../../components/useFitPageSize';
import {
  PROCURE_METHODS,
  PROJECT_CATEGORIES,
  lotsOf,
  pdb,
  procureMethodLabel,
  projectCategoryLabel,
  projectStatusLabel
} from '../../demo/procurement';
import type { ProjectStatus, TenderProject } from '../../demo/procurement';

defineOptions({ name: 'PqProcurementProjects' });

const router = useRouter();

const keyword = ref('');
const categoryFilter = ref<string | null>(null);
const methodFilter = ref<string | null>(null);
const statusFilter = ref<string | null>(null);

const categoryOptions = PROJECT_CATEGORIES.map(k => ({ label: projectCategoryLabel[k], value: k }));
const methodOptions = PROCURE_METHODS.map(k => ({ label: procureMethodLabel[k], value: k }));
const statusOptions = (Object.keys(projectStatusLabel) as ProjectStatus[]).map(k => ({
  label: projectStatusLabel[k],
  value: k
}));

const filterDefs = [
  { key: 'category', label: '品类', options: categoryOptions },
  { key: 'method', label: '采购方式', options: methodOptions },
  { key: 'status', label: '状态', options: statusOptions }
];

const filterValues = computed(() => ({
  category: categoryFilter.value,
  method: methodFilter.value,
  status: statusFilter.value
}));

function onFilterChange(key: string, value: string | null): void {
  if (key === 'category') categoryFilter.value = value;
  else if (key === 'method') methodFilter.value = value;
  else statusFilter.value = value;
}

function resetAll(): void {
  keyword.value = '';
  categoryFilter.value = null;
  methodFilter.value = null;
  statusFilter.value = null;
}

const filtered = computed(() =>
  pdb.projects.filter(p => {
    if (keyword.value) {
      const key = keyword.value.toLowerCase();
      const hit = `${p.code}${p.name}${p.orgName}${p.owner}`.toLowerCase().includes(key);
      if (!hit) return false;
    }
    if (categoryFilter.value && p.category !== categoryFilter.value) return false;
    if (methodFilter.value && p.method !== methodFilter.value) return false;
    if (statusFilter.value && p.status !== statusFilter.value) return false;
    return true;
  })
);

const pagination = reactive({
  page: 1,
  pageSize: 10,
  showSizePicker: true,
  pageSizes: [10, 20, 50],
  prefix: (info: { itemCount?: number }) => `共 ${info.itemCount ?? 0} 个项目`
});

watch([keyword, categoryFilter, methodFilter, statusFilter], () => {
  pagination.page = 1;
});
// 20261226-chenweihua：每页条数按表格可用高度现算（兜底 10 条），写回 pagination.pageSize
const { setTable: setTableRaw } = useFitPageSize({ fallback: 10, count: () => filtered.value.length, pagination });
// Vue 3.5 函数 ref 入参为 Element | ComponentPublicInstance | null；useFitPageSize 的 setTable 形参是仅含可选 $el 的弱类型，这里在边界精确转发，运行时行为不变。
const setTable = (el: Element | ComponentPublicInstance | null): void => {
  setTableRaw(el as unknown as Parameters<typeof setTableRaw>[0]);
};

/** 报名截止取本项目最早的一个标段 */
function registerDeadline(project: TenderProject): string {
  const dates = lotsOf(project.id)
    .map(l => l.registerDeadline)
    .sort();
  const first = dates[0];
  if (!first) return '—';
  return new Date(first).toLocaleDateString('zh-CN');
}

function amountText(value: number): string {
  return value.toLocaleString('zh-CN', { maximumFractionDigits: 1 });
}

/** 状态徽章配色：按流程阶段分档，避免行尾堆彩色标签 */
function statusType(status: ProjectStatus): 'default' | 'primary' | 'info' | 'success' | 'warning' | 'error' {
  if (status === 'cancelled' || status === 'failed') return 'error';
  if (status === 'awarded' || status === 'closed') return 'success';
  if (status === 'draft' || status === 'planning') return 'warning';
  if (status === 'evaluating' || status === 'awarding' || status === 'publicity') return 'info';
  return 'primary';
}

function openDetail(project: TenderProject): void {
  router.push(`/partner/procurement/projects/${project.id}`);
}

const columns: DataTableColumns<TenderProject> = [
  { title: '项目编号', key: 'code', width: 140 },
  {
    title: '项目名称',
    key: 'name',
    minWidth: 200,
    ellipsis: { tooltip: true }
  },
  { title: '品类', key: 'category', width: 110, render: p => projectCategoryLabel[p.category] },
  { title: '采购方式', key: 'method', width: 120, render: p => procureMethodLabel[p.method] },
  {
    title: '预算金额(万元)',
    key: 'budget',
    width: 140,
    sorter: (a, b) => a.budget - b.budget,
    render: p => amountText(p.budget)
  },
  {
    title: '当前状态',
    key: 'status',
    width: 120,
    render: p =>
      h(NTag, { size: 'small', bordered: false, type: statusType(p.status) }, () => projectStatusLabel[p.status])
  },
  { title: '报名截止', key: 'registerDeadline', width: 120, render: p => registerDeadline(p) },
  {
    title: '操作',
    key: 'actions',
    width: 100,
    render: p =>
      h(NSpace, { size: 4 }, () => [
        h(NButton, { size: 'tiny', quaternary: true, type: 'primary', onClick: () => openDetail(p) }, () => '查看')
      ])
  }
];

/** 导出当前筛选结果为 CSV（演示数据，不落库） */
function exportList(): void {
  const rows = filtered.value.map(p => [
    p.code,
    p.name,
    projectCategoryLabel[p.category],
    procureMethodLabel[p.method],
    String(p.budget),
    projectStatusLabel[p.status],
    registerDeadline(p)
  ]);
  const header = ['项目编号', '项目名称', '品类', '采购方式', '预算金额(万元)', '当前状态', '报名截止'];
  const csv = [header, ...rows].map(line => line.join(',')).join('\n');
  const blob = new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = '招标项目清单.csv';
  link.click();
  URL.revokeObjectURL(url);
}
</script>

<template>
  <PvPage title="招标项目管理" desc="项目、标段与关键时间节点一览，点击行进入项目详情">
    <template #nav>
      <PvSearchBar
        :keyword="keyword"
        placeholder="搜索项目编号 / 名称 / 采购单位"
        keyword-width="240px"
        :filters="filterDefs"
        :values="filterValues"
        @update:keyword="(v: string) => (keyword = v)"
        @filter="onFilterChange"
        @reset="resetAll"
      >
        <template #actions>
          <NButton @click="exportList">导出清单</NButton>
          <NButton type="primary" @click="router.push('/partner/procurement/plan')">＋ 新建立项</NButton>
        </template>
      </PvSearchBar>
    </template>

    <NDataTable
      :ref="setTable"
      :columns="columns"
      :data="filtered"
      :pagination="pagination"
      :row-key="(row: TenderProject) => row.id"
      :bordered="false"
      size="small"
      :max-height="560"
      @row-click="(row: TenderProject) => openDetail(row)"
    />
  </PvPage>
</template>
