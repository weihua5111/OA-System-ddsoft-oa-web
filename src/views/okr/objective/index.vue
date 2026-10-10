<script setup lang="ts">
/**
 * OKR 目标管理（O3，对齐树列表）
 * 20261010-chenweihua:目标级汇总分用 calcObjectiveScore(krs) 前端算，不落库 ——
 * 后端若要持久化需另加字段（v3.1 §M6 的「目标区不奖不罚」依赖这个口径）。
 */
import { computed, h } from 'vue';
import { useRouter } from 'vue-router';
// 20261010-chenweihua:NButton 在 render 函数里以 h() 调用，模板自动按需导入管不到，
// 故此处显式 import；模板里直接写的 N* 组件仍不手动 import。
import { NButton } from 'naive-ui';
import { fetchKeyResults, fetchObjectiveTree, fetchObjectives } from '@/service/api/okr';
import { useOkrStore } from '@/store/modules/okr';
import SectionCard from '@/views/okr/components/SectionCard.vue';
import StatCard from '@/views/okr/components/StatCard.vue';
import StatusBadge from '@/views/okr/components/StatusBadge.vue';
import AlignmentTree from '@/views/okr/components/AlignmentTree.vue';
import KrWeightBar from '@/views/okr/components/KrWeightBar.vue';
import { useOkrPage } from '@/views/okr/composables/useOkrPage';
import { calcObjectiveScore } from '@/views/okr/utils/score';
import { OBJECTIVE_LEVEL_LABEL } from '@/types/api/okr';
import type { OkrKeyResult, OkrObjective, OkrObjectiveNode } from '@/types/api/okr';

const router = useRouter();
const store = useOkrStore();

const { data: objectives, loading } = useOkrPage(fetchObjectives);
const { data: tree, loading: treeLoading } = useOkrPage(fetchObjectiveTree);
const { data: krs } = useOkrPage(fetchKeyResults);

/** 目标 ID → 其下 KR：对齐树节点算达成度要用 */
const krsByObjective = computed<Record<string, OkrKeyResult[]>>(() => {
  const map: Record<string, OkrKeyResult[]> = {};
  (krs.value ?? []).forEach(kr => {
    if (!map[kr.objectiveId]) map[kr.objectiveId] = [];
    map[kr.objectiveId].push(kr);
  });
  return map;
});

/** 团队级目标（对齐树叶子层）汇总成卡片列表 */
const teamObjectives = computed(() =>
  (objectives.value ?? []).map(o => {
    const list = krsByObjective.value[o.id] ?? [];
    return {
      objective: o,
      krCount: list.length,
      score: calcObjectiveScore(list) * 100,
      weightSum: list.reduce((sum, kr) => sum + kr.weight, 0)
    };
  })
);

const totalObjectives = computed(() => objectives.value?.length ?? 0);
const levelCounts = computed(() => {
  const counts: Record<string, number> = {};
  (objectives.value ?? []).forEach(o => {
    counts[o.objectiveLevel] = (counts[o.objectiveLevel] ?? 0) + 1;
  });
  return counts;
});
const orphanCount = computed(() => (tree.value ?? []).filter(n => n.children.length === 0).length);

function goDetail(id: string): void {
  router.push({ path: '/okr/objective/detail', query: { id } });
}

/** 表格列：用 render 而非模板，避免卡片/表格两套结构重复写KR 达成度 */
const columns = computed(() => [
  { title: '目标标题', key: 'title', minWidth: 240, ellipsis: { tooltip: true } },
  {
    title: '层级',
    key: 'objectiveLevel',
    width: 90,
    render: (row: OkrObjective) => OBJECTIVE_LEVEL_LABEL[row.objectiveLevel]
  },
  { title: '负责人', key: 'ownerName', width: 90 },
  {
    title: 'KR',
    key: 'krCount',
    width: 120,
    render: (row: OkrObjective) => `${(krsByObjective.value[row.id] ?? []).length} 个`
  },
  {
    title: '汇总分',
    key: 'score',
    width: 180,
    render: (row: OkrObjective) =>
      h(KrWeightBar, {
        weight: (krsByObjective.value[row.id] ?? []).reduce((sum, kr) => sum + kr.weight, 0),
        achievement: calcObjectiveScore(krsByObjective.value[row.id] ?? []) * 100,
        compact: true
      })
  },
  {
    title: '状态',
    key: 'status',
    width: 100,
    render: (row: OkrObjective) => h(StatusBadge, { status: row.status, size: 'tiny' })
  },
  {
    title: '操作',
    key: 'action',
    width: 90,
    render: (row: OkrObjective) =>
      h(
        NButton,
        { size: 'small', text: true, type: 'primary', onClick: () => goDetail(row.id) },
        { default: () => '详情' }
      )
  }
]);

function handleSelect(node: OkrObjectiveNode): void {
  goDetail(node.id);
}
</script>

<template>
  <div class="okr-page">
    <header class="okr-page__header">
      <div>
        <h1 class="okr-page__title">目标管理</h1>
        <p class="okr-page__desc">
          共 {{ totalObjectives }} 个目标 · 公司级 {{ levelCounts.COMPANY ?? 0 }} / 部门级 {{ levelCounts.DEPT ?? 0 }} /
          团队级 {{ levelCounts.TEAM ?? 0 }}
        </p>
      </div>
      <NSpace>
        <NInput
          class="okr-page__search"
          :value="store.keyword"
          placeholder="搜索目标标题"
          clearable
          @update:value="store.setKeyword"
        />
        <NButton type="primary">+ 新建目标</NButton>
      </NSpace>
    </header>

    <section class="okr-page__stats">
      <StatCard label="目标总数" :value="String(totalObjectives)" />
      <StatCard label="团队级目标" :value="String(levelCounts.TEAM ?? 0)" />
      <StatCard label="KR 总数" :value="String(Object.values(krsByObjective).reduce((s, l) => s + l.length, 0))" />
      <StatCard label="叶子节点数" :value="String(orphanCount)" hint="无下级目标，需关注是否孤立" />
    </section>

    <SectionCard title="组织对齐树" subtitle="公司 → 部门 → 团队，描边颜色代表达成度" :loading="treeLoading">
      <AlignmentTree
        v-if="tree"
        :nodes="tree"
        :krs-by-objective="krsByObjective"
        :on-select="handleSelect"
        :max-level="3"
      />
      <NEmpty v-else-if="!treeLoading" description="暂无对齐数据" size="small" />
    </SectionCard>

    <SectionCard title="目标列表" subtitle="汇总分由前端加权计算，不落库" :loading="loading">
      <NDataTable
        size="small"
        :bordered="false"
        :columns="columns"
        :data="teamObjectives.map(i => i.objective)"
        :row-props="(row: OkrObjective) => ({ style: 'cursor: pointer', onClick: () => goDetail(row.id) })"
      />
    </SectionCard>
  </div>
</template>

<style scoped>
.okr-page {
  display: flex;
  flex-direction: column;
  gap: var(--okr-space-gap);
  padding: var(--okr-space-page);
  font-family: var(--okr-font-family);
  background: var(--okr-bg);
  min-height: 100%;
}

.okr-page__header {
  display: flex;
  justify-content: space-between;
  gap: var(--okr-space-gap);
}

.okr-page__title {
  margin: 0;
  font-size: var(--okr-font-page-title-size);
  line-height: var(--okr-font-page-title-line);
  font-weight: var(--okr-font-page-title-weight);
  color: var(--okr-text);
}

.okr-page__desc {
  margin: 4px 0 0;
  font-size: 13px;
  color: var(--okr-text-tertiary);
}

.okr-page__search {
  width: 240px;
}

.okr-page__stats {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: var(--okr-space-gap);
}
</style>
