<script setup lang="ts">
// 20261115-mavis：供应商名录与准入联动（采购内部作业台）。
// 依赖：demo/procurement.ts（pdb/字典）、components/Pv*.vue、PqSupplierDetail.vue。
// 被依赖：采购门户内部作业台「供应商名录」路由。
// 约束：只读采购数据层，不改供应商状态；分级/黑名单/报名状态一律映射中文；
//       资质与不良行为明细放在抽屉，页面不重复做资质库。
import { type ComponentPublicInstance, computed, h, ref } from 'vue';
import { NButton, NTag } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import { PROJECT_CATEGORIES, pdb, projectCategoryLabel } from '../../demo/procurement';
import type { TenderSupplier } from '../../demo/procurement';
import PvPage from '../../components/PvPage.vue';
import PvSearchBar from '../../components/PvSearchBar.vue';
import PvStatCard from '../../components/PvStatCard.vue';
// 20261226-chenweihua：每页条数按表格可用高度自适应，行填满一屏再翻页
import { useFitPageSize } from '../../components/useFitPageSize';
import type { PvStatItem } from '../../demo/theme';
import PqSupplierDetail from './PqSupplierDetail.vue';

defineOptions({ name: 'PqSuppliers' });

/** 资质临期预警阈值（天） */
const EXPIRING_DAYS = 90;

const GRADE_LABEL: Record<TenderSupplier['grade'], string> = {
  A: 'A级',
  B: 'B级',
  C: 'C级',
  D: 'D级'
};

const keyword = ref('');
const categoryFilter = ref<string | null>(null);
const gradeFilter = ref<string | null>(null);
const blackFilter = ref<string | null>(null);
const detailShow = ref(false);
const current = ref<TenderSupplier | null>(null);

function formatDate(value: string): string {
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '—';
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** 注册时间取该供应商最早一条报名时间，无报名则显示占位 */
function registeredAtOf(supplierId: string): string {
  const times = pdb.registrations
    .filter(r => r.supplierId === supplierId)
    .map(r => new Date(r.appliedAt).getTime())
    .filter(t => !Number.isNaN(t));
  if (!times.length) return '—';
  return formatDate(new Date(Math.min(...times)).toISOString());
}

/** 资质临期数量：90 天内到期且未过期 */
const expiringCount = computed(() => {
  let count = 0;
  pdb.suppliers.forEach(s => {
    s.qualifications.forEach(q => {
      const left = Math.ceil((new Date(q.validTo).getTime() - Date.now()) / 86400000);
      if (left >= 0 && left <= EXPIRING_DAYS) count += 1;
    });
  });
  return count;
});

/** 供应商覆盖的品类数（去重） */
const categoryCount = computed(() => {
  const set = new Set<string>();
  pdb.suppliers.forEach(s => s.categories.forEach(c => set.add(c)));
  return set.size;
});

const statCards = computed<PvStatItem[]>(() => [
  { label: '供应商总数', value: pdb.suppliers.length, icon: 'mdi:domain', tone: 'primary' },
  { label: '覆盖品类数', value: categoryCount.value, icon: 'mdi:shape-outline', tone: 'info' },
  { label: '风险黑名单数', value: pdb.suppliers.filter(s => s.blacklisted).length, icon: 'mdi:cancel', tone: 'danger' },
  { label: '资质临期数', value: expiringCount.value, icon: 'mdi:certificate-outline', tone: 'warning' }
]);

const filterDefs = computed(() => [
  {
    key: 'category',
    label: '品类',
    options: PROJECT_CATEGORIES.map(c => ({ label: projectCategoryLabel[c], value: c }))
  },
  {
    key: 'grade',
    label: '分级',
    options: (['A', 'B', 'C', 'D'] as TenderSupplier['grade'][]).map(g => ({ label: GRADE_LABEL[g], value: g }))
  },
  {
    key: 'black',
    label: '黑名单',
    options: [
      { label: '在册黑名单', value: 'yes' },
      { label: '未列黑名单', value: 'no' }
    ]
  }
]);

const filterValues = computed(() => ({
  category: categoryFilter.value,
  grade: gradeFilter.value,
  black: blackFilter.value
}));

/** 关键词命中供应商名称、简称与准入品类 */
function matchKeyword(supplier: TenderSupplier): boolean {
  const kw = keyword.value.trim();
  if (!kw) return true;
  const cats = supplier.categories.map(c => projectCategoryLabel[c]).join('');
  return `${supplier.name}${supplier.shortName}${cats}${supplier.orgType}`.includes(kw);
}

function matchCategory(supplier: TenderSupplier): boolean {
  if (!categoryFilter.value) return true;
  return supplier.categories.includes(categoryFilter.value as TenderSupplier['categories'][number]);
}

function matchGrade(supplier: TenderSupplier): boolean {
  if (!gradeFilter.value) return true;
  return supplier.grade === gradeFilter.value;
}

function matchBlack(supplier: TenderSupplier): boolean {
  if (!blackFilter.value) return true;
  if (blackFilter.value === 'yes') return supplier.blacklisted;
  return !supplier.blacklisted;
}

const filtered = computed(() =>
  pdb.suppliers.filter(s => matchKeyword(s) && matchCategory(s) && matchGrade(s) && matchBlack(s))
);
// 20261226-chenweihua：每页条数按表格可用高度自适应（兜底 12 条），行填满一屏再翻页
const { setTable: setTableRaw, pagination } = useFitPageSize({ fallback: 12, count: () => filtered.value.length });
// Vue 3.5 函数 ref 入参为 Element | ComponentPublicInstance | null；useFitPageSize 的 setTable 形参是仅含可选 $el 的弱类型，这里在边界精确转发，运行时行为不变。
const setTable = (el: Element | ComponentPublicInstance | null): void => {
  setTableRaw(el as unknown as Parameters<typeof setTableRaw>[0]);
};

function onFilter(key: string, value: string | null): void {
  if (key === 'category') categoryFilter.value = value;
  if (key === 'grade') gradeFilter.value = value;
  if (key === 'black') blackFilter.value = value;
}

function resetFilters(): void {
  keyword.value = '';
  categoryFilter.value = null;
  gradeFilter.value = null;
  blackFilter.value = null;
}

function openDetail(supplier: TenderSupplier): void {
  current.value = supplier;
  detailShow.value = true;
}

const columns = computed<DataTableColumns<TenderSupplier>>(() => [
  {
    title: '供应商名称',
    key: 'name',
    minWidth: 200,
    ellipsis: { tooltip: true },
    render: s => h(NButton, { text: true, type: 'primary', onClick: () => openDetail(s) }, () => s.name)
  },
  {
    title: '品类覆盖',
    key: 'categories',
    minWidth: 160,
    ellipsis: { tooltip: true },
    render: s => s.categories.map(c => projectCategoryLabel[c]).join(' / ')
  },
  {
    title: '黑名单标记',
    key: 'blacklisted',
    width: 110,
    render: s =>
      h(NTag, { type: s.blacklisted ? 'error' : 'default', size: 'small', bordered: false }, () =>
        s.blacklisted ? '在册黑名单' : '正常'
      )
  },
  { title: '分级', key: 'grade', width: 90, render: s => GRADE_LABEL[s.grade] },
  { title: '注册时间', key: 'registeredAt', width: 120, render: s => registeredAtOf(s.id) },
  {
    title: '操作',
    key: 'actions',
    width: 90,
    fixed: 'right',
    render: s => h(NButton, { size: 'tiny', type: 'primary', ghost: true, onClick: () => openDetail(s) }, () => '详情')
  }
]);
</script>

<template>
  <PvPage title="供应商名录" desc="采购视角的供应商名单与准入联动：品类覆盖、黑名单标记、资质有效期预警。">
    <template #nav>
      <PvSearchBar
        :keyword="keyword"
        placeholder="搜索供应商名称 / 简称 / 品类"
        :filters="filterDefs"
        :values="filterValues"
        @update:keyword="(v: string) => (keyword = v)"
        @filter="onFilter"
        @reset="resetFilters"
      />
    </template>
    <NGrid cols="1 s:2 m:4" :x-gap="12" :y-gap="12" responsive="screen">
      <NGi v-for="c in statCards" :key="c.label">
        <PvStatCard :label="c.label" :value="c.value" :icon="c.icon" :tone="c.tone" />
      </NGi>
    </NGrid>

    <NDataTable
      :ref="setTable"
      :columns="columns"
      :data="filtered"
      :row-key="(row: TenderSupplier) => row.id"
      :bordered="false"
      size="small"
      :max-height="560"
      :pagination="pagination"
    />

    <PqSupplierDetail :show="detailShow" :supplier="current" @update:show="(v: boolean) => (detailShow = v)" />
  </PvPage>
</template>
