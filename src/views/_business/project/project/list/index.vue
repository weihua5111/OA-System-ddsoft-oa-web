<script setup lang="ts">
/**
 * 项目列表视图
 * j前端参考: projectList.vue, list/
 *
 * 功能说明：
 * 1. 项目列表展示
 * 2. 搜索筛选
 * 3. 列表操作
 */
import { computed, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import { NButton, NCard, NDataTable, NIcon, NInput, NSpace, NTag, useMessage } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import { AddOutline, SearchOutline } from '@vicons/ionicons5';
import { fetchProjectList } from '@/service/api/project';
import type { Project } from '@/types/api/project';
import PanelContainer from '../components/PanelContainer.vue';

const router = useRouter();
const message = useMessage();

const loading = ref(false);
const searchText = ref('');
const tableData = ref<Project[]>([]);

const columns: DataTableColumns<Project> = [
  {
    title: '项目名称',
    key: 'title',
    ellipsis: { tooltip: true },
    render(row) {
      return h(
        'span',
        {
          class: 'project-title',
          onClick: () => goToDetail(row.id)
        },
        row.title
      );
    }
  },
  {
    title: '负责人',
    key: 'leaderName',
    width: 100
  },
  {
    title: '状态',
    key: 'status',
    width: 80,
    render(row) {
      const statusMap: Record<string, { text: string; type: string }> = {
        '1': { text: '进行中', type: 'primary' },
        '2': { text: '已完成', type: 'success' },
        '3': { text: '已暂停', type: 'warning' }
      };
      const status = statusMap[row.status] || { text: row.status, type: 'default' };
      return h(NTag, { type: status.type as any, size: 'small' }, { default: () => status.text });
    }
  },
  {
    title: '进度',
    key: 'progress',
    width: 120,
    render(row) {
      return h('div', { class: 'progress-cell' }, [
        h('div', { class: 'progress-bar' }, [
          h('div', { class: 'progress-fill', style: { width: `${row.progress}%` } })
        ]),
        h('span', { class: 'progress-text' }, `${row.progress}%`)
      ]);
    }
  },
  {
    title: '更新时间',
    key: 'updateDate',
    width: 120
  }
];

const filteredData = computed(() => {
  if (!searchText.value) return tableData.value;
  return tableData.value.filter(
    item => item.title?.includes(searchText.value) || item.leaderName?.includes(searchText.value)
  );
});

async function loadProjectList() {
  loading.value = true;
  try {
    const res = await fetchProjectList({ pageSize: 50 });
    if (res?.data) {
      tableData.value = res.data;
    }
  } catch (error) {
    console.error('加载项目列表失败:', error);
    message.error('加载项目列表失败');
  } finally {
    loading.value = false;
  }
}

function goToDetail(id: string) {
  router.push(`/project/detail/${id}`);
}

function handleCreate() {
  router.push('/project/create');
}

function handleRefresh() {
  loadProjectList();
}

onMounted(() => {
  loadProjectList();
});
</script>

<template>
  <div class="list-view">
    <PanelContainer title="项目列表" icon="i-carbon:folder-details" @refresh="handleRefresh">
      <template #header-actions>
        <NButton type="primary" @click="handleCreate">
          <template #icon>
            <NIcon :component="AddOutline" aria-hidden="true" />
          </template>
          新建项目
        </NButton>
      </template>

      <div class="list-toolbar">
        <NInput v-model:value="searchText" placeholder="搜索项目名称或负责人" clearable style="width: 300px">
          <template #prefix>
            <NIcon :component="SearchOutline" aria-hidden="true" />
          </template>
        </NInput>
      </div>

      <div class="list-table">
        <NDataTable
          :columns="columns"
          :data="filteredData"
          :loading="loading"
          :row-key="(row: Project) => row.id"
          :pagination="true"
        />
      </div>
    </PanelContainer>
  </div>
</template>

<style scoped>
.list-view {
  padding: 16px;
}

.list-toolbar {
  margin-bottom: 16px;
}

.list-table {
  /* 表格容器 */
}

.project-title {
  color: rgb(var(--primary-color));
  cursor: pointer;
}

.project-title:hover {
  text-decoration: underline;
}

.progress-cell {
  display: flex;
  align-items: center;
  gap: 8px;
}

.progress-bar {
  width: 60px;
  height: 6px;
  background: var(--fill-3);
  border-radius: 3px;
  overflow: hidden;
}

.progress-fill {
  height: 100%;
  background: #18a058;
  border-radius: 3px;
  transition: width 0.3s;
}

.progress-text {
  font-size: 12px;
  color: var(--text-2);
}
</style>
