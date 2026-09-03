<script setup lang="ts">
/**
 * TaskMini 任务详情抽屉
 * 对应j前端 taskMini/taskDetails.vue
 *
 * 功能:
 * 1. 任务详情展示
 * 2. 开始/暂停/完成/催办等操作
 * 3. 订阅/取消订阅
 * 4. 设置子任务/前任务/后任务
 * 5. 日志查看
 */
import { defineOptions } from 'vue';
import { ref, computed } from 'vue';
import {
  NDrawer,
  NDrawerContent,
  NButton,
  NSpace,
  NTag,
  NAvatar,
  NRate,
  NRow,
  NCol,
  NDivider,
  NModal,
  NForm,
  NFormItem,
  NInput,
  NTree,
  NSpin,
  NPopover,
  NDropdown,
  NIcon,
  useMessage,
  useDialog
} from 'naive-ui';
import { $t } from '@/locales';
import { useTaskMiniStore } from '@/store/modules/taskMini';
import {
  fetchTaskMiniDetail,
  fetchTaskMiniStart,
  fetchTaskMiniPause,
  fetchTaskMiniResume,
  fetchTaskMiniFinish,
  fetchTaskMiniSubscribe,
  fetchTaskMiniCancelSubscribe,
  fetchTaskMiniAssign,
  fetchTaskMiniSetChild,
  fetchTaskMiniSetPredecessor,
  fetchTaskMiniSetSuccessor,
  fetchTaskMiniTree,
  type TaskMini
} from '@/service/api/oa';
import TaskMiniLog from './log.vue';
import TaskMiniUrge from './urge.vue';
import UserSelector from '@/components/UserSelector.vue';

defineOptions({ name: 'TaskMiniDetails' });

const message = useMessage();
const dialog = useDialog();
const taskMiniStore = useTaskMiniStore();

// ==================== 状态 ====================

/** 抽屉是否可见 */
const drawerVisible = ref(false);

/** 加载状态 */
const loading = ref(false);

/** 任务详情 */
const taskDetail = ref<TaskMini | null>(null);

/** 当前任务ID */
const taskId = ref('');

/** 当前任务类型 */
const drawerType = ref('');

/** 当前页码 */
const pageNo = ref(1);

/** 指派弹窗 */
const assignVisible = ref(false);

/** 日志弹窗 */
const logVisible = ref(false);

/** 催办组件 */
const urgeRef = ref();

/** 任务树弹窗 */
const treeVisible = ref(false);

/** 任务树数据 */
const treeData = ref<any[]>([]);

/** 选中的任务ID */
const selectedTaskId = ref('');

/** 设置任务类型 */
const setTaskType = ref(1);

/** 指派表单 */
const assignForm = ref({
  memo: '',
  handleUsers: [] as any[],
  ccUsers: [] as any[]
});

/** 指派加载状态 */
const assignLoading = ref(false);

// 用户选择器
const userSelectorRef = ref();
const userSelectorType = ref('');

// ==================== 计算属性 ====================

/** 当前用户ID */
const currentUserId = computed(() => {
  return taskMiniStore.config?.userId || '';
});

/** 责任人ID */
const executorId = computed(() => {
  return taskDetail.value?.executor?.id || '';
});

/** 是否为责任人 */
const isExecutor = computed(() => {
  return executorId.value === currentUserId.value;
});

/** 办理人列表 */
const handleUsers = computed(() => {
  if (!taskDetail.value?.oaTaskTeamWorkerList) return [];
  return taskDetail.value.oaTaskTeamWorkerList.filter(w => w.type === 1);
});

/** 抄送人列表 */
const ccUsers = computed(() => {
  if (!taskDetail.value?.oaTaskTeamWorkerList) return [];
  return taskDetail.value.oaTaskTeamWorkerList.filter(w => w.type === 2);
});

/** 当前用户在办理人列表中的信息 */
const currentUserInfo = computed(() => {
  if (!taskDetail.value?.oaTaskTeamWorkerList) return null;
  return taskDetail.value.oaTaskTeamWorkerList.find(
    w => w.teamWorker?.id === currentUserId.value
  );
});

/** 办理人ID列表 */
const handlerIds = computed(() => {
  return handleUsers.value.map(w => w.teamWorker?.id);
});

/** 是否为办理人 */
const isHandler = computed(() => {
  return handlerIds.value.includes(currentUserId.value);
});

/** 超时信息 */
const overtimeInfo = computed(() => {
  if (!taskDetail.value?.deadline) return null;

  const deadline = new Date(taskDetail.value.deadline).getTime();
  const finishDate = taskDetail.value.finishDate
    ? new Date(taskDetail.value.finishDate).getTime()
    : Date.now();

  if (taskDetail.value.status === '5') {
    // 已完成
    if (finishDate <= deadline) return null; // 正常完成
    const msec = finishDate - deadline;
    return { isOvertime: true, text: `超时 ${formatDuration(msec)} 完成` };
  } else {
    // 未完成
    if (finishDate <= deadline) return null; // 未超时
    const msec = finishDate - deadline;
    return { isOvertime: true, text: `已超时 ${formatDuration(msec)}` };
  }
});

/** 标签列表 */
const tags = computed(() => {
  if (!taskDetail.value?.label) return [];
  return taskDetail.value.label.split('|').filter(Boolean);
});

/** 是否可以开始 */
const canStart = computed(() => {
  if (!taskDetail.value) return false;

  // 进行中状态可以开始
  if (taskDetail.value.status === '3') return true;

  // 未开始状态，且是办理人或责任人
  if (taskDetail.value.status === '2') {
    return isHandler.value || isExecutor.value;
  }

  return false;
});

/** 是否可以完成 */
const canFinish = computed(() => {
  if (!taskDetail.value) return false;

  // 进行中或超时状态可以完成
  if (taskDetail.value.status === '3' || taskDetail.value.status === '4') {
    return isHandler.value || isExecutor.value;
  }

  return false;
});

/** 是否可以暂停 */
const canPause = computed(() => {
  if (!taskDetail.value) return false;

  if (taskDetail.value.status === '3') {
    return isHandler.value || isExecutor.value;
  }

  return false;
});

/** 是否可以启动 */
const canResume = computed(() => {
  if (!taskDetail.value) return false;
  return taskDetail.value.status === '9' && (isHandler.value || isExecutor.value);
});

// ==================== 方法 ====================

/** 格式化时长 */
function formatDuration(msec: number): string {
  const d = Math.floor(msec / 1000 / 60 / 60 / 24);
  const h = Math.floor((msec / 1000 / 60 / 60) % 24);
  const m = Math.floor((msec / 1000 / 60) % 60);
  return `${d}天${h}小时${m}分钟`;
}

/** 打开详情 */
async function show(id: string, type: string = '', page: number = 1) {
  drawerVisible.value = true;
  taskId.value = id;
  drawerType.value = type;
  pageNo.value = page;
  loading.value = true;

  try {
    const res = await fetchTaskMiniDetail(id);
    if (res.data) {
      taskDetail.value = res.data;
    }
  } catch (error: any) {
    message.error(error.message || '加载失败');
  } finally {
    loading.value = false;
  }
}

/** 关闭抽屉 */
function close() {
  drawerVisible.value = false;
  taskDetail.value = null;
  drawerType.value = '';
}

/** 开始任务 */
async function handleStart() {
  loading.value = true;
  try {
    await fetchTaskMiniStart(taskId.value);
    message.success('任务已开始');
    await refreshDetail();
    await taskMiniStore.refreshAllStats();
  } catch (error: any) {
    message.error(error.message || '操作失败');
  } finally {
    loading.value = false;
  }
}

/** 暂停任务 */
async function handlePause() {
  loading.value = true;
  try {
    await fetchTaskMiniPause(taskId.value);
    message.success('任务已暂停');
    await refreshDetail();
  } catch (error: any) {
    message.error(error.message || '操作失败');
  } finally {
    loading.value = false;
  }
}

/** 启动任务 */
async function handleResume() {
  loading.value = true;
  try {
    await fetchTaskMiniResume(taskId.value);
    message.success('任务已启动');
    await refreshDetail();
  } catch (error: any) {
    message.error(error.message || '操作失败');
  } finally {
    loading.value = false;
  }
}

/** 完成任务 */
async function handleFinish() {
  loading.value = true;
  try {
    await fetchTaskMiniFinish(taskId.value);
    message.success('任务已完成');
    await refreshDetail();
    await taskMiniStore.refreshAllStats();
  } catch (error: any) {
    message.error(error.message || '操作失败');
  } finally {
    loading.value = false;
  }
}

/** 订阅/取消订阅 */
async function handleToggleSubscribe() {
  try {
    if (taskDetail.value?.dingyue === '1') {
      await fetchTaskMiniCancelSubscribe(taskId.value);
      message.success('已取消订阅');
    } else {
      await fetchTaskMiniSubscribe(taskId.value);
      message.success('订阅成功');
    }
    await refreshDetail();
  } catch (error: any) {
    message.error(error.message || '操作失败');
  }
}

/** 打开催办弹窗 */
function handleUrge() {
  urgeRef.value?.show();
}

/** 打开指派弹窗 */
function handleAssign() {
  assignForm.value = {
    memo: '',
    handleUsers: handleUsers.value.map(w => w.teamWorker),
    ccUsers: ccUsers.value.map(w => w.teamWorker)
  };
  assignVisible.value = true;
}

/** 指派提交 */
async function handleAssignSubmit() {
  assignLoading.value = true;
  try {
    const handleUserIds = assignForm.value.handleUsers.map(u => u.id).filter(Boolean);
    const ccUserIds = assignForm.value.ccUsers.map(u => u.id).filter(Boolean);

    if (handleUserIds.length > 0) {
      await fetchTaskMiniAssign({
        id: taskId.value,
        orderId: taskId.value,
        userIds: handleUserIds.join(','),
        type: '1',
        memo: assignForm.value.memo
      });
    }

    if (ccUserIds.length > 0) {
      await fetchTaskMiniAssign({
        id: taskId.value,
        orderId: taskId.value,
        userIds: ccUserIds.join(','),
        type: '2',
        memo: assignForm.value.memo
      });
    }

    message.success('指派成功');
    assignVisible.value = false;
    await refreshDetail();
  } catch (error: any) {
    message.error(error.message || '指派失败');
  } finally {
    assignLoading.value = false;
  }
}

/** 打开任务树弹窗 */
async function handleOpenTree(type: number) {
  setTaskType.value = type;
  selectedTaskId.value = '';
  try {
    const res = await fetchTaskMiniTree({});
    treeData.value = res.data || [];
    treeVisible.value = true;
  } catch (error: any) {
    message.error(error.message || '加载任务树失败');
  }
}

/** 选择任务树节点 */
function handleTreeSelect(keys: any[]) {
  selectedTaskId.value = keys[0] || '';
}

/** 提交设置任务 */
async function handleSetTaskSubmit() {
  if (!selectedTaskId.value) {
    message.error('请选择任务');
    return;
  }

  try {
    switch (setTaskType.value) {
      case 1: // 子任务
        await fetchTaskMiniSetChild(taskId.value, selectedTaskId.value);
        message.success('设置子任务成功');
        break;
      case 2: // 前任务
        await fetchTaskMiniSetPredecessor(taskId.value, selectedTaskId.value);
        message.success('设置前置任务成功');
        break;
      case 3: // 后任务
        await fetchTaskMiniSetSuccessor(taskId.value, selectedTaskId.value);
        message.success('设置后置任务成功');
        break;
    }
    treeVisible.value = false;
  } catch (error: any) {
    message.error(error.message || '设置失败');
  }
}

/** 打开用户选择器 */
function handleSelectUser(type: string) {
  userSelectorType.value = type;
  userSelectorRef.value?.show();
}

/** 用户选择回调 */
function handleUserSelected(data: any[]) {
  if (!data || data.length === 0) return;

  if (userSelectorType.value === 'handle') {
    assignForm.value.handleUsers = data;
  } else if (userSelectorType.value === 'cc') {
    assignForm.value.ccUsers = data;
  }
}

/** 刷新详情 */
async function refreshDetail() {
  if (!taskId.value) return;
  try {
    const res = await fetchTaskMiniDetail(taskId.value);
    if (res.data) {
      taskDetail.value = res.data;
    }
  } catch (error) {
    // ignore
  }
}

// ==================== 事件 ====================

const emit = defineEmits<{
  (e: 'refresh'): void;
}>();

/** 刷新回调 */
function handleRefresh() {
  emit('refresh');
}
</script>

<template>
  <NDrawer
    v-model:show="drawerVisible"
    :width="900"
    placement="right"
    @update:show="(val: boolean) => !val && close()"
  >
    <NDrawerContent :title="taskDetail?.title || '任务详情'" closable>
      <NSpin :show="loading">
        <template v-if="taskDetail">
          <!-- 操作按钮区 -->
          <div class="action-bar">
            <!-- 开始按钮 -->
            <NButton
              v-if="canStart"
              type="primary"
              @click="handleStart"
            >
              开始
            </NButton>

            <!-- 暂停按钮 -->
            <NButton
              v-if="canPause"
              type="primary"
              @click="handlePause"
            >
              暂停
            </NButton>

            <!-- 启动按钮 -->
            <NButton
              v-if="canResume"
              type="primary"
              @click="handleResume"
            >
              启用
            </NButton>

            <!-- 完成按钮 -->
            <NButton
              v-if="canFinish"
              type="primary"
              @click="handleFinish"
            >
              完成
            </NButton>

            <!-- 指派按钮 -->
            <NButton
              v-if="taskDetail.status !== '5'"
              type="primary"
              ghost
              @click="handleAssign"
            >
              指派
            </NButton>

            <!-- 催办按钮 -->
            <NButton
              v-if="taskDetail.status !== '5'"
              type="primary"
              ghost
              @click="handleUrge"
            >
              催办
            </NButton>

            <!-- 订阅按钮 -->
            <NButton
              v-if="taskDetail.dingyue === '1'"
              type="error"
              @click="handleToggleSubscribe"
            >
              取消订阅
            </NButton>
            <NButton
              v-else
              type="primary"
              @click="handleToggleSubscribe"
            >
              订阅
            </NButton>
          </div>

          <NDivider />

          <!-- 基本信息 -->
          <div class="info-section">
            <NRow :gutter="16">
              <NCol :span="12">
                <div class="info-item">
                  <span class="label">新建人：</span>
                  <NAvatar
                    :size="24"
                    :src="taskDetail.createUser?.photo ? `/api${taskDetail.createUser.photo}` : undefined"
                  />
                  <span>{{ taskDetail.createUser?.name }}</span>
                </div>
              </NCol>
              <NCol :span="12">
                <div class="info-item">
                  <span class="label">新建时间：</span>
                  <span>{{ taskDetail.createDate }}</span>
                </div>
              </NCol>
            </NRow>

            <!-- 标签 -->
            <div v-if="tags.length > 0" class="info-item">
              <span class="label">标签：</span>
              <NTag v-for="(tag, idx) in tags" :key="idx" type="pink">
                {{ tag }}
              </NTag>
            </div>

            <!-- 优先级 -->
            <div v-if="taskDetail.priority" class="info-item">
              <span class="label">优先级：</span>
              <NRate :value="Number(taskDetail.priority)" readonly />
            </div>

            <!-- 时间信息 -->
            <NRow :gutter="16">
              <NCol :span="12">
                <div v-if="taskDetail.startDate" class="info-item">
                  <span class="label">开始时间：</span>
                  <span>{{ taskDetail.startDate }}</span>
                </div>
              </NCol>
              <NCol :span="12">
                <div v-if="taskDetail.finishDate" class="info-item">
                  <span class="label">完成时间：</span>
                  <span>{{ taskDetail.finishDate }}</span>
                </div>
              </NCol>
              <NCol :span="12">
                <div v-if="taskDetail.deadline" class="info-item">
                  <span class="label">截止时间：</span>
                  <span>{{ taskDetail.deadline }}</span>
                </div>
              </NCol>
              <NCol v-if="overtimeInfo" :span="12">
                <div class="info-item">
                  <NTag type="warning">{{ overtimeInfo.text }}</NTag>
                </div>
              </NCol>
            </NRow>
          </div>

          <NDivider />

          <!-- 办理人员 -->
          <div v-if="handleUsers.length > 0" class="info-section">
            <div class="section-title">办理人员</div>
            <div class="user-list">
              <div
                v-for="(user, idx) in handleUsers"
                :key="idx"
                class="user-item"
              >
                <NAvatar
                  :size="32"
                  :src="user.teamWorker?.photo ? `/api${user.teamWorker.photo}` : undefined"
                />
                <span>{{ user.teamWorker?.name }}</span>
                <span class="user-status">({{ user.read === '0' ? '未读' : '已读' }} {{ user.readDate }})</span>
                <NTag :type="user.taskStatus === '3' ? 'success' : user.taskStatus === '2' ? 'warning' : user.taskStatus === '1' ? 'primary' : 'default'">
                  {{ user.taskStatus === '0' ? '未开始' : user.taskStatus === '1' ? '进行中' : user.taskStatus === '2' ? '已超时' : user.taskStatus === '3' ? '已完成' : user.taskStatus === '4' ? '超时完成' : '已暂停' }}
                </NTag>
              </div>
            </div>
          </div>

          <!-- 抄送人员 -->
          <div v-if="ccUsers.length > 0" class="info-section">
            <div class="section-title">抄送人员</div>
            <div class="user-list">
              <div
                v-for="(user, idx) in ccUsers"
                :key="idx"
                class="user-item"
              >
                <NAvatar
                  :size="32"
                  :src="user.teamWorker?.photo ? `/api${user.teamWorker.photo}` : undefined"
                />
                <span>{{ user.teamWorker?.name }}</span>
                <span class="user-status">({{ user.read === '0' ? '未读' : '已读' }} {{ user.readDate }})</span>
              </div>
            </div>
          </div>

          <NDivider />

          <!-- 工作清单 -->
          <div v-if="taskDetail.workNode" class="info-section">
            <div class="section-title">工作清单</div>
            <NTag type="primary">{{ taskDetail.workNode.fullName }}</NTag>
          </div>

          <!-- 任务分类 -->
          <div v-if="taskDetail.type" class="info-section">
            <div class="section-title">任务分类</div>
            <NTag type="info">{{ taskDetail.type }}</NTag>
          </div>

          <!-- 任务内容 -->
          <div class="info-section">
            <div class="section-title">任务内容</div>
            <div v-html="taskDetail.commentLable || taskDetail.comment" />
          </div>

          <!-- 说明 -->
          <div v-if="taskDetail.oaTaskReChoiceList?.length > 0" class="info-section">
            <div class="section-title">说明</div>
            <div v-for="(item, idx) in taskDetail.oaTaskReChoiceList" :key="idx" class="memo-item">
              {{ item.memo }}
            </div>
          </div>

          <!-- 备注 -->
          <div v-if="taskDetail.memo" class="info-section">
            <div class="section-title">备注</div>
            <pre class="memo-content">{{ taskDetail.memo }}</pre>
          </div>

          <!-- 附件 -->
          <div v-if="taskDetail.dataFileList?.length > 0" class="info-section">
            <div class="section-title">附件</div>
            <div
              v-for="(file, idx) in taskDetail.dataFileList"
              :key="idx"
              class="file-item"
            >
              <a :href="`/api${file.filePath}`" target="_blank">{{ file.fileName }}</a>
            </div>
          </div>

          <!-- 更多操作 -->
          <NDivider />
          <NDropdown
            :options="[
              { label: '设为子任务', key: 'child' },
              { label: '设为前任务', key: 'pre' },
              { label: '设为后任务', key: 'next' },
              { label: '查看日志', key: 'log' }
            ]"
            @select="(key: string) => {
              if (key === 'child') handleOpenTree(1);
              if (key === 'pre') handleOpenTree(2);
              if (key === 'next') handleOpenTree(3);
              if (key === 'log') logVisible = true;
            }"
          >
            <NButton type="primary" ghost>更多操作</NButton>
          </NDropdown>
        </template>
      </NSpin>
    </NDrawerContent>
  </NDrawer>

  <!-- 指派弹窗 -->
  <NModal
    v-model:show="assignVisible"
    preset="card"
    title="指派"
    style="width: 600px"
    :mask-closable="false"
  >
    <NForm label-placement="left" label-width="80">
      <NFormItem label="办理人员">
        <div>
          <NTag
            v-for="(user, idx) in assignForm.handleUsers"
            :key="idx"
            closable
            @close="assignForm.handleUsers.splice(idx, 1)"
          >
            {{ user.name }}
          </NTag>
          <NButton text @click="handleSelectUser('handle')">
            <NIcon name="plus" aria-hidden="true" />
          </NButton>
        </div>
      </NFormItem>

      <NFormItem label="抄送人员">
        <div>
          <NTag
            v-for="(user, idx) in assignForm.ccUsers"
            :key="idx"
            closable
            @close="assignForm.ccUsers.splice(idx, 1)"
          >
            {{ user.name }}
          </NTag>
          <NButton text @click="handleSelectUser('cc')">
            <NIcon name="plus" aria-hidden="true" />
          </NButton>
        </div>
      </NFormItem>

      <NFormItem label="说明">
        <NInput
          v-model:value="assignForm.memo"
          type="textarea"
          :rows="4"
          placeholder="请输入说明"
        />
      </NFormItem>
    </NForm>

    <template #footer>
      <NSpace justify="end">
        <NButton @click="assignVisible = false">取消</NButton>
        <NButton type="primary" :loading="assignLoading" @click="handleAssignSubmit">
          确定
        </NButton>
      </NSpace>
    </template>
  </NModal>

  <!-- 任务树弹窗 -->
  <NModal
    v-model:show="treeVisible"
    preset="card"
    :title="setTaskType === 1 ? '设为子任务' : setTaskType === 2 ? '设为前任务' : '设为后任务'"
    style="width: 500px"
  >
    <NTree
      :data="treeData"
      block-line
      selectable
      @update:selected-keys="handleTreeSelect"
    />
    <template #footer>
      <NSpace justify="end">
        <NButton @click="treeVisible = false">取消</NButton>
        <NButton type="primary" @click="handleSetTaskSubmit">
          确定
        </NButton>
      </NSpace>
    </template>
  </NModal>

  <!-- 日志弹窗 -->
  <NModal
    v-model:show="logVisible"
    preset="card"
    title="查看日志"
    style="width: 600px"
  >
    <TaskMiniLog :list="taskDetail?.oaLogList || []" />
  </NModal>

  <!-- 催办组件 -->
  <TaskMiniUrge
    ref="urgeRef"
    :users="handleUsers.map(w => w.teamWorker)"
    :task-id="taskId"
    @success="refreshDetail"
  />

  <!-- 用户选择器 -->
  <UserSelector
    ref="userSelectorRef"
    :limit="0"
    @ok="handleUserSelected"
  />
</template>

<style scoped>
.action-bar {
  display: flex;
  gap: 12px;
  margin-bottom: 16px;
}

.info-section {
  margin-bottom: 16px;
}

.section-title {
  font-weight: bold;
  margin-bottom: 8px;
  color: #333;
}

.info-item {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 8px;
}

.info-item .label {
  color: #909399;
  min-width: 80px;
}

.user-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.user-item {
  display: flex;
  align-items: center;
  gap: 8px;
}

.user-status {
  color: #909399;
  font-size: 12px;
}

.memo-item {
  padding: 8px;
  background: var(--hover-bg-color);
  border-radius: 4px;
  margin-bottom: 8px;
}

.memo-content {
  margin: 0;
  padding: 12px;
  background: var(--hover-bg-color);
  border-radius: 4px;
  white-space: pre-wrap;
  word-wrap: break-word;
}

.file-item {
  margin-bottom: 8px;
}
</style>
