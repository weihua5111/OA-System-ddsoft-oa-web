<script setup lang="ts">
/**
 * 任务新建（§6.2.1）
 * 手动创建（表单抽屉）/ 模板创建（预置模板一键复用）/ 快捷创建（标题+负责人回车即建）/ 批量导入（CSV 字段映射）
 */
import { computed, h, ref } from 'vue';
import { NButton, NCard, NDataTable, NGi, NGrid, NInput, NSelect, NSpace, NTag, NText, useMessage } from 'naive-ui';
import { createTask, fetchTaskPage } from '@/service/api/collab-task';
import { useCollabTaskStore } from '@/store/modules/collab-task';
import type { Priority, Task } from '@/types/api/collab-task';
import TaskFormDrawer from '@/views/collab-task/components/TaskFormDrawer.vue';
import UserSelect from '@/views/collab-task/components/UserSelect.vue';
import TaskDetailDrawer from '@/views/collab-task/components/TaskDetailDrawer.vue';

defineOptions({ name: 'CollabTaskLifecycleCreate' });

const store = useCollabTaskStore();
const message = useMessage();

const showForm = ref(false);
const templateFields = ref<Partial<import('@/types/api/collab-task').TaskInput> | null>(null);
const quickTitle = ref('');
const quickAssignee = ref<string>('');
const importText = ref('');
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

/** 模板创建：填充表单打开抽屉 */
function applyTemplate(t: (typeof templates)[number]) {
  templateFields.value = {
    type: t.fields.type,
    priority: t.fields.priority,
    acceptanceCriteria: t.fields.acceptanceCriteria as string[]
  };
  showForm.value = true;
  message.info(`已应用模板「${t.name}」，请在表单中补充标题等信息`);
}

/** 快捷创建（标题+负责人） */
async function quickCreate() {
  if (!quickTitle.value.trim()) return message.warning('请输入任务标题');
  await createTask({ title: quickTitle.value.trim(), assigneeId: quickAssignee.value || undefined, type: '需求' });
  message.success('快捷任务已创建');
  quickTitle.value = '';
  store.bump();
  load();
}

/** 批量导入：每行 CSV（标题,类型,负责人,截止,优先级） */
async function batchImport() {
  const lines = importText.value.trim().split('\n').filter(Boolean);
  if (!lines.length) return message.warning('请粘贴任务数据');
  for (const line of lines) {
    const [title, type = '开发', assigneeId = '', planEnd = '', priority = '2'] = line.split(',').map(s => s.trim());
    if (title)
      await createTask({
        title,
        type,
        assigneeId: assigneeId || undefined,
        planEnd: planEnd || undefined,
        priority: Number(priority) as Priority
      });
  }
  message.success(`已导入 ${lines.length} 条任务`);
  importText.value = '';
  store.bump();
  load();
}

async function load() {
  tasks.value = (await fetchTaskPage({ pageSize: 10 })).data.list;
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
    <NGrid :cols="2" :x-gap="12" :y-gap="12">
      <!-- 手动创建 / 模板 -->
      <NGi>
        <NCard title="手动 / 模板创建" size="small">
          <NButton type="primary" @click="showForm = true">手动创建任务</NButton>
          <div style="margin-top: 12px; display: flex; gap: 8px; flex-wrap: wrap">
            <NButton v-for="t in templates" :key="t.name" size="small" secondary @click="applyTemplate(t)">
              {{ t.name }}
            </NButton>
          </div>
          <NText depth="3" style="display: block; margin-top: 10px; font-size: 12px">
            模板会自动带入类型/优先级/验收标准，再补充标题等必填项即可
          </NText>
        </NCard>
      </NGi>

      <!-- 快捷创建 -->
      <NGi>
        <NCard title="快捷创建" size="small">
          <NSpace>
            <NInput
              v-model:value="quickTitle"
              placeholder="标题，回车即建"
              style="width: 220px"
              @keyup.enter="quickCreate"
            />
            <div style="width: 140px">
              <UserSelect v-model:value="quickAssignee" size="small" placeholder="负责人(选填)" />
            </div>
            <NButton type="primary" secondary @click="quickCreate">创建</NButton>
          </NSpace>
        </NCard>
      </NGi>

      <!-- 批量导入 -->
      <NGi :span="2">
        <NCard title="批量导入（CSV）" size="small">
          <NInput
            v-model:value="importText"
            type="textarea"
            :rows="4"
            placeholder="每行一条：标题,类型,负责人ID,截止日期,优先级(1-4)&#10;例如：登录模块开发,开发,u2,2026-09-01,3"
          />
          <NSpace style="margin-top: 8px" align="center">
            <NButton type="primary" secondary @click="batchImport">开始导入</NButton>
            <NTag size="small" :bordered="false">支持字段映射：列顺序固定为 标题/类型/负责人/截止/优先级</NTag>
          </NSpace>
        </NCard>
      </NGi>
    </NGrid>

    <!-- 最近创建 -->
    <NCard title="最近创建的任务" size="small">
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
