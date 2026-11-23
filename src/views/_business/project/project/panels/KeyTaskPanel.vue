<script setup lang="ts">
/**
 * 关键任务面板组件
 * j前端参考: taskList.vue + keyTask.vue
 *
 * 功能说明：
 * 1. 关键任务列表展示（优先级高/中）
 * 2. 任务优先级高亮（左侧边框颜色）
 * 3. 紧急程度标记（普通/紧急/非常紧急）
 * 4. 优先级星级显示
 * 5. 截止时间提醒（超期显示红色）
 * 6. 负责人头像和信息
 * 7. 任务状态显示
 * 8. 点击查看任务详情
 * 9. 筛选功能（全部/待分配/未开始/进行中/已超时/已完成）
 */
import { computed, h, onMounted, ref } from 'vue';
import {
  NAvatar,
  NBadge,
  NButton,
  NCard,
  NDropdown,
  NEmpty,
  NIcon,
  NPopover,
  NProgress,
  NRate,
  NSpin,
  NTag,
  NTooltip,
  useMessage
} from 'naive-ui';
import { EllipsisHorizontalOutline, RefreshOutline, StarOutline, TimeOutline } from '@vicons/ionicons5';
import { fetchTaskList } from '@/service/api/project';
import type { Task, TaskQuery } from '@/types/api/project';
import PanelContainer from '../components/PanelContainer.vue';

interface Props {
  /** 显示数量 */
  pageSize?: number;
  /** 是否显示更多按钮 */
  showMoreButton?: boolean;
  /** 是否显示刷新按钮 */
  showRefreshButton?: boolean;
  /** 默认筛选状态 */
  defaultStatus?: string;
  /** 面板标题 */
  title?: string;
}

const props = withDefaults(defineProps<Props>(), {
  pageSize: 10,
  showMoreButton: true,
  showRefreshButton: true,
  defaultStatus: 'all',
  title: '关键任务'
});

const emit = defineEmits<{
  (e: 'refresh'): void;
  (e: 'itemClick', item: Task): void;
  (e: 'more'): void;
}>();

const message = useMessage();

// 加载状态
const loading = ref(false);

// 任务列表数据
const tasks = ref<Task[]>([]);

// 当前筛选状态
const activeStatus = ref(props.defaultStatus);

// 状态统计
const stats = ref({
  all: 0,
  unAssign: 0,
  unStarted: 0,
  ongoing: 0,
  timeout: 0,
  completed: 0
});

// 头像加载错误记录
const avatarErrors = ref<Record<string, boolean>>({});

// 头像基础URL
const avatarBaseUrl = '/api';

/**
 * 紧急程度配置
 */
const urgencyOptions = [
  { label: '全部', value: 'all', countKey: 'all' as keyof typeof stats.value },
  { label: '待分配', value: '0', countKey: 'unAssign' as keyof typeof stats.value },
  { label: '未开始', value: '1', countKey: 'unStarted' as keyof typeof stats.value },
  { label: '进行中', value: '2', countKey: 'ongoing' as keyof typeof stats.value },
  { label: '已超时', value: '4', countKey: 'timeout' as keyof typeof stats.value },
  { label: '已完成', value: '3', countKey: 'completed' as keyof typeof stats.value }
];

/**
 * 紧急程度标签类型
 */
const urgencyTypeMap: Record<string, 'default' | 'info' | 'warning' | 'error'> = {
  普通: 'info',
  紧急: 'warning',
  非常紧急: 'error'
};

/**
 * 状态配置
 */
const statusConfig: Record<string, { label: string; color: string }> = {
  '0': { label: '待分配', color: '#909399' },
  '1': { label: '未开始', color: '#909399' },
  '2': { label: '进行中', color: '#1890ff' },
  '3': { label: '已完成', color: '#52c41a' },
  '4': { label: '已超时', color: '#ff4d4f' },
  '9': { label: '已暂停', color: '#faad14' }
};

/**
 * 获取优先级颜色
 */
function getPriorityColor(priority: string | number | undefined): string {
  const num = Number(priority);
  if (num >= 4) return '#d03050'; // 高优先级 - 红色
  if (num >= 3) return '#f0a020'; // 中优先级 - 橙色
  return '#18a058'; // 低优先级 - 绿色
}

/**
 * 获取优先级标签
 */
function getPriorityLabel(priority: string | number | undefined): string {
  const num = Number(priority);
  if (num >= 4) return '紧急';
  if (num >= 3) return '重要';
  return '普通';
}

/**
 * 获取紧急程度标签
 */
function getUrgencyTag(urgenry: string | undefined): { text: string; type: 'default' | 'info' | 'warning' | 'error' } {
  const text = urgenry || '普通';
  return {
    text,
    type: urgencyTypeMap[text] || 'info'
  };
}

/**
 * 获取头像URL
 */
function getAvatarUrl(photo: string | undefined): string {
  if (!photo) return '/image/touxiang.svg';
  return photo.startsWith('http') ? photo : avatarBaseUrl + photo;
}

/**
 * 是否已超期
 */
function isOverdue(deadline: string | undefined, status: string | number): boolean {
  if (!deadline) return false;
  const deadlineDate = new Date(deadline);
  const now = new Date();
  const isExpired = deadlineDate < now;
  const notCompleted = String(status) !== '3';
  return isExpired && notCompleted;
}

/**
 * 获取剩余时间描述
 */
function getRemainingTime(deadline: string | undefined): string {
  if (!deadline) return '';

  const deadlineDate = new Date(deadline);
  const now = new Date();
  const diff = deadlineDate.getTime() - now.getTime();

  if (diff < 0) {
    const days = Math.floor(Math.abs(diff) / (1000 * 60 * 60 * 24));
    const hours = Math.floor((Math.abs(diff) % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
    if (days > 0) return `已超时${days}天`;
    return `已超时${hours}小时`;
  }

  const days = Math.floor(diff / (1000 * 60 * 60 * 24));
  const hours = Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));

  if (days > 0) return `剩余${days}天`;
  if (hours > 0) return `剩余${hours}小时`;
  return '即将到期';
}

/**
 * 格式化日期
 */
function formatDate(dateStr: string | undefined): string {
  if (!dateStr) return '-';
  try {
    const date = new Date(dateStr);
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    const hours = String(date.getHours()).padStart(2, '0');
    const minutes = String(date.getMinutes()).padStart(2, '0');
    return `${month}-${day} ${hours}:${minutes}`;
  } catch {
    return dateStr;
  }
}

/**
 * 获取状态标签
 */
function getStatusInfo(status: string | number): { label: string; color: string; bgColor: string } {
  const key = String(status);
  const config = statusConfig[key] || { label: '未知', color: '#999', bgColor: '#f5f5f5' };
  return {
    ...config,
    bgColor: `${config.color}15`
  };
}

/**
 * 加载关键任务数据
 */
async function loadKeyTasks() {
  loading.value = true;

  try {
    const params: TaskQuery = {
      status: activeStatus.value === 'all' ? undefined : activeStatus.value,
      pageSize: props.pageSize
    };

    const res = await fetchTaskList(params);
    if (res?.data) {
      // 过滤出关键任务（高优先级或中优先级），或者全部显示
      let filteredTasks = res.data;

      // 如果不是"全部"，根据状态过滤
      if (activeStatus.value !== 'all') {
        filteredTasks = filteredTasks.filter(t => String(t.status) === activeStatus.value);
      }

      // 按优先级排序（高优先级在前）
      filteredTasks.sort((a, b) => {
        const priorityA = Number(a.priority) || 0;
        const priorityB = Number(b.priority) || 0;
        return priorityB - priorityA;
      });

      tasks.value = filteredTasks;

      // 更新统计
      updateStats(res.data);
    }
  } catch (error) {
    console.error('加载关键任务失败:', error);
    message.error('加载关键任务失败');
    // 使用模拟数据作为后备
    tasks.value = generateMockTasks();
  } finally {
    loading.value = false;
  }
}

/**
 * 生成模拟数据
 */
function generateMockTasks(): Task[] {
  const mockTasks: Task[] = [
    {
      id: 'task_001',
      title: 'FlowEngine 2.0架构设计',
      description: '完成新版本核心架构设计与评审',
      priority: 5,
      status: '2',
      deadline: '2026-04-30 18:00:00',
      emergenry: '紧急',
      color: '#1890ff',
      executor: { id: 1001, name: '张三', photo: '/avatar/user1.jpg' },
      createUser: { id: 1002, name: '李四', photo: '/avatar/user2.jpg' },
      progress: 60
    },
    {
      id: 'task_002',
      title: '前端组件库优化',
      description: '优化现有组件性能',
      priority: 4,
      status: '2',
      deadline: '2026-04-29 18:00:00',
      emergenry: '普通',
      color: '#52c41a',
      executor: { id: 1003, name: '王五', photo: '/avatar/user3.jpg' },
      createUser: { id: 1001, name: '张三', photo: '/avatar/user1.jpg' },
      progress: 40
    },
    {
      id: 'task_003',
      title: '数据库迁移方案',
      description: '制定PostgreSQL迁移方案',
      priority: 5,
      status: '1',
      deadline: '2026-05-01 09:00:00',
      emergenry: '非常重要',
      color: '#722ed1',
      executor: { id: 1004, name: '赵六', photo: '/avatar/user4.jpg' },
      createUser: { id: 1003, name: '王五', photo: '/avatar/user3.jpg' },
      progress: 0
    },
    {
      id: 'task_004',
      title: 'API接口文档编写',
      description: '编写Flowable流程API文档',
      priority: 3,
      status: '3',
      deadline: '2026-04-27 18:00:00',
      emergenry: '普通',
      color: '#13c2c2',
      executor: { id: 1005, name: '钱七', photo: '/avatar/user5.jpg' },
      createUser: { id: 1004, name: '赵六', photo: '/avatar/user4.jpg' },
      progress: 100
    },
    {
      id: 'task_005',
      title: '性能测试报告',
      description: '完成系统性能测试并输出报告',
      priority: 4,
      status: '4',
      deadline: '2026-04-25 18:00:00',
      emergenry: '紧急',
      color: '#fa541c',
      executor: { id: 1006, name: '孙八', photo: '/avatar/user6.jpg' },
      createUser: { id: 1005, name: '钱七', photo: '/avatar/user5.jpg' },
      progress: 80
    }
  ];

  return mockTasks;
}

/**
 * 更新统计数据
 */
function updateStats(taskList: Task[]) {
  const newStats = {
    all: taskList.length,
    unAssign: 0,
    unStarted: 0,
    ongoing: 0,
    timeout: 0,
    completed: 0
  };

  taskList.forEach(task => {
    const status = String(task.status);
    switch (status) {
      case '0':
        newStats.unAssign++;
        break;
      case '1':
        newStats.unStarted++;
        break;
      case '2':
        newStats.ongoing++;
        break;
      case '3':
        newStats.completed++;
        break;
      case '4':
        newStats.timeout++;
        break;
    }
  });

  stats.value = newStats;
}

/**
 * 状态筛选切换
 */
function handleStatusChange(status: string) {
  activeStatus.value = status;
  loadKeyTasks();
}

/**
 * 跳转任务详情
 */
function goToTaskDetail(task: Task) {
  const taskId = task.id || task.taskId;
  if (taskId) {
    window.open(`/task/taskDetails?taskId=${taskId}`, '_blank');
  }
  emit('itemClick', task);
}

/**
 * 刷新
 */
function handleRefresh() {
  loadKeyTasks();
  emit('refresh');
  message.success('刷新成功');
}

/**
 * 更多
 */
function handleMore() {
  emit('more');
}

/**
 * 渲染任务项
 */
function renderTaskItem(task: Task) {
  const priority = Number(task.priority) || 0;
  const urgency = getUrgencyTag(task.emergenry);
  const overdue = isOverdue(task.deadline, task.status);
  const statusInfo = getStatusInfo(task.status);
  const remainingTime = getRemainingTime(task.deadline);
  const taskId = task.id || task.taskId || '';

  return h(
    'div',
    {
      class: 'task-item',
      onClick: () => goToTaskDetail(task)
    },
    [
      // 优先级边框
      h('div', {
        class: 'task-priority',
        style: { background: getPriorityColor(priority) }
      }),

      // 任务内容
      h('div', { class: 'task-content' }, [
        // 标题行
        h('div', { class: 'task-title-row' }, [
          // 紧急程度标签
          h(
            NTag,
            {
              size: 'small',
              type: urgency.type,
              style: { marginRight: '8px' }
            },
            { default: () => urgency.text }
          ),

          // 任务标题
          h(
            'span',
            {
              class: 'task-title',
              style: { color: task.color || '#333' }
            },
            task.title || ''
          )
        ]),

        // 描述
        ...(task.description ? [h('div', { class: 'task-desc' }, task.description)] : []),

        // 元信息行
        h('div', { class: 'task-meta' }, () => {
          const metaChildren: ReturnType<typeof h>[] = [
            // 优先级星级
            h('div', { class: 'task-priority-stars' }, [
              h('span', { class: 'priority-label' }, '优先级:'),
              h(NRate, {
                size: 'small',
                value: priority,
                readonly: true,
                allowHalf: false
              })
            ])
          ];

          // 截止时间
          if (task.deadline) {
            const deadlineChildren: ReturnType<typeof h>[] = [
              h(NIcon, { component: TimeOutline, size: 14 }),
              h('span', formatDate(task.deadline))
            ];
            if (remainingTime) {
              deadlineChildren.push(h('span', { class: 'remaining-time' }, `(${remainingTime})`));
            }
            if (overdue) {
              deadlineChildren.push(
                h(
                  NTag,
                  {
                    size: 'tiny',
                    type: 'error',
                    style: { marginLeft: '4px' }
                  },
                  { default: () => '已超期' }
                )
              );
            }
            metaChildren.push(
              h(
                'div',
                {
                  class: ['task-deadline', { 'is-overdue': overdue }]
                },
                deadlineChildren
              )
            );
          }

          return metaChildren;
        }),

        // 底部信息行
        h('div', { class: 'task-footer' }, () => {
          const footerChildren: ReturnType<typeof h>[] = [];

          // 负责人
          if (task.executor) {
            footerChildren.push(
              h(
                NPopover,
                { trigger: 'hover', placement: 'top' },
                {
                  trigger: () =>
                    h('div', { class: 'task-executor' }, [
                      h('img', {
                        src: avatarErrors.value[`${taskId}_executor`]
                          ? '/image/touxiang.svg'
                          : getAvatarUrl(task.executor.photo),
                        class: 'executor-avatar',
                        onError: () => {
                          avatarErrors.value[`${taskId}_executor`] = true;
                        }
                      }),
                      h('span', { class: 'executor-name' }, task.executor.name)
                    ]),
                  default: () =>
                    h('div', { style: { padding: '8px' } }, [
                      h('div', { style: { fontWeight: 500 } }, task.executor.name),
                      h('div', { style: { fontSize: '12px', color: '#666' } }, `负责人 ID: ${task.executor.id}`)
                    ])
                }
              )
            );
          }

          // 状态标签
          footerChildren.push(
            h(
              NTag,
              {
                size: 'small',
                style: {
                  background: statusInfo.bgColor,
                  color: statusInfo.color,
                  borderColor: 'transparent'
                }
              },
              { default: () => statusInfo.label }
            )
          );

          // 进度
          if (typeof task.progress === 'number') {
            footerChildren.push(
              h('div', { class: 'task-progress' }, [
                h(NProgress, {
                  type: 'line',
                  percentage: task.progress,
                  showIndicator: false,
                  height: 6,
                  railColor: '#e8e8e8',
                  fillColor: task.progress === 100 ? '#52c41a' : '#1890ff'
                }),
                h('span', { class: 'progress-text' }, `${task.progress}%`)
              ])
            );
          }

          return footerChildren;
        })
      ])
    ]
  );
}

onMounted(() => {
  loadKeyTasks();
});
</script>

<template>
  <div class="key-task-panel">
    <NCard :bordered="false" :body-style="{ padding: '0' }" style="border-radius: 12px">
      <template #header>
        <div class="panel-header">
          <div class="header-left">
            <NIcon :component="StarOutline" :size="18" color="#f0a020" aria-hidden="true" />
            <span class="panel-title">{{ title }}</span>
            <NBadge :value="stats.all" :max="99" type="warning" :offset="[12, -2]" />
          </div>

          <div class="header-actions">
            <NButton v-if="showRefreshButton" text type="primary" @click="handleRefresh">
              <template #icon>
                <NIcon :component="RefreshOutline" aria-hidden="true" />
              </template>
            </NButton>

            <NButton v-if="showMoreButton" text type="default" @click="handleMore">
              <NIcon :component="EllipsisHorizontalOutline" :size="20" aria-hidden="true" />
            </NButton>
          </div>
        </div>
      </template>

      <!-- 状态筛选 -->
      <div class="status-tabs">
        <div
          v-for="opt in urgencyOptions"
          :key="opt.value"
          class="status-tab"
          :class="[{ active: activeStatus === opt.value }]"
          role="button"
          tabindex="0"
          @click="handleStatusChange(opt.value)"
          @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
          @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
        >
          <span class="status-text">{{ opt.label }}</span>
          <NBadge
            :value="stats[opt.countKey]"
            :max="99"
            :type="
              opt.value === 'all' ? 'warning' : opt.value === '4' ? 'error' : opt.value === '3' ? 'success' : 'default'
            "
            :offset="[0, 0]"
          />
        </div>
      </div>

      <!-- 任务列表 -->
      <NSpin :show="loading">
        <div class="task-list">
          <NEmpty v-if="!loading && tasks.length === 0" description="暂无关键任务" />

          <template v-else>
            <div v-for="task in tasks" :key="task.id" class="task-item-wrapper">
              <div
                class="task-item"
                :class="{ 'is-completed': task.status === '3' }"
                role="button"
                tabindex="0"
                @click="goToTaskDetail(task)"
                @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
                @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
              >
                <!-- 优先级左边框 -->
                <div class="task-priority-bar" :style="{ background: getPriorityColor(task.priority) }" />

                <!-- 主要内容 -->
                <div class="task-main">
                  <!-- 标题和紧急程度 -->
                  <div class="task-header">
                    <div class="task-title-wrapper">
                      <NTag v-if="task.emergenry" size="small" :type="getUrgencyTag(task.emergenry).type">
                        {{ task.emergenry }}
                      </NTag>
                      <span class="task-title" :style="{ color: task.color || '#333' }">
                        {{ task.title }}
                      </span>
                    </div>
                  </div>

                  <!-- 描述 -->
                  <div v-if="task.description" class="task-description">
                    {{ task.description }}
                  </div>

                  <!-- 元信息 -->
                  <div class="task-meta-row">
                    <!-- 优先级星级 -->
                    <div class="task-priority-wrapper">
                      <span class="meta-label">优先级</span>
                      <NRate :value="Number(task.priority) || 0" readonly size="small" />
                    </div>

                    <!-- 截止时间 -->
                    <div
                      v-if="task.deadline"
                      class="task-deadline-wrapper"
                      :class="{ 'is-overdue': isOverdue(task.deadline, task.status) }"
                    >
                      <NIcon :component="ClockOutline" :size="14" aria-hidden="true" />
                      <span>{{ formatDate(task.deadline) }}</span>
                      <span v-if="getRemainingTime(task.deadline)" class="remaining-text">
                        ({{ getRemainingTime(task.deadline) }})
                      </span>
                      <NTag v-if="isOverdue(task.deadline, task.status)" size="tiny" type="error">已超期</NTag>
                    </div>
                  </div>

                  <!-- 底部信息 -->
                  <div class="task-footer-row">
                    <!-- 负责人 -->
                    <NPopover v-if="task.executor" trigger="hover" placement="top">
                      <template #trigger>
                        <div class="task-executor">
                          <NAvatar :size="24" :src="getAvatarUrl(task.executor.photo)" round />
                          <span class="executor-name">{{ task.executor.name }}</span>
                        </div>
                      </template>
                      <div style="padding: 8px">
                        <div style="font-weight: 500">{{ task.executor.name }}</div>
                        <div style="font-size: 12px; color: #666">负责人</div>
                      </div>
                    </NPopover>

                    <!-- 状态标签 -->
                    <NTag
                      size="small"
                      :style="{
                        background: getStatusInfo(task.status).bgColor,
                        color: getStatusInfo(task.status).color,
                        borderColor: 'transparent'
                      }"
                    >
                      {{ getStatusInfo(task.status).label }}
                    </NTag>

                    <!-- 进度条 -->
                    <div v-if="typeof task.progress === 'number'" class="task-progress">
                      <NProgress
                        type="line"
                        :percentage="task.progress"
                        :show-indicator="false"
                        :height="6"
                        rail-color="#e8e8e8"
                        :fill-color="task.progress === 100 ? '#52c41a' : '#1890ff'"
                        style="width: 80px"
                      />
                      <span class="progress-text">{{ task.progress }}%</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </template>
        </div>
      </NSpin>
    </NCard>
  </div>
</template>

<style scoped>
.key-task-panel {
  width: 100%;
}

.panel-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 16px;
}

.header-left {
  display: flex;
  align-items: center;
  gap: 8px;
}

.panel-title {
  font-size: 16px;
  font-weight: 600;
  color: var(--text-1);
}

.header-actions {
  display: flex;
  align-items: center;
  gap: 8px;
}

/* 状态筛选 */
.status-tabs {
  display: flex;
  gap: 4px;
  padding: 0 16px 12px;
  flex-wrap: wrap;
}

.status-tab {
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 4px 12px;
  border-radius: 16px;
  cursor: pointer;
  transition:
    transform 0.2s,
    opacity 0.2s,
    background-color 0.2s,
    border-color 0.2s,
    color 0.2s,
    box-shadow 0.2s;
  background: var(--hover-bg-color);
  font-size: 13px;
  color: var(--text-2);
}

.status-tab:hover {
  background: var(--hover-bg-color);
}

.status-tab.active {
  background: rgb(var(--primary-color));
  color: #fff;
}

.status-text {
  font-size: 13px;
}

/* 任务列表 */
.task-list {
  padding: 12px 16px 16px;
  max-height: 450px;
  overflow-y: auto;
}

.task-item-wrapper {
  margin-bottom: 12px;
}

.task-item-wrapper:last-child {
  margin-bottom: 0;
}

.task-item {
  display: flex;
  background: var(--hover-bg-color);
  border-radius: 8px;
  overflow: hidden;
  cursor: pointer;
  transition:
    transform 0.2s,
    opacity 0.2s,
    background-color 0.2s,
    border-color 0.2s,
    color 0.2s,
    box-shadow 0.2s;
}

.task-item:hover {
  background: var(--fill-3);
  transform: translateX(4px);
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.08);
}

.task-item.is-completed {
  opacity: 0.7;
}

.task-item.is-completed .task-title {
  text-decoration: line-through;
  color: var(--text-3) !important;
}

/* 优先级左边框 */
.task-priority-bar {
  width: 4px;
  flex-shrink: 0;
}

/* 任务主体 */
.task-main {
  flex: 1;
  padding: 12px;
  min-width: 0;
}

/* 标题行 */
.task-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  margin-bottom: 8px;
}

.task-title-wrapper {
  display: flex;
  align-items: center;
  gap: 8px;
  flex: 1;
  min-width: 0;
}

.task-title {
  font-size: 14px;
  font-weight: 500;
  color: var(--text-1);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

/* 描述 */
.task-description {
  font-size: 12px;
  color: var(--text-2);
  margin-bottom: 8px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

/* 元信息行 */
.task-meta-row {
  display: flex;
  align-items: center;
  gap: 16px;
  flex-wrap: wrap;
  margin-bottom: 8px;
}

.task-priority-wrapper {
  display: flex;
  align-items: center;
  gap: 4px;
}

.meta-label {
  font-size: 12px;
  color: var(--text-3);
}

.task-deadline-wrapper {
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 12px;
  color: var(--text-2);
}

.task-deadline-wrapper.is-overdue {
  color: #ff4d4f;
}

.remaining-text {
  color: var(--text-3);
}

/* 底部信息行 */
.task-footer-row {
  display: flex;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
}

.task-executor {
  display: flex;
  align-items: center;
  gap: 6px;
  cursor: pointer;
  padding: 2px 8px 2px 2px;
  border-radius: 12px;
  background: var(--hover-bg-color);
  transition: background 0.2s;
}

.task-executor:hover {
  background: var(--hover-bg-color);
}

.executor-name {
  font-size: 12px;
  color: var(--text-2);
}

.task-progress {
  display: flex;
  align-items: center;
  gap: 6px;
}

.progress-text {
  font-size: 11px;
  color: var(--text-3);
  min-width: 30px;
}

/* 滚动条样式 */
.task-list::-webkit-scrollbar {
  width: 6px;
}

.task-list::-webkit-scrollbar-track {
  background: var(--hover-bg-color);
  border-radius: 3px;
}

.task-list::-webkit-scrollbar-thumb {
  background: #dcdfe6;
  border-radius: 3px;
}

.task-list::-webkit-scrollbar-thumb:hover {
  background: #c0c4cc;
}

/* 深度样式 */
:deep(.n-card) {
  border-radius: 12px;
}

:deep(.n-avatar) {
  background: var(--fill-3);
}

:deep(.n-rate) {
  font-size: 12px;
}

:deep(.n-progress) {
  font-size: 12px;
}

:deep(.n-badge-sup) {
  font-size: 11px;
  min-width: 18px;
  height: 18px;
  line-height: 18px;
}

/* 响应式 */
@media (max-width: 768px) {
  .status-tabs {
    overflow-x: auto;
    flex-wrap: nowrap;
    padding-bottom: 8px;
  }

  .status-tab {
    flex-shrink: 0;
  }

  .task-meta-row {
    gap: 8px;
  }

  .task-footer-row {
    gap: 8px;
  }
}
</style>
