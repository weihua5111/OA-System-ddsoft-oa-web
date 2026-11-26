<script setup lang="ts">
// 20261127-chenweihua：甘特 tab——自研 SVG 甘特（@svar-ui/vue-gantt 免费核心无基线双条/关键路径，README 明示 PRO 功能）
import { computed, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import { useMessage } from 'naive-ui';
import dayjs from 'dayjs';
import { ContractOutline, ExpandOutline, GitNetworkOutline, RefreshOutline } from '@vicons/ionicons5';
import { pmTaskApi } from '@/service/api/pm';
import { usePmStore } from '@/store';
import TaskDrawer from '@/views/pm/components/TaskDrawer.vue';
import type { PmBaselineItem, PmMilestone } from '@/types/api/pm';
import GanttBars from '../components/gantt/GanttBars.vue';
import GanttScale from '../components/gantt/GanttScale.vue';
import GanttTree from '../components/gantt/GanttTree.vue';
import {
  PX_PER_DAY,
  TREE_W,
  buildRows,
  computeRange,
  normalizeGantt,
  shiftDate,
  summaryKeys
} from '../components/gantt/model';
import type { GanttData, GanttRow, GanttZoom } from '../components/gantt/model';

const props = defineProps<{ projectId: string }>();

const router = useRouter();
const message = useMessage();
const pmStore = usePmStore();

const loading = ref(true);
const loadError = ref(false);
const data = ref<GanttData | null>(null);
const zoom = ref<GanttZoom>('week');
const baselineOn = ref(false);
const collapsed = ref<Set<string>>(new Set());
const scheduling = ref(false);
const forecast = ref<string | null>(null);
const drawerShow = ref(false);
const drawerTaskId = ref('');

/* 视图偏好（缩放/基线开关）本地持久化：契约未定义 view-config 端点，走 store 的 localStorage */
// eslint-disable-next-line vue/no-setup-props-reactivity-loss -- 仅 setup 时读一次本地偏好，非响应式诉求
const savedView = pmStore.loadViewConfig<{ zoom?: GanttZoom; baselineOn?: boolean }>(props.projectId, 'gantt');
if (savedView?.zoom && ['day', 'week', 'month'].includes(savedView.zoom)) zoom.value = savedView.zoom;
if (typeof savedView?.baselineOn === 'boolean') baselineOn.value = savedView.baselineOn;
watch([zoom, baselineOn], () => {
  pmStore.saveViewConfig(props.projectId, 'gantt', { zoom: zoom.value, baselineOn: baselineOn.value });
});

async function load(silent = false) {
  if (!silent) {
    loading.value = true;
    loadError.value = false;
  }
  try {
    const raw = await pmTaskApi.gantt(props.projectId);
    if (!raw) throw new Error('empty gantt data');
    data.value = normalizeGantt(raw);
    forecast.value = data.value.projectForecast;
    loadError.value = false;
  } catch {
    if (silent) message.error('甘特数据刷新失败');
    else loadError.value = true;
  } finally {
    loading.value = false;
  }
}

const rows = computed(() => (data.value ? buildRows(data.value, collapsed.value) : []));
const range = computed(() =>
  data.value
    ? computeRange(rows.value, data.value, baselineOn.value)
    : { start: dayjs().format('YYYY-MM-DD'), days: 40 }
);
const chartW = computed(() => range.value.days * PX_PER_DAY[zoom.value]);

const baselineMap = computed<Record<string, PmBaselineItem>>(() => {
  const m: Record<string, PmBaselineItem> = {};
  for (const b of data.value?.baselineItems ?? []) {
    if ((b.objectType ?? 'task') === 'task') m[b.objectId] = b;
  }
  return m;
});
const milestoneByTask = computed<Record<string, PmMilestone>>(() => {
  const m: Record<string, PmMilestone> = {};
  for (const ms of data.value?.milestones ?? []) {
    if (ms.taskId) m[ms.taskId] = ms;
  }
  return m;
});
const hasBaseline = computed(() => (data.value?.baselineItems.length ?? 0) > 0);
const isEmpty = computed(() => !loading.value && !loadError.value && rows.value.length === 0);
const allCollapsed = computed(() => {
  const keys = data.value ? summaryKeys(data.value) : [];
  return keys.length > 0 && keys.every(k => collapsed.value.has(k));
});

function onZoomChange(v: string | number) {
  if (v === 'day' || v === 'week' || v === 'month') zoom.value = v;
}

function toggle(key: string) {
  const next = new Set(collapsed.value);
  if (next.has(key)) next.delete(key);
  else next.add(key);
  collapsed.value = next;
}

function toggleAll() {
  if (!data.value) return;
  collapsed.value = allCollapsed.value ? new Set() : new Set(summaryKeys(data.value));
}

/** 拖拽改期：先乐观平移，update 带 version；失败回弹（错误提示全局已处理），成功静默刷新拿新版本与重算结果 */
async function onMove(payload: { row: GanttRow; deltaDays: number }) {
  const t = payload.row.task;
  if (!t || !t.plannedStart || !t.plannedEnd) return;
  const origStart = t.plannedStart;
  const origEnd = t.plannedEnd;
  t.plannedStart = shiftDate(origStart, payload.deltaDays);
  t.plannedEnd = shiftDate(origEnd, payload.deltaDays);
  try {
    await pmTaskApi.update({
      id: t.id,
      plannedStart: t.plannedStart,
      plannedEnd: t.plannedEnd,
      version: t.version
    });
  } catch {
    t.plannedStart = origStart;
    t.plannedEnd = origEnd;
    return;
  }
  message.success('已改期');
  await load(true);
}

/** 排期计算：后端前推/后推写回浮动与预测完工，刷新关键路径高亮 */
async function runSchedule() {
  scheduling.value = true;
  try {
    const res = await pmTaskApi.schedule(props.projectId);
    scheduling.value = false;
    if (!res) return;
    if (typeof res.projectForecast === 'string') forecast.value = res.projectForecast;
    message.success('排期计算完成');
    await load(true);
  } catch {
    // 业务错误全局已提示
    scheduling.value = false;
  }
}

function openTask(row: GanttRow) {
  if (row.kind !== 'task' || !row.task) return;
  drawerTaskId.value = row.task.id;
  drawerShow.value = true;
}

function onDrawerSaved() {
  load(true);
}

function goTasks() {
  router.push(`/pm/projects/detail/${props.projectId}?tab=tasks`);
}

watch(
  () => props.projectId,
  () => {
    data.value = null;
    collapsed.value = new Set();
    forecast.value = null;
    load();
  }
);

load();
</script>

<template>
  <div class="gantt-tab">
    <div class="pv-panel gt-toolbar">
      <div class="gt-tools">
        <NRadioGroup :value="zoom" size="small" @update:value="onZoomChange">
          <NRadioButton value="day">日</NRadioButton>
          <NRadioButton value="week">周</NRadioButton>
          <NRadioButton value="month">月</NRadioButton>
        </NRadioGroup>
        <NButton size="small" quaternary :disabled="!rows.length" @click="toggleAll">
          <template #icon>
            <NIcon :component="allCollapsed ? ExpandOutline : ContractOutline" />
          </template>
          {{ allCollapsed ? '全部展开' : '全部折叠' }}
        </NButton>
        <NButton
          size="small"
          type="primary"
          secondary
          :loading="scheduling"
          :disabled="!rows.length"
          @click="runSchedule"
        >
          <template #icon>
            <NIcon :component="GitNetworkOutline" />
          </template>
          排期计算
        </NButton>
        <div class="gt-baseline-switch">
          <NSwitch v-model:value="baselineOn" size="small" :disabled="!hasBaseline" />
          <span>基线对比</span>
          <span v-if="!hasBaseline" class="gt-muted">（暂无基线）</span>
        </div>
        <NButton size="small" quaternary title="刷新" @click="load()">
          <template #icon>
            <NIcon :component="RefreshOutline" />
          </template>
        </NButton>
      </div>
      <div class="gt-meta">
        <NTag v-if="forecast" size="small" type="warning" :bordered="false">预测完工 {{ forecast }}</NTag>
        <span class="gt-legend">
          <i class="lg lg-critical" />
          关键路径
        </span>
        <span class="gt-legend">
          <i class="lg lg-normal" />
          计划
        </span>
        <span class="gt-legend">
          <i class="lg lg-done" />
          已完成
        </span>
        <span class="gt-legend">
          <i class="lg lg-base" />
          基线
        </span>
        <span class="gt-legend">
          <i class="lg lg-ms" />
          里程碑
        </span>
      </div>
    </div>

    <div v-if="loading" class="gt-state">
      <NSpin size="large" />
    </div>
    <NResult v-else-if="loadError" status="error" title="甘特数据加载失败" description="请检查网络或稍后重试">
      <template #footer>
        <NButton @click="load()">重试</NButton>
      </template>
    </NResult>
    <NEmpty v-else-if="isEmpty" description="暂无任务，先到「任务」视图创建 WBS">
      <template #extra>
        <NButton type="primary" @click="goTasks">去创建任务</NButton>
      </template>
    </NEmpty>
    <div v-else class="gt-scroll pv-panel">
      <div class="gt-inner" :style="{ width: `${TREE_W + chartW}px` }">
        <div class="gt-head">
          <div class="gt-corner">任务名称</div>
          <GanttScale :zoom="zoom" :range-start="range.start" :total-days="range.days" />
        </div>
        <div class="gt-main">
          <GanttTree :rows="rows" :collapsed="collapsed" @toggle="toggle" @select="openTask" />
          <GanttBars
            :rows="rows"
            :deps="data?.deps ?? []"
            :zoom="zoom"
            :range-start="range.start"
            :total-days="range.days"
            :baseline-on="baselineOn"
            :baseline-map="baselineMap"
            :milestone-by-task="milestoneByTask"
            :total-float="data?.totalFloat ?? {}"
            @task-click="openTask"
            @task-move="onMove"
          />
        </div>
      </div>
    </div>

    <TaskDrawer v-model:show="drawerShow" :task-id="drawerTaskId" :project-id="projectId" @saved="onDrawerSaved" />
  </div>
</template>

<style scoped>
.gantt-tab {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
/* 20261127-chenweihua：兜底面板外观——.pv-panel 实际样式作用域在 .pm-page/.pv-app 下，详情外壳未必带该祖先 */
.gantt-tab .pv-panel {
  background: rgb(var(--container-bg-color));
  border: 1px solid rgb(var(--base-text-color) / 0.08);
  border-radius: 6px;
  min-width: 0;
}
.gantt-tab .gt-toolbar {
  padding: 12px 16px;
}
.gt-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 8px 16px;
}
.gt-tools {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}
.gt-baseline-switch {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
  color: rgb(var(--base-text-color));
}
.gt-muted {
  font-size: 12px;
  color: rgb(var(--base-text-color) / 0.45);
}
.gt-meta {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
}
.gt-legend {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 12px;
  color: rgb(var(--base-text-color) / 0.72);
}
.lg {
  display: inline-block;
  width: 12px;
  height: 8px;
  border-radius: 2px;
}
.lg-critical {
  background: rgb(var(--error-color));
}
.lg-normal {
  background: rgb(var(--primary-color));
}
.lg-done {
  background: rgb(var(--success-color));
}
.lg-base {
  height: 4px;
  background: rgb(var(--base-text-color) / 0.25);
}
.lg-ms {
  width: 8px;
  height: 8px;
  border-radius: 1px;
  transform: rotate(45deg);
  background: rgb(var(--warning-color));
}
.gt-state {
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 320px;
}
.gantt-tab .gt-scroll {
  overflow: auto;
  max-height: 640px;
  padding: 0;
}
.gt-inner {
  min-width: 100%;
}
.gt-head {
  position: sticky;
  top: 0;
  z-index: 5;
  display: flex;
  border-bottom: 1px solid var(--line-color);
  background: rgb(var(--container-bg-color));
}
.gt-corner {
  position: sticky;
  left: 0;
  z-index: 6;
  flex: none;
  display: flex;
  align-items: center;
  width: 280px;
  height: 44px;
  padding: 0 12px;
  font-size: 13px;
  font-weight: 600;
  color: rgb(var(--base-text-color) / 0.72);
  background: rgb(var(--container-bg-color));
  border-right: 1px solid var(--line-color);
}
.gt-main {
  display: flex;
}
</style>
