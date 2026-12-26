<script setup lang="ts">
/**
 * 任务展示弹窗组件
 * @author chenweihua
 * @description 任务快速预览弹窗，展示任务概要信息
 */
import { computed, ref, watch } from 'vue';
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
  useMessage
} from 'naive-ui';
import { CreateOutline, TrashOutline } from '@vicons/ionicons5';
import { sanitizeRichTextHtml } from '@/utils/sanitizeHtml';
import { $t } from '@/locales';
import {
  TASK_EMERGENCY_MAP,
  TASK_PRIORITY_MAP,
  TASK_STATUS_MAP,
  type Task,
  fetchTaskDelete,
  fetchTaskDetail
} from '../api';
import ImagePreview from './ImagePreview.vue';

/** 快速预览弹窗实际消费的后端扁平字段（服务层 Task 类型偏薄，待主控协调补全） */
type TaskShowRow = Task & {
  emergencyLevel?: number | string;
  projectName?: string;
  stageName?: string;
  creatorName?: string;
  planStartTime?: string;
  planEndTime?: string;
};

const props = defineProps<{
  show: boolean;
  taskId: string | null;
}>();

const emit = defineEmits<{
  (e: 'update:show', value: boolean): void;
  (e: 'edit', task: Task): void;
  (e: 'delete', taskId: string): void;
  (e: 'refresh'): void;
}>();

const message = useMessage();

// 状态
const loading = ref(false);
const taskDetail = ref<TaskShowRow | null>(null);
const showImagePreview = ref(false);
const previewImages = ref<string[]>([]);
const previewIndex = ref(0);

// 办理人员（TaskWorker 结构：teamWorker 为人员信息）
const handleUserList = computed(
  () => taskDetail.value?.oaTaskTeamWorkerList?.filter(w => w.type === 1) || []
);

// 计算状态样式
const statusInfo = computed(() => {
  if (!taskDetail.value) return null;
  return TASK_STATUS_MAP.value[taskDetail.value.status as keyof typeof TASK_STATUS_MAP.value];
});

const priorityInfo = computed(() => {
  if (!taskDetail.value) return null;
  return TASK_PRIORITY_MAP[taskDetail.value.priority as keyof typeof TASK_PRIORITY_MAP];
});

const emergencyInfo = computed(() => {
  if (!taskDetail.value) return null;
  const level = taskDetail.value.emergencyLevel ?? taskDetail.value.emergenry;
  if (!level) return null;
  return TASK_EMERGENCY_MAP.value[level as keyof typeof TASK_EMERGENCY_MAP.value];
});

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
  } finally {
    loading.value = false;
  }
}

// 编辑
function handleEdit() {
  if (!taskDetail.value) return;
  emit('edit', taskDetail.value);
  handleClose();
}

// 删除
async function handleDelete() {
  if (!taskDetail.value?.id) return;

  try {
    await fetchTaskDelete(taskDetail.value.id);
    message.success($t('common.deleteSuccess'));
    emit('delete', taskDetail.value.id);
    handleClose();
  } catch (error) {
    message.error($t('common.deleteFailed'));
  }
}

// 预览图片
function handlePreviewImage(images: string[], index: number = 0) {
  previewImages.value = images;
  previewIndex.value = index;
  showImagePreview.value = true;
}

// 关闭
function handleClose() {
  emit('update:show', false);
}

// 监听弹窗显示
watch(
  () => props.show,
  val => {
    if (val) {
      loadDetail();
    }
  }
);

// 监听任务ID变化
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
    :title="$t('oa.task.detailTitle')"
    :style="{ width: '700px' }"
    :bordered="false"
    @update:show="emit('update:show', $event)"
  >
    <NSpin :show="loading">
      <NEmpty v-if="!taskDetail" :description="$t('common.noData')" />

      <div v-else class="task-show-content">
        <!-- 任务标题和标签 -->
        <div class="task-title-section">
          <h2 class="task-title">
            <span
              v-if="taskDetail.titleColor"
              class="title-color"
              :style="{ backgroundColor: taskDetail.titleColor }"
            ></span>
            {{ taskDetail.title }}
          </h2>
          <NSpace>
            <NTag v-if="statusInfo" :type="statusInfo.type" size="small">
              {{ statusInfo.label }}
            </NTag>
            <NTag v-if="priorityInfo" :type="priorityInfo.type" size="small">
              {{ priorityInfo.label }}
            </NTag>
            <NTag
              v-if="emergencyInfo"
              :color="{ color: emergencyInfo.color, textColor: '#fff', borderColor: emergencyInfo.color }"
              size="small"
            >
              {{ emergencyInfo.label }}
            </NTag>
          </NSpace>
        </div>

        <NDivider />

        <!-- 任务基本信息 -->
        <div class="task-info-grid">
          <div v-if="taskDetail.projectName" class="info-item">
            <span class="info-label">{{ $t('oa.task.belongingProject') }}</span>
            <span class="info-value">{{ taskDetail.projectName }}</span>
          </div>
          <div v-if="taskDetail.stageName" class="info-item">
            <span class="info-label">{{ $t('oa.task.taskStage') }}</span>
            <span class="info-value">{{ taskDetail.stageName }}</span>
          </div>
          <div v-if="taskDetail.creatorName" class="info-item">
            <span class="info-label">{{ $t('oa.task.creator') }}</span>
            <span class="info-value">{{ taskDetail.creatorName }}</span>
          </div>
          <div v-if="taskDetail.createDate" class="info-item">
            <span class="info-label">{{ $t('oa.task.createTime') }}</span>
            <span class="info-value">{{ taskDetail.createDate }}</span>
          </div>
          <div v-if="taskDetail.planStartTime" class="info-item">
            <span class="info-label">{{ $t('oa.task.planStart') }}</span>
            <span class="info-value">{{ taskDetail.planStartTime }}</span>
          </div>
          <div v-if="taskDetail.planEndTime" class="info-item">
            <span class="info-label">{{ $t('oa.task.planEnd') }}</span>
            <span class="info-value">{{ taskDetail.planEndTime }}</span>
          </div>
          <div v-if="taskDetail.workHour" class="info-item">
            <span class="info-label">{{ $t('oa.task.estimatedWorkHours') }}</span>
            <span class="info-value">{{ taskDetail.workHour }} {{ $t('oa.task.hours') }}</span>
          </div>
          <div v-if="taskDetail.workHourCost" class="info-item">
            <span class="info-label">{{ $t('oa.task.usedWorkHours') }}</span>
            <span class="info-value">{{ taskDetail.workHourCost }} {{ $t('oa.task.hours') }}</span>
          </div>
        </div>

        <!-- 办理人员 -->
        <div v-if="handleUserList.length" class="task-section">
          <h4 class="section-title">{{ $t('oa.task.tab.handlers') }}</h4>
          <div class="member-list">
            <div v-for="worker in handleUserList" :key="worker.id" class="member-item">
              <NAvatar :src="worker.teamWorker.photo" :size="32" round />
              <span class="member-name">{{ worker.teamWorker.name }}</span>
              <NTag v-if="worker.isLeader" type="warning" size="small">{{ $t('oa.task.leader') }}</NTag>
            </div>
          </div>
        </div>

        <!-- 任务描述 -->
        <div v-if="taskDetail.comment" class="task-section">
          <h4 class="section-title">{{ $t('oa.task.description') }}</h4>
          <div class="task-comment" v-html="sanitizeRichTextHtml(taskDetail.comment)"></div>
        </div>

        <!-- 附件 -->
        <div v-if="taskDetail.dataFileList?.length" class="task-section">
          <h4 class="section-title">{{ $t('oa.task.tab.attachments') }}</h4>
          <div class="file-list">
            <div
              v-for="file in taskDetail.dataFileList"
              :key="file.id"
              class="file-item"
              role="button"
              tabindex="0"
              @click="handlePreviewImage([file.filePath])"
              @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
              @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
            >
              <NTag size="small">{{ file.fileName }}</NTag>
            </div>
          </div>
        </div>
      </div>
    </NSpin>

    <template #footer>
      <NSpace justify="end">
        <NButton @click="handleClose">{{ $t('common.close') }}</NButton>
        <NButton @click="handleEdit">
          <template #icon>
            <NIcon aria-hidden="true"><CreateOutline /></NIcon>
          </template>
          {{ $t('common.edit') }}
        </NButton>
        <NButton type="error" @click="handleDelete">
          <template #icon>
            <NIcon aria-hidden="true"><TrashOutline /></NIcon>
          </template>
          {{ $t('common.delete') }}
        </NButton>
      </NSpace>
    </template>
  </NModal>

  <!-- 图片预览 -->
  <ImagePreview v-model:show="showImagePreview" :images="previewImages" :index="previewIndex" />
</template>

<style scoped>
.task-show-content {
  padding: 8px 0;
}

.task-title-section {
  margin-bottom: 16px;
}

.task-title {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 18px;
  font-weight: 600;
  color: var(--text-1);
  margin: 0 0 12px 0;
}

.title-color {
  width: 4px;
  height: 20px;
  border-radius: 2px;
}

.task-info-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 16px;
  margin-bottom: 16px;
}

.info-item {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.info-label {
  font-size: 13px;
  color: var(--text-3);
}

.info-value {
  font-size: 14px;
  color: var(--text-1);
}

.task-section {
  margin-top: 16px;
}

.section-title {
  font-size: 14px;
  font-weight: 500;
  color: var(--text-1);
  margin: 0 0 12px 0;
}

.member-list {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
}

.member-item {
  display: flex;
  align-items: center;
  gap: 8px;
}

.member-name {
  font-size: 14px;
  color: var(--text-1);
}

.task-comment {
  color: var(--text-1);
  line-height: 1.8;
  word-break: break-all;
}

.file-list {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.file-item {
  cursor: pointer;
}

.file-item:hover {
  opacity: 0.8;
}
</style>
