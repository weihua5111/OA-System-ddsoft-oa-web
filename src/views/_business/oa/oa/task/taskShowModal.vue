<script setup lang="ts">
/**
 * 任务展示弹窗组件
 * @author chenweihua
 * @description 快速查看任务详情的弹窗组件
 */
import { computed, onMounted, ref, watch } from 'vue';
import {
  NAvatar,
  NButton,
  NCard,
  NDivider,
  NEmpty,
  NIcon,
  NModal,
  NScrollbar,
  NSpace,
  NSpin,
  NTag,
  NTooltip,
  useMessage
} from 'naive-ui';
import { EyeOutline } from '@vicons/ionicons5';
import { sanitizeRichTextHtml } from '@/utils/sanitizeHtml';
import { $t } from '@/locales';
import TaskCheckList from './components/TaskCheckList.vue';
import TaskComment from './components/TaskComment.vue';
import TaskReport from './components/TaskReport.vue';
import {
  TASK_STATUS_MAP,
  type Task,
  type TaskWorker,
  fetchTaskCancelFav,
  fetchTaskCancelSubscribe,
  fetchTaskDetail,
  fetchTaskFav,
  fetchTaskFinish,
  fetchTaskPause,
  fetchTaskResume,
  fetchTaskSubscribe
} from './api';

/** 快速查看弹窗额外读取的订阅标记（服务层 Task 类型未声明） */
type TaskShowRow = Task & {
  subscribed?: boolean;
};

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

// 模板静态属性里直接写含 “//” 的 URL 会触发当前 Volar 虚拟代码生成缺陷，
// 导致同一 v-for 内后续节点丢失作用域（TS2304）；改为脚本常量绑定，渲染值不变。
const DEFAULT_AVATAR_FALLBACK = 'https://07akioni.oss-cn-beijing.aliyuncs.com/07akioni.jpeg';

// 状态
const loading = ref(false);
const taskDetail = ref<TaskShowRow | null>(null);

// 计算属性
const statusInfo = computed(() => {
  if (!taskDetail.value) return null;
  return TASK_STATUS_MAP.value[taskDetail.value.status as keyof typeof TASK_STATUS_MAP.value];
});

const handleUserList = computed(() => taskDetail.value?.oaTaskTeamWorkerList?.filter(w => w.type === 1) || []);

const copyUserList = computed(() => taskDetail.value?.oaTaskTeamWorkerList?.filter(w => w.type === 2) || []);

// 加载详情
async function loadDetail() {
  if (!props.taskId) return;

  loading.value = true;
  try {
    const { data, error } = await fetchTaskDetail(props.taskId);
    if (error || !data) {
      message.error($t('oa.task.loadDetailFailed'));
      return;
    }
    taskDetail.value = data as TaskShowRow;
  } catch (error) {
    message.error($t('oa.task.loadDetailFailed'));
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
    message.success($t('oa.task.status.completed'));
    emit('refresh');
    loadDetail();
  } catch (error) {
    message.error($t('common.operationFailed'));
  }
}

// 暂停任务
async function handlePause() {
  if (!taskDetail.value) return;

  try {
    await fetchTaskPause(taskDetail.value.id);
    message.success($t('oa.task.status.paused'));
    emit('refresh');
    loadDetail();
  } catch (error) {
    message.error($t('common.operationFailed'));
  }
}

// 启用任务
async function handleResume() {
  if (!taskDetail.value) return;

  try {
    await fetchTaskResume(taskDetail.value.id);
    message.success($t('oa.task.enabled'));
    emit('refresh');
    loadDetail();
  } catch (error) {
    message.error($t('common.operationFailed'));
  }
}

// 收藏
async function handleToggleFav() {
  if (!taskDetail.value) return;

  try {
    if (taskDetail.value.favorites) {
      await fetchTaskCancelFav(taskDetail.value.id);
      message.success($t('oa.task.favoriteRemoved'));
    } else {
      await fetchTaskFav(taskDetail.value.id);
      message.success($t('oa.task.favoriteAdded'));
    }
    loadDetail();
    emit('refresh');
  } catch (error) {
    message.error($t('common.operationFailed'));
  }
}

// 订阅
async function handleToggleSubscribe() {
  if (!taskDetail.value) return;

  try {
    if (taskDetail.value.subscribed) {
      await fetchTaskCancelSubscribe(taskDetail.value.id);
      message.success($t('oa.task.subscribeRemoved'));
    } else {
      await fetchTaskSubscribe(taskDetail.value.id);
      message.success($t('oa.task.subscribeAdded'));
    }
    loadDetail();
    emit('refresh');
  } catch (error) {
    message.error($t('common.operationFailed'));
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
    '0': { type: 'default', text: $t('oa.task.status.notStarted') },
    '1': { type: 'info', text: $t('oa.task.status.inProgress') },
    '2': { type: 'error', text: $t('oa.task.status.overtime') },
    '3': { type: 'success', text: $t('oa.task.status.completed') },
    '4': { type: 'warning', text: $t('oa.task.status.overtimeCompleted') },
    '9': { type: 'warning', text: $t('oa.task.status.paused') }
  };
  return statusMap[status] || { type: 'default', text: status };
}

// 监听 props
watch(
  () => props.show,
  val => {
    if (val) {
      loadDetail();
    }
  }
);

watch(
  () => props.taskId,
  () => {
    if (props.show) {
      loadDetail();
    }
  }
);
</script>

<template>
  <NModal
    :show="show"
    preset="card"
    :title="taskDetail?.title || $t('oa.task.detailTitle')"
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
            <NTag v-if="taskDetail.taskNo" size="small">{{ $t('oa.task.serialNo') }}: {{ taskDetail.taskNo }}</NTag>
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
              {{ taskDetail.favorites ? $t('oa.task.favoriteRemove') : $t('oa.task.favoriteAdd') }}
            </NTooltip>
            <NTooltip>
              <template #trigger>
                <NButton quaternary circle size="small" @click="handleToggleSubscribe">
                  <template #icon>
                    <NIcon aria-hidden="true"><EyeOutline /></NIcon>
                  </template>
                </NButton>
              </template>
              {{ $t('oa.task.subscribeTask') }}
            </NTooltip>
          </div>
        </div>

        <!-- 任务描述 -->
        <div v-if="taskDetail?.comment" class="task-comment" v-html="sanitizeRichTextHtml(taskDetail.comment)" />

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
            <div class="section-title">{{ $t('oa.task.tab.handlers') }}</div>
            <div v-if="handleUserList.length === 0" class="empty-text">{{ $t('oa.task.emptyHandlers') }}</div>
            <div v-else class="user-list">
              <div v-for="worker in handleUserList" :key="worker.id" class="user-item">
                <NAvatar
                  :src="worker.teamWorker.photo"
                  :size="36"
                  round
                  :fallback-src="DEFAULT_AVATAR_FALLBACK"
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
            <div class="section-title">{{ $t('oa.task.tab.copyUsers') }}</div>
            <div v-if="copyUserList.length === 0" class="empty-text">{{ $t('oa.task.emptyCopyUsers') }}</div>
            <div v-else class="user-list">
              <div v-for="worker in copyUserList" :key="worker.id" class="user-item">
                <NAvatar
                  :src="worker.teamWorker.photo"
                  :size="36"
                  round
                  :fallback-src="DEFAULT_AVATAR_FALLBACK"
                />
                <div class="user-info">
                  <div class="user-name">{{ worker.teamWorker.name }}</div>
                </div>
              </div>
            </div>
          </div>

          <div class="info-section">
            <div class="section-title">{{ $t('oa.task.overview') }}</div>
            <div class="info-grid">
              <div class="info-item">
                <span class="info-label">{{ $t('oa.task.belongingProject') }}</span>
                <span class="info-value">{{ taskDetail?.project?.name || taskDetail?.oaProject?.name || '-' }}</span>
              </div>
              <div class="info-item">
                <span class="info-label">{{ $t('oa.task.leader') }}</span>
                <span class="info-value">
                  <NSpace v-if="taskDetail?.executor" align="center" :size="6">
                    <NAvatar :src="taskDetail.executor.photo" :size="20" round />
                    {{ taskDetail.executor.name }}
                  </NSpace>
                  <span v-else>-</span>
                </span>
              </div>
              <div class="info-item">
                <span class="info-label">{{ $t('oa.task.startTime') }}</span>
                <span class="info-value">{{ taskDetail?.startDate || '-' }}</span>
              </div>
              <div class="info-item">
                <span class="info-label">{{ $t('oa.task.deadline') }}</span>
                <span class="info-value" :class="{ 'is-overdue': taskDetail?.status === 4 }">
                  {{ taskDetail?.deadline || '-' }}
                </span>
              </div>
              <div class="info-item">
                <span class="info-label">{{ $t('oa.task.priority.label') }}</span>
                <span class="info-value">P{{ taskDetail?.priority || 3 }}</span>
              </div>
              <div class="info-item">
                <span class="info-label">{{ $t('oa.task.emergency.label') }}</span>
                <span class="info-value">
                  {{
                    {
                      normal: $t('oa.task.level.normal'),
                      urgent: $t('oa.task.level.urgent'),
                      critical: $t('oa.task.level.critical')
                    }[taskDetail?.emergenry || 'normal']
                  }}
                </span>
              </div>
            </div>
          </div>

          <div class="info-section">
            <div class="section-title">{{ $t('oa.task.tab.attachments') }}</div>
            <div v-if="!taskDetail?.dataFileList?.length" class="empty-text">{{ $t('oa.task.emptyAttachments') }}</div>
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
          <NButton v-if="taskDetail?.status === 1" type="success" size="small" @click="handleFinish">
            <template #icon><Icon icon="ion:-checkmark-done-outline" aria-hidden="true" /></template>
            {{ $t('oa.task.action.finish') }}
          </NButton>
          <NButton v-if="taskDetail?.status === 1" type="warning" size="small" @click="handlePause">
            {{ $t('oa.task.action.pause') }}
          </NButton>
          <NButton v-if="taskDetail?.status === 9" type="info" size="small" @click="handleResume">
            {{ $t('oa.task.action.resume') }}
          </NButton>
        </NSpace>
        <NSpace>
          <NButton size="small" @click="emit('update:show', false)">{{ $t('common.close') }}</NButton>
          <NButton type="primary" size="small" @click="handleOpenDetail">{{ $t('oa.task.viewDetail') }}</NButton>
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
  color: var(--text-1);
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
  color: var(--text-1);
  margin-bottom: 12px;
  padding-bottom: 8px;
  border-bottom: 1px solid var(--line-color);
}

.empty-text {
  color: var(--text-3);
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
  color: var(--text-1);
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
  color: var(--text-3);
}

.info-value {
  font-size: 13px;
  color: var(--text-1);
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
  color: rgb(var(--primary-color));
  font-size: 13px;
  text-decoration: none;
  transition: background 0.2s;
}

.file-item:hover {
  background: rgb(var(--primary-color) / 0.06);
}
</style>
