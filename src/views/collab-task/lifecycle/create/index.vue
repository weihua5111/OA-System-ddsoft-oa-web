<script setup lang="ts">
/**
 * 任务新建（§6.2.1）
 * 20261022-chenweihua: 移除快捷创建、CSV 批量导入与模板创建入口，页面只保留「任务管理」列表；
 * 新建统一走表格右上角「新建任务」+ 常用搜索，表单改用弹框（TaskFormDrawer 内部已切 NModal）。
 */
import { computed, h, ref } from 'vue';
import { NButton, NCard, NDataTable, NInput } from 'naive-ui';
import { fetchTaskPage } from '@/service/api/collab-task';
import { useCollabTaskStore } from '@/store/modules/collab-task';
import type { Task } from '@/types/api/collab-task';
import { TASK_STATUS_LABEL } from '@/types/api/collab-task';
import TaskFormDrawer from '@/views/collab-task/components/TaskFormDrawer.vue';
import TaskDetailDrawer from '@/views/collab-task/components/TaskDetailDrawer.vue';

defineOptions({ name: 'CollabTaskLifecycleCreate' });

const store = useCollabTaskStore();

const showForm = ref(false);
/** 常用搜索关键字（标题/编号），联动 fetchTaskPage 的 keyword */
const keyword = ref('');
const tasks = ref<Task[]>([]);
const detailId = ref('');
const showDetail = ref(false);

/** 打开新建弹框 */
function openCreate() {
  showForm.value = true;
}

async function load() {
  tasks.value = (await fetchTaskPage({ keyword: keyword.value || undefined, pageSize: 10 })).data.list;
}
load();

const columns = computed(() => [
  { title: '编号', key: 'code', width: 100 },
  {
    title: '标题',
    key: 'title',
    ellipsis: { tooltip: true },
    render: (r: Task) => h('a', { style: 'cursor:pointer;color:#2080f0', onClick: () => open(r) }, r.title)
  },
  { title: '类型', key: 'type', width: 80 },
  // status 是前端枚举字面量（TODO/…），直接渲染会显示英文，须过中文映射表
  { title: '状态', key: 'status', width: 90, render: (r: Task) => TASK_STATUS_LABEL[r.status] },
  { title: '创建时间', key: 'createTime', width: 140 }
]);
const open = (r: Task) => {
  detailId.value = r.id;
  showDetail.value = true;
  store.visit(r);
};
</script>

<template>
  <div style="display: flex; flex-direction: column; gap: 12px">
    <!-- 任务管理：右上角「新建任务」+ 常用搜索 -->
    <NCard title="任务管理" size="small">
      <template #header-extra>
        <div style="display: flex; align-items: center; gap: 8px">
          <NInput
            v-model:value="keyword"
            placeholder="搜索任务标题/编号"
            clearable
            style="width: 220px"
            @keyup.enter="load"
            @clear="load"
          />
          <NButton type="primary" @click="openCreate">新建任务</NButton>
        </div>
      </template>
      <NDataTable :columns="columns" :data="tasks" :pagination="false" size="small" />
    </NCard>

    <TaskFormDrawer
      v-model:show="showForm"
      :task="null"
      @saved="
        store.bump();
        load();
      "
    />
    <TaskDetailDrawer v-model:show="showDetail" :task-id="detailId" @changed="store.bump()" />
  </div>
</template>
