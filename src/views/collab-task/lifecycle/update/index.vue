<script setup lang="ts">
/**
 * 任务执行与进度（§6.2.4）
 * 状态流转 / 进度填报(百分比+说明) / 工时填报(实际vs预估) / 阻塞标记
 */
import { computed, h, onMounted, ref, watch } from 'vue';
import {
  NButton,
  NCard,
  NDataTable,
  NDivider,
  NForm,
  NFormItem,
  NInput,
  NInputNumber,
  NModal,
  NProgress,
  NSelect,
  NSlider,
  NSpace,
  NTag,
  NText,
  useMessage
} from 'naive-ui';
import {
  addWorklog,
  fetchTaskPage,
  fetchWorklogs,
  markBlocked,
  updateTaskProgress,
  updateTaskStatus
} from '@/service/api/collab-task';
import { useCollabTaskStore } from '@/store/modules/collab-task';
import { usePerms } from '@/views/collab-task/composables/usePerms';
import type { Task, Worklog } from '@/types/api/collab-task';
import { TASK_STATUS_LABEL, TASK_STATUS_NEXT } from '@/types/api/collab-task';
import TaskStatusTag from '@/views/collab-task/components/TaskStatusTag.vue';

defineOptions({ name: 'CollabTaskLifecycleUpdate' });

const store = useCollabTaskStore();
const message = useMessage();
const { can } = usePerms();
const tasks = ref<Task[]>([]);
const showModal = ref(false);
const current = ref<Task | null>(null);
const tab = ref<'progress' | 'worklog' | 'block'>('progress');

const progress = ref(0);
const note = ref('');
const status = ref('');
const workDate = ref(new Date().toISOString().slice(0, 10));
const hours = ref(0);
const workNote = ref('');
const blockReason = ref('');
const worklogs = ref<Worklog[]>([]);

async function load() {
  tasks.value = (await fetchTaskPage({ pageSize: 100 })).data.list;
}
onMounted(load);
watch(() => store.version, load);

function open(row: Task, t: 'progress' | 'worklog' | 'block') {
  current.value = row;
  tab.value = t;
  progress.value = row.progress;
  note.value = '';
  status.value = TASK_STATUS_NEXT[row.status][0] || row.status;
  blockReason.value = row.blockReason || '';
  hours.value = 0;
  workNote.value = '';
  showModal.value = true;
  loadWorklogs(row.id);
}

async function loadWorklogs(taskId: string) {
  worklogs.value = (await fetchWorklogs(taskId)).data;
}

/** 状态流转只列当前状态的合法目标态（与后端状态机对齐，避免触发「非法状态流转」报错） */
const statusOptions = computed(() => {
  const cur = current.value?.status;
  return (cur ? TASK_STATUS_NEXT[cur] : []).map(v => ({ label: TASK_STATUS_LABEL[v], value: v }));
});

async function saveProgress() {
  if (!can('task:update')) {
    message.warning('无相应操作权限');
    return;
  }
  if (!current.value) return;
  await updateTaskProgress(current.value.id, progress.value, note.value || '进度更新');
  message.success('进度已更新');
  store.bump();
  showModal.value = false;
  load();
}

async function saveStatus() {
  const task = current.value;
  if (!task) return;
  if (status.value === task.status) {
    message.warning('请选择要流转的目标状态');
    return;
  }
  if (!TASK_STATUS_NEXT[task.status].includes(status.value as Task['status'])) {
    message.warning(
      `「${TASK_STATUS_LABEL[task.status]}」不能直接流转为「${TASK_STATUS_LABEL[status.value as Task['status']]}」`
    );
    return;
  }
  await updateTaskStatus(task.id, status.value as Task['status']);
  message.success('状态已流转');
  store.bump();
  showModal.value = false;
  load();
}

async function saveWorklog() {
  if (!current.value || !hours.value) {
    message.warning('请填写工时');
    return;
  }
  await addWorklog(current.value.id, { workDate: workDate.value, hours: hours.value, note: workNote.value });
  message.success('工时已填报');
  loadWorklogs(current.value.id);
  store.bump();
}

async function saveBlock() {
  if (!current.value) return;
  if (!blockReason.value.trim()) {
    message.warning('请填写阻塞原因');
    return;
  }
  await markBlocked(current.value.id, blockReason.value);
  message.success('已标记阻塞');
  store.bump();
  showModal.value = false;
  load();
}

const columns = computed(() => [
  { title: '编号', key: 'code', width: 100 },
  {
    title: '任务',
    key: 'title',
    ellipsis: { tooltip: true },
    render: (r: Task) =>
      h(
        'a',
        {
          style: 'cursor:pointer;color:#2080f0',
          onClick: () => {
            // 任务详情统一在新窗口打开详情页
            window.open(`${window.location.origin}/collab-task/report/detail/${r.id}`, '_blank');
          }
        },
        r.title
      )
  },
  { title: '状态', key: 'status', width: 100, render: (r: Task) => h(TaskStatusTag, { status: r.status }) },
  {
    title: '进度',
    key: 'progress',
    width: 130,
    render: (r: Task) => h(NProgress, { type: 'line', percentage: r.progress, height: 10, showIndicator: false })
  },
  {
    title: '工时',
    key: 'hours',
    width: 100,
    render: (r: Task) => h(NText, { depth: 3 }, { default: () => `${r.actualHours ?? 0}/${r.estHours ?? 0}h` })
  },
  {
    title: '操作',
    key: 'actions',
    width: 220,
    fixed: 'right' as const,
    render: (r: Task) =>
      h(
        NSpace,
        { size: 4, wrap: false },
        {
          default: () => [
            h(
              NButton,
              { size: 'tiny', type: 'primary', secondary: true, onClick: () => open(r, 'progress') },
              { default: () => '进度' }
            ),
            h(NButton, { size: 'tiny', secondary: true, onClick: () => open(r, 'worklog') }, { default: () => '工时' }),
            h(
              NButton,
              { size: 'tiny', type: 'warning', secondary: true, onClick: () => open(r, 'block') },
              { default: () => '阻塞' }
            )
          ]
        }
      )
  }
]);
</script>

<template>
  <NCard size="small" :bordered="true" title="任务执行与进度更新">
    <NDataTable :columns="columns" :data="tasks" :row-key="r => r.id" :pagination="{ pageSize: 15 }" size="small" />
  </NCard>

  <NModal v-model:show="showModal" preset="card" :title="`执行更新：${current?.title}`" style="width: 560px">
    <!-- 进度填报 -->
    <template v-if="tab === 'progress'">
      <NSlider v-model:value="progress" :min="0" :max="100" :marks="{ 0: '0%', 50: '50%', 100: '100%' }" />
      <NInput
        v-model:value="note"
        type="textarea"
        :rows="2"
        placeholder="进度说明（可附文字）"
        style="margin-top: 12px"
      />
      <NSpace style="margin-top: 12px" align="center">
        <NText depth="3" style="font-size: 12px">状态流转：</NText>
        <template v-if="statusOptions.length">
          <NSelect v-model:value="status" :options="statusOptions" size="small" style="width: 140px" />
          <NButton size="small" @click="saveStatus">状态流转</NButton>
        </template>
        <NText v-else depth="3" style="font-size: 12px">当前状态无可流转目标</NText>
      </NSpace>
    </template>

    <!-- 工时填报 -->
    <template v-else-if="tab === 'worklog'">
      <NForm label-placement="left" label-width="80">
        <NFormItem label="日期"><NInput v-model:value="workDate" /></NFormItem>
        <NFormItem label="工时(h)"><NInputNumber v-model:value="hours" :min="0" :max="24" /></NFormItem>
        <NFormItem label="说明"><NInput v-model:value="workNote" placeholder="工作内容说明" /></NFormItem>
      </NForm>
      <NButton type="primary" secondary size="small" @click="saveWorklog">提交工时</NButton>
      <NTag v-if="hours > 8" size="small" type="warning" :bordered="false" style="margin-left: 8px">
        单日超标准工时预警
      </NTag>
      <NDivider style="margin: 12px 0" />
      <div v-for="w in worklogs" :key="w.id" style="display: flex; gap: 8px; font-size: 13px; padding: 4px 0">
        <NTag size="small" :bordered="false">{{ w.workDate }}</NTag>
        <span>{{ w.userName }}</span>
        <span style="color: #666">{{ w.hours }}h</span>
        <NText depth="3" ellipsis style="font-size: 12px; max-width: 220px">{{ w.note }}</NText>
      </div>
    </template>

    <!-- 阻塞标记 -->
    <template v-else>
      <NInput v-model:value="blockReason" type="textarea" :rows="3" placeholder="阻塞原因（必填）" />
      <NButton type="warning" style="margin-top: 12px" @click="saveBlock">标记阻塞</NButton>
      <NButton
        v-if="current?.blockReason && statusOptions.some(o => o.value === 'DOING')"
        size="small"
        text
        type="primary"
        style="margin-left: 8px"
        @click="
          status = 'DOING';
          saveStatus();
        "
      >
        解除阻塞并启动
      </NButton>
    </template>

    <template v-if="tab === 'progress'" #footer>
      <NSpace justify="end">
        <NButton @click="showModal = false">关闭</NButton>
        <NButton type="primary" @click="saveProgress">保存进度</NButton>
      </NSpace>
    </template>
  </NModal>
</template>
