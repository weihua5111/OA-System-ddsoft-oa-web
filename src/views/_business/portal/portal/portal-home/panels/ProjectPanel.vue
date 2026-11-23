<script setup lang="ts">
/**
 * 项目面板组件
 * 展示项目管理相关信息
 *
 * API对接：
 * - 项目列表: /oa/project/list
 */
import { onMounted, ref } from 'vue';
import { NButton, NEmpty, NIcon, NProgress, NTable, NTag, useLoadingBar } from 'naive-ui';
import { PersonOutline, TimeOutline } from '@vicons/ionicons5';
import { fetchProjectManagementList } from '@/views/_business/project/project/projectManagement/api';
import PanelContainer from '../../components/PanelContainer.vue';
// 引入API服务

interface Props {
  config?: Record<string, any>;
  panelData?: Record<string, any>;
}

const props = withDefaults(defineProps<Props>(), {
  config: () => ({}),
  panelData: () => ({})
});

const emit = defineEmits<{
  (e: 'refresh'): void;
}>();

const loading = ref(false);
const loadingBar = useLoadingBar();

// 项目数据
const projects = ref<
  Array<{
    id: string;
    title: string;
    name: string;
    progress: number;
    updateDate: string;
  }>
>([]);

// 表格列
const columns = [
  { title: '项目名称', key: 'title', ellipsis: { tooltip: true } },
  { title: '负责人', key: 'name', width: 100 },
  { title: '进度', key: 'progress', width: 180 },
  { title: '更新时间', key: 'updateDate', width: 120 }
];

// 方法
function goToProject() {
  window.open('/project', '_blank');
}

function viewProject(row: any) {
  window.open(`/project/detail?id=${row.id}`, '_blank');
}

async function handleRefresh() {
  loading.value = true;
  loadingBar.start();
  try {
    await loadProjects();
    emit('refresh');
  } catch (error) {
    console.error('刷新失败:', error);
  } finally {
    loading.value = false;
    loadingBar.finish();
  }
}

function getProgressStatus(progress: number) {
  if (progress >= 100) return 'success';
  if (progress >= 60) return 'info';
  return 'default';
}

/** 加载项目数据 */
async function loadProjects() {
  try {
    const res = await fetchProjectManagementList({
      pageNo: 1,
      pageSize: 10
    });
    if (res?.code === 0 && res.data) {
      const pageData = res.data as any;
      const records = pageData.records || pageData;
      projects.value = records.slice(0, 5).map((item: any) => ({
        id: item.id,
        title: item.name || item.title || '未命名项目',
        name: item.leaderName || item.createBy || '-',
        progress: item.progress || 0,
        updateDate: item.updateTime?.substring(0, 10) || item.createTime?.substring(0, 10) || '-'
      }));
    }
  } catch (error) {
    console.error('加载项目数据失败:', error);
    projects.value = [];
  }
}

onMounted(async () => {
  await loadProjects();
});
</script>

<template>
  <PanelContainer title="项目管理" icon="i-carbon-folder-details" :loading="loading" @refresh="handleRefresh">
    <div class="project-panel">
      <NEmpty v-if="projects.length === 0" description="暂无项目数据" />

      <div v-else class="project-list">
        <div
          v-for="project in projects"
          :key="project.id"
          class="project-item"
          role="button"
          tabindex="0"
          @click="viewProject(project)"
          @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
          @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
        >
          <div class="project-info">
            <div class="project-title">{{ project.title }}</div>
            <div class="project-meta">
              <span class="project-manager">
                <NIcon :component="PersonOutline" :size="14" aria-hidden="true" />
                {{ project.name }}
              </span>
              <span class="project-date">
                <NIcon :component="TimeOutline" :size="14" aria-hidden="true" />
                {{ project.updateDate }}
              </span>
            </div>
          </div>
          <div class="project-progress">
            <NProgress
              type="line"
              :percentage="project.progress"
              :status="getProgressStatus(project.progress)"
              :show-indicator="false"
              :height="6"
            />
            <span class="progress-text">{{ project.progress }}%</span>
          </div>
        </div>
      </div>

      <div class="panel-footer">
        <NButton text type="primary" size="small" @click="goToProject">查看全部项目</NButton>
      </div>
    </div>
  </PanelContainer>
</template>

<style scoped>
.project-panel {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.project-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.project-item {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 12px;
  background: var(--hover-bg-color);
  border-radius: 8px;
  cursor: pointer;
  transition:
    transform 0.2s,
    opacity 0.2s,
    background-color 0.2s,
    border-color 0.2s,
    color 0.2s,
    box-shadow 0.2s;
}

.project-item:hover {
  background: rgb(var(--primary-color) / 0.06);
  box-shadow: 0 2px 8px rgba(0, 136, 254, 0.1);
}

.project-info {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
}

.project-title {
  font-size: 14px;
  color: var(--text-1);
  font-weight: 500;
}

.project-meta {
  display: flex;
  align-items: center;
  gap: 12px;
  font-size: 12px;
  color: var(--text-3);
}

.project-manager,
.project-date {
  display: flex;
  align-items: center;
  gap: 4px;
}

.project-progress {
  display: flex;
  align-items: center;
  gap: 8px;
}

.project-progress :deep(.n-progress) {
  flex: 1;
}

.progress-text {
  font-size: 12px;
  color: var(--text-2);
  min-width: 36px;
  text-align: right;
}

.panel-footer {
  text-align: center;
  padding-top: 8px;
}
</style>
