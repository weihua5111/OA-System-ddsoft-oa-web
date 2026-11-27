<script setup lang="ts">
// 20261127-chenweihua：项目总览工作台 —— 行动优先布局（KPI×4 + 左 2fr 项目/状态分布 + 右 1fr 今日关注/最近通知）。
// 数据全部真实 API：pmProjectApi.my / pmMyApi.dashboard+tasks+approvals / pmNotificationApi；
// 高分风险契约无跨项目端点（/pm/risk/page 必带 projectId），按我的进行中项目逐个取 red 级（上限 6 个项目）。
import { computed, onActivated, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import { pmMyApi, pmNotificationApi, pmProjectApi, pmRiskApi } from '@/service/api/pm';
import type { PmNotification, PmProject, PmRisk, PmTask } from '@/types/api/pm';
import PvPage from '@/views/partner/components/PvPage.vue';
import OverviewKpis from './components/OverviewKpis.vue';
import MyProjectCards from './components/MyProjectCards.vue';
import StatusPie from './components/StatusPie.vue';
import TodayFocus from './components/TodayFocus.vue';
import RecentNotices from './components/RecentNotices.vue';
import {
  dueTasksOf,
  isOpenTask,
  parseApprovals,
  parseDashboard,
  sortProjectsForOverview,
  todayStr
} from './components/pmData';
import type { PmApprovals, PmMyDashboard } from './components/pmData';
import './components/pmPage.css';

defineOptions({ name: 'PmIndex' });

const router = useRouter();
/** 用 Intl 取中文星期，不依赖 dayjs locale 的初始化时序 */
const today = new Date().toLocaleDateString('zh-CN', {
  year: 'numeric',
  month: 'long',
  day: 'numeric',
  weekday: 'long'
});

const loading = ref(false);
const projectsError = ref(false);
const focusError = ref(false);
const noticesError = ref(false);

const projects = ref<PmProject[]>([]);
const dash = ref<PmMyDashboard | null>(null);
const taskRows = ref<PmTask[]>([]);
const taskTotal = ref(0);
const approvals = ref<PmApprovals>({ worklogs: [], changes: [] });
const risks = ref<PmRisk[]>([]);
const notices = ref<PmNotification[]>([]);
const unread = ref<number | null>(null);

/** pm.ts 已中心解包：fulfilled 即业务数据，rejected（业务/传输错误）收敛成 null */
function unwrap<T>(r: PromiseSettledResult<T>): T | null {
  return r.status === 'fulfilled' ? (r.value ?? null) : null;
}

const projectNames = computed(() => {
  const map: Record<string, string> = {};
  projects.value.forEach(p => {
    map[String(p.id)] = p.name;
  });
  return map;
});

/** 进行中的项目排在前面，草稿/驳回不占工作台首屏 */
const orderedProjects = computed(() => sortProjectsForOverview(projects.value));

const dueTasks = computed(() => dueTasksOf(taskRows.value));
const projectActive = computed(() => projects.value.filter(p => p.status === 'active').length);
const doingCount = computed(() => dash.value?.doing ?? taskRows.value.filter(t => t.statusCategory === 'doing').length);
const dueTodayCount = computed(() => {
  if (dash.value) return dash.value.dueToday;
  const t = todayStr();
  return taskRows.value.filter(x => isOpenTask(x) && x.plannedEnd === t).length;
});
const overdueCount = computed(() => {
  if (dash.value) return dash.value.overdue;
  const t = todayStr();
  return taskRows.value.filter(x => isOpenTask(x) && x.plannedEnd && x.plannedEnd < t).length;
});
const unreadCount = computed(() => unread.value ?? dash.value?.unreadNotifications ?? 0);
const allFailed = computed(() => projectsError.value && focusError.value && noticesError.value);

async function loadRisks() {
  // 只查进行中项目，控制请求数；失败静默（全局已提示），分组展示空态
  const targets = projects.value.filter(p => p.status === 'active').slice(0, 6);
  const results = await Promise.allSettled(
    targets.map(p => pmRiskApi.page({ projectId: p.id, status: 'open', level: 'red', pageNum: 1, pageSize: 3 }))
  );
  const rows: PmRisk[] = [];
  results.forEach(r => {
    const page = unwrap(r);
    if (page?.rows) rows.push(...page.rows);
  });
  risks.value = rows.sort((a, b) => Number(b.score ?? 0) - Number(a.score ?? 0));
}

async function load() {
  loading.value = true;
  projectsError.value = false;
  focusError.value = false;
  noticesError.value = false;
  const [pRes, dRes, tRes, aRes, uRes, nRes] = await Promise.allSettled([
    pmProjectApi.my(),
    pmMyApi.dashboard(),
    pmMyApi.tasks({ pageNum: 1, pageSize: 200 }),
    pmMyApi.approvals(),
    pmNotificationApi.unreadCount(),
    pmNotificationApi.page({ pageNum: 1, pageSize: 5 })
  ]);

  const plist = unwrap(pRes);
  projectsError.value = plist === null;
  projects.value = plist || [];

  dash.value = parseDashboard(unwrap(dRes));
  const tpage = unwrap(tRes);
  taskRows.value = tpage?.rows || [];
  taskTotal.value = Number(tpage?.total ?? taskRows.value.length);
  const ap = unwrap(aRes);
  approvals.value = parseApprovals(ap);
  focusError.value = dash.value === null && tpage === null && ap === null;

  const u = unwrap(uRes);
  const un = Number(u);
  unread.value = u === null || u === undefined || !Number.isFinite(un) ? null : un;
  const npage = unwrap(nRes);
  noticesError.value = npage === null;
  notices.value = npage?.rows || [];

  loading.value = false;
  await loadRisks();
}

function openProject(payload: { id: string; tab: string }) {
  router.push(`/pm/projects/detail/${payload.id}?tab=${payload.tab}`);
}

onMounted(load);

// keepAlive 页：处理完待办返回时刷新 KPI 与关注列表；首次激活跳过避免双拉
let firstActivate = true;
onActivated(() => {
  if (firstActivate) {
    firstActivate = false;
    return;
  }
  load();
});
</script>

<template>
  <div class="pm-page">
    <PvPage title="项目总览" :desc="`今天是${today}，优先处理到期任务与待审批`">
      <template #actions>
        <NButton size="small" @click="router.push('/pm/my')">我的工作</NButton>
        <NButton size="small" type="primary" @click="router.push('/pm/projects')">项目列表</NButton>
      </template>

      <NResult v-if="allFailed" status="error" title="总览数据加载失败" description="请检查网络或后端服务后重试">
        <template #footer>
          <NButton @click="load">重试</NButton>
        </template>
      </NResult>

      <template v-else>
        <OverviewKpis
          :project-count="projects.length"
          :project-active="projectActive"
          :doing="doingCount"
          :task-total="dash?.taskTotal ?? taskTotal"
          :due-today="dueTodayCount"
          :overdue="overdueCount"
          :unread="unreadCount"
          :loading="loading"
          @go="router.push($event)"
        />

        <section class="dash-grid">
          <div class="dash-main">
            <MyProjectCards
              :projects="orderedProjects"
              :loading="loading"
              :error="projectsError"
              @retry="load"
              @open="openProject"
              @all="router.push('/pm/projects')"
            />
            <StatusPie :projects="projects" :loading="loading" />
          </div>
          <div class="dash-side">
            <TodayFocus
              :due-tasks="dueTasks"
              :worklogs="approvals.worklogs"
              :changes="approvals.changes"
              :risks="risks"
              :project-names="projectNames"
              :loading="loading"
              :error="focusError"
              @retry="load"
            />
            <RecentNotices :notices="notices" :loading="loading" :error="noticesError" @retry="load" />
          </div>
        </section>
      </template>
    </PvPage>
  </div>
</template>

<style scoped>
.dash-grid {
  display: grid;
  grid-template-columns: minmax(0, 2fr) minmax(0, 1fr);
  gap: 16px;
  align-items: start;
}
.dash-main,
.dash-side {
  display: flex;
  flex-direction: column;
  gap: 16px;
  min-width: 0;
}
@media (max-width: 1280px) {
  .dash-grid {
    grid-template-columns: minmax(0, 1fr);
  }
  .dash-side {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    align-items: start;
  }
}
@media (max-width: 820px) {
  .dash-side {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
