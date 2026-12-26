<script setup lang="ts">
/**
 * 任务新建（§6.2.1）
 * 20261022-chenweihua: 移除快捷创建、CSV 批量导入与模板创建入口，页面只保留「任务管理」列表；
 * 新建统一走表格右上角「新建任务」+ 常用搜索，表单改用弹框（TaskFormDrawer 内部已切 NModal）。
 */
import { computed, h, onMounted, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { NButton, NCard, NDataTable, NInput, useMessage } from 'naive-ui';
import { fetchTaskPage } from '@/service/api/collab-task';
import { useCollabTaskStore } from '@/store/modules/collab-task';
import type { Task } from '@/types/api/collab-task';
import { TASK_STATUS_LABEL } from '@/types/api/collab-task';
import TaskFormDrawer from '@/views/collab-task/components/TaskFormDrawer.vue';
import { usePerms } from '@/views/collab-task/composables/usePerms';
import { useAiPageBridge } from '@/views/_business/ai/embed/pageBridge';

defineOptions({ name: 'CollabTaskLifecycleCreate' });

const store = useCollabTaskStore();
const router = useRouter();

const showForm = ref(false);
const route = useRoute();
/** 常用搜索关键字（标题/编号），联动 fetchTaskPage 的 keyword */
const keyword = ref('');
const tasks = ref<Task[]>([]);

/** 打开新建弹框 */
const { can } = usePerms();
const message = useMessage();

function openCreate() {
  if (!can('task:create')) {
    message.warning('无任务新建权限');
    return;
  }
  showForm.value = true;
}

/**
 * 20261218：会议中心「新建会议任务」复用本页，深链携带 bizType=meeting / bizId / bizName。
 * 进入页面即自动打开系统原有新建任务表单并预置关联业务，不走会议模块自建表单。
 */
const presetBiz = computed(() => {
  const type = String(route.query.bizType || '');
  const id = String(route.query.bizId || '');
  if (!type || !id) return null;
  return { type, id, name: String(route.query.bizName || '') || undefined };
});
const presetTitle = computed(() => String(route.query.title || '') || undefined);
const presetDates = computed(() => {
  const start = String(route.query.planStart || '');
  const end = String(route.query.planEnd || '');
  return start || end ? { start, end: end || start } : null;
});
onMounted(() => {
  if (presetBiz.value) openCreate();
});

/**
 * 拉取列表：失败时保留上一次的行，不用空数组覆盖。
 * 为什么：`fetchTaskPage` 出错会返回空列表，若直接赋值，新建后赶上一次瞬时失败
 * 就会把明明已落库的新行“抹掉”，呈现为「列表没有任何数据」；错误提示已由全局
 * 拦截器弹出，这里只需保住已有数据。
 *
 * 20261023-chenweihua
 */
async function load() {
  try {
    tasks.value = (await fetchTaskPage({ keyword: keyword.value || undefined, pageSize: 10 })).data.list;
  } catch {
    // 保留原列表，失败原因由全局错误提示呈现
  }
}
load();

/** 点标题：在新窗口打开任务详情页（与日历列表里的任务条目一致，不覆盖当前列表页） */
const open = (r: Task) => {
  window.open(`${window.location.origin}/collab-task/report/detail/${r.id}`, '_blank');
  store.visit(r);
};

const columns = computed(() => [
  // 20261107-chenweihua：编号、创建时间都是不可拆分的定长串，列宽放宽并开启单行省略，
  // 否则固定 100/140 的窄列会把文字折行，表格行高忽高忽低
  { title: '编号', key: 'code', width: 160, ellipsis: { tooltip: true } },
  {
    title: '标题',
    key: 'title',
    ellipsis: { tooltip: true },
    render: (r: Task) => h('a', { style: 'cursor:pointer;color:#2080f0', onClick: () => open(r) }, r.title)
  },
  { title: '类型', key: 'type', width: 80 },
  // status 是前端枚举字面量（TODO/…），直接渲染会显示英文，须过中文映射表
  { title: '状态', key: 'status', width: 90, render: (r: Task) => TASK_STATUS_LABEL[r.status] },
  { title: '创建时间', key: 'createTime', width: 170, ellipsis: { tooltip: true } }
]);

/** 页面动作桥（W0-09）：按 id/code/title 在当前任务列表定位任务 */
function findTaskRow(args: Record<string, unknown>): Task {
  const id = typeof args.id === 'string' ? args.id.trim() : '';
  const title = typeof args.title === 'string' ? args.title.trim() : '';
  const target = tasks.value.find(row => (id && (row.id === id || row.code === id)) || (title && row.title === title));
  if (!target) throw new Error('当前列表未找到该任务，请先搜索或刷新');
  return target;
}

useAiPageBridge({
  context: () => ({
    page: '任务新建（任务管理列表）',
    keyword: keyword.value,
    taskCount: tasks.value.length
  }),
  actions: [
    {
      code: 'collab_task.create',
      name: '打开新建任务',
      description: '打开新建任务弹框（需要 task:create 权限），参数：{}',
      confirmText: '确认打开新建任务表单？',
      run: () => {
        if (!can('task:create')) throw new Error('当前账号无任务新建权限');
        openCreate();
        return '已打开新建任务表单';
      }
    },
    {
      code: 'collab_task.search',
      name: '搜索任务',
      description: '按标题/编号关键字搜索任务列表，参数：{"keyword":"关键字"}，留空表示清除',
      confirmText: '确认按该关键字搜索任务？',
      run: async args => {
        if (typeof args.keyword === 'string') keyword.value = args.keyword.trim();
        await load();
        return `已搜索，共 ${tasks.value.length} 条任务`;
      }
    },
    {
      code: 'collab_task.refresh',
      name: '刷新任务列表',
      description: '重新加载任务管理列表，参数：{}',
      confirmText: '确认刷新任务列表？',
      run: async () => {
        await load();
        return `已刷新，共 ${tasks.value.length} 条任务`;
      }
    },
    {
      code: 'collab_task.view_detail',
      name: '查看任务详情',
      description: '按任务 ID/编号或标题在新窗口打开任务详情页，参数：{"id":"任务ID或编号"} 或 {"title":"任务标题"}',
      confirmText: '确认在新窗口打开该任务详情？',
      run: args => {
        const target = findTaskRow(args);
        open(target);
        return `已在新窗口打开「${target.title}」任务详情`;
      }
    }
  ]
});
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
          <NButton secondary type="primary" @click="router.push({ name: 'collab-task_workbench' })">进度工作台</NButton>
          <NButton v-if="can('task:create')" type="primary" @click="openCreate">新建任务</NButton>
        </div>
      </template>
      <NDataTable :columns="columns" :data="tasks" :pagination="false" size="small" />
    </NCard>

    <TaskFormDrawer
      v-model:show="showForm"
      :task="null"
      :preset-biz="presetBiz"
      :preset-title="presetTitle"
      :preset-dates="presetDates"
      @saved="
        store.bump();
        load();
      "
    />
  </div>
</template>
