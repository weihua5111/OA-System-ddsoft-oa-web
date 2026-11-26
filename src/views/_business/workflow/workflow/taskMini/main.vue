<script setup lang="ts">
/**
 * TaskMini 主工作区组件
 * 对应j前端 taskMini/main.vue
 *
 * 功能:
 * 1. 快速新建任务表单
 * 2. 任务列表展示
 * 3. 任务详情弹窗
 */
import { defineOptions } from 'vue';
import { onMounted, ref, watch } from 'vue';
import {
  NAvatar,
  NButton,
  NCard,
  NCheckbox,
  NDatePicker,
  NDivider,
  NInput,
  NPopover,
  NRate,
  NSelect,
  NSpace,
  NSpin,
  NTag,
  NTooltip,
  NUpload,
  useMessage
} from 'naive-ui';
import { fetchTaskMiniSave } from '@/service/api/oa';
// 20261126-chenweihua：拦截可执行文件
import { beforeUploadGuard } from '@/utils/upload-guard';
import { useTaskMiniStore } from '@/store/modules/taskMini';
import { $t } from '@/locales';
import UserSelector from '@/components/UserSelector.vue';
import ListSelector from '@/components/ListSelector.vue';
import DataSelector from '@/components/DataSelector.vue';
import TaskMiniList from './taskList.vue';
import TaskMiniDetails from './taskDetails.vue';

defineOptions({ name: 'TaskMiniMain' });

const message = useMessage();
const taskMiniStore = useTaskMiniStore();

// ==================== 状态 ====================

/** 是否快速新建模式 */
const rapidFlag = ref(true);

/** 是否编辑模式 */
const editFlag = ref(false);

/** 提交加载状态 */
const submitLoading = ref(false);

/** 刷新标记 */
const refresh = ref(0);

/** 当前编辑的表单索引 */
const addTaskIndex = ref(0);

/** 用户选择类型 */
const userType = ref('');

/** 用户选择限制 */
const userLimit = ref(0);

/** 任务表单 */
const form = ref({
  id: '',
  taskNo: null as string | null,
  title: '',
  titleLable: '',
  comment: '',
  commentLable: '',
  startDate: '',
  deadline: '',
  handleUserList: [] as any[],
  ccUserList: [] as any[],
  oaTaskTeamWorkerList: [] as any[],
  label: [] as string[],
  emergenry: undefined as string | undefined,
  memo: '',
  nodeName: '',
  nodeId: '',
  type: undefined as string | undefined,
  dataFileList: [] as any[],
  dataList: '',
  commentType: '1',
  priority: undefined as number | undefined,
  oaTaskTargetList: [] as any[]
});

/** 键盘状态 */
const keyCode1 = ref(false);
const keyCode2 = ref(false);

/** 紧急程度选项 */
const emergenryOptions = [
  { label: '一般', value: '1' },
  { label: '紧急', value: '2' },
  { label: '非常紧急', value: '3' }
];

/** 任务类型选项 */
const taskTypeOptions = [
  { label: '日常任务', value: '1' },
  { label: '项目任务', value: '2' },
  { label: '会议任务', value: '3' },
  { label: '其他', value: '4' }
];

// 用户选择器引用
const userSelectorRef = ref();

// ==================== 生命周期 ====================

onMounted(() => {
  // 初始化
});

// 监听query变化
watch(
  () => taskMiniStore.queryParams,
  () => {
    rapidFlag.value = true;
    editFlag.value = false;
    resetForm();
  },
  { deep: true }
);

// ==================== 方法 ====================

/** 重置表单 */
function resetForm() {
  form.value = {
    id: '',
    taskNo: null,
    title: '',
    titleLable: '',
    comment: '',
    commentLable: '',
    startDate: '',
    deadline: '',
    handleUserList: [],
    ccUserList: [],
    oaTaskTeamWorkerList: [],
    label: [],
    emergenry: undefined,
    memo: '',
    nodeName: '',
    nodeId: '',
    type: undefined,
    dataFileList: [],
    dataList: '',
    commentType: '1',
    priority: undefined,
    oaTaskTargetList: []
  };
}

/** 点击输入框 */
function handleClickInput() {
  addTaskIndex.value = 0;
}

/** 键盘事件 */
function handleKeydown(e: KeyboardEvent) {
  if (e.ctrlKey) {
    keyCode1.value = true;
  }
  if (e.key === 'Enter') {
    keyCode2.value = true;
  }

  // Ctrl + Enter 快速提交
  if (keyCode1.value && keyCode2.value && rapidFlag.value) {
    handleQuickSubmit();
  }
}

function handleKeyup(e: KeyboardEvent) {
  if (e.ctrlKey) {
    keyCode1.value = false;
  }
  if (e.key === 'Enter') {
    keyCode2.value = false;
  }
}

/** 快速提交 */
async function handleQuickSubmit() {
  const title = form.value.commentLable
    .replace(/<[^<>]+>/g, '')
    .replace(/&nbsp;/gi, '')
    .trim();

  if (!title) {
    message.error('内容不能为空');
    return;
  }

  // 提取@用户
  const re = /data-user-id="([0-9a-fA-F]+)" href=/g;
  const userIdList: string[] = [];
  let result;
  while ((result = re.exec(form.value.commentLable))) {
    userIdList.push(result[1]);
  }

  // 去重
  const uniqueUserId = [...new Set(userIdList)];

  // 截取标题
  const shortTitle = title.substring(0, 50);

  submitLoading.value = true;
  try {
    await fetchTaskMiniSave({
      id: form.value.id,
      taskNo: form.value.taskNo || undefined,
      title: shortTitle,
      titleLable: shortTitle,
      comment: title,
      commentLable: form.value.commentLable,
      atUsers: uniqueUserId,
      contentUrl: '/task/taskDetails?taskId=',
      appContentUrl: '/app/index.html#/task/taskDetails?taskId=',
      commentType: form.value.commentType,
      startDate: form.value.startDate,
      deadline: form.value.deadline,
      emergenry: form.value.emergenry,
      label: form.value.label.join('|'),
      memo: form.value.memo,
      nodeName: form.value.nodeName,
      nodeId: form.value.nodeId,
      type: form.value.type,
      oaTaskTeamWorkerList: form.value.oaTaskTeamWorkerList,
      dataFileList: form.value.dataFileList,
      priority: form.value.priority
    });

    message.success('新建成功');
    resetForm();
    refresh.value++;
    await taskMiniStore.refreshAllStats();
  } catch (error: any) {
    message.error(error.message || '新建失败');
  } finally {
    submitLoading.value = false;
  }
}

/** 提交任务 */
async function handleSubmit() {
  submitLoading.value = true;
  try {
    // 合并办理人和抄送人
    if (form.value.ccUserList.length > 0 || form.value.handleUserList.length > 0) {
      form.value.oaTaskTeamWorkerList = [
        ...form.value.oaTaskTeamWorkerList,
        ...form.value.ccUserList,
        ...form.value.handleUserList
      ];
    }

    // 提取@用户
    const re = /data-user-id="([0-9a-fA-F]+)" href=/g;
    const userIdList: string[] = [];
    let result;
    while ((result = re.exec(form.value.commentLable))) {
      userIdList.push(result[1]);
    }
    while ((result = re.exec(form.value.titleLable))) {
      userIdList.push(result[1]);
    }
    const uniqueUserId = [...new Set(userIdList)];

    const title = form.value.titleLable
      .replace(/<[^<>]+>/g, '')
      .replace(/&nbsp;/gi, '')
      .trim();

    await fetchTaskMiniSave({
      id: form.value.id,
      taskNo: form.value.taskNo || undefined,
      title,
      titleLable: form.value.titleLable,
      comment: form.value.comment,
      commentLable: form.value.commentLable,
      atUsers: uniqueUserId,
      contentUrl: '/task/taskDetails?taskId=',
      appContentUrl: '/app/index.html#/task/taskDetails?taskId=',
      commentType: form.value.commentType,
      startDate: form.value.startDate,
      deadline: form.value.deadline,
      emergenry: form.value.emergenry,
      label: form.value.label.join('|'),
      memo: form.value.memo,
      nodeName: form.value.nodeName,
      nodeId: form.value.nodeId,
      type: form.value.type,
      oaTaskTeamWorkerList: form.value.oaTaskTeamWorkerList,
      dataFileList: form.value.dataFileList,
      priority: form.value.priority
    });

    message.success(form.value.id ? '更新成功' : '新建成功');
    rapidFlag.value = true;
    editFlag.value = false;
    resetForm();
    refresh.value++;
    await taskMiniStore.refreshAllStats();
  } catch (error: any) {
    message.error(error.message || '保存失败');
  } finally {
    submitLoading.value = false;
  }
}

/** 日期选择 */
function handleDateChange(value: number | null, index: number) {
  if (value) {
    const date = new Date(value);
    form.value.startDate = `${date.toISOString().slice(0, 10)} 00:00:00`;
    form.value.deadline = `${date.toISOString().slice(0, 10)} 23:59:59`;
  } else {
    form.value.startDate = '';
    form.value.deadline = '';
  }
}

/** 选择用户 */
function handleSelectUser(type: string, index: number) {
  userType.value = type;
  addTaskIndex.value = index;
  userLimit.value = 0;
  userSelectorRef.value?.show();
}

/** 用户选择回调 */
function handleUserSelected(data: any[]) {
  if (!data || data.length === 0) {
    message.info('未选择人员');
    return;
  }

  const index = addTaskIndex.value;

  if (userType.value === 'handle') {
    form.value.handleUserList = data.map(item => ({
      type: 1,
      teamWorker: { id: item.key || item.id },
      ...item
    }));
  } else if (userType.value === 'cc') {
    form.value.ccUserList = data.map(item => ({
      type: 2,
      teamWorker: { id: item.key || item.id },
      ...item
    }));
  }
}

/** 选择清单 */
function handleSelectList(data: any) {
  form.value.nodeName = data.name;
  form.value.nodeId = data.id;
}

/** 选择相关数据 */
function handleSelectData(data: any, obj: any) {
  // 处理相关数据
  message.success('已添加相关数据');
}

/** 上传附件 */
function handleUpload(options: any) {
  const { file } = options;
  if (file.status === 'finished') {
    form.value.dataFileList.push({
      fileName: file.name,
      filePath: file.response?.data?.relativeUrl || ''
    });
  }
  return false;
}

/** 删除附件 */
function handleRemoveFile(index: number) {
  form.value.dataFileList.splice(index, 1);
}

/** 添加标签 */
function handleAddTag(tag: string) {
  if (tag && !form.value.label.includes(tag)) {
    form.value.label.push(tag);
  }
}

/** 删除标签 */
function handleRemoveTag(tag: string) {
  form.value.label = form.value.label.filter(t => t !== tag);
}

/** 添加备注 */
function handleAddMemo() {
  if (!form.value.memo.trim()) {
    message.error('备注内容不能为空');
  } else {
    message.success('添加备注成功');
  }
}

/** 接收任务详情 */
function handleTaskDetail(taskDetail: any) {
  rapidFlag.value = false;
  editFlag.value = true;

  form.value.id = taskDetail.id;
  form.value.taskNo = taskDetail.taskNo;
  form.value.titleLable = taskDetail.titleLable;
  form.value.title = taskDetail.title;
  form.value.commentLable = taskDetail.commentLable;
  form.value.comment = taskDetail.comment;
  form.value.startDate = taskDetail.startDate;
  form.value.deadline = taskDetail.deadline;
  form.value.memo = taskDetail.memo;
  form.value.nodeName = taskDetail.nodeName;
  form.value.nodeId = taskDetail.nodeId;
  form.value.emergenry = taskDetail.emergenry;
  form.value.type = taskDetail.type;
  form.value.priority = taskDetail.priority ? Number(taskDetail.priority) : undefined;
  form.value.commentType = taskDetail.commentType;
  form.value.label = taskDetail.label ? taskDetail.label.split('|') : [];

  // 处理办理人和抄送人
  if (taskDetail.oaTaskTeamWorkerList) {
    const handleArr: any[] = [];
    const ccArr: any[] = [];
    const adminArr: any[] = [];

    taskDetail.oaTaskTeamWorkerList.forEach((item: any) => {
      if (item.type === '1') {
        handleArr.push({
          type: 1,
          teamWorker: { id: item.teamWorker.id },
          ...item.teamWorker
        });
      } else if (item.type === '2') {
        ccArr.push({
          type: 2,
          teamWorker: { id: item.teamWorker.id },
          ...item.teamWorker
        });
      } else {
        adminArr.push(item);
      }
    });

    form.value.handleUserList = handleArr;
    form.value.ccUserList = ccArr;
    form.value.oaTaskTeamWorkerList = adminArr;
  }

  // 处理附件
  if (taskDetail.dataFileList && taskDetail.dataFileList.length > 0) {
    form.value.dataFileList = taskDetail.dataFileList.map((item: any) => ({
      fileName: item.fileName,
      filePath: item.filePath
    }));
  }
}

/** 刷新列表 */
function handleRefresh() {
  refresh.value++;
  taskMiniStore.refreshAllStats();
}
</script>

<template>
  <div class="taskmini-main">
    <!-- 新建任务区域 -->
    <NCard v-if="!rapidFlag || taskMiniStore.config?.newShowTitle === '1'" class="create-card">
      <!-- 标题输入 -->
      <div v-if="taskMiniStore.config?.newShowTitle === '1'" class="form-row">
        <NInput
          v-model:value="form.titleLable"
          type="textarea"
          :rows="2"
          :placeholder="rapidFlag ? '快速新建待办...' : '输入任务标题...'"
          @click="handleClickInput"
        />
      </div>

      <!-- 内容输入 -->
      <div class="form-row" @click="handleClickInput" @keydown="handleKeydown" @keyup="handleKeyup">
        <NInput
          v-model:value="form.commentLable"
          type="textarea"
          :rows="rapidFlag ? 4 : 6"
          :placeholder="rapidFlag ? '输入内容，快速新建待办' : '输入任务内容...'"
        />
      </div>

      <!-- 数据显示区 -->
      <div
        v-show="
          !rapidFlag &&
          (form.startDate ||
            form.deadline ||
            form.label.length > 0 ||
            form.type ||
            form.emergenry ||
            form.priority ||
            form.nodeName ||
            form.dataList ||
            form.dataFileList.length > 0 ||
            form.handleUserList.length > 0 ||
            form.ccUserList.length > 0 ||
            form.memo)
        "
        class="data-preview"
      >
        <div v-if="form.startDate || form.deadline" class="preview-item">
          <span class="label">起止时间：</span>
          {{ form.startDate }} 至 {{ form.deadline }}
        </div>

        <div v-if="form.label.length > 0" class="preview-item">
          <span class="label">标签：</span>
          <NTag v-for="tag in form.label" :key="tag" closable @close="handleRemoveTag(tag)">
            {{ tag }}
          </NTag>
        </div>

        <div v-if="form.type" class="preview-item">
          <span class="label">任务分类：</span>
          {{ taskTypeOptions.find(t => t.value === form.type)?.label }}
        </div>

        <div v-if="form.emergenry" class="preview-item">
          <span class="label">紧急程度：</span>
          <NTag :type="form.emergenry === '3' ? 'error' : form.emergenry === '2' ? 'warning' : 'info'">
            {{ emergenryOptions.find(e => e.value === form.emergenry)?.label }}
          </NTag>
        </div>

        <div v-if="form.priority" class="preview-item">
          <span class="label">优先级：</span>
          <NRate :value="form.priority" readonly />
        </div>

        <div v-if="form.nodeName" class="preview-item">
          <span class="label">工作清单：</span>
          {{ form.nodeName }}
        </div>

        <div v-if="form.handleUserList.length > 0" class="preview-item">
          <span class="label">办理人员：</span>
          <NSpace>
            <div v-for="user in form.handleUserList" :key="user.id" class="user-item">
              <NAvatar :size="24" :src="user.photo ? `/api${user.photo}` : undefined" />
              <span>{{ user.name }}</span>
            </div>
          </NSpace>
        </div>

        <div v-if="form.ccUserList.length > 0" class="preview-item">
          <span class="label">抄送人员：</span>
          <NSpace>
            <div v-for="user in form.ccUserList" :key="user.id" class="user-item">
              <NAvatar :size="24" :src="user.photo ? `/api${user.photo}` : undefined" />
              <span>{{ user.name }}</span>
            </div>
          </NSpace>
        </div>

        <div v-if="form.memo" class="preview-item">
          <span class="label">备注：</span>
          <pre>{{ form.memo }}</pre>
        </div>
      </div>

      <!-- 操作按钮区 -->
      <div v-show="!rapidFlag" class="action-bar">
        <NSpace>
          <!-- 清单 -->
          <NPopover v-if="taskMiniStore.config?.newShowList === '1'" trigger="hover">
            <template #trigger>
              <NButton text>
                <i class="anticon anticon-file-add" />
                工作清单
              </NButton>
            </template>
            <ListSelector @ok="handleSelectList" />
          </NPopover>

          <!-- 时间 -->
          <NPopover v-if="taskMiniStore.config?.newShowSddate === '1'" trigger="hover">
            <template #trigger>
              <NButton text>
                <i class="anticon anticon-clock-circle" />
                起止时间
              </NButton>
            </template>
            <NDatePicker type="daterange" @update:value="handleDateChange" />
          </NPopover>

          <!-- 办理人 -->
          <NButton v-if="taskMiniStore.config?.newShowMember === '1'" text @click="handleSelectUser('handle', 0)">
            <i class="anticon anticon-user-add" />
            办理人员
          </NButton>

          <!-- 抄送人 -->
          <NButton v-if="taskMiniStore.config?.newShowCopyto === '1'" text @click="handleSelectUser('cc', 0)">
            <i class="anticon anticon-share-alt" />
            抄送人员
          </NButton>

          <!-- 分类 -->
          <NPopover v-if="taskMiniStore.config?.newShowType === '1'" trigger="hover">
            <template #trigger>
              <NButton text>
                <i class="anticon anticon-filter" />
                分类
              </NButton>
            </template>
            <NSelect v-model:value="form.type" :options="taskTypeOptions" placeholder="请选择" style="width: 150px" />
          </NPopover>

          <!-- 紧急程度 -->
          <NPopover v-if="taskMiniStore.config?.newShowEmergenry === '1'" trigger="hover">
            <template #trigger>
              <NButton text>
                <i class="anticon anticon-exclamation-circle" />
                紧急程度
              </NButton>
            </template>
            <NSelect
              v-model:value="form.emergenry"
              :options="emergenryOptions"
              placeholder="请选择"
              style="width: 150px"
            />
          </NPopover>

          <!-- 优先级 -->
          <NPopover v-if="taskMiniStore.config?.newShowPriority === '1'" trigger="hover">
            <template #trigger>
              <NButton text>
                <i class="anticon anticon-star" />
                优先级
              </NButton>
            </template>
            <NRate v-model:value="form.priority" />
          </NPopover>

          <!-- 标签 -->
          <NPopover v-if="taskMiniStore.config?.newShowTag === '1'" trigger="click">
            <template #trigger>
              <NButton text>
                <i class="anticon anticon-tags" />
                标签
              </NButton>
            </template>
            <NInput placeholder="输入标签" @keyup.enter="(e: any) => handleAddTag(e.target.value)" />
          </NPopover>

          <!-- 备注 -->
          <NPopover v-if="taskMiniStore.config?.newShowRemark === '1'" trigger="click">
            <template #trigger>
              <NButton text>
                <i class="anticon anticon-edit" />
                备注
              </NButton>
            </template>
            <NInput v-model:value="form.memo" type="textarea" :rows="4" placeholder="请输入备注" style="width: 300px" />
            <div style="text-align: center; padding-top: 8px">
              <NButton size="small" type="primary" @click="handleAddMemo">添加</NButton>
            </div>
          </NPopover>

          <!-- 附件 -->
          <NUpload
            v-if="taskMiniStore.config?.newShowAttach === '1'"
            action="/api/flow/FileUploadServer/uploadFile"
            :before-upload="({ file }) => beforeUploadGuard(file)"
            :data="{ direName: 'task' }"
            :show-upload-list="false"
            @change="handleUpload"
          >
            <NButton text>
              <i class="anticon anticon-paper-clip" />
              上传附件
            </NButton>
          </NUpload>
        </NSpace>

        <NButton type="primary" :loading="submitLoading" @click="handleSubmit">
          {{ editFlag ? '更新' : '提交' }}
        </NButton>
      </div>

      <!-- 快速提交提示 -->
      <div v-if="rapidFlag" class="quick-tip">按 Ctrl + Enter 快速提交</div>
    </NCard>

    <!-- 任务列表 -->
    <TaskMiniList :refresh="refresh" :show-flag="rapidFlag" @task-detail="handleTaskDetail" @refresh="handleRefresh" />

    <!-- 任务详情弹窗 -->
    <TaskMiniDetails @refresh="handleRefresh" />

    <!-- 用户选择器 -->
    <UserSelector ref="userSelectorRef" :limit="userLimit" @ok="handleUserSelected" />

    <!-- 清单选择器 -->
    <ListSelector @ok="handleSelectList" />

    <!-- 数据选择器 -->
    <DataSelector @ok="handleSelectData" />
  </div>
</template>

<style scoped>
.taskmini-main {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.create-card {
  border-radius: 12px;
}

.form-row {
  margin-bottom: 12px;
}

.data-preview {
  background: var(--hover-bg-color);
  border-radius: 8px;
  padding: 12px;
  margin-bottom: 12px;
}

.preview-item {
  margin-bottom: 8px;
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}

.preview-item .label {
  width: 80px;
  text-align: right;
  color: var(--text-3);
}

.preview-item pre {
  margin: 0;
  white-space: pre-wrap;
  word-wrap: break-word;
}

.user-item {
  display: flex;
  align-items: center;
  gap: 4px;
}

.action-bar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding-top: 12px;
  border-top: 1px solid var(--line-color);
}

.quick-tip {
  text-align: center;
  color: var(--text-3);
  font-size: 12px;
  margin-top: 8px;
}
</style>
