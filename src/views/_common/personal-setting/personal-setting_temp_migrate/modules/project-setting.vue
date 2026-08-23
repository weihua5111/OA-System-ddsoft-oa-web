<script setup lang="ts">
import { reactive, ref, shallowRef, onMounted } from 'vue';
import {
  NCard,
  NGrid,
  NGi,
  NSwitch,
  NButton,
  NSpin,
  NSpace,
  NDivider,
  useMessage
} from 'naive-ui';
import { $t } from '@/locales';

defineOptions({
  name: 'ProjectSetting'
});

const message = useMessage();
const loading = ref(false);
const saving = shallowRef(false);

// ========== 接口定义 ==========
interface TaskFormField {
  /** 优先级 */
  priority: boolean;
  /** 相关项目 */
  relatedProject: boolean;
  /** 相关目标 */
  relatedTarget: boolean;
  /** 相关阶段 */
  relatedStage: boolean;
  /** 子任务 */
  subTask: boolean;
  /** 父任务 */
  parentTask: boolean;
  /** 开启评论 */
  enableComment: boolean;
  /** 相关数据 */
  relatedData: boolean;
  /** 任务类型 */
  taskType: boolean;
  /** 紧急程度 */
  urgency: boolean;
  /** 开启目标 */
  enableTarget: boolean;
  /** 完成操作人 */
  completeOperator: boolean;
  /** 工时 */
  workHours: boolean;
  /** OKR目标 */
  okrTarget: boolean;
  /** 手写 */
  handwriting: boolean;
  /** 备注 */
  remark: boolean;
  /** 选择清单 */
  selectChecklist: boolean;
  /** 期限任务 */
  deadlineTask: boolean;
  /** 标签 */
  tag: boolean;
  /** 抄送人 */
  ccPerson: boolean;
}

interface ProjectFormField {
  /** 优先级 */
  priority: boolean;
  /** 相关项目 */
  relatedProject: boolean;
  /** 相关目标 */
  relatedTarget: boolean;
  /** 相关阶段 */
  relatedStage: boolean;
  /** 子项目 */
  subProject: boolean;
  /** 父项目 */
  parentProject: boolean;
  /** 开启评论 */
  enableComment: boolean;
  /** 相关数据 */
  relatedData: boolean;
  /** 项目类型 */
  projectType: boolean;
  /** 重要程度 */
  importance: boolean;
  /** 开启目标 */
  enableTarget: boolean;
  /** 监督人 */
  monitorPerson: boolean;
  /** 工时 */
  workHours: boolean;
  /** 对应客户 */
  relatedCustomer: boolean;
  /** 客户类型 */
  customerType: boolean;
  /** 标签 */
  tag: boolean;
  /** OKR目标 */
  okrTarget: boolean;
}

interface ProjectTaskConfig {
  taskFormFields: TaskFormField;
  projectFormFields: ProjectFormField;
}

// ========== 任务新建表单字段开启设置 ==========
const taskFormFields = reactive<TaskFormField>({
  priority: true,
  relatedProject: true,
  relatedTarget: true,
  relatedStage: true,
  subTask: true,
  parentTask: true,
  enableComment: true,
  relatedData: true,
  taskType: true,
  urgency: true,
  enableTarget: true,
  completeOperator: true,
  workHours: true,
  okrTarget: true,
  handwriting: true,
  remark: true,
  selectChecklist: true,
  deadlineTask: true,
  tag: true,
  ccPerson: true
});

// ========== 项目新建表单字段开启设置 ==========
const projectFormFields = reactive<ProjectFormField>({
  priority: true,
  relatedProject: true,
  relatedTarget: true,
  relatedStage: true,
  subProject: true,
  parentProject: true,
  enableComment: true,
  relatedData: true,
  projectType: true,
  importance: true,
  enableTarget: true,
  monitorPerson: true,
  workHours: true,
  relatedCustomer: true,
  customerType: true,
  tag: true,
  okrTarget: true
});

// ========== 数据加载 ==========
async function loadData() {
  loading.value = true;
  try {
    // TODO: 调用后台接口获取项目任务配置
    // const res = await fetchGetProjectTaskConfig();
    // if (res.data) {
    //   Object.assign(configData, res.data);
    // }
  } finally {
    loading.value = false;
  }
}

// ========== 保存任务表单配置 ==========
async function handleSaveTaskForm() {
  if (saving.value) return;
  saving.value = true;
  try {
    // TODO: 调用后台接口保存任务表单配置
    // const { error } = await fetchSaveTaskFormConfig(taskFormFields);
    // if (!error) {
    message.success($t('common.saveSuccess'));
    // }
  } finally {
    saving.value = false;
  }
}

// ========== 保存项目表单配置 ==========
async function handleSaveProjectForm() {
  if (saving.value) return;
  saving.value = true;
  try {
    // TODO: 调用后台接口保存项目表单配置
    // const { error } = await fetchSaveProjectFormConfig(projectFormFields);
    // if (!error) {
    message.success($t('common.saveSuccess'));
    // }
  } finally {
    saving.value = false;
  }
}

// ========== 保存全部配置 ==========
async function handleSaveAll() {
  if (saving.value) return;
  saving.value = true;
  try {
    const configData: ProjectTaskConfig = {
      taskFormFields,
      projectFormFields
    };
    // TODO: 调用后台接口保存全部配置
    // const { error } = await fetchSaveProjectTaskConfig(configData);
    // if (!error) {
    message.success($t('common.saveSuccess'));
    // }
  } finally {
    saving.value = false;
  }
}

// ========== 重置任务表单配置 ==========
function handleResetTaskForm() {
  taskFormFields.priority = true;
  taskFormFields.relatedProject = true;
  taskFormFields.relatedTarget = true;
  taskFormFields.relatedStage = true;
  taskFormFields.subTask = true;
  taskFormFields.parentTask = true;
  taskFormFields.enableComment = true;
  taskFormFields.relatedData = true;
  taskFormFields.taskType = true;
  taskFormFields.urgency = true;
  taskFormFields.enableTarget = true;
  taskFormFields.completeOperator = true;
  taskFormFields.workHours = true;
  taskFormFields.okrTarget = true;
  taskFormFields.handwriting = true;
  taskFormFields.remark = true;
  taskFormFields.selectChecklist = true;
  taskFormFields.deadlineTask = true;
  taskFormFields.tag = true;
  taskFormFields.ccPerson = true;
  message.success($t('common.resetSuccess'));
}

// ========== 重置项目表单配置 ==========
function handleResetProjectForm() {
  projectFormFields.priority = true;
  projectFormFields.relatedProject = true;
  projectFormFields.relatedTarget = true;
  projectFormFields.relatedStage = true;
  projectFormFields.subProject = true;
  projectFormFields.parentProject = true;
  projectFormFields.enableComment = true;
  projectFormFields.relatedData = true;
  projectFormFields.projectType = true;
  projectFormFields.importance = true;
  projectFormFields.enableTarget = true;
  projectFormFields.monitorPerson = true;
  projectFormFields.workHours = true;
  projectFormFields.relatedCustomer = true;
  projectFormFields.customerType = true;
  projectFormFields.tag = true;
  projectFormFields.okrTarget = true;
  message.success($t('common.resetSuccess'));
}

onMounted(() => {
  loadData();
});
</script>

<template>
  <NSpin :show="loading">
    <NCard :bordered="false" size="small" class="mb-16px">
      <template #header>
        <span class="text-16px font-500">{{ $t('page.personalSetting.project.projectTaskConfig') }}</span>
      </template>
      <template #header-extra>
        <NSpace>
          <NButton size="small" @click="handleResetTaskForm">
            {{ $t('common.reset') }}
          </NButton>
          <NButton type="primary" size="small" :loading="saving" @click="handleSaveTaskForm">
            {{ $t('common.save') }}
          </NButton>
        </NSpace>
      </template>

      <!-- 任务新建表单字段开启设置 -->
      <NDivider>
        {{ $t('page.personalSetting.project.taskFormFields') }}
      </NDivider>
      <NGrid :cols="2" :x-gap="24" :y-gap="16">
        <NGi>
          <NSpace justify="space-between">
            <span>{{ $t('page.personalSetting.project.priority') }}</span>
            <NSwitch v-model:value="taskFormFields.priority" />
          </NSpace>
        </NGi>
        <NGi>
          <NSpace justify="space-between">
            <span>{{ $t('page.personalSetting.project.relatedProject') }}</span>
            <NSwitch v-model:value="taskFormFields.relatedProject" />
          </NSpace>
        </NGi>
        <NGi>
          <NSpace justify="space-between">
            <span>{{ $t('page.personalSetting.project.relatedTarget') }}</span>
            <NSwitch v-model:value="taskFormFields.relatedTarget" />
          </NSpace>
        </NGi>
        <NGi>
          <NSpace justify="space-between">
            <span>{{ $t('page.personalSetting.project.relatedStage') }}</span>
            <NSwitch v-model:value="taskFormFields.relatedStage" />
          </NSpace>
        </NGi>
        <NGi>
          <NSpace justify="space-between">
            <span>{{ $t('page.personalSetting.project.subTask') }}</span>
            <NSwitch v-model:value="taskFormFields.subTask" />
          </NSpace>
        </NGi>
        <NGi>
          <NSpace justify="space-between">
            <span>{{ $t('page.personalSetting.project.parentTask') }}</span>
            <NSwitch v-model:value="taskFormFields.parentTask" />
          </NSpace>
        </NGi>
        <NGi>
          <NSpace justify="space-between">
            <span>{{ $t('page.personalSetting.project.enableComment') }}</span>
            <NSwitch v-model:value="taskFormFields.enableComment" />
          </NSpace>
        </NGi>
        <NGi>
          <NSpace justify="space-between">
            <span>{{ $t('page.personalSetting.project.relatedData') }}</span>
            <NSwitch v-model:value="taskFormFields.relatedData" />
          </NSpace>
        </NGi>
        <NGi>
          <NSpace justify="space-between">
            <span>{{ $t('page.personalSetting.project.taskType') }}</span>
            <NSwitch v-model:value="taskFormFields.taskType" />
          </NSpace>
        </NGi>
        <NGi>
          <NSpace justify="space-between">
            <span>{{ $t('page.personalSetting.project.urgency') }}</span>
            <NSwitch v-model:value="taskFormFields.urgency" />
          </NSpace>
        </NGi>
        <NGi>
          <NSpace justify="space-between">
            <span>{{ $t('page.personalSetting.project.enableTarget') }}</span>
            <NSwitch v-model:value="taskFormFields.enableTarget" />
          </NSpace>
        </NGi>
        <NGi>
          <NSpace justify="space-between">
            <span>{{ $t('page.personalSetting.project.completeOperator') }}</span>
            <NSwitch v-model:value="taskFormFields.completeOperator" />
          </NSpace>
        </NGi>
        <NGi>
          <NSpace justify="space-between">
            <span>{{ $t('page.personalSetting.project.workHours') }}</span>
            <NSwitch v-model:value="taskFormFields.workHours" />
          </NSpace>
        </NGi>
        <NGi>
          <NSpace justify="space-between">
            <span>{{ $t('page.personalSetting.project.okrTarget') }}</span>
            <NSwitch v-model:value="taskFormFields.okrTarget" />
          </NSpace>
        </NGi>
        <NGi>
          <NSpace justify="space-between">
            <span>{{ $t('page.personalSetting.project.handwriting') }}</span>
            <NSwitch v-model:value="taskFormFields.handwriting" />
          </NSpace>
        </NGi>
        <NGi>
          <NSpace justify="space-between">
            <span>{{ $t('page.personalSetting.project.remark') }}</span>
            <NSwitch v-model:value="taskFormFields.remark" />
          </NSpace>
        </NGi>
        <NGi>
          <NSpace justify="space-between">
            <span>{{ $t('page.personalSetting.project.selectChecklist') }}</span>
            <NSwitch v-model:value="taskFormFields.selectChecklist" />
          </NSpace>
        </NGi>
        <NGi>
          <NSpace justify="space-between">
            <span>{{ $t('page.personalSetting.project.deadlineTask') }}</span>
            <NSwitch v-model:value="taskFormFields.deadlineTask" />
          </NSpace>
        </NGi>
        <NGi>
          <NSpace justify="space-between">
            <span>{{ $t('page.personalSetting.project.tag') }}</span>
            <NSwitch v-model:value="taskFormFields.tag" />
          </NSpace>
        </NGi>
        <NGi>
          <NSpace justify="space-between">
            <span>{{ $t('page.personalSetting.project.ccPerson') }}</span>
            <NSwitch v-model:value="taskFormFields.ccPerson" />
          </NSpace>
        </NGi>
      </NGrid>
    </NCard>

    <NCard :bordered="false" size="small">
      <template #header>
        <span class="text-16px font-500">{{ $t('page.personalSetting.project.projectFormFields') }}</span>
      </template>
      <template #header-extra>
        <NSpace>
          <NButton size="small" @click="handleResetProjectForm">
            {{ $t('common.reset') }}
          </NButton>
          <NButton type="primary" size="small" :loading="saving" @click="handleSaveProjectForm">
            {{ $t('common.save') }}
          </NButton>
        </NSpace>
      </template>

      <!-- 项目新建表单字段开启设置 -->
      <NGrid :cols="2" :x-gap="24" :y-gap="16">
        <NGi>
          <NSpace justify="space-between">
            <span>{{ $t('page.personalSetting.project.priority') }}</span>
            <NSwitch v-model:value="projectFormFields.priority" />
          </NSpace>
        </NGi>
        <NGi>
          <NSpace justify="space-between">
            <span>{{ $t('page.personalSetting.project.relatedProject') }}</span>
            <NSwitch v-model:value="projectFormFields.relatedProject" />
          </NSpace>
        </NGi>
        <NGi>
          <NSpace justify="space-between">
            <span>{{ $t('page.personalSetting.project.relatedTarget') }}</span>
            <NSwitch v-model:value="projectFormFields.relatedTarget" />
          </NSpace>
        </NGi>
        <NGi>
          <NSpace justify="space-between">
            <span>{{ $t('page.personalSetting.project.relatedStage') }}</span>
            <NSwitch v-model:value="projectFormFields.relatedStage" />
          </NSpace>
        </NGi>
        <NGi>
          <NSpace justify="space-between">
            <span>{{ $t('page.personalSetting.project.subProject') }}</span>
            <NSwitch v-model:value="projectFormFields.subProject" />
          </NSpace>
        </NGi>
        <NGi>
          <NSpace justify="space-between">
            <span>{{ $t('page.personalSetting.project.parentProject') }}</span>
            <NSwitch v-model:value="projectFormFields.parentProject" />
          </NSpace>
        </NGi>
        <NGi>
          <NSpace justify="space-between">
            <span>{{ $t('page.personalSetting.project.enableComment') }}</span>
            <NSwitch v-model:value="projectFormFields.enableComment" />
          </NSpace>
        </NGi>
        <NGi>
          <NSpace justify="space-between">
            <span>{{ $t('page.personalSetting.project.relatedData') }}</span>
            <NSwitch v-model:value="projectFormFields.relatedData" />
          </NSpace>
        </NGi>
        <NGi>
          <NSpace justify="space-between">
            <span>{{ $t('page.personalSetting.project.projectType') }}</span>
            <NSwitch v-model:value="projectFormFields.projectType" />
          </NSpace>
        </NGi>
        <NGi>
          <NSpace justify="space-between">
            <span>{{ $t('page.personalSetting.project.importance') }}</span>
            <NSwitch v-model:value="projectFormFields.importance" />
          </NSpace>
        </NGi>
        <NGi>
          <NSpace justify="space-between">
            <span>{{ $t('page.personalSetting.project.enableTarget') }}</span>
            <NSwitch v-model:value="projectFormFields.enableTarget" />
          </NSpace>
        </NGi>
        <NGi>
          <NSpace justify="space-between">
            <span>{{ $t('page.personalSetting.project.monitorPerson') }}</span>
            <NSwitch v-model:value="projectFormFields.monitorPerson" />
          </NSpace>
        </NGi>
        <NGi>
          <NSpace justify="space-between">
            <span>{{ $t('page.personalSetting.project.workHours') }}</span>
            <NSwitch v-model:value="projectFormFields.workHours" />
          </NSpace>
        </NGi>
        <NGi>
          <NSpace justify="space-between">
            <span>{{ $t('page.personalSetting.project.relatedCustomer') }}</span>
            <NSwitch v-model:value="projectFormFields.relatedCustomer" />
          </NSpace>
        </NGi>
        <NGi>
          <NSpace justify="space-between">
            <span>{{ $t('page.personalSetting.project.customerType') }}</span>
            <NSwitch v-model:value="projectFormFields.customerType" />
          </NSpace>
        </NGi>
        <NGi>
          <NSpace justify="space-between">
            <span>{{ $t('page.personalSetting.project.tag') }}</span>
            <NSwitch v-model:value="projectFormFields.tag" />
          </NSpace>
        </NGi>
        <NGi>
          <NSpace justify="space-between">
            <span>{{ $t('page.personalSetting.project.okrTarget') }}</span>
            <NSwitch v-model:value="projectFormFields.okrTarget" />
          </NSpace>
        </NGi>
      </NGrid>
    </NCard>
  </NSpin>
</template>

<style scoped>
</style>
