<script setup lang="ts">
/**
 * 项目面板组件
 * 源文件: 旧tr/src/views/project/projectPanel.vue
 *
 * 功能说明：
 * 1. 项目列表展示
 * 2. 项目进度展示
 */
import { onMounted, ref } from 'vue';
import { h } from 'vue';
import { useRouter } from 'vue-router';
import { NButton, NCard, NDataTable, NEmpty, NIcon, NProgress, NTag, useMessage } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import { ArrowForwardOutline, EllipsisHorizontalOutline } from '@vicons/ionicons5';

const router = useRouter();
const message = useMessage();

/** 加载状态 */
const loading = ref(false);

/** 项目列表数据 */
interface ProjectItem {
  id: string | number;
  title: string;
  name: string;
  progress: number;
  updateDate: string;
}

const projectList = ref<ProjectItem[]>([
  { id: 1, title: '企业官网重构', name: '张三', progress: 80, updateDate: '2026-04-07' },
  { id: 2, title: '移动端APP开发', name: '李四', progress: 65, updateDate: '2026-04-06' },
  { id: 3, title: '后台管理系统', name: '王五', progress: 90, updateDate: '2026-04-05' },
  { id: 4, title: '数据可视化平台', name: '赵六', progress: 45, updateDate: '2026-04-04' }
]);

/** 表格列定义 */
const columns: DataTableColumns<ProjectItem> = [
  {
    title: '项目名称',
    key: 'title',
    width: 150,
    ellipsis: { tooltip: true }
  },
  {
    title: '负责人',
    key: 'name',
    width: 80
  },
  {
    title: '进度',
    key: 'progress',
    width: 150,
    render(row) {
      return h(NProgress, {
        type: 'line',
        percentage: row.progress,
        height: 8,
        showIndicator: false,
        status: row.progress >= 100 ? 'success' : 'default'
      });
    }
  },
  {
    title: '更新时间',
    key: 'updateDate',
    width: 100
  }
];

/** 查看更多 */
function viewMore() {
  router.push('/project/list');
}

/** 查看项目详情 */
function viewProjectDetail(project: ProjectItem) {
  router.push(`/project/detail/${project.id}`);
}

onMounted(() => {
  // 加载项目数据
});
</script>

<template>
  <div class="project-panel">
    <NCard :bordered="false" style="border-radius: 8px">
      <template #header>
        <div class="card-header">
          <span class="card-title">项目管理</span>
          <NIcon :component="EllipsisHorizontalOutline" class="more-icon" aria-hidden="true" />
        </div>
      </template>

      <NEmpty v-if="projectList.length === 0" description="暂无项目" />

      <NDataTable
        v-else
        :columns="columns"
        :data="projectList"
        :pagination="false"
        :bordered="false"
        size="small"
        :row-key="(row: ProjectItem) => row.id"
        class="project-table"
        @row-click="viewProjectDetail"
      />

      <div v-if="projectList.length > 0" class="view-more">
        <NButton text type="primary" @click="viewMore">
          全部项目
          <template #icon>
            <NIcon :component="ArrowForwardOutline" aria-hidden="true" />
          </template>
        </NButton>
      </div>
    </NCard>
  </div>
</template>

<style scoped>
.project-panel {
  min-height: 348px;
}

.card-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.card-title {
  font-size: 14px;
  font-weight: 600;
  color: var(--text-1);
}

.more-icon {
  color: var(--text-4);
  font-size: 24px;
  cursor: pointer;
}

.project-table {
  cursor: pointer;
}

.view-more {
  margin-top: 12px;
  text-align: right;
}

:deep(.n-card) {
  border-radius: 8px;
}

:deep(.n-data-table) {
  font-size: 13px;
}

:deep(.n-data-table-th) {
  font-size: 12px;
  color: var(--text-3);
  background: var(--hover-bg-color);
}
</style>
