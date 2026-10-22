<script setup lang="ts">
/**
 * 任务新建（§6.2.1）
 * 20261022-chenweihua: 移除快捷创建与 CSV 批量导入；新建入口改为表格右上角「新建任务」+ 常用搜索，
 * 表单改用弹框（TaskFormDrawer 内部已切 NModal），保留模板预填能力。
 */
import { computed, h, ref } from 'vue';
import { NButton, NCard, NDataTable, NGi, NGrid, NInput, NText, useMessage } from 'naive-ui';
import { fetchTaskPage } from '@/service/api/collab-task';
import { useCollabTaskStore } from '@/store/modules/collab-task';
import type { Task } from '@/types/api/collab-task';
import TaskFormDrawer from '@/views/collab-task/components/TaskFormDrawer.vue';
import TaskDetailDrawer from '@/views/collab-task/components/TaskDetailDrawer.vue';

defineOptions({ name: 'CollabTaskLifecycleCreate' });

const store = useCollabTaskStore();
const message = useMessage();

const showForm = ref(false);
const templateFields = ref<Partial<import('@/types/api/collab-task').TaskInput> | null>(null);
/** 常用搜索关键字（标题/编号），联动 fetchTaskPage 的 keyword */
const keyword = ref('');
const tasks = ref<Task[]>([]);
const detailId = ref('');
const showDetail = ref(false);

/** 预置模板（§6.2.1 模板创建） */
const templates = [
  {
    name: '软件开发任务',
    fields: { type: '开发', priority: 3 as const, acceptanceCriteria: ['功能实现', '单测通过', '代码评审'] }
  },
  {
    name: '需求分析任务',
    fields: { type: '需求', priority: 2 as const, acceptanceCriteria: ['需求文档', '原型确认'] }
  },
  {
    name: '测试验证任务',
    fields: { type: '测试', priority: 2 as const, acceptanceCriteria: ['用例覆盖', '缺陷清零'] }
  },
  { name: '文档编写任务', fields: { type: '文档', priority: 1 as const, acceptanceCriteria: ['文档评审通过'] } }
] as const;

/** 模板创建：填充表单打开弹框 */
function applyTemplate(t: (typeof templates)[number]) {
  templateFields.value = {
    type: t.fields.type,
    priority: t.fields.priority,
    acceptanceCriteria: t.fields.acceptanceCriteria as string[]
  };
  showForm.value = true;
  message.info(`已应用模板「${t.name}」，请在表单中补充标题等信息`);
}

/** 打开空白新建弹框 */
function openCreate() {
  templateFields.value = null;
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
  { title: '状态', key: 'status', width: 90 },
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
    <!-- 模板预填（保留，便于按类型快速建任务） -->
    <NGrid :cols="1">
      <NGi>
        <NCard title="模板创建" size="small">
          <div style="display: flex; gap: 8px; flex-wrap: wrap">
            <NButton v-for="t in templates" :key="t.name" size="small" secondary @click="applyTemplate(t)">
              {{ t.name }}
            </NButton>
          </div>
          <NText depth="3" style="display: block; margin-top: 10px; font-size: 12px">
            模板会自动带入类型/优先级/验收标准，再补充标题等必填项即可
          </NText>
        </NCard>
      </NGi>
    </NGrid>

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
      :template="templateFields"
      @saved="
        store.bump();
        load();
      "
    />
    <TaskDetailDrawer v-model:show="showDetail" :task-id="detailId" @changed="store.bump()" />
  </div>
</template>
