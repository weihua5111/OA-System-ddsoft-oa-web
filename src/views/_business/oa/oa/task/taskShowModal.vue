<script setup lang="ts">
/**
 * 任务展示弹窗组件
 * @author chenweihua
 * @description 快速查看任务详情的弹窗组件
 */
import { ref, computed, watch, onMounted } from 'vue';
import {
  NModal,
  NCard,
  NButton,
  NIcon,
  NSpace,
  NTag,
  NAvatar,
  NDivider,
  NScrollbar,
  NEmpty,
  NSpin,
  NTooltip,
  useMessage
} from 'naive-ui';
import {
  EyeOutline
} from '@vicons/ionicons5';;;
import TaskCheckList from './components/TaskCheckList.vue';
import TaskComment from './components/TaskComment.vue';
import TaskReport from './components/TaskReport.vue';
import {
  fetchTaskDetail,
  fetchTaskFav,
  fetchTaskCancelFav,
  fetchTaskSubscribe,
  fetchTaskCancelSubscribe,
  fetchTaskFinish,
  fetchTaskPause,
  fetchTaskResume,
  type Task,
  type TaskStatus,
  type TaskWorker,
  TASK_STATUS_MAP
} from './api';

const props = defineProps<{
  show: boolean;
  taskId: string | null;
}>();

const emit = defineEmits<{
  (e: 'update:show', value: boolean): void;
  (e: 'refresh'): void;
  (e: 'openDetail', task: Task): void;
}>();

const message = useMessage();

// 状态
const loading = ref(false);
const taskDetail = ref<Task | null>(null);

// 计算属性
const statusInfo = computed(() => {
  if (!taskDetail.value) return null;
  return TASK_STATUS_MAP[taskDetail.value.status as TaskStatus];
});

const handleUserList = computed(() => 
  taskDetail.value?.oaTaskTeamWorkerList?.filter(w => w.type === 1) || []
);

const copyUserList = computed(() =>
  taskDetail.value?.oaTaskTeamWorkerList?.filter(w => w.type === 2) || []
);

// 加载详情
async function loadDetail() {
  if (!props.taskId) return;
  
  loading.value = true;
  try {
    taskDetail.value = await fetchTaskDetail(props.taskId);
  } catch (error) {
    message.error('加载任务详情失败');
    console.error(error);
  } finally {
    loading.value = false;
  }
}

// 完成任务
async function handleFinish() {
  if (!taskDetail.value) return;
  
  try {
    await fetchTaskFinish(taskDetail.value.id);
    message.success('任务已完成');
    emit('refresh');
    loadDetail();
  } catch (error) {
    message.error('操作失败');
  }
}

// 暂停任务
async function handlePause() {
  if (!taskDetail.value) return;
  
  try {
    await fetchTaskPause(taskDetail.value.id);
    message.success('任务已暂停');
    emit('refresh');
    loadDetail();
  } catch (error) {
    message.error('操作失败');
  }
}

// 启用任务
async function handleResume() {
  if (!taskDetail.value) return;
  
  try {
    await fetchTaskResume(taskDetail.value.id);
    message.success('任务已启用');
    emit('refresh');
    loadDetail();
  } catch (error) {
    message.error('操作失败');
  }
}

// 收藏
async function handleToggleFav() {
  if (!taskDetail.value) return;
  
  try {
    if (taskDetail.value.favorites) {
      await fetchTaskCancelFav(taskDetail.value.id);
      message.success('已取消收藏');
    } else {
      await fetchTaskFav(taskDetail.value.id);
      message.success('已添加收藏');
    }
    loadDetail();
    emit('refresh');
  } catch (error) {
    message.error('操作失败');
  }
}

// 订阅
async function handleToggleSubscribe() {
  if (!taskDetail.value) return;
  
  try {
    if (taskDetail.value.subscribed) {
      await fetchTaskCancelSubscribe(taskDetail.value.id);
      message.success('已取消订阅');
    } else {
      await fetchTaskSubscribe(taskDetail.value.id);
      message.success('已添加订阅');
    }
    loadDetail();
    emit('refresh');
  } catch (error) {
    message.error('操作失败');
  }
}

// 打开详情页
function handleOpenDetail() {
  if (taskDetail.value) {
    emit('openDetail', taskDetail.value);
    emit('update:show', false);
  }
}

// 获取状态标签类型
function getTaskStatusTag(status: string) {
  const statusMap: Record<string, { type: 'default' | 'warning' | 'info' | 'error' | 'success'; text: string }> = {
    '0': { type: 'default', text: '未开始' },
    '1': { type: 'info', text: '进行中' },
    '2': { type: 'error', text: '已超时' },
    '3': { type: 'success', text: '已完成' },
    '4': { type: 'warning', text: '超时完成' },
    '9': { type: 'warning', text: '已暂停' }
  };
  return statusMap[status] || { type: 'default', text: status };
}

// 监听 props
watch(() => props.show, (val) => {
  if (val) {
    loadDetail();
  }
});

watch(() => props.taskId, () => {
  if (props.show) {
    loadDetail();
  }
});
</script>

<template>
  <NModal
    :show="show"
    preset="card"
    :title="taskDetail?.title || '任务详情'"
    :style="{ width: '700px', maxHeight: '80vh' }"
    :bordered="false"
    :segmented="{ content: true, footer: 'soft' }"
    @update:show="emit('update:show', $event)"
  >
    <NSpin :show="loading">
      <NScrollbar style="max-height: calc(80vh - 180px)">
        <!-- 任务头部 -->
        <div v-if="taskDetail" class="task-header">
          <div class="task-tags">
            <NTag v-if="statusInfo" :type="statusInfo.type" size="small">
              {{ statusInfo.label }}
            </NTag>
            <NTag v-if="taskDetail.taskNo" size="small">
              流水号: {{ taskDetail.taskNo }}
            </NTag>
            <NTooltip>
              <template #trigger>
                <NButton quaternary circle size="small" @click="handleToggleFav">
                  <template #icon>
                    <NIcon aria-hidden="true">
                      <StarOutline v-if="taskDetail.favorites" />
                      <StarOutline v-else />
                    </NIcon>
                  </template>
                </NButton>
              </template>
              {{ taskDetail.favorites ? '取消收藏' : '添加收藏' }}
            </NTooltip>
            <NTooltip>
              <template #trigger>
                <NButton quaternary circle size="small" @click="handleToggleSubscribe">
                  <template #icon>
                    <NIcon aria-hidden="true"><EyeOutline /></NIcon>
                  </template>
                </NButton>
              </template>
              订阅任务
            </NTooltip>
          </div>
        </div>

        <!-- 任务描述 -->
        <div
          v-if="taskDetail?.comment"
          class="task-comment"
          v-html="taskDetail.comment"
        />

        <!-- 检查列表 -->
        <TaskCheckList
          v-if="taskDetail?.oaTaskTargetList?.length"
          :task-id="taskId!"
          :target-list="taskDetail!.oaTaskTargetList"
          @refresh="loadDetail"
        />

        <!-- 任务信息 -->
        <div class="task-info">
          <div class="info-section">
            <div class="section-title">办理人员</div>
            <div v-if="handleUserList.length === 0" class="empty-text">暂无办理人员</div>
            <div v-else class="user-list">
              <div v-for="worker in handleUserList" :key="worker.id" class="user-item">
                <NAvatar
                  :src="worker.teamWorker.photo"
                  :size="36"
                  round
                  fallback-src="https://07akioni.oss-cn-beijing.aliyuncs.com/07akioni.jpeg"
                />
                <div class="user-info">
                  <div class="user-name">{{ worker.teamWorker.name }}</div>
                  <div class="user-status">
                    <NTag :type="getTaskStatusTag(worker.taskStatus || '0').type" size="tiny">
                      {{ getTaskStatusTag(worker.taskStatus || '0').text }}
                    </NTag>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div class="info-section">
            <div class="section-title">抄送人员</div>
            <div v-if="copyUserList.length === 0" class="empty-text">暂无抄送人员</div>
            <div v-else class="user-list">
              <div v-for="worker in copyUserList" :key="worker.id" class="user-item">
                <NAvatar
                  :src="worker.teamWorker.photo"
                  :size="36"
                  round
                  fallback-src="https://07akioni.oss-cn-beijing.aliyuncs.com/07akioni.jpeg"
                />
                <div class="user-info">
                  <div class="user-name">{{ worker.teamWorker.name }}</div>
                </div>
              </div>
            </div>
          </div>

          <div class="info-section">
            <div class="section-title">任务概况</div>
            <div class="info-grid">
              <div class="info-item">
                <span class="info-label">所属项目</span>
                <span class="info-value">{{ taskDetail?.project?.name || taskDetail?.oaProject?.name || '-' }}</span>
              </div>
              <div class="info-item">
                <span class="info-label">负责人</span>
                <span class="info-value">
                  <NSpace v-if="taskDetail?.executor" align="center" :size="6">
                    <NAvatar :src="taskDetail.executor.photo" :size="20" round />
                    {{ taskDetail.executor.name }}
                  </NSpace>
                  <span v-else>-</span>
                </span>
              </div>
              <div class="info-item">
                <span class="info-label">开始时间</span>
                <span class="info-value">{{ taskDetail?.startDate || '-' }}</span>
              </div>
              <div class="info-item">
                <span class="info-label">截止时间</span>
                <span class="info-value" :class="{ 'is-overdue': taskDetail?.status === 4 }">
                  {{ taskDetail?.deadline || '-' }}
                </span>
              </div>
              <div class="info-item">
                <span class="info-label">优先级</span>
                <span class="info-value">P{{ taskDetail?.priority || 3 }}</span>
              </div>
              <div class="info-item">
                <span class="info-label">紧急程度</span>
                <span class="info-value">
                  {{ { normal: '普通', urgent: '紧急', critical: '非常紧急' }[taskDetail?.emergenry || 'normal'] }}
                </span>
              </div>
            </div>
          </div>

          <div class="info-section">
            <div class="section-title">附件</div>
            <div v-if="!taskDetail?.dataFileList?.length" class="empty-text">暂无附件</div>
            <div v-else class="file-list">
              <a
                v-for="file in taskDetail.dataFileList"
                :key="file.id"
                :href="file.filePath"
                target="_blank"
                class="file-item"
              >
                {{ file.fileName }}
              </a>
            </div>
          </div>
        </div>

        <!-- 评论 -->
        <TaskComment v-if="taskId" :task-id="taskId" @refresh="loadDetail" />
      </NScrollbar>
    </NSpin>

    <template #footer>
      <NSpace justify="space-between">
        <NSpace>
          <NButton
            v-if="taskDetail?.status === 1"
            type="success"
            size="small"
            @click="handleFinish"
          >
            <template #icon><Icon icon="ion:-checkmark-done-outline" aria-hidden="true" /></template>
            完成
          </NButton>
          <NButton
            v-if="taskDetail?.status === 1"
            type="warning"
            size="small"
            @click="handlePause"
          >
            暂停
          </NButton>
          <NButton
            v-if="taskDetail?.status === 9"
            type="info"
            size="small"
            @click="handleResume"
          >
            启用
          </NButton>
        </NSpace>
        <NSpace>
          <NButton size="small" @click="emit('update:show', false)">关闭</NButton>
          <NButton type="primary" size="small" @click="handleOpenDetail">
            查看详情
          </NButton>
        </NSpace>
      </NSpace>
    </template>
  </NModal>
</template>

<style scoped>
.task-header {
  margin-bottom: 16px;
}

.task-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
}

.task-comment {
  margin-bottom: 24px;
  padding: 16px;
  background: var(--hover-bg-color);
  border-radius: 8px;
  line-height: 1.8;
  color: #333;
  word-break: break-all;
}

.task-info {
  margin-bottom: 24px;
}

.info-section {
  margin-bottom: 20px;
}

.section-title {
  font-size: 14px;
  font-weight: 600;
  color: #333;
  margin-bottom: 12px;
  padding-bottom: 8px;
  border-bottom: 1px solid #f0f0f0;
}

.empty-text {
  color: #999;
  font-size: 13px;
  padding: 8px 0;
}

.user-list {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
}

.user-item {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 12px;
  background: var(--hover-bg-color);
  border-radius: 6px;
}

.user-info {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.user-name {
  font-size: 13px;
  font-weight: 500;
  color: #333;
}

.user-status {
  font-size: 12px;
}

.info-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 12px;
}

.info-item {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.info-label {
  font-size: 12px;
  color: #999;
}

.info-value {
  font-size: 13px;
  color: #333;
}

.info-value.is-overdue {
  color: #f5212d;
}

.file-list {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.file-item {
  padding: 6px 12px;
  background: var(--hover-bg-color);
  border-radius: 4px;
  color: #1890ff;
  font-size: 13px;
  text-decoration: none;
  transition: background 0.2s;
}

.file-item:hover {
  background: #e6f7ff;
}
</style>
