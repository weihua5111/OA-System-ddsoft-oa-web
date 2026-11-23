<script setup lang="ts">
/**
 * 项目详情视图
 * j前端参考: detail/
 *
 * 功能说明：
 * 1. 项目详情展示
 * 2. 任务列表
 * 3. 项目成员
 */
import { computed, onMounted, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { NAvatar, NButton, NCard, NDataTable, NEmpty, NIcon, NTabPane, NTabs, NTag, useMessage } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import { AddOutline, ArrowBackOutline } from '@vicons/ionicons5';
import { fetchProjectDetail, fetchTaskList } from '@/service/api/project';
import type { Project, Task } from '@/types/api/project';
import PanelContainer from '../components/PanelContainer.vue';

const route = useRoute();
const router = useRouter();
const message = useMessage();

const loading = ref(false);
const project = ref<Project | null>(null);
const tasks = ref<Task[]>([]);

const taskColumns: DataTableColumns<Task> = [
  {
    title: '任务名称',
    key: 'title',
    ellipsis: { tooltip: true }
  },
  {
    title: '负责人',
    key: 'createUser',
    width: 100,
    render(row) {
      return row.createUser?.name || '-';
    }
  },
  {
    title: '状态',
    key: 'status',
    width: 80,
    render(row) {
      return row.statusText || row.status || '-';
    }
  },
  {
    title: '截止时间',
    key: 'deadline',
    width: 120
  }
];

async function loadProjectDetail() {
  const id = route.params.id as string;
  if (!id) {
    message.warning('项目ID不能为空');
    return;
  }

  loading.value = true;

  try {
    const res = await fetchProjectDetail(id);
    if (res?.data) {
      project.value = res.data;
    }

    // 加载项目任务
    const taskRes = await fetchTaskList({ projectId: id });
    if (taskRes?.data) {
      tasks.value = taskRes.data;
    }
  } catch (error) {
    console.error('加载项目详情失败:', error);
    message.error('加载项目详情失败');
  } finally {
    loading.value = false;
  }
}

function goBack() {
  router.back();
}

function handleEdit() {
  router.push(`/project/edit/${project.value?.id}`);
}

function handleAddTask() {
  router.push(`/task/create?projectId=${project.value?.id}`);
}

onMounted(() => {
  loadProjectDetail();
});
</script>

<template>
  <div class="detail-view">
    <!-- 返回按钮 -->
    <div class="detail-header">
      <NButton quaternary @click="goBack">
        <template #icon>
          <NIcon :component="ArrowBackOutline" aria-hidden="true" />
        </template>
        返回
      </NButton>
      <NSpace>
        <NButton type="primary" @click="handleEdit">
          <template #icon>
            <NIcon :component="EditOutline" aria-hidden="true" />
          </template>
          编辑
        </NButton>
        <NButton @click="handleAddTask">
          <template #icon>
            <NIcon :component="AddOutline" aria-hidden="true" />
          </template>
          添加任务
        </NButton>
      </NSpace>
    </div>

    <!-- 项目信息 -->
    <NCard title="项目信息" :bordered="false" style="margin-top: 16px">
      <div v-if="project" class="project-info">
        <div class="info-row">
          <span class="info-label">项目名称：</span>
          <span class="info-value">{{ project.title }}</span>
        </div>
        <div class="info-row">
          <span class="info-label">负责人：</span>
          <span class="info-value">{{ project.leaderName || '-' }}</span>
        </div>
        <div class="info-row">
          <span class="info-label">状态：</span>
          <NTag :type="project.status === '1' ? 'primary' : 'success'">
            {{ project.status === '1' ? '进行中' : '已完成' }}
          </NTag>
        </div>
        <div class="info-row">
          <span class="info-label">进度：</span>
          <span class="info-value">{{ project.progress }}%</span>
        </div>
        <div class="info-row">
          <span class="info-label">开始日期：</span>
          <span class="info-value">{{ project.startDate || '-' }}</span>
        </div>
        <div class="info-row">
          <span class="info-label">结束日期：</span>
          <span class="info-value">{{ project.endDate || '-' }}</span>
        </div>
        <div class="info-row">
          <span class="info-label">描述：</span>
          <span class="info-value">{{ project.description || '-' }}</span>
        </div>
      </div>
      <NEmpty v-else description="项目不存在" />
    </NCard>

    <!-- 任务列表 -->
    <NCard title="任务列表" :bordered="false" style="margin-top: 16px">
      <NDataTable :columns="taskColumns" :data="tasks" :row-key="(row: Task) => row.id || row.taskId || ''" />
      <NEmpty v-if="tasks.length === 0" description="暂无任务" />
    </NCard>
  </div>
</template>

<style scoped>
.detail-view {
  padding: 16px;
}

.detail-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.project-info {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.info-row {
  display: flex;
  align-items: center;
  gap: 12px;
}

.info-label {
  width: 80px;
  color: var(--text-2);
  font-size: 13px;
}

.info-value {
  color: var(--text-1);
  font-size: 13px;
}
</style>
