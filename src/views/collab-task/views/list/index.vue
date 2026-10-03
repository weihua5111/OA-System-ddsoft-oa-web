<script setup lang="ts">
/**
 * 列表视图（§6.3.5）
 * 全字段表格；多条件筛选；批量编辑（负责人/状态/优先级）；导出 Excel(CSV)
 */
import { computed, h, onMounted, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import { NButton, NCard, NDataTable, NForm, NFormItem, NModal, NSelect, NSpace, NTag, useMessage } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import { assignTask, fetchTaskPage, updateTask, updateTaskStatus } from '@/service/api/collab-task';
import { useCollabTaskStore } from '@/store/modules/collab-task';
import type { Priority, Role, Task, TaskQuery, TaskStatus } from '@/types/api/collab-task';
import { PRIORITY_LABEL, ROLE_LABEL, TASK_STATUS_LABEL } from '@/types/api/collab-task';
import { usePerms } from '@/views/collab-task/composables/usePerms';
import TaskQueryBar from '@/views/collab-task/components/TaskQueryBar.vue';
import TaskStatusTag from '@/views/collab-task/components/TaskStatusTag.vue';
import TaskPriorityTag from '@/views/collab-task/components/TaskPriorityTag.vue';
import UserSelect from '@/views/collab-task/components/UserSelect.vue';

defineOptions({ name: 'CollabTaskViewsList' });

const router = useRouter();
const store = useCollabTaskStore();
const message = useMessage();
/** 权限（F-P4-05：功能/字段显隐，演示角色可切换） */
const { role, can, canField, setDemoRole } = usePerms();
const roleOptions = (Object.entries(ROLE_LABEL) as [Role, string][]).map(([value, label]) => ({ label, value }));
const tasks = ref<Task[]>([]);
const total = ref(0);
const query = ref<TaskQuery>({ page: 1, pageSize: 20 });
const loading = ref(false);
const checkedIds = ref<string[]>([]);

/** 批量编辑 */
const showBatch = ref(false);
const batchType = ref<'assign' | 'status' | 'priority'>('assign');
const batchValue = ref<string>('');

async function load() {
  loading.value = true;
  const res = await fetchTaskPage(query.value);
  tasks.value = res.data.list;
  total.value = res.data.total;
  loading.value = false;
}
onMounted(load);
watch(() => store.version, load);

function onSearch(q: TaskQuery) {
  query.value = { ...query.value, ...q };
  load();
}

/** 全量列定义（字段权限过滤见 columns computed，F-P4-05） */
const allColumns: DataTableColumns<Task> = [
  { type: 'selection', width: 40 },
  { title: '编号', key: 'code', width: 100 },
  {
    title: '标题',
    key: 'title',
    minWidth: 200,
    ellipsis: { tooltip: true },
    render: r =>
      h(
        'a',
        {
          style: 'cursor:pointer;color:#2080f0',
          onClick: () => router.push({ name: 'collab-task_report_detail', params: { id: r.id } })
        },
        r.title
      )
  },
  { title: '状态', key: 'status', width: 100, render: r => h(TaskStatusTag, { status: r.status }) },
  { title: '优先级', key: 'priority', width: 90, render: r => h(TaskPriorityTag, { priority: r.priority }) },
  { title: '负责人', key: 'assigneeName', width: 90, render: r => r.assigneeName || '未分配' },
  { title: '类型', key: 'type', width: 80 },
  { title: '项目', key: 'projectName', width: 110 },
  { title: '计划开始', key: 'planStart', width: 110 },
  { title: '计划截止', key: 'planEnd', width: 110 },
  { title: '工时(h)', key: 'estHours', width: 80 },
  { title: '进度(%)', key: 'progress', width: 80 },
  { title: '创建时间', key: 'createTime', width: 140 }
];

/** 依据字段权限过滤敏感列：普通成员不可见「项目」与「工时」 */
const columns = computed<DataTableColumns<Task>>(() =>
  allColumns.filter(c => {
    if ((c as { key?: string }).key === 'projectName') return canField('project');
    if ((c as { key?: string }).key === 'estHours') return canField('cost');
    return true;
  })
);

function openBatch(type: 'assign' | 'status' | 'priority') {
  if (!checkedIds.value.length) return message.warning('请先勾选任务');
  batchType.value = type;
  batchValue.value = '';
  showBatch.value = true;
}

async function confirmBatch() {
  if (batchValue.value === '') return message.warning('请选择值');
  const ids = [...checkedIds.value];
  // 批量操作并行提交，避免串行逐个调用造成明显延迟
  const jobs =
    batchType.value === 'assign'
      ? ids.map(id => assignTask(id, batchValue.value, '批量转派'))
      : batchType.value === 'status'
        ? ids.map(id => updateTaskStatus(id, batchValue.value as TaskStatus, '批量改状态'))
        : ids.map(id => updateTask(id, { priority: Number(batchValue.value) as Priority }, '批量调整优先级'));
  await Promise.all(jobs);
  message.success(`已批量处理 ${ids.length} 个任务`);
  showBatch.value = false;
  checkedIds.value = [];
  store.bump();
  load();
}

/**
 * 导出 CSV（§6.3.5）
 * 敏感列（工时/项目）按字段权限过滤，防止越权导出成本工时。
 */
function exportCsv() {
  const showCost = canField('cost');
  const showProject = canField('project');
  const header = [
    '编号',
    '标题',
    '状态',
    '优先级',
    '负责人',
    '类型',
    ...(showProject ? ['项目'] : []),
    '计划开始',
    '计划截止',
    ...(showCost ? ['工时(h)'] : []),
    '进度'
  ];
  const rows = tasks.value.map(t => [
    t.code,
    t.title,
    TASK_STATUS_LABEL[t.status],
    PRIORITY_LABEL[t.priority],
    t.assigneeName || '',
    t.type,
    ...(showProject ? [t.projectName || ''] : []),
    t.planStart || '',
    t.planEnd || '',
    ...(showCost ? [String(t.estHours ?? '')] : []),
    `${t.progress}%`
  ]);
  const csv = `\uFEFF${[header, ...rows].map(r => r.map(c => `"${c}"`).join(',')).join('\n')}`;
  const a = document.createElement('a');
  a.download = `tasks-${Date.now()}.csv`;
  a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  a.click();
  message.success('已导出 CSV');
}

const batchOptions = computed(() => {
  if (batchType.value === 'status') return Object.entries(TASK_STATUS_LABEL).map(([v, l]) => ({ label: l, value: v }));
  if (batchType.value === 'priority')
    return (Object.entries(PRIORITY_LABEL) as [string, string][]).map(([v, l]) => ({ label: l, value: String(v) }));
  return [];
});
</script>

<template>
  <div style="display: flex; flex-direction: column; gap: 12px">
    <NCard size="small" :bordered="true">
      <NSpace vertical :size="12">
        <TaskQueryBar @search="onSearch" />
        <NSpace align="center" wrap>
          <NTag size="small" :bordered="false">当前角色</NTag>
          <NSelect
            :value="role"
            :options="roleOptions"
            style="width: 160px"
            @update:value="(r: Role) => setDemoRole(r)"
          />
          <NButton v-if="can('task:assign')" size="small" type="primary" secondary @click="openBatch('assign')">
            批量转派
          </NButton>
          <NButton v-if="can('task:batch')" size="small" secondary @click="openBatch('status')">批量改状态</NButton>
          <NButton v-if="can('task:batch')" size="small" secondary @click="openBatch('priority')">批量改优先级</NButton>
          <NButton size="small" tertiary @click="exportCsv">导出 Excel(CSV)</NButton>
          <span style="font-size: 12px; color: #999">共 {{ total }} 条，已选 {{ checkedIds.length }} 条</span>
          <!-- 右上角新建入口：跳转到任务新建页 -->
          <NButton
            v-if="can('task:create')"
            size="small"
            type="primary"
            style="margin-left: auto"
            @click="router.push({ name: 'collab-task_lifecycle_create' })"
          >
            新建任务
          </NButton>
        </NSpace>
      </NSpace>
    </NCard>

    <NCard size="small" :bordered="true">
      <NDataTable
        :columns="columns"
        :data="tasks"
        :loading="loading"
        :row-key="r => r.id"
        :pagination="{
          page: query.page,
          pageSize: query.pageSize,
          itemCount: total,
          onChange: page => {
            query.page = page;
            load();
          },
          onUpdatePageSize: ps => {
            query.pageSize = ps;
            load();
          },
          showSizePicker: true,
          pageSizes: [10, 20, 50, 100, 200]
        }"
        size="small"
        :checked-row-keys="checkedIds"
        @update:checked-row-keys="keys => (checkedIds = keys)"
      />
    </NCard>

    <!-- 批量编辑弹窗 -->
    <NModal v-model:show="showBatch" preset="card" title="批量操作" style="width: 420px">
      <NForm label-placement="left" label-width="80">
        <NFormItem :label="{ assign: '转派负责人', status: '目标状态', priority: '目标优先级' }[batchType]">
          <UserSelect v-if="batchType === 'assign'" v-model:value="batchValue" />
          <NSelect v-else v-model:value="batchValue" :options="batchOptions" />
        </NFormItem>
      </NForm>
      <template #footer>
        <NSpace justify="end">
          <NButton @click="showBatch = false">取消</NButton>
          <NButton type="primary" @click="confirmBatch">确认</NButton>
        </NSpace>
      </template>
    </NModal>
  </div>
</template>
