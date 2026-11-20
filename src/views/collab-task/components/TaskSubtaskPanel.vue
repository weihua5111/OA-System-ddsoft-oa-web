<script setup lang="ts">
/**
 * 任务详情——父子任务面板
 *
 * 20261120：tab 改名「父子任务」，父任务（parentTask 下传）与子任务列表均「有才显示」；
 * 点父/子任务标题向上抛 open，由详情页统一新浏览器标签页打开。
 *
 * 20261023-chenweihua 从 TaskDetailDrawer 拆出：
 * - 负责人在此把任务分解为子任务并分配到人；检查事项强制关联本面板产出的「直接子任务」，
 *   故分解入口必须在详情内可达，否则检查事项无法新建；
 * - 列表数据由抽屉统一 fetchSubTasks 后下传（检查事项面板共用同一份，避免重复请求），
 *   本面板只做新增/编辑/删除，成功后向上抛 changed 让抽屉重新取数。
 */
import { ref } from 'vue';
import { NButton, NPopconfirm, NSpace, NText } from 'naive-ui';
import { deleteTask, userNameOf } from '@/service/api/collab-task';
import type { Task } from '@/types/api/collab-task';
import { usePerms } from '@/views/collab-task/composables/usePerms';
import TaskStatusTag from './TaskStatusTag.vue';
import TaskFormDrawer from './TaskFormDrawer.vue';

defineProps<{ taskId: string; subTasks: Task[]; parentTask?: Task | null }>();
const emit = defineEmits<{ (e: 'changed'): void; (e: 'open', id: string): void }>();

const { can } = usePerms();
const showForm = ref(false);
/** 非空表示编辑既有子任务，空表示新建分解 */
const editing = ref<Task | null>(null);

function openCreate() {
  editing.value = null;
  showForm.value = true;
}
function openEdit(t: Task) {
  editing.value = t;
  showForm.value = true;
}
async function remove(t: Task) {
  await deleteTask(t.id);
  emit('changed');
}
</script>

<template>
  <div>
    <NSpace align="center" justify="space-between" style="margin-bottom: 10px">
      <NText depth="3" style="font-size: 12px">
        已分解 {{ subTasks.length }} 个直接子任务；检查事项必须挂在子任务上，未分解时无法新建检查事项
      </NText>
      <NButton v-if="can('task:create')" size="small" type="primary" secondary @click="openCreate">新建子任务</NButton>
    </NSpace>

    <!-- 20261120：父任务有才显示；行样式与子任务行一致，点标题新标签页打开 -->
    <div
      v-if="parentTask"
      style="
        display: flex;
        align-items: center;
        gap: 8px;
        padding: 8px 0;
        border-bottom: 1px dashed var(--line-color, #f0f0f0);
      "
    >
      <NText depth="3" style="font-size: 12px">父任务</NText>
      <NButton text type="primary" style="font-size: 13px" @click="emit('open', parentTask.id)">
        {{ parentTask.title }}
      </NButton>
      <TaskStatusTag :status="parentTask.status" />
      <span style="font-size: 12px; color: #999; margin-left: auto">
        {{ parentTask.assigneeName || userNameOf(parentTask.assigneeId) || '未分配' }}｜{{ parentTask.progress }}%｜{{
          parentTask.planEnd || '无截止'
        }}
      </span>
    </div>

    <!-- 20261120：子任务有才显示（去掉空态占位） -->
    <div
      v-for="s in subTasks"
      :key="s.id"
      style="
        display: flex;
        align-items: center;
        gap: 8px;
        padding: 8px 0;
        border-bottom: 1px dashed var(--line-color, #f0f0f0);
      "
    >
      <NButton text type="primary" style="font-size: 13px" @click="emit('open', s.id)">{{ s.title }}</NButton>
      <TaskStatusTag :status="s.status" />
      <span style="font-size: 12px; color: #999; margin-left: auto">
        {{ s.assigneeName || userNameOf(s.assigneeId) || '未分配' }}｜{{ s.progress }}%｜{{ s.planEnd || '无截止' }}
      </span>
      <NButton v-if="can('task:update')" size="tiny" text @click="openEdit(s)">编辑</NButton>
      <NPopconfirm v-if="can('task:delete')" @positive-click="remove(s)">
        <template #trigger><NButton size="tiny" text type="error">删除</NButton></template>
        删除后该子任务下的检查事项将无法关联，确认删除？
      </NPopconfirm>
    </div>

    <!-- 复用新建任务表单：presetParentId 预置为当前任务，字段与顶级任务完全一致 -->
    <TaskFormDrawer v-model:show="showForm" :task="editing" :preset-parent-id="taskId" @saved="emit('changed')" />
  </div>
</template>
