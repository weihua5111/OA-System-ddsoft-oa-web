<script setup lang="ts">
/**
 * 工作小组面板组件
 * j前端参考: members.vue
 *
 * 功能说明：
 * 1. 成员任务进度展示
 * 2. 显示项目数、任务总数、已完成、待完成、超期数
 * 3. 延期率进度条展示
 * 4. 点击可跳转查看该成员的任务列表
 */
import { onMounted, ref } from 'vue';
import { NAvatar, NCard, NDataTable, NEmpty, NProgress, NSpin, NTag, useMessage } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import { fetchMemberProgress } from '@/service/api/project';
import PanelContainer from '../components/PanelContainer.vue';

const message = useMessage();

const loading = ref(false);
const members = ref<MemberProgress[]>([]);

/**
 * 成员进度接口
 */
interface MemberProgress {
  userId: string;
  userName: string;
  photo?: string;
  projectCount: number;
  taskCount: number;
  finishCount: number;
  unfinishCount: number;
  deadlineCount: number;
  deadlineRate: number;
}

/**
 * 表格列定义
 */
const columns: DataTableColumns<MemberProgress> = [
  {
    title: '成员名称',
    key: 'userName',
    width: 150,
    render(row) {
      return [
        h('div', { class: 'member-cell' }, [
          h(NAvatar, {
            size: 28,
            src: row.photo,
            round: true
          }),
          h('span', { style: { marginLeft: '8px' } }, row.userName)
        ])
      ];
    }
  },
  {
    title: '项目数',
    key: 'projectCount',
    width: 100,
    align: 'center'
  },
  {
    title: '任务总数',
    key: 'taskCount',
    width: 100,
    align: 'center',
    render(row) {
      return h(
        'a',
        {
          class: 'clickable-link',
          onClick: () => goToMemberTasks(row)
        },
        row.taskCount.toString()
      );
    }
  },
  {
    title: '已完成',
    key: 'finishCount',
    width: 100,
    align: 'center',
    render(row) {
      return h(
        'a',
        {
          class: 'clickable-link status-completed',
          onClick: () => goToMemberTasks(row, 5)
        },
        row.finishCount.toString()
      );
    }
  },
  {
    title: '待完成',
    key: 'unfinishCount',
    width: 100,
    align: 'center',
    render(row) {
      return h(
        'a',
        {
          class: 'clickable-link status-ongoing',
          onClick: () => goToMemberTasks(row, 3)
        },
        row.unfinishCount.toString()
      );
    }
  },
  {
    title: '超期数',
    key: 'deadlineCount',
    width: 100,
    align: 'center',
    render(row) {
      return h(
        'a',
        {
          class: 'clickable-link status-timeout',
          onClick: () => goToMemberTasks(row, 4)
        },
        row.deadlineCount.toString()
      );
    }
  },
  {
    title: '延期率',
    key: 'deadlineRate',
    align: 'center',
    render(row) {
      const rate = Math.round(row.deadlineRate || 0);
      const color = rate > 50 ? '#f5212d' : rate > 20 ? '#ff9933' : '#18a058';
      return h(NProgress, {
        type: 'line',
        percentage: rate,
        color,
        railColor: '#f0f0f0',
        showPercentage: true,
        height: 8,
        style: { width: '120px' }
      });
    }
  }
];

/**
 * 跳转到成员任务列表
 */
function goToMemberTasks(member: MemberProgress, status?: number) {
  const params = new URLSearchParams();
  params.set('searchUsers', member.userId);
  if (status) {
    params.set('status', status.toString());
  }
  window.open(`/project/index?${params.toString()}`, '_blank');
}

/**
 * 加载成员进度数据
 */
async function loadMemberProgress() {
  loading.value = true;

  try {
    const res = await fetchMemberProgress();
    if (res?.data) {
      members.value = res.data;
    }
  } catch (error) {
    console.error('加载成员进度失败:', error);
    message.error('加载成员进度失败');
  } finally {
    loading.value = false;
  }
}

/**
 * 刷新
 */
function handleRefresh() {
  loadMemberProgress();
}

// Mock数据（API未实现前使用）
const mockMembers: MemberProgress[] = [
  {
    userId: '1',
    userName: '张三',
    photo: '',
    projectCount: 5,
    taskCount: 28,
    finishCount: 18,
    unfinishCount: 7,
    deadlineCount: 3,
    deadlineRate: 10.7
  },
  {
    userId: '2',
    userName: '李四',
    photo: '',
    projectCount: 3,
    taskCount: 15,
    finishCount: 10,
    unfinishCount: 3,
    deadlineCount: 2,
    deadlineRate: 13.3
  },
  {
    userId: '3',
    userName: '王五',
    photo: '',
    projectCount: 4,
    taskCount: 22,
    finishCount: 15,
    unfinishCount: 5,
    deadlineCount: 2,
    deadlineRate: 9.1
  },
  {
    userId: '4',
    userName: '赵六',
    photo: '',
    projectCount: 2,
    taskCount: 10,
    finishCount: 6,
    unfinishCount: 3,
    deadlineCount: 1,
    deadlineRate: 10.0
  }
];

onMounted(() => {
  // 暂时使用Mock数据
  members.value = mockMembers;
  // 正式环境使用: loadMemberProgress();
});
</script>

<template>
  <div class="work-group-panel">
    <NCard :bordered="false" :body-style="{ padding: '0' }" style="border-radius: 8px">
      <template #header>
        <div class="panel-header">
          <span class="panel-title">工作小组</span>
        </div>
      </template>

      <NSpin :show="loading">
        <div class="table-container">
          <NEmpty v-if="!loading && members.length === 0" description="暂无成员数据" />

          <NDataTable
            v-else
            :columns="columns"
            :data="members"
            :pagination="false"
            :bordered="false"
            size="small"
            :row-key="(row: MemberProgress) => row.userId"
          />
        </div>
      </NSpin>
    </NCard>
  </div>
</template>

<style scoped>
.work-group-panel {
  width: 100%;
}

.panel-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.panel-title {
  font-size: 16px;
  font-weight: 600;
  color: var(--text-1);
}

.table-container {
  padding: 12px;
  max-height: 400px;
  overflow-y: auto;
}

:deep(.member-cell) {
  display: flex;
  align-items: center;
}

:deep(.clickable-link) {
  cursor: pointer;
  transition: color 0.2s;
}

:deep(.clickable-link:hover) {
  text-decoration: underline;
}

:deep(.status-completed) {
  color: #17d117;
}

:deep(.status-ongoing) {
  color: #108de9;
}

:deep(.status-timeout) {
  color: #f5212d;
}

:deep(.n-card) {
  border-radius: 8px;
}

:deep(.n-data-table) {
  font-size: 13px;
}

:deep(.n-data-table-th) {
  background: var(--hover-bg-color);
  font-weight: 500;
}
</style>
