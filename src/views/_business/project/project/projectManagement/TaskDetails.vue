<script setup lang="ts">
/**
 * 任务详情页
 * 显示任务详情、执行操作、评论等信息
 */
import { ref, computed, onMounted, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { NCard, NButton, NIcon, NSpace, NAvatar, NTag, NRate, NSpin, NEmpty, NGrid, NGi, NDropdown, NPopover, useMessage } from 'naive-ui';
import type { DropdownOption } from 'naive-ui';



import { CommentChildren } from './components';
import type { TaskItem } from './types';

const route = useRoute();
const router = useRouter();
const message = useMessage();

/** 任务ID */
const taskId = computed(() => route.params.id as string);

/** 加载状态 */
const loading = ref(false);

/** 任务数据 */
const taskDetail = ref<TaskItem | null>(null);

/** 模拟参与人数据 */
const participants = ref([
  { id: '1', name: '张三', avatar: '/img8728.png' },
  { id: '2', name: '李四', avatar: '/img8728.png' },
  { id: '3', name: '王五', avatar: '/img8728.png' }
]);

/** 模拟抄送人数据 */
const copiers = ref([
  { id: '4', name: '赵六', avatar: '/img8728.png' }
]);

/** 更多操作菜单 */
const moreMenuOptions: NDropdownOption[] = [
  { key: 'link-project', label: '关联项目', icon: () => h(NIcon, null, { default: () => h(LinkOutline) }) },
  { key: 'parent-task', label: '选择父任务', icon: () => h(NIcon, null, { default: () => h(DocumentTextOutline) }) },
  { key: 'child-task', label: '选择子任务', icon: () => h(NIcon, null, { default: () => h(DocumentTextOutline) }) },
  { key: 'new-child', label: '新建子任务', icon: () => h(NIcon, null, { default: () => h(AddOutline) }) },
  { key: 'link-list', label: '关联清单', icon: () => h(NIcon, null, { default: () => h(ListOutline) }) },
  { key: 'new-form', label: '新建表单', icon: () => h(NIcon, null, { default: () => h(CreateOutline) }) }
];

/** 操作按钮 */
const actionButtons = [
  { key: 'start', label: '开始', icon: PlayOutline, type: 'primary' as const, size: 'small' as const },
  { key: 'complete', label: '完成', icon: CheckmarkCircleOutline, type: 'primary' as const, size: 'small' as const },
  { key: 'pause', label: '暂停', icon: PauseOutline, type: 'default' as const, size: 'small' as const },
  { key: 'urge', label: '催办', icon: NotificationsOutline, type: 'default' as const, size: 'small' as const },
  { key: 'assign', label: '指派', icon: PersonAddOutline, type: 'default' as const, size: 'small' as const },
  { key: 'cc', label: '抄送', icon: CopyOutline, type: 'default' as const, size: 'small' as const }
];

/** 模拟任务数据 */
function getMockTaskDetail(): TaskItem {
  return {
    id: taskId.value,
    serial: '534SDFJKLJKHMG',
    title: '任务标题',
    description: '这是任务描述内容',
    status: 1,
    priority: 3,
    creator: { id: '1', name: '陈伟华', avatar: '/img8728.png' },
    createTime: '2020-02-14 14:12:23',
    beginDate: '2020-02-14',
    endDate: '2020-03-14',
    executor: { id: '2', name: '执行人', avatar: '/img8728.png' },
    projectId: 'project-1',
    projectName: '父项目',
    children: [],
    parentId: null
  };
}

/** 加载任务详情 */
async function loadTaskDetail() {
  if (!taskId.value) return;
  
  loading.value = true;
  try {
    // 模拟API调用
    await new Promise(resolve => setTimeout(resolve, 300));
    taskDetail.value = getMockTaskDetail();
  } catch (error) {
    message.error('加载任务详情失败');
  } finally {
    loading.value = false;
  }
}

/** 处理操作按钮点击 */
function handleAction(key: string) {
  switch (key) {
    case 'start':
      message.success('任务已开始');
      break;
    case 'complete':
      message.success('任务已完成');
      break;
    case 'pause':
      message.success('任务已暂停');
      break;
    case 'urge':
      message.success('已发送催办通知');
      break;
    case 'assign':
      message.info('打开指派弹窗');
      break;
    case 'cc':
      message.info('打开抄送弹窗');
      break;
  }
}

/** 处理更多菜单选择 */
function handleMenuSelect(key: string) {
  switch (key) {
    case 'link-project':
      message.info('关联项目');
      break;
    case 'parent-task':
      message.info('选择父任务');
      break;
    case 'child-task':
      message.info('选择子任务');
      break;
    case 'new-child':
      message.info('新建子任务');
      break;
    case 'link-list':
      message.info('关联清单');
      break;
    case 'new-form':
      message.info('新建表单');
      break;
  }
}

/** 获取状态类型 */
function getStatusType(status: number): 'success' | 'warning' | 'error' | 'info' {
  switch (status) {
    case 0: return 'info';
    case 1: return 'warning';
    case 2: return 'success';
    case 3: return 'error';
    default: return 'info';
  }
}

/** 获取状态文本 */
function getStatusText(status: number): string {
  switch (status) {
    case 0: return '未开始';
    case 1: return '进行中';
    case 2: return '已完成';
    case 3: return '已暂停';
    default: return '未知';
  }
}

/** 头像加载失败处理 */
function onAvatarError(e: Event) {
  const img = e.target as HTMLImageElement;
  img.src = '/img8728.png';
}

/** 跳转到项目详情 */
function goToProject() {
  if (taskDetail.value?.projectId) {
    router.push(`/project/management/detail/${taskDetail.value.projectId}`);
  }
}

/** 刷新数据 */
function handleRefresh() {
  loadTaskDetail();
}

/** 监听任务ID变化 */
watch(taskId, () => {
  loadTaskDetail();
}, { immediate: true });

// 导入 h 函数
import { h } from 'vue';
</script>

<template>
  <NSpin :show="loading" description="加载中...">
    <div class="task-details-container">
      <!-- 顶部操作栏 -->
      <NCard size="small" class="action-bar">
        <NGrid :cols="24" :x-gap="12">
          <NGi :span="16">
            <NSpace align="center">
              <span class="info-item">
                <span class="label">流水号：</span>
                <span>{{ taskDetail?.serial || '-' }}</span>
              </span>
              <span class="info-item">
                <span class="label">新建人：</span>
                <NAvatar
                  v-if="taskDetail?.creator"
                  :src="taskDetail.creator.avatar"
                  :size="24"
                  round
                  @error="onAvatarError"
                />
                <span>{{ taskDetail?.creator?.name || '-' }}</span>
              </span>
              <span class="info-item">
                <span class="label">新建时间：</span>
                <span>{{ taskDetail?.createTime || '-' }}</span>
              </span>
              <span class="info-item">
                <NRate :value="taskDetail?.priority || 0" :count="5" size="small" readonly />
              </span>
            </NSpace>
          </NGi>
          <NGi :span="8" class="action-buttons">
            <NSpace justify="end" align="center">
              <NButton
                v-for="btn in actionButtons"
                :key="btn.key"
                :type="btn.type"
                :size="btn.size"
                @click="handleAction(btn.key)"
              >
                <template #icon>
                  <NIcon :component="btn.icon" aria-hidden="true" />
                </template>
                {{ btn.label }}
              </NButton>
              <NDropdown
                :options="moreMenuOptions"
                @select="handleMenuSelect"
                trigger="click"
              >
                <NButton text size="small">
                  <template #icon>
                    <NIcon :component="MoreOutline" :size="20" aria-hidden="true" />
                  </template>
                </NButton>
              </NDropdown>
            </NSpace>
          </NGi>
        </NGrid>
      </NCard>

      <!-- 主要内容区域 -->
      <NGrid :cols="24" :x-gap="12" class="main-content">
        <!-- 左侧内容 -->
        <NGi :span="18">
          <!-- 任务信息卡片 -->
          <NCard title="任务信息" class="content-card">
            <div class="task-info">
              <div class="info-row">
                <span class="row-label">参与人：</span>
                <NSpace>
                  <NPopover
                    v-for="participant in participants"
                    :key="participant.id"
                    trigger="hover"
                  >
                    <template #trigger>
                      <NAvatar
                        :src="participant.avatar"
                        :size="24"
                        round
                        @error="onAvatarError"
                      />
                    </template>
                    <span>{{ participant.name }}</span>
                  </NPopover>
                </NSpace>
              </div>
              <div class="info-row">
                <span class="row-label">抄送人：</span>
                <NSpace>
                  <NPopover
                    v-for="copier in copiers"
                    :key="copier.id"
                    trigger="hover"
                  >
                    <template #trigger>
                      <NAvatar
                        :src="copier.avatar"
                        :size="24"
                        round
                        @error="onAvatarError"
                      />
                    </template>
                    <span>{{ copier.name }}</span>
                  </NPopover>
                </NSpace>
              </div>
              <div class="info-row">
                <span class="row-label">执行人：</span>
                <NPopover
                  v-if="taskDetail?.executor"
                  trigger="hover"
                >
                  <template #trigger>
                    <NSpace align="center">
                      <NAvatar
                        :src="taskDetail.executor.avatar"
                        :size="24"
                        round
                        @error="onAvatarError"
                      />
                      <span>{{ taskDetail.executor.name }}</span>
                    </NSpace>
                  </template>
                  <span>{{ taskDetail.executor.name }}</span>
                </NPopover>
                <span v-else>-</span>
              </div>
              <div class="info-row">
                <span class="row-label">时间范围：</span>
                <NSpace align="center">
                  <NIcon :component="TimeOutline" aria-hidden="true" />
                  <span>{{ taskDetail?.beginDate || '-' }} 至 {{ taskDetail?.endDate || '-' }}</span>
                </NSpace>
              </div>
              <div class="info-row">
                <span class="row-label">任务描述：</span>
                <div class="description">{{ taskDetail?.description || '暂无描述' }}</div>
              </div>
            </div>
          </NCard>

          <!-- 工作汇报卡片 -->
          <NCard class="content-card">
            <template #header>
              <div class="card-header">
                <NTag type="info">完工申请（43）</NTag>
                <NTag type="info">工作汇报（434）</NTag>
                <NSpace class="header-actions">
                  <NButton type="primary" size="small">汇报</NButton>
                  <NButton type="primary" size="small">完工申请</NButton>
                </NSpace>
              </div>
            </template>
            <NEmpty description="暂无汇报内容" />
          </NCard>

          <!-- 相关数据卡片 -->
          <NCard title="相关数据" class="content-card">
            <NEmpty description="暂无相关数据" />
          </NCard>

          <!-- 评论区域 -->
          <NCard title="精彩评论（41）" class="content-card">
            <CommentChildren
              v-if="taskId"
              :project-id="taskId"
              @refresh="handleRefresh"
            />
          </NCard>
        </NGi>

        <!-- 右侧侧边栏 -->
        <NGi :span="6" class="sidebar">
          <!-- 相关信息 -->
          <NCard title="相关信息" size="small">
            <template #header-extra>
              <NButton text type="primary" size="small">查看全部</NButton>
            </template>
            <NEmpty description="暂无相关信息" />
          </NCard>

          <!-- 任务日志 -->
          <NCard title="任务日志" size="small" class="sidebar-card">
            <div class="log-item">
              <div class="log-title">父项目：</div>
              <div class="log-content" @click="goToProject" role="button" tabindex="0" @keydown.enter.prevent="$event.currentTarget?.click()" @keydown.space.prevent="$event.currentTarget?.click()">
                {{ taskDetail?.projectName || '-' }}
              </div>
            </div>
            <div class="log-item">
              <div class="log-title">子项目：</div>
              <div class="log-content">-</div>
            </div>
          </NCard>

          <!-- 项目日志 -->
          <NCard title="项目日志" size="small" class="sidebar-card">
            <NEmpty description="暂无项目日志" />
          </NCard>
        </NGi>
      </NGrid>
    </div>
  </NSpin>
</template>

<style scoped>
.task-details-container {
  padding: 12px;
  min-width: 1200px;
}

.action-bar {
  margin-bottom: 12px;
}

.info-item {
  display: flex;
  align-items: center;
  gap: 6px;
}

.label {
  color: rgb(80, 80, 80);
  font-size: 14px;
}

.action-buttons {
  display: flex;
  justify-content: flex-end;
}

.main-content {
  margin-top: 0;
}

.content-card {
  margin-bottom: 12px;
}

.card-header {
  display: flex;
  align-items: center;
  gap: 12px;
}

.card-header .n-tag {
  cursor: pointer;
}

.header-actions {
  margin-left: auto;
}

.task-info {
  padding: 8px 0;
}

.info-row {
  display: flex;
  margin-bottom: 12px;
  align-items: flex-start;
}

.row-label {
  width: 80px;
  color: rgb(80, 80, 80);
  font-size: 14px;
  flex-shrink: 0;
}

.description {
  flex: 1;
  color: rgb(50, 50, 50);
  line-height: 1.6;
}

.sidebar {
  padding-left: 0;
}

.sidebar-card {
  margin-top: 12px;
}

.log-item {
  margin-bottom: 16px;
}

.log-item:last-child {
  margin-bottom: 0;
}

.log-title {
  color: rgb(80, 80, 80);
  font-size: 14px;
  margin-bottom: 4px;
}

.log-content {
  color: rgb(0, 121, 255);
  font-size: 14px;
  cursor: pointer;
  word-break: break-all;
}

.log-content:hover {
  text-decoration: underline;
}
</style>
