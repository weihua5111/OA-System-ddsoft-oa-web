<script setup lang="ts">
// 项目 / 任务 / OKR 集成工作台：三个模块各保留自己的取数接口，页面只做编排与入口聚合。
import { computed, onActivated, onMounted, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import { CheckmarkCircleOutline, FlagOutline, FolderOpenOutline } from '@vicons/ionicons5';
import {
  fetchCurrentCycle,
  fetchCycles,
  fetchObjectives,
  fetchTeams as fetchOkrTeams,
  fetchSummary
} from '@/service/api/okr';
import { fetchStatistics, fetchTeamOverview, fetchViewList } from '@/service/api/collab-task';
import { pmNotificationApi, pmProjectApi, pmRiskApi } from '@/service/api/pm';
import type { OkrCycle, OkrObjective, OkrSummary, OkrTeam } from '@/types/api/okr';
import type { PmNotification, PmProject, PmRisk } from '@/types/api/pm';
import type { Task } from '@/types/api/collab-task';
import PvPage from '@/views/partner/components/PvPage.vue';
import ObjectiveWriteForm from '@/views/okr/components/ObjectiveWriteForm.vue';
import TaskFormDrawer from '@/views/collab-task/components/TaskFormDrawer.vue';
import ProjectWizard from '@/views/pm/projects/components/ProjectWizard.vue';
import { notificationRoute } from '@/views/pm/index/components/pmData';
import AttentionPanel from './components/AttentionPanel.vue';
import OkrOverview from './components/OkrOverview.vue';
import ProjectOverview from './components/ProjectOverview.vue';
import TaskOverview from './components/TaskOverview.vue';
import TeamOverview from './components/TeamOverview.vue';
import './workbench.css';

defineOptions({ name: 'WorkbenchIndex' });

type TeamRow = { name: string; total: number; done: number; doing: number; overdue: number };
type WrappedResult<T> = { data: T };

const router = useRouter();

const loading = ref(false);
const projects = ref<PmProject[]>([]);
const tasks = ref<Task[]>([]);
const teams = ref<TeamRow[]>([]);
const cycles = ref<OkrCycle[]>([]);
const okrTeams = ref<OkrTeam[]>([]);
const cycleId = ref('');
const summary = ref<OkrSummary | null>(null);
const objectives = ref<OkrObjective[]>([]);
const risks = ref<PmRisk[]>([]);
const notices = ref<PmNotification[]>([]);
const taskStats = ref<{ done: number; overdue: number }>({ done: 0, overdue: 0 });

function settled<T>(result: PromiseSettledResult<T>): T | null {
  return result.status === 'fulfilled' ? (result.value ?? null) : null;
}

function settledData<T>(result: PromiseSettledResult<WrappedResult<T>>): T | null {
  const response = settled(result);
  return response?.data ?? null;
}

const cycleName = computed(() => cycles.value.find(item => item.id === cycleId.value)?.cycleName || '当前周期');
const cycleOptions = computed(() => cycles.value.map(item => ({ label: item.cycleName, value: item.id })));
const okrRiskCount = computed(() =>
  summary.value ? (summary.value.atRiskCount ?? 0) + (summary.value.offTrackCount ?? 0) : null
);
const formCycles = computed(() => cycles.value.filter(item => item.status !== 'archived'));

async function loadOkr(): Promise<void> {
  if (!cycleId.value) {
    summary.value = null;
    objectives.value = [];
    return;
  }
  const [summaryRes, objectivesRes] = await Promise.allSettled([
    fetchSummary(cycleId.value),
    fetchObjectives({ cycleId: cycleId.value })
  ]);
  summary.value = settledData(summaryRes);
  objectives.value = settledData(objectivesRes) ?? [];
}

async function loadWorkData(): Promise<void> {
  const [projectRes, taskRes, teamRes, statsRes, noticeRes, riskRes] = await Promise.allSettled([
    pmProjectApi.my(),
    fetchViewList(),
    fetchTeamOverview(),
    fetchStatistics('global'),
    pmNotificationApi.page({ pageNum: 1, pageSize: 5 }),
    pmRiskApi.topRed(5)
  ]);

  projects.value = settled(projectRes) ?? [];
  tasks.value = settledData(taskRes) ?? [];
  teams.value = settledData(teamRes) ?? [];
  const stats = settledData(statsRes);
  taskStats.value = { done: stats?.done ?? 0, overdue: stats?.overdue ?? 0 };
  notices.value = settled(noticeRes)?.rows ?? [];
  risks.value = settled(riskRes) ?? [];
}

async function loadOkrMeta(): Promise<string> {
  const [cycleRes, currentRes, teamOptionRes] = await Promise.allSettled([
    fetchCycles(),
    fetchCurrentCycle(),
    fetchOkrTeams()
  ]);
  cycles.value = settledData(cycleRes) ?? [];
  okrTeams.value = settledData(teamOptionRes) ?? [];
  const current = settledData(currentRes);
  return current?.id || cycles.value.find(item => item.status === 'active')?.id || cycles.value[0]?.id || '';
}

async function load(): Promise<void> {
  loading.value = true;
  try {
    await loadWorkData();
    const nextCycle = await loadOkrMeta();
    if (nextCycle && nextCycle !== cycleId.value) cycleId.value = nextCycle;
    else await loadOkr();
  } finally {
    loading.value = false;
  }
}

watch(cycleId, () => {
  loadOkr();
});

onMounted(load);
let firstActivate = true;
onActivated(() => {
  if (firstActivate) {
    firstActivate = false;
    return;
  }
  load();
});

/* 快捷入口：任务在本页开表单，项目与 OKR 复用模块既有写入组件，不另造表单。 */

const showTaskForm = ref(false);
const editingTask = ref<Task | null>(null);
const showProjectWizard = ref(false);
const showOkrForm = ref(false);

function openTaskCreate(): void {
  editingTask.value = null;
  showTaskForm.value = true;
}

function onTaskSaved(): void {
  showTaskForm.value = false;
  load();
}

function onProjectCreated(): void {
  showProjectWizard.value = false;
  load();
}

function onOkrSaved(): void {
  showOkrForm.value = false;
  loadOkr();
}

function openProject(id: string): void {
  router.push(`/pm/projects/detail/${id}?tab=overview`);
}

function openTask(task: Task): void {
  const url = task.source === 'CRM' && task.sourceUrl ? task.sourceUrl : `/collab-task/report/detail/${task.id}`;
  window.open(`${window.location.origin}${url}`, '_blank');
}

async function openNotice(notice: PmNotification): Promise<void> {
  if (notice.isRead === '0') {
    try {
      await pmNotificationApi.read(notice.id);
    } catch {
      // 已读失败不阻断跳转，通知列表会按服务端状态重新渲染
    }
  }
  const target = notificationRoute(notice);
  if (target) router.push(target);
}
</script>

<template>
  <div class="iw-page">
    <PvPage title="集成工作台" desc="项目、任务与 OKR 的统一入口与关键指标">
      <template #actions>
        <NSelect
          :value="cycleId"
          :options="cycleOptions"
          size="small"
          class="iw-cycle-select"
          placeholder="OKR 周期"
          @update:value="(value: string) => (cycleId = value)"
        />
        <NButton size="small" :loading="loading" @click="load">刷新</NButton>
      </template>

      <div class="iw-quick">
        <button type="button" class="iw-quick-item" @click="openTaskCreate">
          <span>
            <span class="iw-quick-label">新建任务</span>
            <span class="iw-quick-hint">已完成任务 {{ taskStats.done }} · 逾期 {{ taskStats.overdue }}</span>
          </span>
          <span class="iw-quick-icon">
            <NIcon><CheckmarkCircleOutline /></NIcon>
          </span>
        </button>
        <button type="button" class="iw-quick-item" @click="showOkrForm = true">
          <span>
            <span class="iw-quick-label">新建 OKR</span>
            <span class="iw-quick-hint">当前周期：{{ cycleName }}</span>
          </span>
          <span class="iw-quick-icon">
            <NIcon><FlagOutline /></NIcon>
          </span>
        </button>
        <button type="button" class="iw-quick-item" @click="showProjectWizard = true">
          <span>
            <span class="iw-quick-label">新建项目</span>
            <span class="iw-quick-hint">我的项目 {{ projects.length }} 个</span>
          </span>
          <span class="iw-quick-icon">
            <NIcon><FolderOpenOutline /></NIcon>
          </span>
        </button>
      </div>

      <div class="iw-grid">
        <div class="iw-col">
          <AttentionPanel
            :risks="risks"
            :notices="notices"
            :okr-risk-count="okrRiskCount"
            :overdue-count="taskStats.overdue"
            :loading="loading"
            @open-notice="openNotice"
            @all="router.push('/pm/notifications')"
          />
          <TaskOverview
            :tasks="tasks"
            :loading="loading"
            @open="openTask"
            @all="router.push('/collab-task/workbench')"
            @create="openTaskCreate"
          />
          <ProjectOverview
            :projects="projects"
            :loading="loading"
            @open="openProject"
            @all="router.push('/pm/projects')"
          />
        </div>

        <div class="iw-col">
          <OkrOverview
            :summary="summary"
            :objectives="objectives"
            :cycle-name="cycleName"
            :loading="loading"
            @open="router.push('/okr/dashboard')"
            @create="showOkrForm = true"
          />
          <TeamOverview :teams="teams" :loading="loading" @all="router.push('/collab-task/workbench')" />
        </div>
      </div>
    </PvPage>

    <TaskFormDrawer
      :show="showTaskForm"
      :task="editingTask"
      @update:show="showTaskForm = $event"
      @saved="onTaskSaved"
    />
    <ProjectWizard v-model:show="showProjectWizard" @created="onProjectCreated" />
    <ObjectiveWriteForm
      v-model:show="showOkrForm"
      :cycles="formCycles"
      :teams="okrTeams"
      :default-cycle-id="cycleId"
      @saved="onOkrSaved"
    />
  </div>
</template>
