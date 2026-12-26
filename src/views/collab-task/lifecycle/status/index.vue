<script setup lang="ts">
/**
 * 任务状态管理（§6.2.6）
 * 启动/暂停/恢复/结束(填原因)/作废/软删除进回收站/手动改状态（操作留痕）
 * + 回收站（恢复/彻底删除）
 */
import { computed, h, onMounted, ref, watch } from 'vue';
import {
  NButton,
  NCard,
  NDataTable,
  NDivider,
  NEmpty,
  NInput,
  NModal,
  NSpace,
  NTag,
  NText,
  useMessage
} from 'naive-ui';
import {
  deleteTask,
  fetchRecycleList,
  fetchTaskPage,
  purgeTask,
  restoreTask,
  updateTaskStatus
} from '@/service/api/collab-task';
import { useCollabTaskStore } from '@/store/modules/collab-task';
import { useAuth } from '@/hooks/business/auth';
import type { Task } from '@/types/api/collab-task';
import { TASK_STATUS_LABEL, TASK_STATUS_NEXT } from '@/types/api/collab-task';
import TaskStatusTag from '@/views/collab-task/components/TaskStatusTag.vue';
import { usePerms } from '@/views/collab-task/composables/usePerms';
import { TASK_PERMS } from '@/views/collab-task/perms';

defineOptions({ name: 'CollabTaskLifecycleStatus' });

const store = useCollabTaskStore();
const message = useMessage();
const tasks = ref<Task[]>([]);
const recycle = ref<Task[]>([]);
const showReason = ref(false);
const current = ref<Task | null>(null);
const nextStatus = ref<Task['status']>('DONE');
const reason = ref('');

async function load() {
  tasks.value = (await fetchTaskPage({ pageSize: 100 })).data.list;
  recycle.value = (await fetchRecycleList()).data;
}
onMounted(load);
watch(() => store.version, load);

const { can } = usePerms();
const { hasAuth } = useAuth();

/** 需要原因的操作（结束/作废/改状态） */
function act(row: Task, status: Task['status']) {
  if (!can('task:update')) {
    message.warning('无任务编辑权限');
    return;
  }
  current.value = row;
  nextStatus.value = status;
  reason.value = '';
  if (['DONE', 'VOID'].includes(status)) {
    showReason.value = true;
  } else {
    confirmStatus();
  }
}

async function confirmStatus() {
  const task = current.value;
  if (!task) return;
  const next = nextStatus.value;
  // 状态机收窄：与后端 OaTaskStatus.canTransition 对齐，非法流转在前端拦下，不把后端报错弹给用户
  if (next === task.status || !TASK_STATUS_NEXT[task.status].includes(next)) {
    message.warning(`「${TASK_STATUS_LABEL[task.status]}」不能直接流转为「${TASK_STATUS_LABEL[next]}」`);
    return;
  }
  if (['DONE', 'VOID'].includes(next) && !reason.value.trim()) {
    message.warning('该操作需填写原因');
    return;
  }
  await updateTaskStatus(task.id, next, reason.value || undefined);
  message.success(`状态已变更为「${TASK_STATUS_LABEL[next]}」`);
  showReason.value = false;
  store.bump();
  load();
}

async function del(row: Task) {
  if (!can('task:delete')) {
    message.warning('无任务删除权限');
    return;
  }
  await deleteTask(row.id);
  message.success('已删除，可到回收站恢复');
  store.bump();
  load();
}

async function restore(id: string) {
  if (!hasAuth(TASK_PERMS.recycle.code)) {
    message.warning('无回收站恢复权限');
    return;
  }
  await restoreTask(id);
  message.success('已恢复');
  store.bump();
  load();
}

async function purge(id: string) {
  if (!hasAuth(TASK_PERMS.recycleRemove.code)) {
    message.warning('无彻底删除权限');
    return;
  }
  await purgeTask(id);
  message.success('已彻底删除');
  store.bump();
  load();
}

const columns = computed(() => [
  { title: '编号', key: 'code', width: 100 },
  { title: '任务', key: 'title', ellipsis: { tooltip: true } },
  { title: '状态', key: 'status', width: 100, render: (r: Task) => h(TaskStatusTag, { status: r.status }) },
  { title: '负责人', key: 'assigneeName', width: 90 },
  {
    title: '状态操作',
    key: 'actions',
    width: 300,
    fixed: 'right' as const,
    render: (r: Task) =>
      h(
        NSpace,
        { size: 4, wrap: false },
        {
          default: () => [
            r.status === 'TODO'
              ? h(
                  NButton,
                  { size: 'tiny', type: 'primary', secondary: true, onClick: () => act(r, 'DOING') },
                  { default: () => '启动' }
                )
              : null,
            r.status === 'DOING'
              ? h(
                  NButton,
                  { size: 'tiny', type: 'warning', secondary: true, onClick: () => act(r, 'PAUSED') },
                  { default: () => '暂停' }
                )
              : null,
            r.status === 'PAUSED'
              ? h(
                  NButton,
                  { size: 'tiny', type: 'success', secondary: true, onClick: () => act(r, 'DOING') },
                  { default: () => '恢复' }
                )
              : null,
            r.status === 'DOING'
              ? h(
                  NButton,
                  { size: 'tiny', type: 'primary', secondary: true, onClick: () => act(r, 'SUBMITTED') },
                  { default: () => '提交完成' }
                )
              : null,
            r.status === 'SUBMITTED'
              ? h(
                  NButton,
                  { size: 'tiny', type: 'primary', secondary: true, onClick: () => act(r, 'AUDITING') },
                  { default: () => '提交验收' }
                )
              : null,
            r.status === 'AUDITING'
              ? h(
                  NButton,
                  { size: 'tiny', type: 'success', secondary: true, onClick: () => act(r, 'DONE') },
                  { default: () => '结束' }
                )
              : null,
            TASK_STATUS_NEXT[r.status].includes('CANCELLED')
              ? h(
                  NButton,
                  { size: 'tiny', secondary: true, onClick: () => act(r, 'CANCELLED') },
                  { default: () => '作废' }
                )
              : null,
            h(NButton, { size: 'tiny', type: 'error', text: true, onClick: () => del(r) }, { default: () => '删除' })
          ]
        }
      )
  }
]);
</script>

<template>
  <NCard size="small" :bordered="true" title="任务状态管理（全部操作留痕）">
    <NDataTable :columns="columns" :data="tasks" :row-key="r => r.id" :pagination="{ pageSize: 12 }" size="small" />
  </NCard>

  <NDivider style="margin: 16px 0 8px" />
  <NCard size="small" :bordered="true" title="回收站（软删除，可恢复）">
    <NEmpty v-if="!recycle.length" description="回收站为空" />
    <div
      v-for="r in recycle"
      :key="r.id"
      style="
        display: flex;
        align-items: center;
        gap: 8px;
        padding: 6px 0;
        border-bottom: 1px dashed var(--line-color, #f0f0f0);
      "
    >
      <NText depth="3" style="font-size: 13px">{{ r.code }}</NText>
      <NText depth="2" ellipsis style="max-width: 300px">{{ r.title }}</NText>
      <NTag size="small" :bordered="false" type="error">{{ TASK_STATUS_LABEL[r.status] }}</NTag>
      <span style="margin-left: auto">
        <NButton v-if="hasAuth(TASK_PERMS.recycle.code)" size="tiny" type="primary" text @click="restore(r.id)">
          恢复
        </NButton>
        <NButton
          v-if="hasAuth(TASK_PERMS.recycleRemove.code)"
          size="tiny"
          type="error"
          text
          style="margin-left: 8px"
          @click="purge(r.id)"
        >
          彻底删除
        </NButton>
      </span>
    </div>
  </NCard>

  <!-- 结束/作废原因 -->
  <NModal v-model:show="showReason" preset="card" title="操作确认" style="width: 440px">
    <NText depth="2" style="display: block; margin-bottom: 12px">
      任务「{{ current?.title }}」将变更为「{{ TASK_STATUS_LABEL[nextStatus] }}」
    </NText>
    <NInput v-model:value="reason" type="textarea" :rows="3" placeholder="操作原因（必填，将记录到审计日志）" />
    <template #footer>
      <NSpace justify="end">
        <NButton @click="showReason = false">取消</NButton>
        <NButton type="primary" @click="confirmStatus">确认</NButton>
      </NSpace>
    </template>
  </NModal>
</template>
