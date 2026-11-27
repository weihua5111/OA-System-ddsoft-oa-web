<script setup lang="ts">
// 20261127-chenweihua：报表中心——项目选择器 + 四页签（项目仪表盘/组合仪表盘/过程图表/周报）
import { computed, defineAsyncComponent, onMounted, ref } from 'vue';
import { pmProgramApi, pmProjectApi } from '@/service/api/pm';
import type { PmProgram } from '@/types/api/pm';
import PvPage from '@/views/partner/components/PvPage.vue';
import { sortProjectsForOverview } from '@/views/pm/index/components/pmData';

const ProjectDashboard = defineAsyncComponent(() => import('./components/ProjectDashboard.vue'));
const PortfolioDashboard = defineAsyncComponent(() => import('./components/PortfolioDashboard.vue'));
const ProcessCharts = defineAsyncComponent(() => import('./components/ProcessCharts.vue'));
const WeeklyReport = defineAsyncComponent(() => import('./components/WeeklyReport.vue'));

const activeTab = ref('project');
const projectId = ref<string | null>(null);
const projectOptions = ref<{ label: string; value: string }[]>([]);
const optionsLoading = ref(false);
const optionsError = ref(false);
const searching = ref(false);

/*
  20261127-chenweihua：页签导航移进页头同一行（PvPage 的 #nav 插槽），
  于是 NTabs 只负责导航、不再托管面板：面板由下面的 .tab-panes 自己渲染。
  为保持原 display-directive="show:lazy" 的省流效果，用 mountedTabs 记录点开过的页签，
  没点开过的面板不挂载、不发请求；来回切只切 v-show，不重新拉数据。
*/
const TABS = [
  { name: 'project', label: '项目仪表盘' },
  { name: 'portfolio', label: '组合仪表盘' },
  { name: 'process', label: '过程图表' },
  { name: 'weekly', label: '周报' }
];
const mountedTabs = ref<string[]>(['project']);

function onTabChange(v: string | number) {
  const name = String(v);
  activeTab.value = name;
  if (!mountedTabs.value.includes(name)) mountedTabs.value.push(name);
}

const projectName = computed(() => projectOptions.value.find(o => o.value === projectId.value)?.label || '');

async function fetchProjects(keyword?: string) {
  const data = await pmProjectApi.page({ pageNum: 1, pageSize: 50, name: keyword || undefined });
  const rows = sortProjectsForOverview(data?.rows || []);
  projectOptions.value = rows.map(p => ({
    label: p.projectCode ? `${p.name}（${p.projectCode}）` : p.name,
    value: String(p.id)
  }));
  return rows;
}

async function loadOptions() {
  optionsLoading.value = true;
  optionsError.value = false;
  try {
    const rows = await fetchProjects();
    // 默认选中进行中项目（无则取排序首位），避免落进零数据的草稿/驳回项目
    if (!projectId.value && projectOptions.value.length) {
      const preferred = rows.find(p => p.status === 'active') || rows[0];
      projectId.value = String(preferred?.id ?? projectOptions.value[0].value);
    }
  } catch {
    optionsError.value = true;
  } finally {
    optionsLoading.value = false;
  }
}

onMounted(loadOptions);

/*
  20261127-chenweihua：组合仪表盘的「项目组合」筛选提到页头同一行，
  状态因此上移到本页（原先在 PortfolioDashboard 内部），子组件只吃 prop。
*/
const programId = ref<string | null>(null);
const programOptions = ref<{ label: string; value: string }[]>([]);

/** 组合树压平成下拉项，层级用全角空格缩进（与资源页/组合页口径一致） */
function flattenPrograms(nodes: PmProgram[], depth = 0, out: { label: string; value: string }[] = []) {
  for (const n of nodes) {
    out.push({ label: `${'　'.repeat(depth)}${n.name}`, value: String(n.id) });
    if (n.children?.length) flattenPrograms(n.children, depth + 1, out);
  }
  return out;
}

async function loadPrograms() {
  try {
    programOptions.value = flattenPrograms((await pmProgramApi.tree()) || []);
  } catch {
    // 组合树加载失败不阻塞仪表盘主数据，选择器留空即按全部可见项目统计
  }
}

onMounted(loadPrograms);

async function onSearch(keyword: string) {
  searching.value = true;
  try {
    // 清空关键字时恢复默认列表，避免选项停留在上一次搜索结果
    await fetchProjects(keyword || undefined);
  } catch {
    // 搜索失败保留既有选项，全局错误提示已弹出
  } finally {
    searching.value = false;
  }
}
</script>

<template>
  <PvPage title="报表中心" desc="项目/组合仪表盘、过程图表与周报，数据均来自真实快照与库内真值">
    <!-- 页签栏与页头同排：nav 插槽夹在标题与右侧项目选择器之间 -->
    <template #nav>
      <NTabs :value="activeTab" type="line" animated class="head-tabs" @update:value="onTabChange">
        <NTab v-for="t in TABS" :key="t.name" :name="t.name" :tab="t.label" />
      </NTabs>
    </template>
    <template #actions>
      <!-- 组合仪表盘专属筛选：跟着页签出现在页头同一行，避免正文再多占一行 -->
      <NSelect
        v-if="activeTab === 'portfolio'"
        v-model:value="programId"
        class="program-select"
        :options="programOptions"
        placeholder="全部可见项目"
        clearable
        filterable
        size="small"
      />
      <NSelect
        v-model:value="projectId"
        class="project-select"
        :options="projectOptions"
        :loading="optionsLoading || searching"
        placeholder="选择项目"
        filterable
        remote
        clearable
        size="small"
        @search="onSearch"
      />
    </template>

    <NAlert v-if="optionsError" type="error" title="项目列表加载失败" closable>
      <NButton size="tiny" @click="loadOptions">重试</NButton>
    </NAlert>

    <div class="tab-panes">
      <div v-show="activeTab === 'project'" class="tab-pane">
        <ProjectDashboard v-if="projectId" :project-id="projectId" />
        <NEmpty v-else class="tab-empty" description="请先在右上角选择项目" />
      </div>
      <div v-if="mountedTabs.includes('portfolio')" v-show="activeTab === 'portfolio'" class="tab-pane">
        <PortfolioDashboard :program-id="programId" />
      </div>
      <div v-if="mountedTabs.includes('process')" v-show="activeTab === 'process'" class="tab-pane">
        <ProcessCharts v-if="projectId" :project-id="projectId" />
        <NEmpty v-else class="tab-empty" description="过程图表按项目统计，请先选择项目" />
      </div>
      <div v-if="mountedTabs.includes('weekly')" v-show="activeTab === 'weekly'" class="tab-pane">
        <WeeklyReport v-if="projectId" :project-id="projectId" :project-name="projectName" />
        <NEmpty v-else class="tab-empty" description="周报按项目生成，请先选择项目" />
      </div>
    </div>
  </PvPage>
</template>

<style scoped>
.project-select {
  width: 280px;
}
.program-select {
  width: 220px;
}
/* 页头里的页签：宽度收到内容宽，底线只压在页签下方，不横贯整个页头 */
.head-tabs {
  width: fit-content;
  max-width: 100%;
}
.tab-panes {
  flex: 1 1 auto;
  min-height: 0;
}
.tab-empty {
  padding: 48px 0;
}
</style>
