<script setup lang="ts">
/**
 * 合同台账编排页
 *
 * 依赖：仓储、状态机、统一口径、FilterChips/BulkBar/LedgerBoard/LedgerCalendar
 * 被依赖：合同中心路由
 * 约束：列表/看板/日历共享同一份筛选结果；查询状态（含视图/分组/密度）序列化进 URL；
 *       切视图不丢筛选；分面计数从同一快照算，筛选器直接显示命中数。
 */
import { computed, h, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { NButton, NDataTable, NInput, NSelect, NTag } from 'naive-ui';
import { contractRepository } from '../adapters';
import ContractPage from '../components/ContractPage.vue';
import { CONTRACT_TYPE_META, MARK_META, STATUS_META } from '../model/status-machine';
import { formatAmount, isExpiring, isOverdue } from '../model/metrics';
import type { ContractStatus, ContractType, ContractVM, ViewLayout } from '../model/types';
import FilterChips from './components/FilterChips.vue';
import type { Chip } from './components/FilterChips.vue';
import BulkBar from './components/BulkBar.vue';
import LedgerBoard from './components/LedgerBoard.vue';
import LedgerCalendar from './components/LedgerCalendar.vue';

defineOptions({ name: 'ContractHubLedger' });

const route = useRoute();
const router = useRouter();
const allContracts = ref<ContractVM[]>([]);
contractRepository.listContracts().then(list => {
  allContracts.value = list;
});

function splitQuery(key: string): string[] {
  const raw = route.query[key];
  if (!raw) return [];
  return String(raw).split(',').filter(Boolean);
}

const keyword = ref(String(route.query.keyword ?? ''));
const statusFilter = ref<string[]>(splitQuery('status'));
const typeFilter = ref<string[]>(splitQuery('type'));
const markFilter = ref<string[]>(splitQuery('marks'));
const overdueOnly = ref(route.query.overdue === '1');
const expiringOnly = ref(route.query.expiring === '1');
const layout = ref<ViewLayout>((route.query.view as ViewLayout) || 'list');
const density = ref<'compact' | 'standard' | 'comfortable'>(
  (route.query.density as 'compact' | 'standard' | 'comfortable') || 'standard'
);
const groupBy = ref<string>((route.query.groupBy as string) || 'none');
const selected = ref<string[]>([]);
const showColumns = ref(false);

// 分面计数必须随数据到达更新：选项在 setup 里一次性构造会读到空的 allContracts，恒显 (0)。
// 一次扫描建三张计数表，避免每个选项各自 filter 一遍全量列表。
const facets = computed(() => {
  const status: Record<string, number> = {};
  const type: Record<string, number> = {};
  const marks: Record<string, number> = {};
  allContracts.value.forEach(c => {
    status[c.status] = (status[c.status] ?? 0) + 1;
    type[c.type] = (type[c.type] ?? 0) + 1;
    c.marks.forEach(m => {
      marks[m] = (marks[m] ?? 0) + 1;
    });
  });
  return { status, type, marks };
});
const statusOptions = computed(() =>
  Object.entries(STATUS_META).map(([value, meta]) => ({
    label: `${meta.label} (${facets.value.status[value] ?? 0})`,
    value
  }))
);
const typeOptions = computed(() =>
  Object.entries(CONTRACT_TYPE_META).map(([value, label]) => ({
    label: `${label} (${facets.value.type[value] ?? 0})`,
    value
  }))
);
const markOptions = computed(() =>
  Object.entries(MARK_META).map(([value, meta]) => ({
    label: `${meta.label} (${facets.value.marks[value] ?? 0})`,
    value
  }))
);
const groupOptions = [
  { label: '不分组', value: 'none' },
  { label: '按状态', value: 'status' },
  { label: '按类型', value: 'type' },
  { label: '按负责人', value: 'principalName' }
];
const densityOptions = [
  { label: '紧凑', value: 'compact' },
  { label: '标准', value: 'standard' },
  { label: '宽松', value: 'comfortable' }
];
const viewOptions: { label: string; value: ViewLayout }[] = [
  { label: '列表', value: 'list' },
  { label: '看板', value: 'board' },
  { label: '日历', value: 'calendar' }
];

const rows = computed(() =>
  allContracts.value.filter(c => {
    const kw = keyword.value.trim().toLowerCase();
    if (kw && ![c.name, c.contractNo, c.partyName, c.principalName].some(v => v.toLowerCase().includes(kw)))
      return false;
    if (statusFilter.value.length && !statusFilter.value.includes(c.status)) return false;
    if (typeFilter.value.length && !typeFilter.value.includes(c.type)) return false;
    if (markFilter.value.length && !markFilter.value.some(m => c.marks.includes(m as ContractVM['marks'][number])))
      return false;
    if (overdueOnly.value && !isOverdue(c)) return false;
    if (expiringOnly.value && !isExpiring(c, 30)) return false;
    return true;
  })
);

/** 分组：groupBy != none 时给表格加分组列 */
const groupedRows = computed(() => {
  if (groupBy.value === 'none') return rows.value;
  return [...rows.value].sort((a, b) => {
    const av = String(a[groupBy.value as keyof ContractVM] ?? '');
    const bv = String(b[groupBy.value as keyof ContractVM] ?? '');
    return av.localeCompare(bv);
  });
});

const chips = computed<Chip[]>(() => {
  const list: Chip[] = [];
  if (keyword.value.trim()) list.push({ key: 'keyword', label: '关键词', value: keyword.value.trim() });
  statusFilter.value.forEach(v =>
    list.push({ key: `status:${v}`, label: '状态', value: STATUS_META[v as ContractStatus]?.label ?? v })
  );
  typeFilter.value.forEach(v =>
    list.push({ key: `type:${v}`, label: '类型', value: CONTRACT_TYPE_META[v as ContractType] ?? v })
  );
  markFilter.value.forEach(v =>
    list.push({ key: `marks:${v}`, label: '标记', value: MARK_META[v as keyof typeof MARK_META]?.label ?? v })
  );
  if (overdueOnly.value) list.push({ key: 'overdue', label: '口径', value: '仅看逾期' });
  if (expiringOnly.value) list.push({ key: 'expiring', label: '口径', value: '30 天内到期' });
  return list;
});

function removeChip(key: string): void {
  if (key === 'keyword') keyword.value = '';
  else if (key === 'overdue') overdueOnly.value = false;
  else if (key === 'expiring') expiringOnly.value = false;
  else if (key.startsWith('status:')) statusFilter.value = statusFilter.value.filter(v => v !== key.slice(7));
  else if (key.startsWith('type:')) typeFilter.value = typeFilter.value.filter(v => v !== key.slice(5));
  else if (key.startsWith('marks:')) markFilter.value = markFilter.value.filter(v => v !== key.slice(6));
  syncUrl();
}

function reset(): void {
  keyword.value = '';
  statusFilter.value = [];
  typeFilter.value = [];
  markFilter.value = [];
  overdueOnly.value = false;
  expiringOnly.value = false;
  selected.value = [];
  router.replace({
    path: '/contract-hub/ledger',
    query: { view: layout.value, density: density.value, groupBy: groupBy.value }
  });
}

function syncUrl(): void {
  const query: Record<string, string> = {};
  if (keyword.value.trim()) query.keyword = keyword.value.trim();
  if (statusFilter.value.length) query.status = statusFilter.value.join(',');
  if (typeFilter.value.length) query.type = typeFilter.value.join(',');
  if (markFilter.value.length) query.marks = markFilter.value.join(',');
  if (overdueOnly.value) query.overdue = '1';
  if (expiringOnly.value) query.expiring = '1';
  if (layout.value !== 'list') query.view = layout.value;
  if (density.value !== 'standard') query.density = density.value;
  if (groupBy.value !== 'none') query.groupBy = groupBy.value;
  router.replace({ path: '/contract-hub/ledger', query });
}

function apply(): void {
  syncUrl();
}

// URL 是筛选状态的唯一真相：左侧「履行中合同」、顶栏搜索、浏览器前进后退都只改 query。
// 外壳的 RouterView 以 path 为 key，同路径改 query 不会重建本页，所以必须把 query 反向同步回状态，
// 否则菜单高亮变了、页面内容却保持上次的筛选。
function readQuery(): void {
  const q = route.query;
  keyword.value = String(q.keyword ?? '');
  statusFilter.value = splitQuery('status');
  typeFilter.value = splitQuery('type');
  markFilter.value = splitQuery('marks');
  overdueOnly.value = q.overdue === '1';
  expiringOnly.value = q.expiring === '1';
  layout.value = (q.view as ViewLayout) || 'list';
  density.value = (q.density as 'compact' | 'standard' | 'comfortable') || 'standard';
  groupBy.value = (q.groupBy as string) || 'none';
}
watch(() => route.query, readQuery);
watch([layout, density, groupBy], syncUrl);

function openContract(row: ContractVM): void {
  router.push(`/contract-hub/detail/${row.id}`);
}

const rowHeight = computed(() => ({ compact: 32, standard: 40, comfortable: 48 })[density.value]);

const columns = computed(() => {
  const base = [
    { type: 'selection' as const },
    { title: '合同编号', key: 'contractNo', width: 150, fixed: 'left' as const },
    { title: '合同名称', key: 'name', minWidth: 230, ellipsis: true },
    { title: '相对方', key: 'partyName', minWidth: 200, ellipsis: true },
    {
      title: '类型',
      key: 'type',
      width: 90,
      render: (row: ContractVM) => CONTRACT_TYPE_META[row.type as ContractType]
    },
    {
      title: '状态',
      key: 'status',
      width: 100,
      render: (row: ContractVM) =>
        h(
          NTag,
          { size: 'small', type: STATUS_META[row.status as ContractStatus].type, bordered: false },
          { default: () => STATUS_META[row.status as ContractStatus].label }
        )
    },
    {
      title: '合同金额',
      key: 'amount',
      width: 120,
      render: (row: ContractVM) =>
        h(
          'span',
          { class: 'ch-num' },
          (() => {
            const a = formatAmount(row.amount);
            return `${a.value}${a.unit}`;
          })()
        )
    },
    { title: '负责人', key: 'principalName', width: 90 },
    { title: '到期日', key: 'endDate', width: 120 },
    {
      title: '标记',
      key: 'marks',
      minWidth: 140,
      render: (row: ContractVM) =>
        h('span', { class: 'mark-cell' }, { default: () => row.marks.map(m => MARK_META[m].label).join(' / ') || '—' })
    },
    {
      title: '操作',
      key: 'actions',
      width: 80,
      fixed: 'right' as const,
      render: (row: ContractVM) =>
        h(
          NButton,
          {
            size: 'tiny',
            quaternary: true,
            type: 'primary',
            onClick: () => openContract(row)
          },
          { default: () => '查看' }
        )
    }
  ];
  return base;
});
</script>

<template>
  <ContractPage title="合同台账" desc="列表/看板/日历共享同一查询；筛选、视图、分组与密度都保存在地址栏">
    <template #actions>
      <NButton size="small" disabled title="后端接口接入后开放">新建合同</NButton>
    </template>

    <div class="ch-panel filter-panel">
      <div class="filter-row">
        <NInput
          v-model:value="keyword"
          size="small"
          placeholder="合同名称 / 编号 / 相对方 / 负责人"
          clearable
          class="keyword"
          @keyup.enter="apply"
        />
        <NSelect
          v-model:value="statusFilter"
          size="small"
          multiple
          clearable
          placeholder="状态"
          :options="statusOptions"
          class="select"
        />
        <NSelect
          v-model:value="typeFilter"
          size="small"
          multiple
          clearable
          placeholder="类型"
          :options="typeOptions"
          class="select"
        />
        <NSelect
          v-model:value="markFilter"
          size="small"
          multiple
          clearable
          placeholder="标记"
          :options="markOptions"
          class="select"
        />
        <NButton size="small" type="primary" @click="apply">筛选</NButton>
        <NButton size="small" quaternary @click="reset">重置</NButton>
      </div>
      <div class="filter-row sub">
        <label>
          <input v-model="overdueOnly" type="checkbox" @change="apply" />
          仅看逾期
        </label>
        <label>
          <input v-model="expiringOnly" type="checkbox" @change="apply" />
          仅看 30 天内到期
        </label>
        <span class="ch-muted">口径与工作台、报表同源</span>
      </div>
    </div>

    <FilterChips
      :chips="chips"
      :result-count="rows.length"
      :total-count="allContracts.length"
      @remove="removeChip"
      @clear="reset"
    />

    <div class="toolbar ch-panel">
      <div class="toolbar-left">
        <div class="view-switch">
          <button
            v-for="v in viewOptions"
            :key="v.value"
            type="button"
            :class="{ active: layout === v.value }"
            @click="layout = v.value"
          >
            {{ v.label }}
          </button>
        </div>
        <NSelect v-model:value="groupBy" size="small" :options="groupOptions" class="mini-select" />
        <NSelect v-model:value="density" size="small" :options="densityOptions" class="mini-select" />
      </div>
      <div class="toolbar-right">
        <NButton size="tiny" quaternary @click="showColumns = !showColumns">列设置</NButton>
        <span class="ch-muted ch-num">共 {{ rows.length }} 项</span>
      </div>
    </div>

    <div v-if="showColumns" class="ch-panel columns-panel">
      <span class="ch-muted">
        列显示：合同编号、名称、相对方、类型、状态、金额、负责人、到期日、标记（顺序与宽度由表格统一管理）
      </span>
    </div>

    <BulkBar v-if="selected.length" :selected="selected.length" @clear="selected = []" />

    <div v-if="layout === 'list'" class="ch-panel table-panel">
      <NDataTable
        :columns="columns"
        :data="groupedRows"
        :row-key="(row: ContractVM) => row.id"
        :pagination="{ pageSize: 12, showSizePicker: true, pageSizes: [12, 24, 48] }"
        :scroll-x="1380"
        :bordered="false"
        :row-props="(row: ContractVM) => ({ style: { height: `${rowHeight}px` } })"
        :checked-row-keys="selected"
        size="small"
        @update:checked-row-keys="(keys: Array<string | number>) => (selected = keys.map(String))"
      />
    </div>

    <LedgerBoard
      v-else-if="layout === 'board'"
      :contracts="rows"
      @open="id => router.push(`/contract-hub/detail/${id}`)"
    />
    <LedgerCalendar v-else :contracts="rows" @open="id => router.push(`/contract-hub/detail/${id}`)" />
  </ContractPage>
</template>

<style scoped>
.filter-panel {
  padding: 14px 16px;
}
.filter-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}
.filter-row.sub {
  margin-top: 10px;
  color: var(--ch-text-2);
  font-size: 12px;
}
.filter-row.sub label {
  display: flex;
  align-items: center;
  gap: 4px;
}
.keyword {
  width: 260px;
}
.select {
  width: 150px;
}
.toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 10px 14px;
}
.toolbar-left,
.toolbar-right {
  display: flex;
  align-items: center;
  gap: 10px;
}
.view-switch {
  display: flex;
  gap: 2px;
  padding: 2px;
  border: 1px solid var(--ch-border-soft);
  border-radius: var(--ch-radius-sm);
}
.view-switch button {
  padding: 4px 12px;
  border: 0;
  border-radius: 3px;
  background: transparent;
  color: var(--ch-muted);
  font-size: 12px;
  cursor: pointer;
}
.view-switch button.active {
  background: var(--ch-primary-soft);
  color: var(--ch-primary);
}
.mini-select {
  width: 110px;
}
.toolbar-right {
  font-size: 12px;
}
.columns-panel {
  padding: 10px 14px;
  font-size: 12px;
}
.table-panel {
  padding: 0;
  overflow: hidden;
}
.mark-cell {
  color: var(--ch-text-2);
  font-size: 12px;
}
</style>
