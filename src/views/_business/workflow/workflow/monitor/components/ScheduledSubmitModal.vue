<script setup lang="ts">
/**
 * 定时提交管理组件
 * @description 管理流程实例的定时提交任务
 *
 * 功能:
 * 1. 定时提交任务列表
 * 2. 创建定时提交任务
 * 3. 修改/取消定时任务
 * 4. 查看定时任务执行历史
 */
import { computed, h, reactive, ref } from 'vue';
import { watch } from 'vue';
import {
  NButton,
  NCard,
  NDataTable,
  NDatePicker,
  NEmpty,
  NForm,
  NFormItem,
  NGi,
  NGrid,
  NIcon,
  NInput,
  NModal,
  NPopconfirm,
  NSelect,
  NSpace,
  NSwitch,
  NTabPane,
  NTabs,
  NTag,
  NText,
  NTimePicker,
  useMessage
} from 'naive-ui';
import type { DataTableColumns, FormItemRule } from 'naive-ui';
import { AddOutline } from '@vicons/ionicons5';

// ==================== 监听 ====================

/** 监听显示状态变化 */
import { useSubmitGuard } from '@/composables/useSubmitGuard';
import { getLocale } from '@/utils/format';

const props = defineProps<Props>();

const emit = defineEmits<{
  (e: 'update:visible', value: boolean): void;
  (e: 'create-task', data: TaskFormData): Promise<void>;
  (e: 'cancel-task', taskId: string): Promise<void>;
  (e: 'execute-now', taskId: string): Promise<void>;
}>();

defineOptions({ name: 'ScheduledSubmitModal' });

// ==================== 类型定义 ====================

/** 定时提交任务 */
interface ScheduledTask {
  id: string;
  instId: string;
  instName: string;
  sn: string;
  stepId: string;
  stepName: string;
  targetStepId?: string;
  targetStepName?: string;
  executeTime: string;
  cronExpression?: string;
  status: 'pending' | 'executing' | 'completed' | 'cancelled' | 'failed';
  statusText: string;
  statusType: 'info' | 'success' | 'warning' | 'error' | 'default';
  retryCount: number;
  lastExecuteTime?: string;
  nextExecuteTime?: string;
  remark?: string;
}

/** 定时任务表单 */
interface TaskFormData {
  executeTime: number | null;
  targetStepId?: string;
  remark?: string;
}

// ==================== Props & Emits ====================

interface Props {
  visible: boolean;
  instId?: string;
  instName?: string;
  currentStepId?: string;
  currentStepName?: string;
  targetSteps?: Array<{ label: string; value: string }>;
}

// ==================== 常量 ====================

/** 状态映射 */
const STATUS_MAP = {
  pending: { text: '待执行', type: 'info' as const },
  executing: { text: '执行中', type: 'warning' as const },
  completed: { text: '已完成', type: 'success' as const },
  cancelled: { text: '已取消', type: 'default' as const },
  failed: { text: '执行失败', type: 'error' as const }
};

// ==================== 状态 ====================

const message = useMessage();

/** 加载状态 */
const loading = ref(false);
const submitting = ref(false);

/** 任务列表（模拟数据） */
const taskList = ref<ScheduledTask[]>([]);

/** 当前Tab */
const currentTab = ref('tasks');

/** 表单数据 */
const formData = reactive<TaskFormData>({
  executeTime: null,
  targetStepId: undefined,
  remark: ''
});

/** 表单验证 */
const formRef = ref();

/** 表单验证规则 */
const rules: Record<string, FormItemRule[]> = {
  executeTime: [{ required: true, type: 'number', message: '请选择执行时间', trigger: 'blur' }]
};

/**
 * 20261104-chenweihua：写操作「按钮级」在途互斥。
 * 请求层的防重复提交拦截已整体删除（只比对 url + 请求体，误伤参数挂在 query 上的写接口），
 * 这里补回点击这一层：上一条「立即执行 / 取消定时任务」还没回来就再点，直接忽略，
 * submitting 同时绑到对应按钮的 loading 上给出反馈。声明放在表格列之前，列渲染要用。
 */
const { submitting: executeSubmitting, guard: guardExecuteNow } = useSubmitGuard();
const { submitting: cancelSubmitting, guard: guardCancelTask } = useSubmitGuard();

/** 取消任务 */
const handleCancelTask = guardCancelTask(async (task: ScheduledTask) => {
  try {
    await emit('cancel-task', task.id);
    message.success('定时任务已取消');
    loadTaskList();
  } catch (error: any) {
    message.error(error.message || '取消失败');
  }
});

/** 立即执行 */
const handleExecuteNow = guardExecuteNow(async (task: ScheduledTask) => {
  try {
    await emit('execute-now', task.id);
    message.success('任务已开始执行');
    loadTaskList();
  } catch (error: any) {
    message.error(error.message || '执行失败');
  }
});

/** 表格列定义 */
const columns = computed<DataTableColumns<ScheduledTask>>(() => [
  {
    title: '任务ID',
    key: 'id',
    width: 100,
    ellipsis: { tooltip: true }
  },
  {
    title: '目标步骤',
    key: 'stepName',
    width: 120,
    render: row => row.targetStepName || row.stepName || '-'
  },
  {
    title: '执行时间',
    key: 'executeTime',
    width: 180
  },
  {
    title: '状态',
    key: 'status',
    width: 100,
    render: row => {
      const status = STATUS_MAP[row.status];
      return h(NTag, { type: status.type, size: 'small' }, { default: () => status.text });
    }
  },
  {
    title: '下次执行',
    key: 'nextExecuteTime',
    width: 180,
    render: row => row.nextExecuteTime || '-'
  },
  {
    title: '备注',
    key: 'remark',
    ellipsis: { tooltip: true }
  },
  {
    title: '操作',
    key: 'actions',
    width: 180,
    fixed: 'right',
    render: row => {
      const buttons = [];

      if (row.status === 'pending') {
        buttons.push(
          h(
            NButton,
            {
              size: 'small',
              type: 'primary',
              loading: executeSubmitting.value,
              onClick: () => handleExecuteNow(row)
            },
            {
              default: () => '立即执行'
            }
          )
        );
        buttons.push(
          h(
            NPopconfirm,
            {
              onPositiveClick: () => handleCancelTask(row)
            },
            {
              trigger: () =>
                h(
                  NButton,
                  { size: 'small', type: 'error', loading: cancelSubmitting.value },
                  { default: () => '取消' }
                ),
              default: () => '确认取消该定时任务？'
            }
          )
        );
      } else if (row.status === 'failed') {
        buttons.push(
          h(
            NButton,
            {
              size: 'small',
              onClick: () => handleRetryTask(row)
            },
            {
              default: () => '重试'
            }
          )
        );
      }

      return h(NSpace, { size: 'small' }, { default: () => buttons });
    }
  }
]);

// ==================== 方法 ====================

/** 加载任务列表 */
async function loadTaskList() {
  if (!props.instId) return;

  loading.value = true;
  try {
    // 模拟加载数据
    taskList.value = [
      {
        id: 'T001',
        instId: props.instId,
        instName: props.instName || '流程实例',
        sn: 'SN202401001',
        stepId: 'step1',
        stepName: props.currentStepName || '当前步骤',
        executeTime: new Date(Date.now() + 3600000).toLocaleString(getLocale()),
        status: 'pending',
        statusText: '待执行',
        statusType: 'info',
        retryCount: 0,
        nextExecuteTime: new Date(Date.now() + 3600000).toLocaleString(getLocale()),
        remark: '定时提交到下一步'
      }
    ];
  } finally {
    loading.value = false;
  }
}

/** 创建定时任务 */
async function handleCreateTask() {
  // 20261104-chenweihua：请求层判重已删除，创建定时任务连点会排下两条任务，
  // 复用既有的 submitting 做在途互斥（确定按钮已绑 :loading，finally 里复位）。
  if (submitting.value) return;
  try {
    await formRef.value?.validate();
  } catch {
    return;
  }

  submitting.value = true;
  try {
    await emit('create-task', { ...formData });
    message.success('定时任务创建成功');
    resetForm();
    loadTaskList();
  } catch (error: any) {
    message.error(error.message || '创建失败');
  } finally {
    submitting.value = false;
  }
}

/** 重试任务 */
async function handleRetryTask(task: ScheduledTask) {
  message.info('重试功能开发中');
}

/** 重置表单 */
function resetForm() {
  formData.executeTime = null;
  formData.targetStepId = undefined;
  formData.remark = '';
}

/** 关闭弹窗 */
function handleClose() {
  emit('update:visible', false);
}

/** 处理时间变化 */
function handleTimeChange(value: number | null) {
  formData.executeTime = value;
}
watch(
  () => props.visible,
  val => {
    if (val) {
      loadTaskList();
    }
  }
);
</script>

<template>
  <NModal
    :show="visible"
    preset="card"
    title="定时提交管理"
    style="width: 900px; max-width: 90vw"
    :mask-closable="false"
    @close="handleClose"
  >
    <NTabs v-model:value="currentTab" type="line">
      <!-- 定时任务列表 -->
      <NTabPane name="tasks" tab="定时任务">
        <div class="task-list-container">
          <div class="list-header">
            <NText strong>定时提交任务列表</NText>
            <NButton type="primary" @click="currentTab = 'create'">
              <template #icon>
                <NIcon aria-hidden="true"><AddOutline /></NIcon>
              </template>
              创建定时任务
            </NButton>
          </div>

          <NDataTable
            :columns="columns"
            :data="taskList"
            :loading="loading"
            :pagination="false"
            :row-key="(row: ScheduledTask) => row.id"
            size="small"
          />

          <NEmpty v-if="taskList.length === 0 && !loading" description="暂无定时任务">
            <template #extra>
              <NButton type="primary" @click="currentTab = 'create'">创建第一个定时任务</NButton>
            </template>
          </NEmpty>
        </div>
      </NTabPane>

      <!-- 创建定时任务 -->
      <NTabPane name="create" tab="创建任务">
        <div class="create-task-container">
          <NGrid :cols="2" :x-gap="24">
            <NGi :span="2">
              <NAlert type="info" :show-icon="false" style="margin-bottom: 16px">
                <NSpace vertical>
                  <NText>流程实例：{{ instName || instId }}</NText>
                  <NText>当前步骤：{{ currentStepName || currentStepId || '-' }}</NText>
                </NSpace>
              </NAlert>
            </NGi>

            <NGi>
              <NFormItem label="执行时间" required>
                <NDatePicker
                  v-model:value="formData.executeTime"
                  type="datetime"
                  style="width: 100%"
                  placeholder="选择执行时间"
                  @update:value="handleTimeChange"
                />
              </NFormItem>
            </NGi>

            <NGi>
              <NFormItem label="目标步骤">
                <NSelect
                  v-model:value="formData.targetStepId"
                  :options="targetSteps"
                  placeholder="不选择则按默认流程提交"
                  clearable
                />
              </NFormItem>
            </NGi>

            <NGi :span="2">
              <NFormItem label="备注">
                <NInput v-model:value="formData.remark" type="textarea" :rows="3" placeholder="添加任务备注（可选）" />
              </NFormItem>
            </NGi>
          </NGrid>

          <div class="form-actions">
            <NSpace justify="center">
              <NButton @click="currentTab = 'tasks'">取消</NButton>
              <NButton type="primary" :loading="submitting" @click="handleCreateTask">
                <template #icon>
                  <Icon icon="ion:-clock-outline" aria-hidden="true" />
                </template>
                创建定时任务
              </NButton>
            </NSpace>
          </div>
        </div>
      </NTabPane>

      <!-- 执行历史 -->
      <NTabPane name="history" tab="执行历史">
        <div class="history-container">
          <NAlert type="info" :show-icon="false">执行历史功能开发中，可查看定时任务的执行记录和结果</NAlert>
          <NEmpty description="暂无执行历史记录" style="margin-top: 48px" />
        </div>
      </NTabPane>
    </NTabs>
  </NModal>
</template>

<style scoped lang="scss">
.task-list-container {
  padding: 8px 0;
}

.list-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 16px;
}

.create-task-container {
  padding: 16px 0;
}

.form-actions {
  margin-top: 24px;
  padding-top: 16px;
  border-top: 1px solid var(--n-border-color);
}

.history-container {
  padding: 16px 0;
}
</style>
