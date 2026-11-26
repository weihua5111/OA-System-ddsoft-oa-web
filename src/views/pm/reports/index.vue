<script setup lang="ts">
// 20261127-chenweihua：报表中心——项目选择器 + 四页签（项目仪表盘/组合仪表盘/过程图表/周报）
import { computed, defineAsyncComponent, onMounted, ref } from 'vue';
import { pmProjectApi } from '@/service/api/pm';
import PvPage from '@/views/partner/components/PvPage.vue';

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

const projectName = computed(() => projectOptions.value.find(o => o.value === projectId.value)?.label || '');

async function fetchProjects(keyword?: string) {
  const data = await pmProjectApi.page({ pageNum: 1, pageSize: 50, name: keyword || undefined });
  const rows = data?.rows || [];
  projectOptions.value = rows.map(p => ({
    label: p.projectCode ? `${p.name}（${p.projectCode}）` : p.name,
    value: String(p.id)
  }));
  return rows.length;
}

async function loadOptions() {
  optionsLoading.value = true;
  optionsError.value = false;
  try {
    await fetchProjects();
    // 默认选中第一个项目，进页即有仪表盘可看
    if (!projectId.value && projectOptions.value.length) {
      projectId.value = projectOptions.value[0].value;
    }
  } catch {
    optionsError.value = true;
  } finally {
    optionsLoading.value = false;
  }
}

onMounted(loadOptions);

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
    <template #actions>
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

    <NTabs v-model:value="activeTab" type="line" animated>
      <NTabPane name="project" tab="项目仪表盘" display-directive="show:lazy">
        <ProjectDashboard v-if="projectId" :project-id="projectId" />
        <NEmpty v-else class="tab-empty" description="请先在右上角选择项目" />
      </NTabPane>
      <NTabPane name="portfolio" tab="组合仪表盘" display-directive="show:lazy">
        <PortfolioDashboard />
      </NTabPane>
      <NTabPane name="process" tab="过程图表" display-directive="show:lazy">
        <ProcessCharts v-if="projectId" :project-id="projectId" />
        <NEmpty v-else class="tab-empty" description="过程图表按项目统计，请先选择项目" />
      </NTabPane>
      <NTabPane name="weekly" tab="周报" display-directive="show:lazy">
        <WeeklyReport v-if="projectId" :project-id="projectId" :project-name="projectName" />
        <NEmpty v-else class="tab-empty" description="周报按项目生成，请先选择项目" />
      </NTabPane>
    </NTabs>
  </PvPage>
</template>

<style scoped>
.project-select {
  width: 280px;
}
.tab-empty {
  padding: 48px 0;
}
</style>
