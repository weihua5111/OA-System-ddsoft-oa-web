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
  NModalDialog,
  useMessage,
  useDialog
} from 'naive-ui';
import { Icon } from '@iconify/vue';;
import TaskComment from './components/TaskComment.vue';
import TaskReport from './components/TaskReport.vue';
import TaskCheckList from './components/TaskCheckList.vue';
import TaskHistory from './components/TaskHistory.vue';
import {
  fetchTaskDetail,
  fetchTaskFinish,
  fetchTaskPause,
  fetchTaskResume,
  fetchTaskFinishApply,
  fetchTaskAssign,
  fetchTaskUrge,
  type Task,
  type TaskStatus,
  type TaskWorker,
  type TaskMember,
  TASK_STATUS_MAP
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
  taskDetail.value?.oaTaskTeamWorkerList.filter(w => w.type === 1) || []
);

const copyUserList = computed(() =>
  taskDetail.value?.oaTaskTeamWorkerList.filter(w => w.type === 2) || []
);

const statusInfo = computed(() => {
  if (!taskDetail.value) return null;
  return TASK_STATUS_MAP[taskDetail.value.status as TaskStatus];
});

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
  
  dialog.warning({
    title: '确认完成',
    content: '确定要完成该任务吗？',
    positiveText: '确定',
    negativeText: '取消',
    onPositiveClick: async () => {
      try {
        await fetchTaskFinish(taskDetail.value!.id);
        message.success('任务已完成');
        emit('refresh');
        loadDetail();
      } catch (error) {
        message.error('操作失败');
      }
    }
  });
}

// 暂停任务
async function handlePause() {
  if (!taskDetail.value) return;
  
  dialog.warning({
    title: '确认暂停',
    content: '确定要暂停该任务吗？',
    positiveText: '确定',
    negativeText: '取消',
    onPositiveClick: async () => {
      try {
        await fetchTaskPause(taskDetail.value!.id);
        message.success('任务已暂停');
        emit('refresh');
        loadDetail();
      } catch (error) {
        message.error('操作失败');
      }
    }
  });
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

// 完工申请
async function handleFinishApply() {
  if (!taskDetail.value) return;
  
  if (!finishApplyForm.content.trim()) {
    message.error('请填写完工申请内容');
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
    message.success('完工申请已提交');
    showFinishApplyModal.value = false;
    finishApplyForm.content = '';
    finishApplyForm.isFinish = '1';
  } catch (error) {
    message.error('操作失败');
  }
}

// 催办
async function handleUrge() {
  if (!taskDetail.value) return;
  
  if (urgeForm.selectedUsers.length === 0) {
    message.error('请选择催办人员');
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
    message.success('催办成功');
    showUrgeModal.value = false;
    urgeForm.selectedUsers = [];
  } catch (error) {
    message.error('操作失败');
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
    message.success('指派成功');
    showAssignModal.value = false;
    emit('refresh');
    loadDetail();
  } catch (error) {
    message.error('操作失败');
  }
}

// 获取任务办理状态标签
function getTaskStatusTag(status: string) {
  const statusMap: Record<string, { type: any; text: string }> = {
    '0': { type: 'default', text: '未开始' },
    '1': { type: 'info', text: '进行中' },
    '2': { type: 'error', text: '已超时' },
    '3': { type: 'success', text: '已完成' },
    '4': { type: 'warning', text: '超时完成' },
    '9': { type: 'warning', text: '已暂停' }
  };
  return statusMap[status] || { type: 'default', text: status };
}

// 监听 show 和 taskId 变化
watch(() => props.show, (val) => {
  if (val) {
    loadDetail();
  }
}, { immediate: true });

watch(() => props.taskId, () => {
  loadDetail();
});
</script>

<template>
  <NModal
    :show="show"
    preset="card"
    :style="{ width: '90%', maxWidth: '1200px', maxHeight: '90vh' }"
    :bordered="false"
    :segmented="{ content: true, footer: 'soft' }"
    :title="taskDetail?.title || '任务详情'"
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
              <NTag v-if="taskDetail?.taskNo" size="small">
                流水号: {{ taskDetail.taskNo }}
              </NTag>
              <NTag
                v-for="label in (taskDetail?.labelList || [])"
                :key="label.id"
                size="small"
                closable
              >
                {{ label.name }}
              </NTag>
            </div>
          </div>
          
          <!-- 操作按钮 -->
          <div v-if="canOperate" class="task-actions">
            <NButton v-if="canFinish" type="primary" @click="handleFinish">
              <template #icon><Icon icon="ion:-checkmark-done-outline" aria-hidden="true" /></template>
              完成
            </NButton>
            <NButton v-if="canPause" type="warning" @click="handlePause">
              <template #icon><NIcon aria-hidden="true"><PauseOutline /></NIcon></template>
              暂停
            </NButton>
            <NButton v-if="canResume" type="info" @click="handleResume">
              启用
            </NButton>
            <NButton @click="showFinishApplyModal = true">
              完工申请
            </NButton>
            <NButton @click="showAssignModal = true">
              指派
            </NButton>
            <NButton @click="showUrgeModal = true">
              催办
            </NButton>
          </div>
        </div>
        
        <NDivider />
        
        <!-- 左侧内容区 -->
        <div class="task-content">
          <div class="content-main">
            <!-- 富文本内容 -->
            <div
              v-if="taskDetail?.comment"
              class="task-comment"
              v-html="taskDetail.comment"
            />
            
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
              <NTabPane name="handlers" tab="办理人员">
                <div class="user-list">
                  <div
                    v-for="worker in handleUserList"
                    :key="worker.id"
                    class="user-item"
                  >
                    <NAvatar
                      :src="worker.teamWorker.photo"
                      :size="40"
                      round
                      fallback-src="https://07akioni.oss-cn-beijing.aliyuncs.com/07akioni.jpeg"
                    />
                    <div class="user-info">
                      <div class="user-name">{{ worker.teamWorker.name }}</div>
                      <div class="user-status">
                        <NTag :type="getTaskStatusTag(worker.taskStatus || '0').type" size="tiny">
                          {{ getTaskStatusTag(worker.taskStatus || '0').text }}
                        </NTag>
                        <span v-if="worker.beginDate" class="user-time">
                          开始: {{ worker.beginDate }}
                        </span>
                        <span v-if="worker.wcDate" class="user-time">
                          完成: {{ worker.wcDate }}
                        </span>
                      </div>
                    </div>
                  </div>
                  <NEmpty v-if="handleUserList.length === 0" description="暂无办理人员" />
                </div>
              </NTabPane>
              
              <!-- 抄送人员 -->
              <NTabPane name="copyUsers" tab="抄送人员">
                <div class="user-list">
                  <div
                    v-for="worker in copyUserList"
                    :key="worker.id"
                    class="user-item"
                  >
                    <NAvatar
                      :src="worker.teamWorker.photo"
                      :size="40"
                      round
                      fallback-src="https://07akioni.oss-cn-beijing.aliyunci.com/07akioni.jpeg"
                    />
                    <div class="user-info">
                      <div class="user-name">{{ worker.teamWorker.name }}</div>
                      <div class="user-status">
                        <span>{{ worker.read === '0' ? '未读' : '已读' }}</span>
                        <span v-if="worker.readDate">{{ worker.readDate }}</span>
                      </div>
                    </div>
                  </div>
                  <NEmpty v-if="copyUserList.length === 0" description="暂无抄送人员" />
                </div>
              </NTabPane>
              
              <!-- 附件 -->
              <NTabPane name="attachments" tab="附件">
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
                  <NEmpty v-if="!taskDetail?.dataFileList?.length" description="暂无附件" />
                </div>
              </NTabPane>
              
              <!-- 评论 -->
              <NTabPane name="comments" tab="评论">
                <TaskComment :task-id="taskId!" @refresh="loadDetail" />
              </NTabPane>
              
              <!-- 汇报 -->
              <NTabPane name="reports" tab="汇报">
                <TaskReport :task-id="taskId!" @refresh="loadDetail" />
              </NTabPane>
              
              <!-- 历史 -->
              <NTabPane name="history" tab="日志">
                <TaskHistory :log-list="taskDetail?.oaLogList || []" />
              </NTabPane>
            </NTabs>
          </div>
          
          <!-- 右侧信息区 -->
          <div class="content-side">
            <NCard title="概况" size="small">
              <div class="info-item">
                <span class="info-label">所属项目:</span>
                <span class="info-value">{{ taskDetail?.project?.name || taskDetail?.oaProject?.name || '-' }}</span>
              </div>
              <div class="info-item">
                <span class="info-label">所属阶段:</span>
                <span class="info-value">{{ taskDetail?.projectStage?.stageName || taskDetail?.oaProjectStage?.stageName || '-' }}</span>
              </div>
              <div class="info-item">
                <span class="info-label">负责人:</span>
                <span class="info-value">
                  <NSpace v-if="taskDetail?.executor" align="center" :size="6">
                    <NAvatar :src="taskDetail.executor.photo" :size="20" round />
                    {{ taskDetail.executor.name }}
                  </NSpace>
                  <span v-else>-</span>
                </span>
              </div>
              <div class="info-item">
                <span class="info-label">创建人:</span>
                <span class="info-value">
                  <NSpace v-if="taskDetail?.createUser" align="center" :size="6">
                    <NAvatar :src="taskDetail.createUser.photo" :size="20" round />
                    {{ taskDetail.createUser.name }}
                  </NSpace>
                  <span v-else>-</span>
                </span>
              </div>
              <div class="info-item">
                <span class="info-label">开始时间:</span>
                <span class="info-value">{{ taskDetail?.startDate || '-' }}</span>
              </div>
              <div class="info-item">
                <span class="info-label">截止时间:</span>
                <span class="info-value" :class="{ 'is-overdue': taskDetail?.status === 4 }">
                  {{ taskDetail?.deadline || '-' }}
                </span>
              </div>
              <div class="info-item">
                <span class="info-label">工时:</span>
                <span class="info-value">{{ taskDetail?.workHour || 0 }} 小时</span>
              </div>
              <div class="info-item">
                <span class="info-label">优先级:</span>
                <span class="info-value">P{{ taskDetail?.priority || 3 }}</span>
              </div>
              <div class="info-item">
                <span class="info-label">紧急程度:</span>
                <span class="info-value">
                  <NTag
                    :color="{ normal: '#1890ff', urgent: '#ff7a45', critical: '#f5212d' }[taskDetail?.emergenry || 'normal']"
                    size="small"
                  >
                    {{ { normal: '普通', urgent: '紧急', critical: '非常紧急' }[taskDetail?.emergenry || 'normal'] }}
                  </NTag>
                </span>
              </div>
              <div class="info-item">
                <span class="info-label">任务类型:</span>
                <span class="info-value">{{ taskDetail?.type || '-' }}</span>
              </div>
              <NDivider />
              <div class="info-item">
                <span class="info-label">创建时间:</span>
                <span class="info-value">{{ taskDetail?.createDate || '-' }}</span>
              </div>
              <div class="info-item">
                <span class="info-label">完成时间:</span>
                <span class="info-value">{{ taskDetail?.finishDate || '-' }}</span>
              </div>
              <div class="info-item">
                <span class="info-label">最后编辑:</span>
                <span class="info-value">{{ taskDetail?.updateDate || '-' }}</span>
              </div>
            </NCard>
          </div>
        </div>
      </NScrollbar>
    </NSpin>
    
    <template #footer>
      <NSpace justify="end">
        <NButton @click="emit('update:show', false)">关闭</NButton>
      </NSpace>
    </template>
  </NModal>
  
  <!-- 指派弹窗 -->
  <NModal
    v-model:show="showAssignModal"
    preset="dialog"
    title="指派任务"
    positive-text="确认"
    negative-text="取消"
    @positive-click="handleAssign"
  >
    <div class="modal-form">
      <div class="form-item">
        <label>参与人:</label>
        <div class="user-tags">
          <NTag
            v-for="user in assignForm.participantList"
            :key="user.id"
            closable
            @close="assignForm.participantList = assignForm.participantList.filter(u => u.id !== user.id)"
          >
            {{ user.name }}
          </NTag>
        </div>
      </div>
      <div class="form-item">
        <label>抄送给:</label>
        <div class="user-tags">
          <NTag
            v-for="user in assignForm.copyUserList"
            :key="user.id"
            closable
            @close="assignForm.copyUserList = assignForm.copyUserList.filter(u => u.id !== user.id)"
          >
            {{ user.name }}
          </NTag>
        </div>
      </div>
      <div class="form-item">
        <label>说明:</label>
        <NInput
          v-model:value="assignForm.memo"
          type="textarea"
          :rows="3"
          placeholder="请输入说明"
        />
      </div>
    </div>
  </NModal>
  
  <!-- 催办弹窗 -->
  <NModal
    v-model:show="showUrgeModal"
    preset="dialog"
    title="催办任务"
    positive-text="确认"
    negative-text="取消"
    @positive-click="handleUrge"
  >
    <div class="modal-form">
      <div class="form-item">
        <label>选择人员:</label>
        <div class="user-list">
          <div
            v-for="worker in handleUserList"
            :key="worker.id"
            class="user-item selectable"
            :class="{ selected: urgeForm.selectedUsers.includes(worker.teamWorker.id) }"
            @click="
              urgeForm.selectedUsers.includes(worker.teamWorker.id)
                ? urgeForm.selectedUsers = urgeForm.selectedUsers.filter(id => id !== worker.teamWorker.id)
                : urgeForm.selectedUsers.push(worker.teamWorker.id)
            "
          >
            <NAvatar :src="worker.teamWorker.photo" :size="32" round />
            <span>{{ worker.teamWorker.name }}</span>
          </div>
        </div>
      </div>
      <div class="form-item">
        <label>催办内容:</label>
        <NInput
          v-model:value="urgeForm.content"
          type="textarea"
          :rows="3"
          placeholder="请输入催办内容"
        />
      </div>
    </div>
  </NModal>
  
  <!-- 完工申请弹窗 -->
  <NModal
    v-model:show="showFinishApplyModal"
    preset="dialog"
    title="完工申请"
    positive-text="提交"
    negative-text="取消"
    @positive-click="handleFinishApply"
  >
    <div class="modal-form">
      <div class="form-item">
        <label>是否全部完成任务:</label>
        <NRadioGroup v-model:value="finishApplyForm.isFinish">
          <NRadio value="1">是</NRadio>
          <NRadio value="0">否</NRadio>
        </NRadioGroup>
      </div>
      <div class="form-item">
        <label>完工说明:</label>
        <NInput
          v-model:value="finishApplyForm.content"
          type="textarea"
          :rows="4"
          placeholder="请输入完工说明"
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
  background: #e6f7ff;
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
  color: #666;
}

.user-time {
  color: #999;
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
  color: #1890ff;
  text-decoration: none;
  transition: background 0.2s;
}

.attachment-item:hover {
  background: #e6f7ff;
}

.info-item {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 8px 0;
}

.info-label {
  color: #999;
  font-size: 13px;
}

.info-value {
  color: #333;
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
  color: #666;
}

.user-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
</style>
