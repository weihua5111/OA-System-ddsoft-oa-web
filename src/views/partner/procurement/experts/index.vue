<script setup lang="ts">
// 20261115-mavis：评标专家库与随机抽取（采购内部作业台）。
// 依赖：demo/procurement.ts（专家库与评标记录）、components/Pv*.vue、PqExpertDraw.vue。
// 被依赖：采购门户内部作业台「评标专家库」路由。
// 约束：只读专家库与评标数据；专家状态一律映射中文，不渲染英文枚举；
//       抽取动作由子组件调用数据层 drawExperts，页面不直接改委员会。
import { type ComponentPublicInstance, computed, h, ref } from 'vue';
import { NTag } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import { pdb } from '../../demo/procurement';
import type { TenderExpert } from '../../demo/procurement';
import PvPage from '../../components/PvPage.vue';
import PvSearchBar from '../../components/PvSearchBar.vue';
import PvStatCard from '../../components/PvStatCard.vue';
// 20261226-chenweihua：每页条数按表格可用高度自适应，行填满一屏再翻页
import { useFitPageSize } from '../../components/useFitPageSize';
import type { PvStatItem } from '../../demo/theme';
import PqExpertDraw from './PqExpertDraw.vue';

defineOptions({ name: 'PqExperts' });

/** 专家状态字典（数据层未提供状态字典，页面内集中映射中文） */
const EXPERT_STATUS_LABEL: Record<TenderExpert['status'], string> = {
  active: '在库可抽取',
  idle: '空闲可抽取',
  disabled: '已停用'
};

const EXPERT_STATUS_TAG: Record<TenderExpert['status'], 'success' | 'info' | 'default'> = {
  active: 'success',
  idle: 'info',
  disabled: 'default'
};

const keyword = ref('');
const statusFilter = ref<string | null>(null);

/** 已组建委员会的标段数 */
const committeeCount = computed(() => pdb.evaluations.filter(e => e.committee.length > 0).length);

/** 回避命中：在库存在回避关联的专家数 */
const avoidCount = computed(() => pdb.experts.filter(e => e.avoidHistory.length > 0).length);

const statCards = computed<PvStatItem[]>(() => [
  { label: '专家总数', value: pdb.experts.length, icon: 'mdi:account-tie-outline', tone: 'primary' },
  {
    label: '可抽取专家数',
    value: pdb.experts.filter(e => e.status !== 'disabled').length,
    icon: 'mdi:check-circle-outline',
    tone: 'success'
  },
  { label: '已组建委员会数', value: committeeCount.value, icon: 'mdi:account-group-outline', tone: 'info' },
  { label: '回避命中数', value: avoidCount.value, icon: 'mdi:eye-off-outline', tone: 'warning' }
]);

const filterDefs = computed(() => [
  {
    key: 'status',
    label: '状态',
    options: (['active', 'idle', 'disabled'] as TenderExpert['status'][]).map(s => ({
      label: EXPERT_STATUS_LABEL[s],
      value: s
    }))
  }
]);

const filterValues = computed(() => ({ status: statusFilter.value }));

const filtered = computed(() =>
  pdb.experts.filter(e => {
    const kw = keyword.value.trim();
    const matched = !kw || `${e.name}${e.org}${e.major}${e.title}`.includes(kw);
    const byStatus = !statusFilter.value || e.status === statusFilter.value;
    return matched && byStatus;
  })
);
// 20261226-chenweihua：每页条数按表格可用高度自适应（兜底 12 条），行填满一屏再翻页
const { setTable: setTableRaw, pagination } = useFitPageSize({ fallback: 12, count: () => filtered.value.length });
// Vue 3.5 函数 ref 入参为 Element | ComponentPublicInstance | null；useFitPageSize 的 setTable 形参是仅含可选 $el 的弱类型，这里在边界精确转发，运行时行为不变。
const setTable = (el: Element | ComponentPublicInstance | null): void => {
  setTableRaw(el as unknown as Parameters<typeof setTableRaw>[0]);
};

function onFilter(key: string, value: string | null): void {
  if (key === 'status') statusFilter.value = value;
}

function resetFilters(): void {
  keyword.value = '';
  statusFilter.value = null;
}

const columns = computed<DataTableColumns<TenderExpert>>(() => [
  { title: '姓名', key: 'name', minWidth: 132, ellipsis: { tooltip: true } },
  { title: '单位', key: 'org', minWidth: 180, ellipsis: { tooltip: true } },
  { title: '专业', key: 'major', width: 120 },
  { title: '职称', key: 'title', width: 120 },
  { title: '抽取次数', key: 'drawCount', width: 100 },
  {
    title: '状态',
    key: 'status',
    width: 120,
    render: e =>
      h(
        NTag,
        { type: EXPERT_STATUS_TAG[e.status], size: 'small', bordered: false },
        () => EXPERT_STATUS_LABEL[e.status]
      )
  }
]);
</script>

<template>
  <PvPage title="评标专家库" desc="在库专家名册、回避关联与评标委员会随机抽取。">
    <template #nav>
      <PvSearchBar
        :keyword="keyword"
        placeholder="搜索专家姓名 / 单位 / 专业"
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

    <PqExpertDraw />

    <NDataTable
      :ref="setTable"
      :columns="columns"
      :data="filtered"
      :row-key="(row: TenderExpert) => row.id"
      :bordered="false"
      size="small"
      :max-height="560"
      :pagination="pagination"
    />
  </PvPage>
</template>
