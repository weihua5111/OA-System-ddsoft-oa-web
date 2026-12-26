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
  NDivider,
  NEmpty,
  NIcon,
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
import { Icon } from '@iconify/vue';
import { CloudUploadOutline } from '@vicons/ionicons5';
import { sanitizeRichTextHtml } from '@/utils/sanitizeHtml';
import { $t } from '@/locales';
import TaskComment from './components/TaskComment.vue';
import TaskReport from './components/TaskReport.vue';
import TaskCheckList from './components/TaskCheckList.vue';
import TaskHistory from './components/TaskHistory.vue';
import {
  TASK_STATUS_MAP,
  type Task,
  type TaskMember,
  type TaskWorker,
  fetchTaskAssign,
  fetchTaskDetail,
  fetchTaskFinish,
  fetchTaskFinishApply,
  fetchTaskPause,
  fetchTaskResume,
  fetchTaskUrge
} from './api';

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

// 状态
const loading = ref(false);
const taskDetail = ref<Task | null>(null);

// 操作弹窗状态
const showAssignModal = ref(false);
const showUrgeModal = ref(false);
const showFinishApplyModal = ref(false);

// 模板静态属性里直接写含 “//” 的 URL 会触发当前 Volar 虚拟代码生成缺陷，
// 导致同一模板内后续节点作用域/类型被误判（TS2304 及连锁 .value TS2339）；改为脚本常量绑定，渲染值不变。
const DEFAULT_AVATAR_FALLBACK = 'https://07akioni.oss-cn-beijing.aliyuncs.com/07akioni.jpeg';
const COPY_AVATAR_FALLBACK = 'https://07akioni.oss-cn-beijing.aliyunci.com/07akioni.jpeg';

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

// 模板内联箭头/赋值表达式在当前 Volar 版本会触发虚拟代码生成缺陷，统一抽到脚本，运行时行为不变
function removeParticipant(user: TaskMember) {
  assignForm.participantList = assignForm.participantList.filter(u => u.id !== user.id);
}

function removeCopyUser(user: TaskMember) {
  assignForm.copyUserList = assignForm.copyUserList.filter(u => u.id !== user.id);
}

function toggleUrgeUser(userId: string) {
  if (urgeForm.selectedUsers.includes(userId)) {
    urgeForm.selectedUsers = urgeForm.selectedUsers.filter(id => id !== userId);
  } else {
    urgeForm.selectedUsers.push(userId);
  }
}

// 计算属性
const handleUserList = computed(() => taskDetail.value?.oaTaskTeamWorkerList?.filter(w => w.type === 1) || []);

const copyUserList = computed(() => taskDetail.value?.oaTaskTeamWorkerList?.filter(w => w.type === 2) || []);

const statusInfo = computed(() => {
  if (!taskDetail.value) return null;
  return TASK_STATUS_MAP.value[taskDetail.value.status as keyof typeof TASK_STATUS_MAP.value];
});

/** 紧急程度标签颜色（NTag 的 color 仅接受 TagColor 对象，不接受字符串） */
function getEmergencyTagColor(level?: string) {
  const colorMap: Record<string, string> = {
    normal: '#1890ff',
    urgent: '#ff7a45',
    critical: '#f5212d'
  };
  const color = colorMap[level || 'normal'] || '#1890ff';
  return { color, textColor: '#fff', borderColor: color };
}

const canOperate = computed(() => {
  // 根据状态判断是否可以操作
  const status = taskDetail.value?.status;
  return status !== 5; // 已完成不能操作
});

const canFinish = computed(() => {
  const status = taskDetail.value?.status;
  return status !== 5 && status !== 9; // 已完成和已暂停不能完工
});

const canPause = computed(() => {
  const status = taskDetail.value?.status;
  return status === 3; // 只有进行中可以暂停
});

const canResume = computed(() => {
  const status = taskDetail.value?.status;
  return status === 9; // 只有已暂停可以启用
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
    taskDetail.value = data;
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

  dialog.warning({
    title: $t('oa.task.confirmFinishTitle'),
    content: $t('oa.task.confirmFinishContent'),
    positiveText: $t('common.confirm'),
    negativeText: $t('common.cancel'),
    onPositiveClick: async () => {
      try {
        await fetchTaskFinish(taskDetail.value!.id);
        message.success($t('oa.task.status.completed'));
        emit('refresh');
        loadDetail();
      } catch (error) {
        message.error($t('common.operationFailed'));
      }
    }
  });
}

// 暂停任务
async function handlePause() {
  if (!taskDetail.value) return;

  dialog.warning({
    title: $t('oa.task.confirmPauseTitle'),
    content: $t('oa.task.confirmPauseContent'),
    positiveText: $t('common.confirm'),
    negativeText: $t('common.cancel'),
    onPositiveClick: async () => {
      try {
        await fetchTaskPause(taskDetail.value!.id);
        message.success($t('oa.task.status.paused'));
        emit('refresh');
        loadDetail();
      } catch (error) {
        message.error($t('common.operationFailed'));
      }
    }
  });
}

// 启用任务
async function handleResume() {
  if (!taskDetail.value) return;

  try {
    await fetchTaskResume(taskDetail.value.id);
    message.success($t('oa.task.resumed'));
    emit('refresh');
    loadDetail();
  } catch (error) {
    message.error($t('common.operationFailed'));
  }
}

// 完工申请
async function handleFinishApply() {
  if (!taskDetail.value) return;

  if (!finishApplyForm.content.trim()) {
    message.error($t('oa.task.finishApply.contentRequired'));
    return;
  }

  try {
    await fetchTaskFinishApply({
      orderId: taskDetail.value.id,
      content: finishApplyForm.content,
      isFinish: finishApplyForm.isFinish,
      dataFileList: finishApplyForm.dataFileList,
      contentUrl: '/oa/task/detail?taskId=',
      appContentUrl: '/app/index.html#/oa/task/detail?taskId='
    });
    message.success($t('oa.task.finishApply.submitted'));
    showFinishApplyModal.value = false;
    finishApplyForm.content = '';
    finishApplyForm.isFinish = '1';
  } catch (error) {
    message.error($t('common.operationFailed'));
  }
}

// 催办
async function handleUrge() {
  if (!taskDetail.value) return;

  if (urgeForm.selectedUsers.length === 0) {
    message.error($t('oa.task.urge.userRequired'));
    return;
  }

  try {
    await fetchTaskUrge({
      orderId: taskDetail.value.id,
      userIds: urgeForm.selectedUsers,
      content: urgeForm.content,
      contentUrl: '/oa/task/detail?taskId=',
      appContentUrl: '/app/index.html#/oa/task/detail?taskId='
    });
    message.success($t('oa.task.urge.success'));
    showUrgeModal.value = false;
    urgeForm.selectedUsers = [];
  } catch (error) {
    message.error($t('common.operationFailed'));
  }
}

// 指派
async function handleAssign() {
  if (!taskDetail.value) return;

  try {
    const oaTaskTeamWorkerList: any[] = [];

    assignForm.participantList.forEach(p => {
      oaTaskTeamWorkerList.push({ type: 1, teamWorker: { id: p.id } });
    });

    assignForm.copyUserList.forEach(c => {
      oaTaskTeamWorkerList.push({ type: 2, teamWorker: { id: c.id } });
    });

    await fetchTaskAssign({
      orderId: taskDetail.value.id,
      memo: assignForm.memo,
      oaTaskTeamWorkerList,
      contentUrl: '/oa/task/detail?taskId=',
      appContentUrl: '/app/index.html#/oa/task/detail?taskId='
    });
    message.success($t('oa.task.assign.success'));
    showAssignModal.value = false;
    emit('refresh');
    loadDetail();
  } catch (error) {
    message.error($t('common.operationFailed'));
  }
}

// 获取任务办理状态标签
function getTaskStatusTag(status: string) {
  const statusMap: Record<string, { type: any; text: string }> = {
    '0': { type: 'default', text: $t('oa.task.status.notStarted') },
    '1': { type: 'info', text: $t('oa.task.status.inProgress') },
    '2': { type: 'error', text: $t('oa.task.status.overtime') },
    '3': { type: 'success', text: $t('oa.task.status.completed') },
    '4': { type: 'warning', text: $t('oa.task.status.overtimeCompleted') },
    '9': { type: 'warning', text: $t('oa.task.status.paused') }
  };
  return statusMap[status] || { type: 'default', text: status };
}

// 监听 show 和 taskId 变化
watch(
  () => props.show,
  val => {
    if (val) {
      loadDetail();
    }
  },
  { immediate: true }
);

watch(
  () => props.taskId,
  () => {
    loadDetail();
  }
);
</script>

<template>
  <NModal
    :show="show"
    preset="card"
    :style="{ width: '90%', maxWidth: '1200px', maxHeight: '90vh' }"
    :bordered="false"
    :segmented="{ content: true, footer: 'soft' }"
    :title="taskDetail?.title || $t('oa.task.detailTitle')"
    @update:show="emit('update:show', $event)"
  >
    <NSpin :show="loading">
      <NScrollbar style="max-height: calc(90vh - 200px)">
        <!-- 任务基本信息 -->
        <div class="task-header">
          <div class="task-info">
            <div class="task-title" :style="{ color: taskDetail?.color }">
              {{ taskDetail?.title }}
            </div>
            <div class="task-meta">
              <NTag v-if="statusInfo" :type="statusInfo.type" size="small">
                {{ statusInfo.label }}
              </NTag>
              <NTag v-if="taskDetail?.taskNo" size="small">{{ $t('oa.task.serialNo') }}: {{ taskDetail.taskNo }}</NTag>
              <NTag v-for="label in taskDetail?.labelList || []" :key="label.id" size="small" closable>
                {{ label.name }}
              </NTag>
            </div>
          </div>

          <!-- 操作按钮 -->
          <div v-if="canOperate" class="task-actions">
            <NButton v-if="canFinish" type="primary" @click="handleFinish">
              <template #icon><Icon icon="ion:-checkmark-done-outline" aria-hidden="true" /></template>
              {{ $t('oa.task.action.finish') }}
            </NButton>
            <NButton v-if="canPause" type="warning" @click="handlePause">
              <template #icon>
                <NIcon aria-hidden="true"><PauseOutline /></NIcon>
              </template>
              {{ $t('oa.task.action.pause') }}
            </NButton>
            <NButton v-if="canResume" type="info" @click="handleResume">{{ $t('oa.task.action.resume') }}</NButton>
            <NButton @click="showFinishApplyModal = true">{{ $t('oa.task.finishApply.title') }}</NButton>
            <NButton @click="showAssignModal = true">{{ $t('oa.task.assign.title') }}</NButton>
            <NButton @click="showUrgeModal = true">{{ $t('oa.task.urge.title') }}</NButton>
          </div>
        </div>

        <NDivider />

        <!-- 左侧内容区 -->
        <div class="task-content">
          <div class="content-main">
            <!-- 富文本内容 -->
            <div v-if="taskDetail?.comment" class="task-comment" v-html="sanitizeRichTextHtml(taskDetail.comment)" />

            <!-- 任务目标/检查列表 -->
            <TaskCheckList
              v-if="taskDetail?.oaTaskTargetList?.length"
              :task-id="taskId!"
              :target-list="taskDetail!.oaTaskTargetList"
              @refresh="loadDetail"
            />

            <!-- 标签页 -->
            <NTabs type="line" style="margin-top: 24px">
              <!-- 办理人员 -->
              <NTabPane name="handlers" :tab="$t('oa.task.tab.handlers')">
                <div class="user-list">
                  <div v-for="worker in handleUserList" :key="worker.id" class="user-item">
                    <NAvatar
                      :src="worker.teamWorker.photo"
                      :size="40"
                      round
                      :fallback-src="DEFAULT_AVATAR_FALLBACK"
                    />
                    <div class="user-info">
                      <div class="user-name">{{ worker.teamWorker.name }}</div>
                      <div class="user-status">
                        <NTag :type="getTaskStatusTag(worker.taskStatus || '0').type" size="tiny">
                          {{ getTaskStatusTag(worker.taskStatus || '0').text }}
                        </NTag>
                        <span v-if="worker.beginDate" class="user-time">
                          {{ $t('oa.task.start') }}: {{ worker.beginDate }}
                        </span>
                        <span v-if="worker.wcDate" class="user-time">
                          {{ $t('oa.task.action.finish') }}: {{ worker.wcDate }}
                        </span>
                      </div>
                    </div>
                  </div>
                  <NEmpty v-if="handleUserList.length === 0" :description="$t('oa.task.emptyHandlers')" />
                </div>
              </NTabPane>

              <!-- 抄送人员 -->
              <NTabPane name="copyUsers" :tab="$t('oa.task.tab.copyUsers')">
                <div class="user-list">
                  <div v-for="worker in copyUserList" :key="worker.id" class="user-item">
                    <NAvatar
                      :src="worker.teamWorker.photo"
                      :size="40"
                      round
                      :fallback-src="COPY_AVATAR_FALLBACK"
                    />
                    <div class="user-info">
                      <div class="user-name">{{ worker.teamWorker.name }}</div>
                      <div class="user-status">
                        <span>{{ worker.read === '0' ? $t('oa.task.unread') : $t('oa.task.read') }}</span>
                        <span v-if="worker.readDate">{{ worker.readDate }}</span>
                      </div>
                    </div>
                  </div>
                  <NEmpty v-if="copyUserList.length === 0" :description="$t('oa.task.emptyCopyUsers')" />
                </div>
              </NTabPane>

              <!-- 附件 -->
              <NTabPane name="attachments" :tab="$t('oa.task.tab.attachments')">
                <div class="attachment-list">
                  <a
                    v-for="file in taskDetail?.dataFileList"
                    :key="file.id"
                    :href="file.filePath"
                    target="_blank"
                    class="attachment-item"
                  >
                    <NIcon :component="CloudUploadOutline" aria-hidden="true" />
                    {{ file.fileName }}
                  </a>
                  <NEmpty v-if="!taskDetail?.dataFileList?.length" :description="$t('oa.task.emptyAttachments')" />
                </div>
              </NTabPane>

              <!-- 评论 -->
              <NTabPane name="comments" :tab="$t('oa.task.tab.comments')">
                <TaskComment :task-id="taskId!" @refresh="loadDetail" />
              </NTabPane>

              <!-- 汇报 -->
              <NTabPane name="reports" :tab="$t('oa.task.tab.reports')">
                <TaskReport :task-id="taskId!" @refresh="loadDetail" />
              </NTabPane>

              <!-- 历史 -->
              <NTabPane name="history" :tab="$t('oa.task.tab.history')">
                <TaskHistory :log-list="taskDetail?.oaLogList || []" />
              </NTabPane>
            </NTabs>
          </div>

          <!-- 右侧信息区 -->
          <div class="content-side">
            <NCard :title="$t('oa.task.overview')" size="small">
              <div class="info-item">
                <span class="info-label">{{ $t('oa.task.belongingProject') }}:</span>
                <span class="info-value">{{ taskDetail?.project?.name || taskDetail?.oaProject?.name || '-' }}</span>
              </div>
              <div class="info-item">
                <span class="info-label">{{ $t('oa.task.belongingStage') }}:</span>
                <span class="info-value">
                  {{ taskDetail?.projectStage?.stageName || taskDetail?.oaProjectStage?.stageName || '-' }}
                </span>
              </div>
              <div class="info-item">
                <span class="info-label">{{ $t('oa.task.leader') }}:</span>
                <span class="info-value">
                  <NSpace v-if="taskDetail?.executor" align="center" :size="6">
                    <NAvatar :src="taskDetail.executor.photo" :size="20" round />
                    {{ taskDetail.executor.name }}
                  </NSpace>
                  <span v-else>-</span>
                </span>
              </div>
              <div class="info-item">
                <span class="info-label">{{ $t('oa.task.creator') }}:</span>
                <span class="info-value">
                  <NSpace v-if="taskDetail?.createUser" align="center" :size="6">
                    <NAvatar :src="taskDetail.createUser.photo" :size="20" round />
                    {{ taskDetail.createUser.name }}
                  </NSpace>
                  <span v-else>-</span>
                </span>
              </div>
              <div class="info-item">
                <span class="info-label">{{ $t('oa.task.startTime') }}:</span>
                <span class="info-value">{{ taskDetail?.startDate || '-' }}</span>
              </div>
              <div class="info-item">
                <span class="info-label">{{ $t('oa.task.deadline') }}:</span>
                <span class="info-value" :class="{ 'is-overdue': taskDetail?.status === 4 }">
                  {{ taskDetail?.deadline || '-' }}
                </span>
              </div>
              <div class="info-item">
                <span class="info-label">{{ $t('oa.task.workHourTitle') }}:</span>
                <span class="info-value">{{ taskDetail?.workHour || 0 }} {{ $t('oa.task.hours') }}</span>
              </div>
              <div class="info-item">
                <span class="info-label">{{ $t('oa.task.priority.label') }}:</span>
                <span class="info-value">P{{ taskDetail?.priority || 3 }}</span>
              </div>
              <div class="info-item">
                <span class="info-label">{{ $t('oa.task.emergency.label') }}:</span>
                <span class="info-value">
                  <NTag
                    :color="getEmergencyTagColor(taskDetail?.emergenry)"
                    size="small"
                  >
                    {{
                      {
                        normal: $t('oa.task.level.normal'),
                        urgent: $t('oa.task.level.urgent'),
                        critical: $t('oa.task.level.critical')
                      }[taskDetail?.emergenry || 'normal']
                    }}
                  </NTag>
                </span>
              </div>
              <div class="info-item">
                <span class="info-label">{{ $t('oa.task.type.label') }}:</span>
                <span class="info-value">{{ taskDetail?.type || '-' }}</span>
              </div>
              <NDivider />
              <div class="info-item">
                <span class="info-label">{{ $t('oa.task.createTime') }}:</span>
                <span class="info-value">{{ taskDetail?.createDate || '-' }}</span>
              </div>
              <div class="info-item">
                <span class="info-label">{{ $t('oa.task.finishTime') }}:</span>
                <span class="info-value">{{ taskDetail?.finishDate || '-' }}</span>
              </div>
              <div class="info-item">
                <span class="info-label">{{ $t('oa.task.lastEdited') }}:</span>
                <span class="info-value">{{ taskDetail?.updateDate || '-' }}</span>
              </div>
            </NCard>
          </div>
        </div>
      </NScrollbar>
    </NSpin>

    <template #footer>
      <NSpace justify="end">
        <NButton @click="emit('update:show', false)">{{ $t('common.close') }}</NButton>
      </NSpace>
    </template>
  </NModal>

  <!-- 指派弹窗 -->
  <NModal
    v-model:show="showAssignModal"
    preset="dialog"
    :title="$t('oa.task.assign.title')"
    :positive-text="$t('common.confirm')"
    :negative-text="$t('common.cancel')"
    @positive-click="handleAssign"
  >
    <div class="modal-form">
      <div class="form-item">
        <label>{{ $t('oa.task.assign.participants') }}:</label>
        <div class="user-tags">
          <NTag
            v-for="user in assignForm.participantList"
            :key="user.id"
            closable
            @close="removeParticipant(user)"
          >
            {{ user.name }}
          </NTag>
        </div>
      </div>
      <div class="form-item">
        <label>{{ $t('oa.task.assign.copyTo') }}:</label>
        <div class="user-tags">
          <NTag
            v-for="user in assignForm.copyUserList"
            :key="user.id"
            closable
            @close="removeCopyUser(user)"
          >
            {{ user.name }}
          </NTag>
        </div>
      </div>
      <div class="form-item">
        <label>{{ $t('oa.task.assign.memo') }}:</label>
        <NInput
          v-model:value="assignForm.memo"
          type="textarea"
          :rows="3"
          :placeholder="$t('oa.task.assign.memoPlaceholder')"
        />
      </div>
    </div>
  </NModal>

  <!-- 催办弹窗 -->
  <NModal
    v-model:show="showUrgeModal"
    preset="dialog"
    :title="$t('oa.task.urge.title')"
    :positive-text="$t('common.confirm')"
    :negative-text="$t('common.cancel')"
    @positive-click="handleUrge"
  >
    <div class="modal-form">
      <div class="form-item">
        <label>{{ $t('oa.task.urge.selectUsers') }}:</label>
        <div class="user-list">
          <div
            v-for="worker in handleUserList"
            :key="worker.id"
            class="user-item selectable"
            :class="{ selected: urgeForm.selectedUsers.includes(worker.teamWorker.id) }"
            @click="toggleUrgeUser(worker.teamWorker.id)"
          >
            <NAvatar :src="worker.teamWorker.photo" :size="32" round />
            <span>{{ worker.teamWorker.name }}</span>
          </div>
        </div>
      </div>
      <div class="form-item">
        <label>{{ $t('oa.task.urge.content') }}:</label>
        <NInput
          v-model:value="urgeForm.content"
          type="textarea"
          :rows="3"
          :placeholder="$t('oa.task.urge.contentPlaceholder')"
        />
      </div>
    </div>
  </NModal>

  <!-- 完工申请弹窗 -->
  <NModal
    v-model:show="showFinishApplyModal"
    preset="dialog"
    :title="$t('oa.task.finishApply.title')"
    :positive-text="$t('common.submit')"
    :negative-text="$t('common.cancel')"
    @positive-click="handleFinishApply"
  >
    <div class="modal-form">
      <div class="form-item">
        <label>{{ $t('oa.task.finishApply.allCompleted') }}:</label>
        <NRadioGroup v-model:value="finishApplyForm.isFinish">
          <NRadio value="1">{{ $t('oa.task.yes') }}</NRadio>
          <NRadio value="0">{{ $t('oa.task.no') }}</NRadio>
        </NRadioGroup>
      </div>
      <div class="form-item">
        <label>{{ $t('oa.task.finishApply.memo') }}:</label>
        <NInput
          v-model:value="finishApplyForm.content"
          type="textarea"
          :rows="4"
          :placeholder="$t('oa.task.finishApply.memoPlaceholder')"
        />
      </div>
    </div>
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

.task-title {
  font-size: 20px;
  font-weight: 600;
  margin-bottom: 12px;
}

.task-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.task-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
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
  flex: 0 0 280px;
}

.task-comment {
  padding: 16px;
  background: var(--hover-bg-color);
  border-radius: 8px;
  word-wrap: break-word;
  word-break: break-all;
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
  border-radius: 8px;
  transition: background 0.2s;
}

.user-item:hover {
  background: var(--hover-bg-color);
}

.user-item.selectable {
  cursor: pointer;
}

.user-item.selectable.selected {
  background: rgb(var(--primary-color) / 0.06);
}

.user-info {
  flex: 1;
}

.user-name {
  font-weight: 500;
}

.user-status {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-top: 4px;
  font-size: 12px;
  color: var(--text-2);
}

.user-time {
  color: var(--text-3);
}

.attachment-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.attachment-item {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px;
  background: var(--hover-bg-color);
  border-radius: 4px;
  color: rgb(var(--primary-color));
  text-decoration: none;
  transition: background 0.2s;
}

.attachment-item:hover {
  background: rgb(var(--primary-color) / 0.06);
}

.info-item {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 8px 0;
}

.info-label {
  color: var(--text-3);
  font-size: 13px;
}

.info-value {
  color: var(--text-1);
  font-size: 13px;
}

.info-value.is-overdue {
  color: #f5212d;
}

.modal-form {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.form-item {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.form-item label {
  font-weight: 500;
  color: var(--text-2);
}

.user-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
</style>
