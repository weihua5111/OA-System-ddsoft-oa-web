<script setup lang="ts">
/**
 * 定时任务管理弹框
 * 支持：备份任务、导出任务、SQL任务、定时清理
 */
import { computed, h, onMounted, reactive, ref, watch } from 'vue';
import {
  NButton,
  NCard,
  NDataTable,
  NDivider,
  NForm,
  NFormItem,
  NInput,
  NModal,
  NPopconfirm,
  NSelect,
  NSpace,
  NSwitch,
  NTabPane,
  NTabs,
  NTag,
  useMessage
} from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import {
  fetchCreateScheduledTask,
  fetchDeleteScheduledTask,
  fetchRunScheduledTask,
  fetchScheduledTaskList,
  fetchToggleScheduledTask,
  fetchUpdateScheduledTask
} from '@/service/api/database';
import type { ScheduledTask } from '@/service/api/database';

interface Props {
  visible: boolean;
  connectionId: string | null;
}
const props = defineProps<Props>();
const emit = defineEmits<{ (e: 'update:visible', v: boolean): void }>();

const message = useMessage();
const taskList = ref<ScheduledTask[]>([]);
const loading = ref(false);
const modalVisible = ref(false);
const formMode = ref<'create' | 'edit'>('create');
const saving = ref(false);

const formData = reactive<Partial<ScheduledTask>>({
  taskName: '',
  taskType: 'BACKUP',
  cron: '0 2 * * *',
  enabled: true,
  description: ''
});

const taskTypeOptions = [
  { label: '数据库备份', value: 'BACKUP' },
  { label: '数据导出', value: 'EXPORT' },
  { label: 'SQL执行', value: 'SQL' },
  { label: '日志清理', value: 'CLEAN' }
];

const cronPresets = [
  { label: '每天凌晨2点', value: '0 2 * * *' },
  { label: '每周日凌晨3点', value: '0 3 * * 0' },
  { label: '每月1号0点', value: '0 0 1 * *' },
  { label: '每小时', value: '0 * * * *' },
  { label: '每30分钟', value: '*/30 * * * *' }
];

const taskColumns: DataTableColumns<ScheduledTask> = [
  { title: '任务名', key: 'taskName', ellipsis: { tooltip: true } },
  {
    title: '类型',
    key: 'taskType',
    width: 100,
    render: r => {
      const map: Record<string, string> = { BACKUP: '备份', EXPORT: '导出', SQL: 'SQL', CLEAN: '清理' };
      return h(NTag, { size: 'small', type: 'info' }, { default: () => map[r.taskType || 'BACKUP'] });
    }
  },
  { title: 'Cron', key: 'cron', width: 130 },
  {
    title: '启用',
    key: 'enabled',
    width: 70,
    render: r =>
      h(NSwitch, {
        value: r.enabled,
        size: 'small',
        onUpdateValue: (v: boolean) => handleToggle(r, v)
      })
  },
  { title: '上次执行', key: 'lastRunTime', width: 160 },
  {
    title: '上次结果',
    key: 'lastRunStatus',
    width: 90,
    render: r =>
      r.lastRunStatus
        ? h(
            NTag,
            {
              size: 'small',
              type: r.lastRunStatus === 'SUCCESS' ? 'success' : 'error'
            },
            { default: () => (r.lastRunStatus === 'SUCCESS' ? '成功' : '失败') }
          )
        : '-'
  },
  {
    title: '操作',
    key: 'op',
    width: 240,
    fixed: 'right',
    render: r =>
      h(
        NSpace,
        { size: 4 },
        {
          default: () => [
            h(
              NPopconfirm,
              {
                onPositiveClick: () => handleRun(r)
              },
              {
                trigger: () => h(NButton, { size: 'tiny', type: 'primary' }, { default: () => '执行' }),
                default: () => '立即执行一次？'
              }
            ),
            h(NButton, { size: 'tiny', onClick: () => handleEdit(r) }, { default: () => '编辑' }),
            h(
              NPopconfirm,
              {
                onPositiveClick: () => handleDelete(r)
              },
              {
                trigger: () => h(NButton, { size: 'tiny', type: 'error' }, { default: () => '删除' }),
                default: () => '确定删除？'
              }
            )
          ]
        }
      )
  }
];

async function loadTasks() {
  loading.value = true;
  try {
    const list = await fetchScheduledTaskList();
    taskList.value = list || [];
  } catch {
    // 静默
  } finally {
    loading.value = false;
  }
}

async function handleToggle(r: ScheduledTask, enabled: boolean) {
  if (!r.id) return;
  try {
    await fetchToggleScheduledTask(r.id, enabled);
    r.enabled = enabled;
    message.success(enabled ? '已启用' : '已停用');
  } catch {
    message.error('操作失败');
  }
}

async function handleRun(r: ScheduledTask) {
  if (!r.id) return;
  try {
    await fetchRunScheduledTask(r.id);
    message.success('执行完成');
    loadTasks();
  } catch {
    message.error('执行失败');
  }
}

function handleEdit(r: ScheduledTask) {
  Object.assign(formData, r);
  formMode.value = 'edit';
  modalVisible.value = true;
}

function handleDelete(r: ScheduledTask) {
  if (!r.id) return;
  fetchDeleteScheduledTask(r.id)
    .then(() => {
      message.success('已删除');
      loadTasks();
    })
    .catch(() => message.error('删除失败'));
}

function openCreate() {
  formMode.value = 'create';
  Object.assign(formData, {
    taskName: '',
    taskType: 'BACKUP',
    cron: '0 2 * * *',
    enabled: true,
    description: ''
  });
  modalVisible.value = true;
}

async function handleSave() {
  if (!formData.taskName) {
    message.warning('请输入任务名');
    return;
  }
  if (!formData.cron) {
    message.warning('请输入 Cron 表达式');
    return;
  }
  saving.value = true;
  try {
    if (formMode.value === 'create') {
      await fetchCreateScheduledTask({ ...formData, connectionId: props.connectionId || undefined } as ScheduledTask);
    } else {
      await fetchUpdateScheduledTask(formData.id!, formData);
    }
    message.success('保存成功');
    modalVisible.value = false;
    loadTasks();
  } catch {
    message.error('保存失败');
  } finally {
    saving.value = false;
  }
}

watch(
  () => props.visible,
  v => {
    if (v) loadTasks();
  }
);
</script>

<template>
  <NModal
    :show="visible"
    preset="card"
    title="定时任务管理"
    style="width: 1100px; max-width: 95vw"
    @update:show="(v: boolean) => emit('update:visible', v)"
  >
    <NSpace vertical>
      <NSpace>
        <NButton type="primary" @click="openCreate">
          <template #icon>
            <NIcon aria-hidden="true"><i class="i-material-symbols-add" /></NIcon>
          </template>
          新建定时任务
        </NButton>
        <NButton @click="loadTasks">
          <template #icon>
            <NIcon aria-hidden="true"><i class="i-material-symbols-refresh" /></NIcon>
          </template>
          刷新
        </NButton>
      </NSpace>
      <NDataTable :columns="taskColumns" :data="taskList" :bordered="true" size="small" :max-height="500" />
    </NSpace>

    <!-- 编辑/新建弹框 -->
    <NModal
      v-model:show="modalVisible"
      preset="card"
      :title="formMode === 'create' ? '新建定时任务' : '编辑定时任务'"
      style="width: 600px"
    >
      <NForm label-placement="left" label-width="100">
        <NFormItem label="任务名称" required>
          <NInput v-model:value="formData.taskName" placeholder="如：每日数据库备份" />
        </NFormItem>
        <NFormItem label="任务类型" required>
          <NSelect v-model:value="formData.taskType" :options="taskTypeOptions" />
        </NFormItem>
        <NFormItem label="Cron 表达式" required>
          <NInput v-model:value="formData.cron" placeholder="0 2 * * *" />
        </NFormItem>
        <NFormItem label="常用预设">
          <NSpace>
            <NButton v-for="p in cronPresets" :key="p.value" size="tiny" @click="formData.cron = p.value">
              {{ p.label }}
            </NButton>
          </NSpace>
        </NFormItem>
        <NFormItem label="是否启用">
          <NSwitch v-model:value="formData.enabled" />
        </NFormItem>
        <NFormItem label="描述">
          <NInput v-model:value="formData.description" type="textarea" :rows="2" />
        </NFormItem>
      </NForm>
      <template #footer>
        <NSpace justify="end">
          <NButton @click="modalVisible = false">取消</NButton>
          <NButton type="primary" :loading="saving" @click="handleSave">保存</NButton>
        </NSpace>
      </template>
    </NModal>
  </NModal>
</template>
