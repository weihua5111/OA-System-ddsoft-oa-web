<script setup lang="ts">
// 20261226：需求追溯 FE-W04-01（需求口径闭链补录，仅注释，不改逻辑）
// 20261225-chenweihua：FE-H04 项目底稿索引（动态 projectId）。
// 按业务循环 / 索引号分组展示项目全部底稿；编制 / 复核进度与结论分布（KPI + CSS 进度条）；
// 切换项目、筛选复核状态、点击进入编辑器、新增底稿；找不到项目时 NEmpty + 返回列表。
import { computed, defineOptions, h, onMounted, reactive, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { NButton, NDataTable, NEmpty, NSelect, NSpin, NTag } from 'naive-ui';
import AuditPage from '../components/AuditPage.vue';
import PanelCard from '../components/PanelCard.vue';
import { workpaperApi } from '../api/workpaper-ext-api';
import { errText } from '../feedback';
import {
  REVIEW_STATUS_MAP,
  REVIEW_STATUS_OPTIONS,
  WP_CONCLUSION_MAP,
  WP_CONCLUSION_OPTIONS
} from '../demo/ext/workpaper-ext';
import type { Workpaper } from '../demo/ext/workpaper-ext';
import AuditFilterBar from '../components/AuditFilterBar.vue';

defineOptions({ name: 'AuditWorkpaperIndex' });

const route = useRoute();
const router = useRouter();
const projectId = String(route.params.projectId || '');

const loading = ref(false);
const err = ref('');
const notFound = ref(false);
const rows = ref<Workpaper[]>([]);
const allProjects = ref<Array<{ value: string; label: string }>>([]);

const query = reactive({ reviewStatus: null as string | null, conclusion: null as string | null });

const projectName = computed(() => rows.value[0]?.projectName || projectId);

const filtered = computed(() =>
  rows.value.filter(w => {
    if (query.reviewStatus && w.reviewStatus !== query.reviewStatus) return false;
    if (query.conclusion && w.conclusion !== query.conclusion) return false;
    return true;
  })
);

const groups = computed(() => {
  const map = new Map<string, Workpaper[]>();
  filtered.value.forEach(w => {
    const arr = map.get(w.cycle) || [];
    arr.push(w);
    map.set(w.cycle, arr);
  });
  return [...map.entries()].map(([cycle, list]) => ({
    cycle,
    list: [...list].sort((a, b) => a.indexNo.localeCompare(b.indexNo))
  }));
});

const stats = computed(() => {
  const total = rows.value.length;
  const reviewing = rows.value.filter(w => w.reviewStatus === 'REVIEWING').length;
  const reviewed = rows.value.filter(w => w.reviewStatus === 'REVIEWED').length;
  const byConclusion = WP_CONCLUSION_OPTIONS.map(o => ({
    label: o.label,
    value: rows.value.filter(w => w.conclusion === o.value).length
  }));
  return { total, reviewing, reviewed, byConclusion };
});

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  notFound.value = false;
  try {
    const all = await workpaperApi.workpaper.page({ pageNum: 1, pageSize: 500 });
    const projMap = new Map<string, string>();
    all.rows.forEach(w => projMap.set(w.projectId, w.projectName));
    allProjects.value = [...projMap.entries()].map(([value, label]) => ({ value, label }));
    const list = await workpaperApi.workpaper.projectList(projectId);
    rows.value = list;
    if (!list.length) notFound.value = true;
  } catch (e) {
    err.value = errText(e);
    rows.value = [];
    notFound.value = true;
  } finally {
    loading.value = false;
  }
}

onMounted(load);

function switchProject(id: string): void {
  if (!id) return;
  router.push(`/audit/workpaper/${id}/index`);
}

function goEditor(w: Workpaper): void {
  router.push(`/audit/workpaper/editor/${w.id}`);
}

function reviewTagType(s: Workpaper['reviewStatus']): 'default' | 'info' | 'success' | 'warning' {
  if (s === 'REVIEWED') return 'success';
  if (s === 'REVIEWING') return 'info';
  if (s === 'RETURNED') return 'warning';
  return 'default';
}

function conclusionTagType(c: Workpaper['conclusion']): 'success' | 'info' | 'error' | 'default' {
  if (c === 'SATISFIED') return 'success';
  if (c === 'BASIC') return 'info';
  if (c === 'UNSATISFIED') return 'error';
  return 'default';
}

const columns = [
  { title: '索引号', key: 'indexNo', width: 80, render: (r: Workpaper) => h('span', { class: 'mono' }, r.indexNo) },
  {
    title: '底稿名称',
    key: 'name',
    minWidth: 200,
    render: (r: Workpaper) => h('button', { class: 'link', type: 'button', onClick: () => goEditor(r) }, () => r.name)
  },
  { title: '编制人', key: 'preparer', width: 110 },
  { title: '复核人', key: 'reviewer', width: 110 },
  {
    title: '复核状态',
    key: 'reviewStatus',
    width: 110,
    render: (r: Workpaper) =>
      h(
        NTag,
        { size: 'small', bordered: false, type: reviewTagType(r.reviewStatus) },
        () => REVIEW_STATUS_MAP[r.reviewStatus]
      )
  },
  {
    title: '结论',
    key: 'conclusion',
    width: 100,
    render: (r: Workpaper) =>
      h(
        NTag,
        { size: 'small', bordered: false, type: conclusionTagType(r.conclusion) },
        () => WP_CONCLUSION_MAP[r.conclusion]
      )
  },
  {
    title: '操作',
    key: 'ops',
    width: 110,
    render: (r: Workpaper) =>
      h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => goEditor(r) }, () => '进入编辑器')
  }
];

function barPercent(n: number): number {
  return stats.value.total ? Math.round((n / stats.value.total) * 100) : 0;
}
</script>

<template>
  <AuditPage :title="`项目底稿目录 · ${projectName}`" desc="按业务循环与索引号分组的项目底稿清单、复核进度与结论分布">
    <template #actions>
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <AuditFilterBar>
        <NSelect
          :value="projectId"
          size="small"
          placeholder="切换项目"
          :options="allProjects"
          style="width: 320px"
          @update:value="switchProject"
        />
        <NSelect
          v-model:value="query.reviewStatus"
          size="small"
          placeholder="复核状态"
          clearable
          :options="REVIEW_STATUS_OPTIONS"
          style="width: 120px"
        />
        <NSelect
          v-model:value="query.conclusion"
          size="small"
          placeholder="结论"
          clearable
          :options="WP_CONCLUSION_OPTIONS"
          style="width: 110px"
        />
      </AuditFilterBar>
      <NButton size="small" @click="router.push('/audit/workpaper/library')">返回底稿库</NButton>
      <NButton size="small" type="primary" @click="router.push('/audit/workpaper/library')">新增底稿</NButton>
    </template>

    <NSpin :show="loading">
      <div v-if="err" class="err">加载失败：{{ err }}</div>

      <div v-if="notFound && !loading" class="missing">
        <NEmpty description="未找到对应记录" />
        <div class="missing-actions">
          <NButton size="small" type="primary" @click="router.push('/audit/workpaper/library')">返回底稿库</NButton>
        </div>
      </div>

      <div v-else class="profile">
        <div class="stats">
          <div class="stat-card">
            <span class="stat-num">{{ stats.total }}</span>
            <span class="stat-label">底稿总数</span>
          </div>
          <div class="stat-card">
            <span class="stat-num">{{ stats.reviewing }}</span>
            <span class="stat-label">复核中</span>
          </div>
          <div class="stat-card">
            <span class="stat-num">{{ stats.reviewed }}</span>
            <span class="stat-label">已复核</span>
          </div>
          <div class="stat-card">
            <span class="stat-num">{{ barPercent(stats.reviewed) }}%</span>
            <span class="stat-label">复核完成率</span>
          </div>
        </div>

        <PanelCard title="结论分布" extra="按审计结论统计">
          <div v-if="stats.byConclusion.length" class="dist">
            <div v-for="d in stats.byConclusion" :key="d.label" class="dist-row">
              <span class="dist-label">{{ d.label }}</span>
              <span class="dist-track">
                <span class="dist-fill" :style="{ width: `${barPercent(d.value)}%` }" />
              </span>
              <span class="dist-val">{{ d.value }}</span>
            </div>
          </div>
          <NEmpty v-else description="暂无结论分布" size="small" />
        </PanelCard>

        <PanelCard v-for="g in groups" :key="g.cycle" :title="`${g.cycle}（${g.list.length}）`">
          <NDataTable
            class="dt"
            :columns="columns"
            :data="g.list"
            :bordered="false"
            size="small"
            :pagination="false"
            :row-key="(r: Workpaper) => r.id"
          >
            <template #empty>
              <NEmpty description="暂无底稿" size="small" />
            </template>
          </NDataTable>
        </PanelCard>
      </div>
    </NSpin>
  </AuditPage>
</template>

<style scoped>
.missing {
  padding: 32px 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 16px;
}
.missing-actions {
  display: flex;
  gap: 12px;
}
.profile {
  display: flex;
  flex-direction: column;
  gap: 16px;
}
.filters {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
}
.stats {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: 16px;
}
.stat-card {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 16px 20px;
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  min-width: 0;
}
.stat-num {
  font-size: 24px;
  font-weight: 600;
  color: var(--pv-text);
  font-variant-numeric: tabular-nums;
}
.stat-label {
  font-size: 12px;
  color: var(--pv-muted);
}
.dist {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.dist-row {
  display: flex;
  align-items: center;
  gap: 12px;
  font-size: 12px;
}
.dist-label {
  flex: 0 0 80px;
  color: var(--pv-text-2);
}
.dist-track {
  flex: 1 1 auto;
  min-width: 0;
  height: 6px;
  border-radius: var(--pv-radius-sm);
  background: rgb(var(--base-text-color) / 0.1);
  overflow: hidden;
}
.dist-fill {
  display: block;
  height: 100%;
  border-radius: var(--pv-radius-sm);
  background: rgb(var(--primary-color));
}
.dist-val {
  flex: 0 0 40px;
  text-align: right;
  font-variant-numeric: tabular-nums;
  color: var(--pv-text);
}
.dt :deep(.n-data-table-th) {
  padding: 10px 8px;
  font-size: 12px;
  font-weight: 600;
  color: var(--pv-muted);
  background: var(--pv-fill);
  white-space: nowrap;
}
.dt :deep(.n-data-table-td) {
  padding: 10px 8px;
  font-size: 12px;
  color: var(--pv-text-2);
  vertical-align: middle;
}
.dt :deep(.n-data-table-tr:last-child .n-data-table-td) {
  border-bottom: 0;
}
.dt :deep(.mono),
.mono {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11px;
  color: var(--pv-muted);
  white-space: nowrap;
}
.dt :deep(.link) {
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--pv-text);
  font-size: 12px;
  text-align: left;
  cursor: pointer;
}
.dt :deep(.link:hover) {
  color: var(--pv-primary);
  text-decoration: underline;
}
.err {
  padding: 12px 16px;
  border: 1px solid var(--pv-error);
  border-radius: var(--pv-radius);
  color: var(--pv-error);
  font-size: 12px;
}
</style>
