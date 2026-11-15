<script setup lang="ts">
/**
 * OKR · 执行清单（周期 › 目标 › 关键结果 › 计划 › 任务 四级合并视图）
 *
 * 开发时间：2026-11-10 作者：chenweihua
 * 路由：/okr/gantt（需求 11 的本页，用户草稿在此之上接真实数据）
 *
 * 【这一页解决什么】五级结构落到界面上必须一眼看清「谁的哪个目标、哪条 KR、
 * 拆成哪条计划、计划窗口内有哪些任务、任务现在什么状态」。
 * 用 NDataTable 做不了 rowspan 合并（同一列跨多行显示同一个父级），
 * 而重复渲染父级文本又会让表格变成一堵噪声墙，所以这里保留**原生 table + 合并单元格**，
 * 与用户草稿的观感一致：靛蓝表头、每个层级只出现一次、换组加一条分隔线。
 *
 * 【数据只有一条请求】`GET /okr/plan/tree` 服务端最多 5 条 SQL，
 * 前端一次拿到整棵树，不在页面里做 N+1 补齐。
 * 周期与关键词都在 store 上，切周期 = `store.setCycleId` 后 `useOkrPage` 自己重取。
 *
 * 【拍平与跨度都交给纯函数】`utils/planTree` 负责「树 → 行」和「行 → rowspan」，
 * 本文件只做渲染与写入口，逻辑可单测、模板可一眼读完。
 */
import { computed, ref } from 'vue';
import { createPlan, fetchCycles, fetchPlanTree } from '@/service/api/okr';
import { GanttChart } from '@/components/business/gantt';
import { useOkrPage } from '@/views/okr/composables/useOkrPage';
import PlanFormModal from '@/views/okr/components/PlanFormModal.vue';
import { buildGanttTasks, buildSpans, flattenPlanTree } from '@/views/okr/utils/planTree';
import { notifyError } from '@/views/okr/utils/notify';
import type { GanttColumn } from '@/components/business/gantt';
import type { OkrCycle, OkrPlanCmd, OkrPlanTreeView } from '@/types/api/okr';

defineOptions({ name: 'OkrGantt' });

/** 树：周期/目标/KR/计划/任务一次给全 */
const { store, data, loading, error } = useOkrPage<OkrPlanTreeView>(q => fetchPlanTree(q.cycleId, q.keyword));
/** 周期下拉：store 只给当前周期 id，名称与切换候选都要真实周期列表 */
const { data: cycleData } = useOkrPage<OkrCycle[]>(() => fetchCycles());

/** 行：每行自带四层名称，渲染侧不需要知道自己在组的第几行 */
const rows = computed(() => flattenPlanTree(data.value));
/** 四组合并跨度（plan 组同时驱动开始/结束两列） */
const spans = computed(() => buildSpans(rows.value));

const cycleOptions = computed(() => (cycleData.value ?? []).map(item => ({ label: item.cycleName, value: item.id })));

/**
 * 可挂计划的 KR：直接从树上取，不再发一次 `/keyResult/list`。
 * label 带上目标名，避免不同目标下的同名 KR 在选择框里分不清。
 */
const krOptions = computed(() =>
  (data.value?.cycles ?? []).flatMap(cycle =>
    cycle.objectives.flatMap(objective =>
      objective.krs.map(kr => ({ label: `${objective.name} / ${kr.title}`, value: kr.krId }))
    )
  )
);

/**
 * 归档周期只读：口径与后端 `PlanApplicationService.assertCycleWritable` 一致（只有 archived 拦）。
 * 20261110-chenweihua：这里不置灰的话，用户点「新建计划」只会收到一条 500，
 * 而同类页面（KR 详情、周期列表）都已按 `status === 'archived'` 给出「只读」提示。
 */
const cycleArchived = computed(() =>
  (cycleData.value ?? []).some(item => item.id === store.cycleId && item.status === 'archived')
);

/** 按钮态的原因文案：归档优先于「没有 KR」，前者是当前周期的问题，后者是数据没建 */
const createHint = computed(() => {
  if (cycleArchived.value) return '周期已归档，只读，不能新建计划';
  return krOptions.value.length ? '在当前周期的某条 KR 下新建计划' : '当前周期还没有可挂载的关键结果';
});

const createVisible = ref(false);
const creating = ref(false);

/**
 * 视图切换：默认清单（需求图的那张四级合并表），时间线是给「计划窗口 + 任务排期」的另一种读法。
 * NTabs 默认 `display-directive="if"`，时间线面板只有切过去才挂载，
 * 甘特库那个 ~500KB 的懒加载 chunk 也就只在真正需要时才下载。
 */
const viewMode = ref<'list' | 'timeline'>('list');

/** NTabs 的 value 是 string，这里收窄成两个视图名，非法值一律回落清单 */
function switchView(value: string): void {
  viewMode.value = value === 'timeline' ? 'timeline' : 'list';
}

const ganttTasks = computed(() => buildGanttTasks(data.value));
/** 左表列：`id` 对应 `GanttTask.data` 的键（text/start/end/progress 是内置字段） */
const ganttColumns: GanttColumn[] = [
  { id: 'text', header: '目标 / KR / 计划 / 任务', width: 280, editor: 'none' },
  { id: 'owner', header: '负责人', width: 90, editor: 'none' },
  { id: 'status', header: '状态', width: 80, editor: 'none' },
  { id: 'progress', header: '进度', width: 70, editor: 'none' }
];

/**
 * 新建计划：成功后走 store.notifyWritten —— 提示与整树重取成对发生，不会出现「提交成功列表没变」。
 * 失败必须在这里吃掉：本函数由弹窗的 `@submit` 触发（Vue 不会 await 事件回调的 Promise），
 * 少了 catch 就是一条 Unhandled rejection，弹窗停在「提交中」而用户看不到原因。
 */
async function handleSubmitPlan(cmd: OkrPlanCmd): Promise<void> {
  creating.value = true;
  try {
    await createPlan(cmd);
    createVisible.value = false;
    store.notifyWritten('计划已创建');
  } catch (err) {
    notifyError(err);
  } finally {
    creating.value = false;
  }
}
</script>

<template>
  <div class="okr-gantt-page">
    <div class="page-header">
      <div class="page-header__text">
        <h2 class="page-header__title">OKR 执行清单</h2>
        <p class="page-header__sub">周期 › 目标 › 关键结果 › 计划 › 任务，同层级合并显示；状态由任务汇总。</p>
      </div>
      <div class="page-header__actions">
        <NSelect
          :value="store.cycleId"
          :options="cycleOptions"
          size="small"
          class="page-header__cycle"
          @update:value="store.setCycleId($event)"
        />
        <NInput
          :value="store.keyword"
          size="small"
          clearable
          class="page-header__search"
          placeholder="搜索目标 / KR / 计划 / 任务"
          @update:value="store.setKeyword"
        />
        <NButton
          type="primary"
          size="small"
          :disabled="!krOptions.length || cycleArchived"
          :title="createHint"
          @click="createVisible = true"
        >
          新建计划
        </NButton>
      </div>
    </div>

    <NTabs :value="viewMode" type="line" size="small" @update:value="switchView">
      <NTabPane name="list" tab="执行清单">
        <div class="table-card">
          <div v-if="error" class="okr-gantt-page__error">{{ error }}</div>
          <div v-else-if="loading" class="okr-gantt-page__hint">加载中…</div>
          <div v-else-if="!rows.length" class="okr-gantt-page__empty">
            当前周期还没有目标与计划。先在看板或目标页建立目标与 KR，再为 KR 拆计划、为计划配任务。
          </div>
          <div v-else class="table-wrapper">
            <table class="gantt-table">
              <thead>
                <tr>
                  <th class="col-seq">序号</th>
                  <th class="indigo col-cycle">周期</th>
                  <th class="indigo col-objective">目标</th>
                  <th class="indigo col-date">开始时间</th>
                  <th class="indigo col-date">结束时间</th>
                  <th class="indigo col-kr">关键结果</th>
                  <th class="indigo col-plan">计划</th>
                  <th class="indigo col-task">任务</th>
                  <th class="indigo col-status">状态</th>
                </tr>
              </thead>
              <tbody>
                <tr
                  v-for="(row, i) in rows"
                  :key="row.rowKey"
                  :class="{ 'group-divider': i > 0 && rows[i - 1].planKey !== row.planKey }"
                >
                  <td class="col-seq seq">{{ row.seqNo }}</td>
                  <td v-if="spans.cycle[i]" :rowspan="spans.cycle[i]" class="merged-cell cell-cycle">
                    {{ row.cycleName }}
                    <span v-if="row.periodLabel" class="cell-sub">{{ row.periodLabel }}</span>
                  </td>
                  <td v-if="spans.objective[i]" :rowspan="spans.objective[i]" class="merged-cell">
                    {{ row.objectiveName }}
                  </td>
                  <td v-if="spans.plan[i]" :rowspan="spans.plan[i]" class="merged-cell cell-date">
                    {{ row.startDate ?? '—' }}
                  </td>
                  <td v-if="spans.plan[i]" :rowspan="spans.plan[i]" class="merged-cell cell-date">
                    {{ row.endDate ?? '—' }}
                  </td>
                  <td v-if="spans.kr[i]" :rowspan="spans.kr[i]" class="merged-cell">{{ row.krName }}</td>
                  <td v-if="spans.plan[i]" :rowspan="spans.plan[i]" class="merged-cell cell-plan">
                    {{ row.planName }}
                  </td>
                  <td class="cell-task">
                    {{ row.taskName || '—' }}
                    <span v-if="row.taskOwner" class="cell-sub">{{ row.taskOwner }}</span>
                  </td>
                  <td class="col-status">
                    <NTag v-if="row.statusLabel" :type="row.statusTone" size="small" round>{{ row.statusLabel }}</NTag>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </NTabPane>
      <NTabPane name="timeline" tab="时间线">
        <div class="gantt-timeline">
          <p class="gantt-timeline__hint">
            目标 / 关键结果 /
            计划为汇总条（时间由子项自动包络），任务为末端条；已完成=满格，超期=红条。任务改期请到协同任务域操作。
          </p>
          <GanttChart :tasks="ganttTasks" :columns="ganttColumns" :readonly="true" :loading="loading" height="620px" />
        </div>
      </NTabPane>
    </NTabs>

    <PlanFormModal
      :show="createVisible"
      title="新建计划"
      :submitting="creating"
      :kr-options="krOptions"
      @update:show="createVisible = $event"
      @submit="handleSubmitPlan"
    />
  </div>
</template>

<style scoped>
/* 页面骨架沿用用户草稿的观感：浅灰底 + 白色卡片 + 靛蓝表头 */
.okr-gantt-page {
  display: flex;
  flex-direction: column;
  gap: var(--okr-space-gap);
  min-height: 100%;
  padding: var(--okr-space-gap);
  background: #f5f7fa;
  font-family: var(--okr-font-family);
}

.page-header {
  display: flex;
  flex-wrap: wrap;
  gap: var(--okr-space-inline);
  align-items: center;
  justify-content: space-between;
  padding: var(--okr-space-field) var(--okr-space-gap);
  background: var(--surface-bg-color);
  border: 1px solid var(--okr-border);
  border-radius: 6px;
}

.page-header__title {
  margin: 0;
  font-size: var(--okr-font-lg);
  font-weight: 600;
  color: var(--okr-text-primary);
}

.page-header__sub {
  margin: 2px 0 0;
  font-size: var(--okr-font-xs);
  color: var(--okr-text-tertiary);
}

.page-header__actions {
  display: flex;
  flex-wrap: wrap;
  gap: var(--okr-space-inline);
  align-items: center;
}

.page-header__cycle {
  width: 200px;
}

.page-header__search {
  width: 220px;
}

.table-card {
  position: relative;
  padding: var(--okr-space-gap);
  overflow: hidden;
  background: var(--surface-bg-color);
  border: 1px solid var(--okr-border);
  border-radius: 6px;
}

.table-wrapper {
  overflow: auto;
}

.okr-gantt-page__error {
  padding: var(--okr-space-gap) 0;
  font-size: var(--okr-font-sm);
  color: var(--okr-danger);
}

.okr-gantt-page__empty {
  padding: var(--okr-space-section) 0;
  font-size: var(--okr-font-sm);
  color: var(--okr-text-tertiary);
  text-align: center;
}

/* 时间线视图：甘特库自带边框，这里只给一行读图说明 */
.gantt-timeline__hint {
  margin: 0 0 var(--okr-space-inline);
  font-size: var(--okr-font-xs);
  color: var(--okr-text-tertiary);
}

.okr-gantt-page__hint {
  padding: var(--okr-space-section) 0;
  font-size: var(--okr-font-sm);
  color: var(--okr-text-tertiary);
  text-align: center;
}

.gantt-table {
  width: 100%;
  min-width: 1180px;
  table-layout: fixed;
  border-collapse: collapse;
  font-size: 14px;
}

.gantt-table th,
.gantt-table td {
  padding: 10px 12px;
  text-align: left;
  word-break: break-word;
  border: 1px solid var(--okr-border);
}

.gantt-table thead th {
  position: sticky;
  top: 0;
  z-index: 2;
  font-weight: 500;
  color: #fff;
  background: #4b5cc4;
}

.gantt-table tbody tr:hover {
  background: #f5f7fa;
}

/* 合并单元格：内容靠左上，与后续行对齐；hover 时保持白底，避免整行高亮把跨行格子染色 */
.merged-cell {
  font-weight: 500;
  vertical-align: top;
  background: var(--surface-bg-color);
}

.gantt-table tbody tr:hover .merged-cell {
  background: var(--surface-bg-color);
}

/* 换计划加一条粗分隔线，视觉上把「计划组」分开 */
.gantt-table tbody tr.group-divider td {
  border-top: 2px solid #4b5cc4;
}

.seq {
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  color: var(--okr-text-secondary);
}

.cell-sub {
  display: block;
  margin-top: 2px;
  font-size: var(--okr-font-xs);
  font-weight: 400;
  color: var(--okr-text-tertiary);
}

.col-seq {
  width: 88px;
}

.col-cycle {
  width: 150px;
}

.col-objective {
  width: 170px;
}

.col-kr {
  width: 180px;
}

.col-plan {
  width: 170px;
}

.col-task {
  width: 200px;
}

.col-date {
  width: 108px;
}

.col-status {
  width: 96px;
}

.cell-date {
  font-size: var(--okr-font-sm);
  color: var(--okr-text-secondary);
}

:deep(.n-tag) {
  font-size: 12px;
  border-radius: 4px;
}
</style>
