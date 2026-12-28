<script setup lang="ts">
/**
 * 任务详情弹窗组件
 * @author chenweihua
 * @description 任务详情页面，包含基本信息、评论、汇报、操作按钮等
 */
import { computed, onMounted, reactive, ref, watch } from 'vue';
import {
  NAvatar,
  NButton,
  NCard,
  NDatePicker,
  NDivider,
  NEmpty,
  NForm,
  NFormItem,
  NIcon,
  NInput,
  NModal,
  NScrollbar,
  NSpace,
  NSpin,
  NTabPane,
  NTabs,
  NTag,
  NTooltip,
  useDialog,
  useMessage
} from 'naive-ui';
import { PauseOutline, PersonOutline, PlayOutline, TrashOutline } from '@vicons/ionicons5';
import { sanitizeRichTextHtml } from '@/utils/sanitizeHtml';
import { $t } from '@/locales';
import {
  type CompletionHistory,
  EMERGENCY_LEVEL_MAP,
  TASK_PRIORITY_MAP,
  TASK_STATUS_MAP,
  type Task,
  type TaskMember,
  type TaskWorker,
  fetchTaskAssign,
  fetchTaskDelete,
  fetchTaskDetail,
  fetchTaskFinish,
  fetchTaskFinishApply,
  fetchTaskPause,
  fetchTaskResume,
  fetchTaskUrge
} from './api';
import TaskComment from './components/TaskComment.vue';
import TaskReport from './components/TaskReport.vue';
import TaskCheckList from './components/TaskCheckList.vue';
import TaskHistory from './components/TaskHistory.vue';

/** 后端 teamWorker 可能附带部门名（服务层 TaskMember 未声明），页面边界补充 */
type DetailTaskWorker = Omit<TaskWorker, 'teamWorker'> & {
  teamWorker: TaskMember & { deptName?: string };
};

/** 详情弹窗实际消费的后端扁平字段（服务层 Task 类型偏薄，待主控协调补全） */
type TaskDetailRow = Task & {
  emergencyLevel?: number | string;
  projectName?: string;
  stageName?: string;
  creatorName?: string;
  planStartTime?: string;
  planEndTime?: string;
  realStartTime?: string;
  realEndTime?: string;
  oaTaskFinishRecordList?: CompletionHistory[];
  oaTaskTeamWorkerList?: DetailTaskWorker[];
};

const props = defineProps<{
  show: boolean;
  taskId: string | null;
}>();

const emit = defineEmits<{
  (e: 'update:show', value: boolean): void;
  (e: 'refresh'): void;
}>();

const message = useMessage();
const dialog = useDialog();

// 状态管理
const loading = ref(false);
const taskDetail = ref<TaskDetailRow | null>(null);

// 各种操作弹窗
const showAssignModal = ref(false);
const showUrgeModal = ref(false);
const showFinishApplyModal = ref(false);

// 模板静态属性里直接写含 “//” 的 URL 会触发当前 Volar 虚拟代码生成缺陷，
// 导致同一 v-for 内后续节点丢失作用域（TS2304）并连锁误报 .value；改为脚本常量绑定，渲染值不变。
const DEFAULT_AVATAR_FALLBACK = 'https://07akioni.oss-cn-beijing.aliyuncs.com/07akioni.jpeg';

// 指派表单
const assignForm = reactive({
  memo: '',
  participantList: [] as TaskMember[],
  copyUserList: [] as TaskMember[]
});

// 催办表单
const urgeForm = reactive({
  content: $t('oa.task.urge.defaultContent'),
  selectedUsers: [] as string[]
});

// 催办内容默认值（语言切换时同步，用户已修改则保留）
const urgeDefaultContent = computed(() => $t('oa.task.urge.defaultContent'));
watch(urgeDefaultContent, (val, oldVal) => {
  if (!urgeForm.content || urgeForm.content === oldVal) {
    urgeForm.content = val;
  }
});

// 完工申请表单
const finishApplyForm = reactive({
  content: '',
  isFinish: '1' as '0' | '1',
  dataFileList: [] as any[]
});

// 计算属性
const handleUserList = computed<DetailTaskWorker[]>(() => taskDetail.value?.oaTaskTeamWorkerList?.filter(w => w.type === 1) || []);

const copyUserList = computed<DetailTaskWorker[]>(() => taskDetail.value?.oaTaskTeamWorkerList?.filter(w => w.type === 2) || []);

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
  return EMERGENCY_LEVEL_MAP.value[level as keyof typeof EMERGENCY_LEVEL_MAP.value];
});

/** 紧急程度标签颜色（EmergencyLevelConfig 仅含 color，NTag color 需 TagColor 对象） */
function getEmergencyTagColor(level?: string | number) {
  const colorMap: Record<string, string> = {
    normal: '#1890ff',
    urgent: '#ff7a45',
    critical: '#f5212d',
    '1': '#1890ff',
    '2': '#ff7a45',
    '3': '#f5212d'
  };
  const color = colorMap[String(level ?? 'normal')] || '#1890ff';
  return { color, textColor: '#fff', borderColor: color };
}

// 操作权限
const canOperate = computed(() => {
  if (!taskDetail.value) return false;
  const status = taskDetail.value.status;
  return [0, 1].includes(status);
});

const canFinish = computed(() => {
  if (!taskDetail.value) return false;
  return taskDetail.value.status === 1;
});

const canPause = computed(() => {
  if (!taskDetail.value) return false;
  return taskDetail.value.status === 1;
});

const canResume = computed(() => {
  if (!taskDetail.value) return false;
  return taskDetail.value.status === 2;
});

const canFinishApply = computed(() => {
  if (!taskDetail.value) return false;
  return [0, 1].includes(taskDetail.value.status);
});

const canAssign = computed(() => {
  if (!taskDetail.value) return false;
  return [0, 1, 2].includes(taskDetail.value.status);
});

const canUrge = computed(() => {
  if (!taskDetail.value) return false;
  return [1, 3].includes(taskDetail.value.status);
});

// 加载任务详情
async function loadDetail() {
  if (!props.taskId) return;

  loading.value = true;
  try {
    const { data, error } = await fetchTaskDetail(props.taskId);
    if (error || !data) {
      message.error($t('oa.task.loadDetailFailed'));
      return;
    }
    taskDetail.value = data as TaskDetailRow;
  } catch (error) {
    message.error($t('oa.task.loadDetailFailed'));
  } finally {
    loading.value = false;
  }
}

// 完成任务
async function handleFinish() {
  if (!taskDetail.value?.id) return;

  dialog.warning({
    title: $t('oa.task.confirmFinishTitle'),
    content: $t('oa.task.modal.confirmFinishContent'),
    positiveText: $t('common.confirm'),
    negativeText: $t('common.cancel'),
    onPositiveClick: async () => {
      try {
        await fetchTaskFinish(taskDetail.value!.id!);
        message.success($t('oa.task.status.completed'));
        loadDetail();
        emit('refresh');
      } catch (error) {
        message.error($t('common.operationFailed'));
      }
    }
  });
}

// 暂停任务
async function handlePause() {
  if (!taskDetail.value?.id) return;

  dialog.warning({
    title: $t('oa.task.modal.confirmPauseTitle'),
    content: $t('oa.task.modal.confirmPauseContent'),
    positiveText: $t('common.confirm'),
    negativeText: $t('common.cancel'),
    onPositiveClick: async () => {
      try {
        await fetchTaskPause(taskDetail.value!.id!);
        message.success($t('oa.task.status.paused'));
        loadDetail();
        emit('refresh');
      } catch (error) {
        message.error($t('common.operationFailed'));
      }
    }
  });
}

// 恢复任务
async function handleResume() {
  if (!taskDetail.value?.id) return;

  dialog.warning({
    title: $t('oa.task.modal.confirmResumeTitle'),
    content: $t('oa.task.modal.confirmResumeContent'),
    positiveText: $t('common.confirm'),
    negativeText: $t('common.cancel'),
    onPositiveClick: async () => {
      try {
        await fetchTaskResume(taskDetail.value!.id!);
        message.success($t('oa.task.resumed'));
        loadDetail();
        emit('refresh');
      } catch (error) {
        message.error($t('common.operationFailed'));
      }
    }
  });
}

// 完工申请
async function handleFinishApply() {
  if (!taskDetail.value?.id) return;

  if (finishApplyForm.content.trim()) {
    dialog.warning({
      title: $t('oa.task.modal.confirmFinishApplyTitle'),
      content: $t('oa.task.modal.confirmFinishApplyContent'),
      positiveText: $t('common.confirm'),
      negativeText: $t('common.cancel'),
      onPositiveClick: async () => {
        try {
          await fetchTaskFinishApply({
            orderId: taskDetail.value!.id!,
            content: finishApplyForm.content,
            isFinish: finishApplyForm.isFinish,
            dataFileList: finishApplyForm.dataFileList
          });
          message.success($t('oa.task.finishApply.submitted'));
          showFinishApplyModal.value = false;
          loadDetail();
          emit('refresh');
        } catch (error) {
          message.error($t('common.operationFailed'));
        }
      }
    });
  }
}

// 催办
async function handleUrge() {
  if (!taskDetail.value?.id) return;

  try {
    await fetchTaskUrge({
      orderId: taskDetail.value.id,
      content: urgeForm.content,
      userIds: urgeForm.selectedUsers
    });
    message.success($t('oa.task.urge.success'));
    showUrgeModal.value = false;
  } catch (error) {
    message.error($t('oa.task.urge.failed'));
  }
}

// 指派
async function handleAssign() {
  if (!taskDetail.value?.id) return;

  try {
    // TaskAssignDTO 契约为 oaTaskTeamWorkerList（type: 1 参与人 / 2 抄送人）
    const oaTaskTeamWorkerList = [
      ...assignForm.participantList.map(u => ({ type: 1, teamWorker: { id: u.id } })),
      ...assignForm.copyUserList.map(u => ({ type: 2, teamWorker: { id: u.id } }))
    ];
    await fetchTaskAssign({
      orderId: taskDetail.value.id,
      memo: assignForm.memo,
      oaTaskTeamWorkerList
    });
    message.success($t('oa.task.assign.success'));
    showAssignModal.value = false;
    loadDetail();
    emit('refresh');
  } catch (error) {
    message.error($t('oa.task.assign.failed'));
  }
}

// 删除
async function handleDelete() {
  if (!taskDetail.value?.id) return;

  dialog.warning({
    title: $t('oa.task.modal.confirmDeleteTitle'),
    content: $t('oa.task.modal.confirmDeleteContent'),
    positiveText: $t('common.confirm'),
    negativeText: $t('common.cancel'),
    onPositiveClick: async () => {
      try {
        await fetchTaskDelete(taskDetail.value!.id!);
        message.success($t('common.deleteSuccess'));
        emit('update:show', false);
        emit('refresh');
      } catch (error) {
        message.error($t('common.deleteFailed'));
      }
    }
  });
}

// 获取状态标签
function getTaskStatusTag(status: string) {
  return (
    TASK_STATUS_MAP.value[status as unknown as keyof typeof TASK_STATUS_MAP.value] || {
      label: status,
      type: 'default' as const
    }
  );
}

// 监听 props
watch(
  () => props.show,
  val => {
    if (val) {
      loadDetail();
    } else {
      taskDetail.value = null;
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
    :style="{ width: '1000px', maxHeight: '85vh' }"
    :bordered="false"
    :segmented="{ content: true, footer: 'soft' }"
    @update:show="emit('update:show', $event)"
  >
    <NSpin :show="loading">
      <NScrollbar style="max-height: calc(85vh - 180px)">
        <!-- 任务头部信息 -->
        <div v-if="taskDetail" class="task-header">
          <div class="task-info">
            <div class="task-tags">
              <NTag v-if="statusInfo" :type="statusInfo.type" size="small">
                {{ statusInfo.label }}
              </NTag>
              <NTag v-if="priorityInfo" :type="priorityInfo.type" size="small">
                {{ priorityInfo.label }}
              </NTag>
              <NTag
                v-if="emergencyInfo"
                :color="getEmergencyTagColor(taskDetail?.emergencyLevel ?? taskDetail?.emergenry)"
                size="small"
              >
                {{ emergencyInfo.label }}
              </NTag>
            </div>
          </div>

          <!-- 操作按钮 -->
          <div v-if="canOperate" class="task-actions">
            <NSpace>
              <NButton v-if="canFinish" type="success" size="small" @click="handleFinish">
                <template #icon><Icon icon="ion:-checkmark-done-outline" aria-hidden="true" /></template>
                {{ $t('oa.task.action.finish') }}
              </NButton>
              <NButton v-if="canPause" type="warning" size="small" @click="handlePause">
                <template #icon>
                  <NIcon aria-hidden="true"><PauseOutline /></NIcon>
                </template>
                {{ $t('oa.task.action.pause') }}
              </NButton>
              <NButton v-if="canResume" type="info" size="small" @click="handleResume">
                <template #icon>
                  <NIcon aria-hidden="true"><PlayOutline /></NIcon>
                </template>
                {{ $t('oa.task.action.resume') }}
              </NButton>
              <NButton v-if="canFinishApply" type="primary" size="small" @click="showFinishApplyModal = true">
                <template #icon><Icon icon="ion:-checkmark-done-outline" aria-hidden="true" /></template>
                {{ $t('oa.task.finishApply.title') }}
              </NButton>
              <NButton v-if="canAssign" size="small" @click="showAssignModal = true">
                <template #icon>
                  <NIcon aria-hidden="true"><PersonOutline /></NIcon>
                </template>
                {{ $t('oa.task.assign.title') }}
              </NButton>
              <NButton v-if="canUrge" size="small" @click="showUrgeModal = true">
                <template #icon><Icon icon="ion:-notifications-outline" aria-hidden="true" /></template>
                {{ $t('oa.task.urge.title') }}
              </NButton>
              <NButton type="error" size="small" @click="handleDelete">
                <template #icon>
                  <NIcon aria-hidden="true"><TrashOutline /></NIcon>
                </template>
              </NButton>
            </NSpace>
          </div>
        </div>

        <NDivider />

        <!-- 任务主体内容 -->
        <div class="task-content">
          <!-- 左侧主内容区 -->
          <div class="content-main">
            <!-- 任务描述 -->
            <div
              v-if="taskDetail?.comment"
              class="task-comment"
              v-html="sanitizeRichTextHtml(taskDetail.comment)"
            ></div>

            <!-- 检查列表 -->
            <TaskCheckList
              v-if="taskDetail?.oaTaskTargetList?.length"
              :task-id="taskId!"
              :target-list="taskDetail!.oaTaskTargetList"
              @refresh="loadDetail"
            />

            <!-- 标签页 -->
            <NTabs type="line" animated>
              <NTabPane name="handlers" :tab="$t('oa.task.tab.handlers')">
                <div class="tab-content">
                  <div v-if="handleUserList.length === 0" class="empty-text">{{ $t('oa.task.emptyHandlers') }}</div>
                  <div v-else class="user-list">
                    <div v-for="worker in handleUserList" :key="worker.id" class="user-item">
                      <NAvatar
                        :src="worker.teamWorker.photo"
                        :size="40"
                        round
                        :fallback-src="DEFAULT_AVATAR_FALLBACK"
                      />
                      <div class="user-info">
                        <div class="user-name">
                          {{ worker.teamWorker.name }}
                          <NTag v-if="worker.isLeader" type="warning" size="tiny">{{ $t('oa.task.leader') }}</NTag>
                        </div>
                        <div class="user-dept">{{ worker.teamWorker.deptName }}</div>
                      </div>
                    </div>
                  </div>
                </div>
              </NTabPane>

              <NTabPane name="copyUsers" :tab="$t('oa.task.tab.copyUsers')">
                <div class="tab-content">
                  <div v-if="copyUserList.length === 0" class="empty-text">{{ $t('oa.task.emptyCopyUsers') }}</div>
                  <div v-else class="user-list">
                    <div v-for="worker in copyUserList" :key="worker.id" class="user-item">
                      <NAvatar
                        :src="worker.teamWorker.photo"
                        :size="40"
                        round
                        :fallback-src="DEFAULT_AVATAR_FALLBACK"
                      />
                      <div class="user-info">
                        <div class="user-name">{{ worker.teamWorker.name }}</div>
                        <div class="user-dept">{{ worker.teamWorker.deptName }}</div>
                      </div>
                    </div>
                  </div>
                </div>
              </NTabPane>

              <NTabPane name="attachments" :tab="$t('oa.task.tab.attachments')">
                <div class="tab-content">
                  <div v-if="!taskDetail?.dataFileList?.length" class="empty-text">
                    {{ $t('oa.task.emptyAttachments') }}
                  </div>
                  <div v-else class="file-list">
                    <a
                      v-for="file in taskDetail.dataFileList"
                      :key="file.id"
                      :href="file.filePath"
                      target="_blank"
                      class="file-item"
                    >
                      <NTag>{{ file.fileName }}</NTag>
                    </a>
                  </div>
                </div>
              </NTabPane>

              <NTabPane name="comments" :tab="$t('oa.task.tab.comments')">
                <TaskComment :task-id="taskId!" @refresh="loadDetail" />
              </NTabPane>

              <NTabPane name="reports" :tab="$t('oa.task.tab.reports')">
                <TaskReport :task-id="taskId!" @refresh="loadDetail" />
              </NTabPane>

              <NTabPane name="history" :tab="$t('oa.task.tab.history')">
                <TaskHistory :log-list="taskDetail?.oaLogList" :finish-list="taskDetail?.oaTaskFinishRecordList" />
              </NTabPane>
            </NTabs>
          </div>

          <!-- 右侧概况 -->
          <div class="content-side">
            <NCard :title="$t('oa.task.overview')" :bordered="true" size="small">
              <div class="info-list">
                <div class="info-item">
                  <span class="info-label">{{ $t('oa.task.belongingProject') }}</span>
                  <span class="info-value">{{ taskDetail?.projectName || '-' }}</span>
                </div>
                <div class="info-item">
                  <span class="info-label">{{ $t('oa.task.taskStage') }}</span>
                  <span class="info-value">{{ taskDetail?.stageName || '-' }}</span>
                </div>
                <div class="info-item">
                  <span class="info-label">{{ $t('oa.task.creator') }}</span>
                  <span class="info-value">{{ taskDetail?.creatorName || '-' }}</span>
                </div>
                <div class="info-item">
                  <span class="info-label">{{ $t('oa.task.createTime') }}</span>
                  <span class="info-value">{{ taskDetail?.createDate || '-' }}</span>
                </div>
                <div class="info-item">
                  <span class="info-label">{{ $t('oa.task.planStart') }}</span>
                  <span class="info-value">{{ taskDetail?.planStartTime || '-' }}</span>
                </div>
                <div class="info-item">
                  <span class="info-label">{{ $t('oa.task.planEnd') }}</span>
                  <span class="info-value">{{ taskDetail?.planEndTime || '-' }}</span>
                </div>
                <div class="info-item">
                  <span class="info-label">{{ $t('oa.task.actualStart') }}</span>
                  <span class="info-value">{{ taskDetail?.realStartTime || '-' }}</span>
                </div>
                <div class="info-item">
                  <span class="info-label">{{ $t('oa.task.actualEnd') }}</span>
                  <span class="info-value">{{ taskDetail?.realEndTime || '-' }}</span>
                </div>
                <div class="info-item">
                  <span class="info-label">{{ $t('oa.task.estimatedWorkHours') }}</span>
                  <span class="info-value">
                    {{ taskDetail?.workHour ? taskDetail.workHour + ' ' + $t('oa.task.hours') : '-' }}
                  </span>
                </div>
                <div class="info-item">
                  <span class="info-label">{{ $t('oa.task.usedWorkHours') }}</span>
                  <span class="info-value">
                    {{ taskDetail?.workHourCost ? taskDetail.workHourCost + ' ' + $t('oa.task.hours') : '-' }}
                  </span>
                </div>
              </div>
            </NCard>
          </div>
        </div>
      </NScrollbar>
    </NSpin>

    <!-- 指派任务弹窗 -->
    <NModal
      v-model:show="showAssignModal"
      preset="card"
      :title="$t('oa.task.assign.title')"
      :style="{ width: '500px' }"
    >
      <NForm label-placement="top">
        <NFormItem :label="$t('oa.task.assign.memoLabel')">
          <NInput
            v-model:value="assignForm.memo"
            type="textarea"
            :rows="3"
            :placeholder="$t('oa.task.assign.memoPlaceholder2')"
          />
        </NFormItem>
      </NForm>
      <template #footer>
        <NSpace justify="end">
          <NButton @click="showAssignModal = false">{{ $t('common.cancel') }}</NButton>
          <NButton type="primary" @click="handleAssign">{{ $t('common.confirm') }}</NButton>
        </NSpace>
      </template>
    </NModal>

    <!-- 催办任务弹窗 -->
    <NModal v-model:show="showUrgeModal" preset="card" :title="$t('oa.task.urge.title')" :style="{ width: '500px' }">
      <NForm label-placement="top">
        <NFormItem :label="$t('oa.task.urge.content')">
          <NInput
            v-model:value="urgeForm.content"
            type="textarea"
            :rows="4"
            :placeholder="$t('oa.task.urge.contentPlaceholder')"
          />
        </NFormItem>
      </NForm>
      <template #footer>
        <NSpace justify="end">
          <NButton @click="showUrgeModal = false">{{ $t('common.cancel') }}</NButton>
          <NButton type="primary" @click="handleUrge">{{ $t('common.confirm') }}</NButton>
        </NSpace>
      </template>
    </NModal>

    <!-- 完工申请弹窗 -->
    <NModal
      v-model:show="showFinishApplyModal"
      preset="card"
      :title="$t('oa.task.finishApply.title')"
      :style="{ width: '600px' }"
    >
      <NForm label-placement="top">
        <NFormItem :label="$t('oa.task.finishApply.memo')">
          <NInput
            v-model:value="finishApplyForm.content"
            type="textarea"
            :rows="4"
            :placeholder="$t('oa.task.finishApply.memoPlaceholder')"
          />
        </NFormItem>
        <NFormItem :label="$t('oa.task.finishApply.isFinished')">
          <NSpace>
            <NRadio :checked="finishApplyForm.isFinish === '1'" value="1" @update:checked="v => (finishApplyForm.isFinish = v ? '1' : '0')">{{ $t('oa.task.status.completed') }}</NRadio>
            <NRadio :checked="finishApplyForm.isFinish === '0'" value="0" @update:checked="v => (finishApplyForm.isFinish = v ? '1' : '0')">
              {{ $t('oa.task.completion.notCompleted') }}
            </NRadio>
          </NSpace>
        </NFormItem>
      </NForm>
      <template #footer>
        <NSpace justify="end">
          <NButton @click="showFinishApplyModal = false">{{ $t('common.cancel') }}</NButton>
          <NButton type="primary" @click="handleFinishApply">{{ $t('oa.task.finishApply.submit') }}</NButton>
        </NSpace>
      </template>
    </NModal>
  </NModal>
</template>

<style scoped>
.task-header {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 16px;
}

.task-info {
  flex: 1;
}

.task-tags {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}

.task-actions {
  flex-shrink: 0;
}

.task-content {
  display: flex;
  gap: 24px;
}

.content-main {
  flex: 1;
  min-width: 0;
}

.content-side {
  width: 280px;
  flex-shrink: 0;
}

.task-comment {
  margin-bottom: 24px;
  color: var(--text-1);
  line-height: 1.8;
  word-break: break-all;
}

.tab-content {
  padding: 16px 0;
}

.empty-text {
  color: var(--text-3);
  text-align: center;
  padding: 24px 0;
}

.user-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.user-item {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 8px;
  border-radius: 6px;
  transition: background-color 0.2s;
}

.user-item:hover {
  background: var(--hover-bg-color);
}

.user-info {
  flex: 1;
}

.user-name {
  font-weight: 500;
  color: var(--text-1);
  display: flex;
  align-items: center;
  gap: 8px;
}

.user-dept {
  font-size: 12px;
  color: var(--text-3);
  margin-top: 2px;
}

.file-list {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.file-item {
  text-decoration: none;
  transition: opacity 0.2s;
}

.file-item:hover {
  opacity: 0.7;
}

.info-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.info-item {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.info-label {
  color: var(--text-3);
  font-size: 13px;
}

.info-value {
  color: var(--text-1);
  font-size: 13px;
  text-align: right;
  max-width: 160px;
  word-break: break-all;
}
</style>
