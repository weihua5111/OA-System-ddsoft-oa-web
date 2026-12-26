<script setup lang="ts">
/**
 * 管控操作（§6.5.3）
 * 结束(填原因)/删除(回收站)/暂停/启动/修改状态/批量延期；均留痕
 */
import { computed, h, onMounted, ref, watch } from 'vue';
import {
  NButton,
  NCard,
  NDataTable,
  NInput,
  NInputNumber,
  NModal,
  NSelect,
  NSpace,
  NTag,
  NText,
  useMessage
} from 'naive-ui';
import { deleteTask, fetchTaskPage, updateTask, updateTaskStatus } from '@/service/api/collab-task';
import { useCollabTaskStore } from '@/store/modules/collab-task';
import type { Task, TaskStatus } from '@/types/api/collab-task';
import { TASK_STATUS_LABEL, TASK_STATUS_NEXT } from '@/types/api/collab-task';
import TaskStatusTag from '@/views/collab-task/components/TaskStatusTag.vue';
import { usePerms } from '@/views/collab-task/composables/usePerms';

defineOptions({ name: 'CollabTaskMonitorOps' });

const store = useCollabTaskStore();
const message = useMessage();
const tasks = ref<Task[]>([]);
const checkedIds = ref<string[]>([]);

/** 操作弹窗 */
const showModal = ref(false);
const opType = ref<'END' | 'PAUSE' | 'START' | 'VOID' | 'STATUS' | 'DELAY'>('STATUS');
const targetStatus = ref<TaskStatus>('DONE');
const reason = ref('');
const delayDays = ref(3);
const current = ref<Task | null>(null);

async function load() {
  tasks.value = (await fetchTaskPage({ pageSize: 200 })).data.list;
}
onMounted(load);
watch(() => store.version, load);

const { can } = usePerms();

/** 本次操作要流转到的目标态（延期无目标态，返回 null） */
const opTarget = computed<TaskStatus | null>(() => {
  if (opType.value === 'END') return 'DONE';
  if (opType.value === 'VOID') return 'VOID';
  if (opType.value === 'PAUSE') return 'PAUSED';
  if (opType.value === 'START') return 'DOING';
  if (opType.value === 'STATUS') return targetStatus.value;
  return null;
});

/** 操作对象：单行操作取当前行，否则取勾选集合 */
function opIds(): string[] {
  return current.value ? [current.value.id] : checkedIds.value;
}

/** 只保留当前状态允许流转到目标态的任务（与后端状态机对齐，避免触发「非法状态流转」报错） */
function allowedIds(ids: string[], target: TaskStatus): string[] {
  return ids.filter(id => {
    const t = tasks.value.find(x => x.id === id);
    if (!t) return false;
    return TASK_STATUS_NEXT[t.status].includes(target);
  });
}

function opReason(): string | undefined {
  if (reason.value) return reason.value;
  if (opType.value === 'PAUSE') return '上级暂停';
  if (opType.value === 'START') return '上级启动';
  if (opType.value === 'STATUS') return '上级改状态';
  return undefined;
}

/** 改状态选项：只列所选任务当前可流转到的目标态并集 */
const statusOptions = computed(() => {
  const reachable = new Set<TaskStatus>();
  opIds().forEach(id => {
    const t = tasks.value.find(x => x.id === id);
    if (t) TASK_STATUS_NEXT[t.status].forEach(s => reachable.add(s));
  });
  return [...reachable].map(v => ({ label: TASK_STATUS_LABEL[v], value: v }));
});

function openOp(type: typeof opType.value, row?: Task) {
  if (!can('task:update')) {
    message.warning('无任务编辑权限');
    return;
  }
  current.value = row || null;
  opType.value = type;
  reason.value = '';
  targetStatus.value = statusOptions.value[0]?.value ?? 'DONE';
  delayDays.value = 3;
  showModal.value = true;
}

async function confirmOp() {
  const ids = opIds();
  if (!ids.length) {
    message.warning('请选择任务');
    return;
  }
  if (['END', 'VOID'].includes(opType.value) && !reason.value.trim()) {
    message.warning('结束/作废需填写原因');
    return;
  }
  const target = opTarget.value;
  let done = ids.length;
  if (target) {
    const allowed = allowedIds(ids, target);
    if (!allowed.length) {
      message.warning(`所选任务当前状态均不能流转为「${TASK_STATUS_LABEL[target]}」`);
      return;
    }
    if (allowed.length < ids.length) {
      message.warning(`已跳过 ${ids.length - allowed.length} 个当前状态不支持该操作的任务`);
    }
    const why = opReason();
    await Promise.all(allowed.map(id => updateTaskStatus(id, target, why)));
    done = allowed.length;
  } else {
    // 批量延期：截止时间 + N 天
    const delayJobs = ids.reduce<Promise<unknown>[]>((jobs, id) => {
      const t = tasks.value.find(x => x.id === id);
      if (t?.planEnd) {
        const d = new Date(t.planEnd);
        d.setDate(d.getDate() + delayDays.value);
        jobs.push(updateTask(id, { planEnd: d.toISOString().slice(0, 10) }, `上级批量延期 ${delayDays.value} 天`));
      }
      return jobs;
    }, []);
    await Promise.all(delayJobs);
  }
  message.success(`已对 ${done} 个任务执行操作`);
  showModal.value = false;
  checkedIds.value = [];
  store.bump();
  load();
}

const columns = computed(() => [
  { type: 'selection' as const, width: 40 },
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
  { title: '负责人', key: 'assigneeName', width: 90 },
  { title: '截止', key: 'planEnd', width: 110 },
  {
    title: '操作',
    key: 'actions',
    width: 340,
    fixed: 'right' as const,
    render: (r: Task) =>
      h(
        NSpace,
        { size: 4, wrap: false },
        {
          default: () => [
            h(
              NButton,
              { size: 'tiny', type: 'success', secondary: true, onClick: () => openOp('END', r) },
              { default: () => '结束' }
            ),
            h(
              NButton,
              { size: 'tiny', type: 'warning', secondary: true, onClick: () => openOp('PAUSE', r) },
              { default: () => '暂停' }
            ),
            h(
              NButton,
              { size: 'tiny', type: 'info', secondary: true, onClick: () => openOp('START', r) },
              { default: () => '启动' }
            ),
            h(
              NButton,
              { size: 'tiny', secondary: true, onClick: () => openOp('STATUS', r) },
              { default: () => '改状态' }
            ),
            h(NButton, { size: 'tiny', secondary: true, onClick: () => openOp('DELAY', r) }, { default: () => '延期' }),
            h(
              NButton,
              { size: 'tiny', type: 'error', text: true, onClick: () => openOp('VOID', r) },
              { default: () => '作废' }
            ),
            h(
              NButton,
              {
                size: 'tiny',
                type: 'error',
                text: true,
                onClick: async () => {
                  await deleteTask(r.id);
                  message.success('已删除');
                  store.bump();
                  load();
                }
              },
              { default: () => '删' }
            )
          ]
        }
      )
  }
]);
</script>

<template>
  <NCard size="small" :bordered="true">
    <template #header>
      <NSpace align="center" wrap>
        <span>管控操作（勾选后批量执行）</span>
        <NButton v-if="can('task:batch')" size="small" type="success" secondary @click="openOp('END')">
          批量结束
        </NButton>
        <NButton v-if="can('task:batch')" size="small" type="warning" secondary @click="openOp('PAUSE')">
          批量暂停
        </NButton>
        <NButton v-if="can('task:batch')" size="small" type="info" secondary @click="openOp('DELAY')">批量延期</NButton>
        <NButton v-if="can('task:batch')" size="small" secondary @click="openOp('STATUS')">批量改状态</NButton>
        <NTag size="small" :bordered="false">已选 {{ checkedIds.length }} 个</NTag>
      </NSpace>
    </template>
    <NDataTable
      :columns="columns"
      :data="tasks"
      :row-key="r => r.id"
      :pagination="{ pageSize: 15 }"
      size="small"
      :checked-row-keys="checkedIds"
      @update:checked-row-keys="keys => (checkedIds = keys as string[])"
    />
  </NCard>

  <NModal v-model:show="showModal" preset="card" title="管控操作" style="width: 440px">
    <NText depth="2" style="display: block; margin-bottom: 12px">
      {{ current ? `任务「${current.title}」` : `已选 ${checkedIds.length} 个任务` }}
    </NText>
    <NSelect
      v-if="opType === 'STATUS'"
      v-model:value="targetStatus"
      :options="statusOptions"
      style="margin-bottom: 12px"
    />
    <NInputNumber v-if="opType === 'DELAY'" v-model:value="delayDays" :min="1" :max="60" style="width: 160px" />
    <NInput
      v-if="['END', 'VOID'].includes(opType)"
      v-model:value="reason"
      type="textarea"
      :rows="2"
      placeholder="结束/作废原因（必填，留痕）"
    />
    <template #footer>
      <NSpace justify="end">
        <NButton @click="showModal = false">取消</NButton>
        <NButton type="primary" @click="confirmOp">确认执行</NButton>
      </NSpace>
    </template>
  </NModal>
</template>
