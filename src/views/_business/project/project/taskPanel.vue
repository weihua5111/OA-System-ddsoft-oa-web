<script setup lang="ts">
/**
 * 任务面板组件
 * 源文件: 旧tr/src/views/project/taskPanel.vue
 *
 * 功能说明：
 * 1. 任务列表展示（全部、进行中、已超时）
 * 2. 任务统计角标
 * 3. 任务状态筛选
 */
import { onMounted, ref } from 'vue';
import { h } from 'vue';
import { useRouter } from 'vue-router';
import {
  NAvatar,
  NBadge,
  NButton,
  NCard,
  NDataTable,
  NEmpty,
  NIcon,
  NTabPane,
  NTabs,
  NTag,
  useMessage
} from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import { ArrowForwardOutline, EllipsisHorizontalOutline } from '@vicons/ionicons5';

const router = useRouter();
const message = useMessage();

/** 当前Tab */
const activeTab = ref('2');

/** 加载状态 */
const loading = ref(false);

/** 统计数量 */
interface CountList {
  countAll: number;
  countOngoing: number;
  countTimeOut: number;
}

const countList = ref<CountList>({
  countAll: 68,
  countOngoing: 20,
  countTimeOut: 30
});

/** 任务数据 */
interface TaskItem {
  id: string | number;
  title: string;
  status: number;
  color: string;
  createUser: {
    id: string | number;
    name: string;
    photo: string;
  };
  deadline: string;
}

const taskList = ref<TaskItem[]>([
  {
    id: 1,
    title: '完成项目需求文档',
    status: 1,
    color: '#1890ff',
    createUser: { id: 1, name: '张三', photo: '' },
    deadline: '2026-04-10'
  },
  {
    id: 2,
    title: '修复登录页面Bug',
    status: 2,
    color: '#52c41a',
    createUser: { id: 2, name: '李四', photo: '' },
    deadline: '2026-04-08'
  },
  {
    id: 3,
    title: '优化数据库查询性能',
    status: 4,
    color: '#ff4d4f',
    createUser: { id: 3, name: '王五', photo: '' },
    deadline: '2026-04-05'
  },
  {
    id: 4,
    title: '编写单元测试用例',
    status: 3,
    color: '#faad14',
    createUser: { id: 4, name: '赵六', photo: '' },
    deadline: '2026-04-12'
  }
]);

/** 任务状态映射 */
const statusMap: Record<number, { label: string; color: string }> = {
  1: { label: '待分配', color: '#ff9933' },
  2: { label: '进行中', color: '#1890ff' },
  3: { label: '已完成', color: '#52c41a' },
  4: { label: '已超时', color: '#ff4d4f' }
};

/** 表格列定义 */
const columns: DataTableColumns<TaskItem> = [
  {
    title: '任务名称',
    key: 'title',
    width: 200,
    ellipsis: { tooltip: true },
    render(row) {
      return h(
        'div',
        {
          class: 'task-title-cell',
          style: { color: row.color }
        },
        row.title
      );
    }
  },
  {
    title: '负责人',
    key: 'createUser',
    width: 100,
    render(row) {
      return h('div', { class: 'user-cell' }, [
        h(
          NAvatar,
          {
            size: 20,
            src: row.createUser.photo || undefined,
            round: true
          },
          { default: () => row.createUser.name.charAt(0) }
        ),
        h('span', { class: 'user-name' }, row.createUser.name)
      ]);
    }
  },
  {
    title: '状态',
    key: 'status',
    width: 80,
    render(row) {
      const status = statusMap[row.status] || statusMap[1];
      return h(
        NTag,
        {
          size: 'small',
          color: status.color,
          round: true
        },
        { default: () => status.label }
      );
    }
  },
  {
    title: '截止时间',
    key: 'deadline',
    width: 100,
    render(row) {
      return h(
        'span',
        {
          class: row.status === 4 ? 'deadline-overdue' : 'deadline-normal'
        },
        row.deadline
      );
    }
  }
];

/** Tab切换 */
function handleTabChange(key: string) {
  activeTab.value = key;
  // 筛选任务
  if (key === '2') {
    // 全部
  } else if (key === '3') {
    // 进行中
  } else if (key === '4') {
    // 已超时
  }
}

/** 头像加载失败 */
function onAvatarError() {
  // 默认头像处理
}

/** 查看更多 */
function viewMore() {
  router.push('/project/task');
}

/** 打开任务详情 */
function openTaskDetail(task: TaskItem) {
  message.info(`打开任务: ${task.title}`);
  // router.push(`/project/task/${task.id}`);
}

onMounted(() => {
  // 加载任务数据
});
</script>

<template>
  <div class="task-panel">
    <NCard :bordered="false" style="border-radius: 8px">
      <template #header>
        <div class="panel-header">
          <NTabs v-model:value="activeTab" type="line" @update:value="handleTabChange">
            <NTabPane name="2">
              <template #tab>
                <NBadge :value="countList.countAll" :max="999">
                  <span>全部任务</span>
                </NBadge>
              </template>
            </NTabPane>
            <NTabPane name="3">
              <template #tab>
                <NBadge :value="countList.countOngoing" :max="999">
                  <span>进行中</span>
                </NBadge>
              </template>
            </NTabPane>
            <NTabPane name="4">
              <template #tab>
                <NBadge :value="countList.countTimeOut" :max="999">
                  <span>已超时</span>
                </NBadge>
              </template>
            </NTabPane>
          </NTabs>
          <NIcon :component="EllipsisHorizontalOutline" class="more-icon" aria-hidden="true" />
        </div>
      </template>

      <NEmpty v-if="taskList.length === 0" description="暂无任务" />

      <NDataTable
        v-else
        :columns="columns"
        :data="taskList"
        :pagination="false"
        :bordered="false"
        size="small"
        :row-key="(row: TaskItem) => row.id"
        class="task-table"
        @row-click="openTaskDetail"
      />

      <div v-if="taskList.length > 0" class="view-more">
        <NButton text type="primary" @click="viewMore">
          查看全部
          <template #icon>
            <NIcon :component="ArrowForwardOutline" aria-hidden="true" />
          </template>
        </NButton>
      </div>
    </NCard>
  </div>
</template>

<style scoped>
.task-panel {
  min-height: 426px;
}

.panel-header {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
}

.more-icon {
  color: var(--text-4);
  font-size: 24px;
  cursor: pointer;
  margin-top: 8px;
}

.task-table {
  cursor: pointer;
}

.task-title-cell {
  font-size: 13px;
  font-weight: 500;
}

.user-cell {
  display: flex;
  align-items: center;
  gap: 6px;
}

.user-name {
  font-size: 12px;
  color: var(--text-2);
}

.deadline-normal {
  font-size: 12px;
  color: var(--text-2);
}

.deadline-overdue {
  font-size: 12px;
  color: #ff4d4f;
}

.view-more {
  margin-top: 12px;
  text-align: right;
}

:deep(.n-card) {
  border-radius: 8px;
}

:deep(.n-data-table-th) {
  font-size: 12px;
  color: var(--text-3);
  background: var(--hover-bg-color);
}
</style>
