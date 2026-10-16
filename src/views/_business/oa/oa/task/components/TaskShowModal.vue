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
import {
  TASK_EMERGENCY_MAP,
  TASK_PRIORITY_MAP,
  TASK_STATUS_MAP,
  type Task,
  type TaskStatus,
  fetchTaskDelete,
  fetchTaskDetail
} from '../api';
import ImagePreview from './ImagePreview.vue';

import { sanitizeRichTextHtml } from '@/utils/sanitizeHtml';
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
const taskDetail = ref<Task | null>(null);
const showImagePreview = ref(false);
const previewImages = ref<string[]>([]);
const previewIndex = ref(0);

// 计算状态样式
const statusInfo = computed(() => {
  if (!taskDetail.value) return null;
  return TASK_STATUS_MAP[taskDetail.value.status as TaskStatus];
});

const priorityInfo = computed(() => {
  if (!taskDetail.value) return null;
  return TASK_PRIORITY_MAP[taskDetail.value.priority as keyof typeof TASK_PRIORITY_MAP];
});

const emergencyInfo = computed(() => {
  if (!taskDetail.value) return null;
  return TASK_EMERGENCY_MAP[taskDetail.value.emergencyLevel as keyof typeof TASK_EMERGENCY_MAP];
});

// 加载详情
async function loadDetail() {
  if (!props.taskId) return;

  loading.value = true;
  try {
    taskDetail.value = await fetchTaskDetail(props.taskId);
  } catch (error) {
    message.error('加载任务详情失败');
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
    message.success('删除成功');
    emit('delete', taskDetail.value.id);
    handleClose();
  } catch (error) {
    message.error('删除失败');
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
    title="任务详情"
    :style="{ width: '700px' }"
    :bordered="false"
    @update:show="emit('update:show', $event)"
  >
    <NSpin :show="loading">
      <NEmpty v-if="!taskDetail" description="暂无数据" />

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
            <NTag v-if="emergencyInfo" :type="emergencyInfo.type" size="small">
              {{ emergencyInfo.label }}
            </NTag>
          </NSpace>
        </div>

        <NDivider />

        <!-- 任务基本信息 -->
        <div class="task-info-grid">
          <div v-if="taskDetail.projectName" class="info-item">
            <span class="info-label">所属项目</span>
            <span class="info-value">{{ taskDetail.projectName }}</span>
          </div>
          <div v-if="taskDetail.stageName" class="info-item">
            <span class="info-label">任务阶段</span>
            <span class="info-value">{{ taskDetail.stageName }}</span>
          </div>
          <div v-if="taskDetail.creatorName" class="info-item">
            <span class="info-label">创建人</span>
            <span class="info-value">{{ taskDetail.creatorName }}</span>
          </div>
          <div v-if="taskDetail.createDate" class="info-item">
            <span class="info-label">创建时间</span>
            <span class="info-value">{{ taskDetail.createDate }}</span>
          </div>
          <div v-if="taskDetail.planStartTime" class="info-item">
            <span class="info-label">计划开始</span>
            <span class="info-value">{{ taskDetail.planStartTime }}</span>
          </div>
          <div v-if="taskDetail.planEndTime" class="info-item">
            <span class="info-label">计划结束</span>
            <span class="info-value">{{ taskDetail.planEndTime }}</span>
          </div>
          <div v-if="taskDetail.workHour" class="info-item">
            <span class="info-label">预计工时</span>
            <span class="info-value">{{ taskDetail.workHour }} 小时</span>
          </div>
          <div v-if="taskDetail.workHourCost" class="info-item">
            <span class="info-label">已用工时</span>
            <span class="info-value">{{ taskDetail.workHourCost }} 小时</span>
          </div>
        </div>

        <!-- 办理人员 -->
        <div v-if="taskDetail.oaTaskTeamWorkerList?.length" class="task-section">
          <h4 class="section-title">办理人员</h4>
          <div class="member-list">
            <div
              v-for="worker in taskDetail.oaTaskTeamWorkerList.filter(w => w.type === 1)"
              :key="worker.id"
              class="member-item"
            >
              <NAvatar :src="worker.user?.photo" :size="32" round />
              <span class="member-name">{{ worker.user?.name }}</span>
              <NTag v-if="worker.isLeader" type="warning" size="small">负责人</NTag>
            </div>
          </div>
        </div>

        <!-- 任务描述 -->
        <div v-if="taskDetail.comment" class="task-section">
          <h4 class="section-title">任务描述</h4>
          <div class="task-comment" v-html="sanitizeRichTextHtml(taskDetail.comment)"></div>
        </div>

        <!-- 附件 -->
        <div v-if="taskDetail.dataFileList?.length" class="task-section">
          <h4 class="section-title">附件</h4>
          <div class="file-list">
            <div
              v-for="file in taskDetail.dataFileList"
              :key="file.id"
              class="file-item"
              role="button"
              tabindex="0"
              @click="handlePreviewImage([file.filePath])"
              @keydown.enter.prevent="$event.currentTarget?.click()"
              @keydown.space.prevent="$event.currentTarget?.click()"
            >
              <NTag size="small">{{ file.fileName }}</NTag>
            </div>
          </div>
        </div>
      </div>
    </NSpin>

    <template #footer>
      <NSpace justify="end">
        <NButton @click="handleClose">关闭</NButton>
        <NButton @click="handleEdit">
          <template #icon>
            <NIcon aria-hidden="true"><CreateOutline /></NIcon>
          </template>
          编辑
        </NButton>
        <NButton type="error" @click="handleDelete">
          <template #icon>
            <NIcon aria-hidden="true"><TrashOutline /></NIcon>
          </template>
          删除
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
  color: #333;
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
  color: #999;
}

.info-value {
  font-size: 14px;
  color: #333;
}

.task-section {
  margin-top: 16px;
}

.section-title {
  font-size: 14px;
  font-weight: 500;
  color: #333;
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
  color: #333;
}

.task-comment {
  color: #333;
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
