<script setup lang="ts">
/**
 * 任务详情弹窗组件
 * @author chenweihua
 * @description 任务详情页面，包含基本信息、评论、汇报、操作按钮等
 */
import { ref, reactive, computed, watch, onMounted } from 'vue';
import {
  NModal,
  NCard,
  NTabs,
  NTabPane,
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
  NForm,
  NFormItem,
  NInput,
  NDatePicker,
  useMessage,
  useDialog
} from 'naive-ui';
import {
  TrashOutline,
  PersonOutline,
  PlayOutline,
  PauseOutline
} from '@vicons/ionicons5';;;
import {
  fetchTaskDetail,
  fetchTaskFinish,
  fetchTaskPause,
  fetchTaskResume,
  fetchTaskFinishApply,
  fetchTaskAssign,
  fetchTaskUrge,
  fetchTaskDelete,
  type Task,
  type TaskStatus,
  type TaskWorker,
  type TaskMember,
  TASK_STATUS_MAP,
  TASK_PRIORITY_MAP,
  EMERGENCY_LEVEL_MAP
} from './api';
import TaskComment from './components/TaskComment.vue';
import TaskReport from './components/TaskReport.vue';
import TaskCheckList from './components/TaskCheckList.vue';
import TaskHistory from './components/TaskHistory.vue';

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
const taskDetail = ref<Task | null>(null);

// 各种操作弹窗
const showAssignModal = ref(false);
const showUrgeModal = ref(false);
const showFinishApplyModal = ref(false);

// 指派表单
const assignForm = reactive({
  memo: '',
  participantList: [] as TaskMember[],
  copyUserList: [] as TaskMember[]
});

// 催办表单
const urgeForm = reactive({
  content: '请尽快按时按量完成工作任务',
  selectedUsers: [] as string[]
});

// 完工申请表单
const finishApplyForm = reactive({
  content: '',
  isFinish: '1' as '0' | '1',
  dataFileList: [] as any[]
});

// 计算属性
const handleUserList = computed(() => 
  taskDetail.value?.oaTaskTeamWorkerList?.filter(w => w.type === 1) || []
);

const copyUserList = computed(() => 
  taskDetail.value?.oaTaskTeamWorkerList?.filter(w => w.type === 2) || []
);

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
  return EMERGENCY_LEVEL_MAP[taskDetail.value.emergencyLevel as keyof typeof EMERGENCY_LEVEL_MAP];
});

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
    taskDetail.value = await fetchTaskDetail(props.taskId);
  } catch (error) {
    message.error('加载任务详情失败');
  } finally {
    loading.value = false;
  }
}

// 完成任务
async function handleFinish() {
  if (!taskDetail.value?.id) return;

  dialog.warning({
    title: '确认完成任务',
    content: '确定要标记此任务为已完成吗？',
    positiveText: '确定',
    negativeText: '取消',
    onPositiveClick: async () => {
      try {
        await fetchTaskFinish(taskDetail.value!.id!);
        message.success('任务已完成');
        loadDetail();
        emit('refresh');
      } catch (error) {
        message.error('操作失败');
      }
    }
  });
}

// 暂停任务
async function handlePause() {
  if (!taskDetail.value?.id) return;

  dialog.warning({
    title: '确认暂停任务',
    content: '确定要暂停此任务吗？',
    positiveText: '确定',
    negativeText: '取消',
    onPositiveClick: async () => {
      try {
        await fetchTaskPause(taskDetail.value!.id!);
        message.success('任务已暂停');
        loadDetail();
        emit('refresh');
      } catch (error) {
        message.error('操作失败');
      }
    }
  });
}

// 恢复任务
async function handleResume() {
  if (!taskDetail.value?.id) return;

  dialog.warning({
    title: '确认恢复任务',
    content: '确定要恢复此任务吗？',
    positiveText: '确定',
    negativeText: '取消',
    onPositiveClick: async () => {
      try {
        await fetchTaskResume(taskDetail.value!.id!);
        message.success('任务已恢复');
        loadDetail();
        emit('refresh');
      } catch (error) {
        message.error('操作失败');
      }
    }
  });
}

// 完工申请
async function handleFinishApply() {
  if (!taskDetail.value?.id) return;

  if (finishApplyForm.content.trim()) {
    dialog.warning({
      title: '确认提交完工申请',
      content: '确定要提交完工申请吗？',
      positiveText: '确定',
      negativeText: '取消',
      onPositiveClick: async () => {
        try {
          await fetchTaskFinishApply({
            orderId: taskDetail.value!.id!,
            content: finishApplyForm.content,
            isFinish: finishApplyForm.isFinish,
            dataFileList: finishApplyForm.dataFileList
          });
          message.success('完工申请已提交');
          showFinishApplyModal.value = false;
          loadDetail();
          emit('refresh');
        } catch (error) {
          message.error('操作失败');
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
      userIdList: urgeForm.selectedUsers
    });
    message.success('催办成功');
    showUrgeModal.value = false;
  } catch (error) {
    message.error('催办失败');
  }
}

// 指派
async function handleAssign() {
  if (!taskDetail.value?.id) return;

  try {
    await fetchTaskAssign({
      orderId: taskDetail.value.id,
      memo: assignForm.memo,
      participantList: assignForm.participantList.map(u => u.userId!),
      copyUserList: assignForm.copyUserList.map(u => u.userId!)
    });
    message.success('指派成功');
    showAssignModal.value = false;
    loadDetail();
    emit('refresh');
  } catch (error) {
    message.error('指派失败');
  }
}

// 删除
async function handleDelete() {
  if (!taskDetail.value?.id) return;

  dialog.warning({
    title: '确认删除',
    content: '确定要删除此任务吗？此操作不可恢复。',
    positiveText: '确定',
    negativeText: '取消',
    onPositiveClick: async () => {
      try {
        await fetchTaskDelete(taskDetail.value!.id!);
        message.success('删除成功');
        emit('update:show', false);
        emit('refresh');
      } catch (error) {
        message.error('删除失败');
      }
    }
  });
}

// 获取状态标签
function getTaskStatusTag(status: string) {
  return TASK_STATUS_MAP[status as TaskStatus] || { label: status, type: 'default' };
}

// 监听 props
watch(() => props.show, (val) => {
  if (val) {
    loadDetail();
  } else {
    taskDetail.value = null;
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
    :style="{ width: '1000px', maxHeight: '85vh' }"
    :bordered="false"
    :segmented="{ content: true, footer: 'soft' }"
    @update:show="emit('update:show', $event)"
  >
    <NSpin :show="loading">
      <NScrollbar style="max-height: calc(85vh - 180px);">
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
              <NTag v-if="emergencyInfo" :type="emergencyInfo.type" size="small">
                {{ emergencyInfo.label }}
              </NTag>
            </div>
          </div>
          
          <!-- 操作按钮 -->
          <div v-if="canOperate" class="task-actions">
            <NSpace>
              <NButton
                v-if="canFinish"
                type="success"
                size="small"
                @click="handleFinish"
              >
                <template #icon><Icon icon="ion:-checkmark-done-outline" aria-hidden="true" /></template>
                完成
              </NButton>
              <NButton
                v-if="canPause"
                type="warning"
                size="small"
                @click="handlePause"
              >
                <template #icon><NIcon aria-hidden="true"><PauseOutline /></NIcon></template>
                暂停
              </NButton>
              <NButton
                v-if="canResume"
                type="info"
                size="small"
                @click="handleResume"
              >
                <template #icon><NIcon aria-hidden="true"><PlayOutline /></NIcon></template>
                恢复
              </NButton>
              <NButton
                v-if="canFinishApply"
                type="primary"
                size="small"
                @click="showFinishApplyModal = true"
              >
                <template #icon><Icon icon="ion:-checkmark-done-outline" aria-hidden="true" /></template>
                完工申请
              </NButton>
              <NButton
                v-if="canAssign"
                size="small"
                @click="showAssignModal = true"
              >
                <template #icon><NIcon aria-hidden="true"><PersonOutline /></NIcon></template>
                指派
              </NButton>
              <NButton
                v-if="canUrge"
                size="small"
                @click="showUrgeModal = true"
              >
                <template #icon><Icon icon="ion:-notifications-outline" aria-hidden="true" /></template>
                催办
              </NButton>
              <NButton
                type="error"
                size="small"
                @click="handleDelete"
              >
                <template #icon><NIcon aria-hidden="true"><TrashOutline /></NIcon></template>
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
              v-html="taskDetail.comment"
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
              <NTabPane name="handlers" tab="办理人员">
                <div class="tab-content">
                  <div v-if="handleUserList.length === 0" class="empty-text">
                    暂无办理人员
                  </div>
                  <div v-else class="user-list">
                    <div
                      v-for="worker in handleUserList"
                      :key="worker.id"
                      class="user-item"
                    >
                      <NAvatar
                        :src="worker.user?.photo"
                        :size="40"
                        round
                        fallback-src="https://07akioni.oss-cn-beijing.aliyuncs.com/07akioni.jpeg"
                      />
                      <div class="user-info">
                        <div class="user-name">
                          {{ worker.user?.name }}
                          <NTag v-if="worker.isLeader" type="warning" size="tiny">负责人</NTag>
                        </div>
                        <div class="user-dept">{{ worker.user?.deptName }}</div>
                      </div>
                    </div>
                  </div>
                </div>
              </NTabPane>

              <NTabPane name="copyUsers" tab="抄送人员">
                <div class="tab-content">
                  <div v-if="copyUserList.length === 0" class="empty-text">
                    暂无抄送人员
                  </div>
                  <div v-else class="user-list">
                    <div
                      v-for="worker in copyUserList"
                      :key="worker.id"
                      class="user-item"
                    >
                      <NAvatar
                        :src="worker.user?.photo"
                        :size="40"
                        round
                        fallback-src="https://07akioni.oss-cn-beijing.aliyuncs.com/07akioni.jpeg"
                      />
                      <div class="user-info">
                        <div class="user-name">{{ worker.user?.name }}</div>
                        <div class="user-dept">{{ worker.user?.deptName }}</div>
                      </div>
                    </div>
                  </div>
                </div>
              </NTabPane>

              <NTabPane name="attachments" tab="附件">
                <div class="tab-content">
                  <div v-if="!taskDetail?.dataFileList?.length" class="empty-text">
                    暂无附件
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

              <NTabPane name="comments" tab="评论">
                <TaskComment :task-id="taskId!" @refresh="loadDetail" />
              </NTabPane>

              <NTabPane name="reports" tab="汇报">
                <TaskReport :task-id="taskId!" @refresh="loadDetail" />
              </NTabPane>

              <NTabPane name="history" tab="日志">
                <TaskHistory
                  :log-list="taskDetail?.oaLogList"
                  :finish-list="taskDetail?.oaTaskFinishRecordList"
                />
              </NTabPane>
            </NTabs>
          </div>

          <!-- 右侧概况 -->
          <div class="content-side">
            <NCard title="概况" :bordered="true" size="small">
              <div class="info-list">
                <div class="info-item">
                  <span class="info-label">所属项目</span>
                  <span class="info-value">{{ taskDetail?.projectName || '-' }}</span>
                </div>
                <div class="info-item">
                  <span class="info-label">任务阶段</span>
                  <span class="info-value">{{ taskDetail?.stageName || '-' }}</span>
                </div>
                <div class="info-item">
                  <span class="info-label">创建人</span>
                  <span class="info-value">{{ taskDetail?.creatorName || '-' }}</span>
                </div>
                <div class="info-item">
                  <span class="info-label">创建时间</span>
                  <span class="info-value">{{ taskDetail?.createDate || '-' }}</span>
                </div>
                <div class="info-item">
                  <span class="info-label">计划开始</span>
                  <span class="info-value">{{ taskDetail?.planStartTime || '-' }}</span>
                </div>
                <div class="info-item">
                  <span class="info-label">计划结束</span>
                  <span class="info-value">{{ taskDetail?.planEndTime || '-' }}</span>
                </div>
                <div class="info-item">
                  <span class="info-label">实际开始</span>
                  <span class="info-value">{{ taskDetail?.realStartTime || '-' }}</span>
                </div>
                <div class="info-item">
                  <span class="info-label">实际结束</span>
                  <span class="info-value">{{ taskDetail?.realEndTime || '-' }}</span>
                </div>
                <div class="info-item">
                  <span class="info-label">预计工时</span>
                  <span class="info-value">{{ taskDetail?.workHour ? taskDetail.workHour + ' 小时' : '-' }}</span>
                </div>
                <div class="info-item">
                  <span class="info-label">已用工时</span>
                  <span class="info-value">{{ taskDetail?.workHourCost ? taskDetail.workHourCost + ' 小时' : '-' }}</span>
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
      title="指派任务"
      :style="{ width: '500px' }"
    >
      <NForm label-placement="top">
        <NFormItem label="指派说明">
          <NInput
            v-model:value="assignForm.memo"
            type="textarea"
            :rows="3"
            placeholder="请输入指派说明"
          />
        </NFormItem>
      </NForm>
      <template #footer>
        <NSpace justify="end">
          <NButton @click="showAssignModal = false">取消</NButton>
          <NButton type="primary" @click="handleAssign">确定</NButton>
        </NSpace>
      </template>
    </NModal>

    <!-- 催办任务弹窗 -->
    <NModal
      v-model:show="showUrgeModal"
      preset="card"
      title="催办任务"
      :style="{ width: '500px' }"
    >
      <NForm label-placement="top">
        <NFormItem label="催办内容">
          <NInput
            v-model:value="urgeForm.content"
            type="textarea"
            :rows="4"
            placeholder="请输入催办内容"
          />
        </NFormItem>
      </NForm>
      <template #footer>
        <NSpace justify="end">
          <NButton @click="showUrgeModal = false">取消</NButton>
          <NButton type="primary" @click="handleUrge">确定</NButton>
        </NSpace>
      </template>
    </NModal>

    <!-- 完工申请弹窗 -->
    <NModal
      v-model:show="showFinishApplyModal"
      preset="card"
      title="完工申请"
      :style="{ width: '600px' }"
    >
      <NForm label-placement="top">
        <NFormItem label="完工说明">
          <NInput
            v-model:value="finishApplyForm.content"
            type="textarea"
            :rows="4"
            placeholder="请输入完工说明"
          />
        </NFormItem>
        <NFormItem label="是否完成">
          <NSpace>
            <NRadio
              v-model:checked="finishApplyForm.isFinish"
              value="1"
            >
              已完成
            </NRadio>
            <NRadio
              v-model:checked="finishApplyForm.isFinish"
              value="0"
            >
              未完成
            </NRadio>
          </NSpace>
        </NFormItem>
      </NForm>
      <template #footer>
        <NSpace justify="end">
          <NButton @click="showFinishApplyModal = false">取消</NButton>
          <NButton type="primary" @click="handleFinishApply">提交申请</NButton>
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
  color: #333;
  line-height: 1.8;
  word-break: break-all;
}

.tab-content {
  padding: 16px 0;
}

.empty-text {
  color: #999;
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
  color: #333;
  display: flex;
  align-items: center;
  gap: 8px;
}

.user-dept {
  font-size: 12px;
  color: #999;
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
  color: #999;
  font-size: 13px;
}

.info-value {
  color: #333;
  font-size: 13px;
  text-align: right;
  max-width: 160px;
  word-break: break-all;
}
</style>
