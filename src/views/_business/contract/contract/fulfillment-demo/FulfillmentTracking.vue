<script setup lang="ts">
import { computed, h, onMounted, reactive, ref } from 'vue';
import { useRoute } from 'vue-router';
import {
  NButton,
  NCard,
  NDataTable,
  NDatePicker,
  NEmpty,
  NForm,
  NFormItem,
  NInput,
  NModal,
  NPagination,
  NProgress,
  NSelect,
  NSpace,
  NTab,
  NTabs,
  NTag,
  NTimeline,
  NTimelineItem,
  useMessage
} from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import { addFollowupRecord, addTask, getFollowups, getTaskLedger, getTaskSummary } from '../demo/api/fulfillment';
import { getContractList, updateTask } from '../demo/api/contract';
import { STAFF_POOL, TASK_STATUS_MAP } from '../demo/constants';
import { diffDays, formatDate } from '../demo/utils/format';
import PageHeader from '../demo/components/page-header.vue';
import type { FulfillmentTask, TaskStatus } from '../demo/types';

const message = useMessage();
const route = useRoute();

const TASK_TYPE_MAP: Record<string, { label: string; color: string }> = {
  milestone: { label: '里程碑', color: '#7c3aed' },
  delivery: { label: '交付物', color: '#2563eb' },
  acceptance: { label: '验收', color: '#0891b2' },
  maintenance: { label: '维保', color: '#d97706' },
  other: { label: '其他', color: '#64748b' }
};

const statusTabs = [
  { label: '全部', value: '' },
  { label: '待处理', value: 'todo' },
  { label: '进行中', value: 'doing' },
  { label: '已完成', value: 'done' },
  { label: '已逾期', value: 'overdue' }
];

const query = reactive<{
  status: string;
  keyword: string;
  assignee: string;
  overdue: boolean;
  page: number;
  pageSize: number;
}>({ status: '', keyword: '', assignee: '', overdue: false, page: 1, pageSize: 10 });

const statusKey = computed({
  get: () => query.status,
  set: v => {
    query.status = v;
    query.page = 1;
    load();
  }
});

/* ------------------------------ 数据加载 ------------------------------ */
const loading = ref(false);
const list = ref<(FulfillmentTask & { contractNo?: string; contractName?: string })[]>([]);
const total = ref(0);
const summary = ref({ todo: 0, doing: 0, done: 0, overdue: 0, total: 0 });

async function load() {
  loading.value = true;
  try {
    const [ledger, s] = await Promise.all([
      getTaskLedger({
        page: query.page,
        pageSize: query.pageSize,
        status: (query.status || undefined) as TaskStatus | undefined,
        keyword: query.keyword || undefined,
        assignee: query.assignee || undefined,
        overdue: query.overdue || undefined
      }),
      getTaskSummary()
    ]);
    list.value = ledger.list;
    total.value = ledger.total;
    summary.value = s;
  } finally {
    loading.value = false;
  }
}

function search() {
  query.page = 1;
  load();
}
function toggleOverdue() {
  query.overdue = !query.overdue;
  query.page = 1;
  load();
}
onMounted(() => {
  if (route.query.overdue === '1') {
    query.overdue = true;
    query.status = 'overdue';
  }
  load();
});

/* ------------------------------ 新增任务 ------------------------------ */
const showAdd = ref(false);
const contractOptions = ref<{ label: string; value: string }[]>([]);
const taskForm = reactive({
  contractId: '' as string,
  title: '',
  type: 'milestone',
  assignee: '陈伟华',
  dueDate: Date.now() + 30 * 86400000,
  priority: 'medium',
  description: ''
});

async function openAdd() {
  if (!contractOptions.value.length) {
    const r = await getContractList({ page: 1, pageSize: 200 });
    contractOptions.value = r.list.map(c => ({ label: `${c.contractNo} · ${c.name}`, value: c.id }));
  }
  taskForm.contractId = '';
  taskForm.title = '';
  taskForm.description = '';
  showAdd.value = true;
}

function fmtDay(v: number): string {
  const d = new Date(v);
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

async function submitTask() {
  if (!taskForm.contractId) {
    message.warning('请选择所属合同');
    return;
  }
  if (!taskForm.title.trim()) {
    message.warning('请填写任务名称');
    return;
  }
  await addTask({
    contractId: taskForm.contractId,
    title: taskForm.title,
    type: taskForm.type as FulfillmentTask['type'],
    assignee: taskForm.assignee,
    dueDate: fmtDay(taskForm.dueDate),
    priority: taskForm.priority as FulfillmentTask['priority'],
    description: taskForm.description
  });
  message.success('任务已创建');
  showAdd.value = false;
  load();
}

const canAdd = computed(() => taskForm.contractId && Boolean(taskForm.title.trim()));

/* ------------------------------ 内联表格 + 跟催 ------------------------------ */
const showFollow = ref(false);
const currentTask = ref<FulfillmentTask | null>(null);
const followups = ref<{ id: string; taskId: string; content: string; operator: string; time: string }[]>([]);
const followContent = ref('');

async function openFollow(row: FulfillmentTask) {
  currentTask.value = row;
  followContent.value = '';
  followups.value = await getFollowups(row.id);
  showFollow.value = true;
}

async function pushFollow() {
  const t = currentTask.value;
  if (!t || !followContent.value.trim()) return;
  await addFollowupRecord(t.id, followContent.value.trim());
  followContent.value = '';
  followups.value = await getFollowups(t.id);
  message.success('跟催记录已添加');
  load();
}

async function changeStatus(row: FulfillmentTask, next: TaskStatus) {
  const p = next === 'done' ? 100 : row.progress;
  await updateTask(row.id, { status: next, progress: p });
  message.success(`任务已更新为「${TASK_STATUS_MAP[next].label}」`);
  load();
}

const taskColumns: DataTableColumns<FulfillmentTask & { contractNo?: string; contractName?: string }> = [
  {
    title: '任务',
    key: 'title',
    width: 220,
    ellipsis: { tooltip: true },
    render: row =>
      h('div', [
        row.type
          ? h(
              'span',
              { class: 'text-12px', style: { color: TASK_TYPE_MAP[row.type].color } },
              TASK_TYPE_MAP[row.type].label
            )
          : null,
        h('div', { class: 'text-13px font-medium mt-1' }, row.title),
        // 20261204-chenweihua：种子里自动生成的「与合同《X》关联的履约任务」和「合同」列重复，
        // 三行文字把行高撑到 83px，还把真实备注挤没了。样板文案不再渲染。
        row.description && !row.description.startsWith('与合同《')
          ? h('div', { class: 'text-12px text-gray-400 truncate mt-0.5' }, row.description)
          : null
      ])
  },
  {
    title: '合同',
    key: 'contract',
    width: 190,
    ellipsis: { tooltip: true },
    render: row =>
      h('div', [
        h('div', { class: 'text-13px' }, row.contractName || '-'),
        h('div', { class: 'text-12px text-gray-400' }, row.contractNo)
      ])
  },
  {
    title: '负责人',
    key: 'assignee',
    width: 88,
    render: row => h('span', { class: 'text-13px' }, row.assignee)
  },
  {
    title: '截止日期',
    key: 'dueDate',
    width: 110,
    render: row => {
      const days = diffDays(row.dueDate);
      let color = '#64748b';
      if (row.status === 'done') color = '#94a3b8';
      else if (days < 0) color = '#dc2626';
      else if (days <= 3) color = '#d97706';
      return h('div', [
        h('div', { class: 'text-13px' }, formatDate(row.dueDate)),
        row.status !== 'done' ? h('div', { class: 'text-12px', style: { color } }, dayText(days)) : null
      ]);
    }
  },
  {
    title: '进度',
    key: 'progress',
    width: 120,
    render: row =>
      h(NProgress, {
        type: 'line',
        percentage: row.progress,
        height: 6,
        color: row.status === 'overdue' ? '#dc2626' : '#2563eb',
        railColor: '#eef2f7'
      })
  },
  {
    title: '优先级',
    key: 'priority',
    width: 80,
    render: row => {
      const m = {
        high: { label: '高', color: '#dc2626', tag: 'error' },
        medium: { label: '中', color: '#d97706', tag: 'warning' },
        low: { label: '低', color: '#64748b', tag: 'default' }
      };
      return h(
        NTag,
        { size: 'small', type: m[row.priority].tag as 'error' | 'warning' | 'default', bordered: false },
        { default: () => m[row.priority].label }
      );
    }
  },
  {
    title: '状态',
    key: 'status',
    width: 90,
    render: row =>
      h(
        NTag,
        { size: 'small', type: TASK_STATUS_MAP[row.status].tag, bordered: false },
        { default: () => TASK_STATUS_MAP[row.status].label }
      )
  },
  {
    title: '操作',
    key: 'actions',
    width: 190,
    fixed: 'right',
    render: row =>
      h(
        NSpace,
        { size: 10 },
        {
          default: () => [
            row.status === 'todo'
              ? h(
                  NButton,
                  { text: true, size: 'small', type: 'primary', onClick: () => changeStatus(row, 'doing') },
                  { default: () => '开始' }
                )
              : null,
            row.status !== 'done'
              ? h(
                  NButton,
                  { text: true, size: 'small', type: 'success', onClick: () => changeStatus(row, 'done') },
                  { default: () => '完成' }
                )
              : null,
            h(
              NButton,
              { text: true, size: 'small', type: 'info', onClick: () => openFollow(row) },
              { default: () => `跟催${(row.followupCount ?? 0) ? `(${row.followupCount})` : ''}` }
            )
          ]
        }
      )
  }
];
/** 到期天数 → 展示文案 */
function dayText(days: number): string {
  if (days < 0) return `逾期 ${-days} 天`;
  if (days === 0) return '今天截止';
  return `剩余 ${days} 天`;
}
</script>

<template>
  <div class="ct-demo-page">
    <PageHeader
      kicker="FULFILLMENT"
      title="履约跟踪"
      subtitle="跨合同的关键节点执行看板：交付、验收、维保全周期推进"
      :actions="[
        { label: '新建任务', key: 'create' },
        { label: '刷新', key: 'refresh' }
      ]"
      @action="k => (k === 'create' ? openAdd() : load())"
    />

    <div class="grid grid-cols-2 mb-4 gap-3 md:grid-cols-5">
      <NCard size="small" :bordered="false" class="!shadow-sm">
        <div class="text-13px text-gray-500">任务总数</div>
        <div class="mt-1 text-18px font-semibold" style="color: #2563eb">{{ summary.total }}</div>
      </NCard>
      <NCard size="small" :bordered="false" class="!shadow-sm">
        <div class="text-13px text-gray-500">待处理</div>
        <div class="mt-1 text-18px font-semibold" style="color: #64748b">{{ summary.todo }}</div>
      </NCard>
      <NCard size="small" :bordered="false" class="!shadow-sm">
        <div class="text-13px text-gray-500">进行中</div>
        <div class="mt-1 text-18px font-semibold" style="color: #2563eb">{{ summary.doing }}</div>
      </NCard>
      <NCard size="small" :bordered="false" class="!shadow-sm">
        <div class="text-13px text-gray-500">已完成</div>
        <div class="mt-1 text-18px font-semibold" style="color: #16a34a">{{ summary.done }}</div>
      </NCard>
      <NCard size="small" :bordered="false" class="!shadow-sm">
        <div class="text-13px text-gray-500">已逾期</div>
        <div class="mt-1 text-18px font-semibold" style="color: #dc2626">{{ summary.overdue }}</div>
      </NCard>
    </div>

    <NCard :bordered="false" class="!shadow-sm">
      <div class="mb-3 flex flex-wrap items-center gap-2">
        <NTabs v-model:value="statusKey" type="segment" size="small" class="shrink-0">
          <NTab v-for="t in statusTabs" :key="t.value" :name="t.value">{{ t.label }}</NTab>
        </NTabs>
        <NInput
          v-model:value="query.keyword"
          placeholder="任务/合同关键字"
          clearable
          class="!w-48"
          size="small"
          @keyup.enter="search"
        />
        <NSelect
          v-model:value="query.assignee"
          :options="STAFF_POOL.map(s => ({ label: s, value: s }))"
          placeholder="负责人"
          clearable
          filterable
          size="small"
          class="!w-32"
          @update:value="search"
        />
        <NButton
          size="small"
          :type="query.overdue ? 'error' : 'default'"
          :secondary="query.overdue"
          @click="toggleOverdue"
        >
          仅看逾期
        </NButton>
        <NButton size="small" type="primary" secondary @click="search">查询</NButton>
        <span class="ml-auto text-13px text-gray-400">共 {{ total }} 个任务</span>
      </div>

      <NDataTable
        :columns="taskColumns"
        :data="list"
        :loading="loading"
        :row-key="r => (r as FulfillmentTask).id"
        size="small"
        :scroll-x="1120"
      />
      <div class="mt-3 flex justify-end">
        <NPagination
          v-model:page="query.page"
          :page-size="query.pageSize"
          :item-count="total"
          size="small"
          @update:page="load"
        />
      </div>
    </NCard>

    <!-- 跟催记录抽屉 -->
    <NModal
      v-model:show="showFollow"
      preset="card"
      :title="currentTask ? `跟催记录 · ${currentTask.title}` : '跟催记录'"
      style="width: 520px"
    >
      <div class="mb-3">
        <div class="mb-1 text-13px text-gray-500">添加跟催</div>
        <div class="flex gap-2">
          <NInput v-model:value="followContent" placeholder="记录电话/邮件/上门催办情况…" @keyup.enter="pushFollow" />
          <NButton type="primary" :disabled="!followContent.trim()" @click="pushFollow">添加</NButton>
        </div>
      </div>
      <div v-if="followups.length" class="max-h-80 overflow-auto pr-2">
        <NTimeline>
          <NTimelineItem
            v-for="f in followups"
            :key="f.id"
            :title="f.content"
            :content="`${f.operator} · ${f.time}`"
            type="success"
          />
        </NTimeline>
      </div>
      <NEmpty v-else description="暂无跟催记录" />
    </NModal>

    <!-- 新建任务弹窗 -->
    <NModal v-model:show="showAdd" preset="card" title="新建履约任务" style="width: 560px">
      <NForm label-placement="left" :label-width="84">
        <NFormItem label="所属合同" required>
          <NSelect v-model:value="taskForm.contractId" :options="contractOptions" filterable placeholder="选择合同" />
        </NFormItem>
        <NFormItem label="任务名称" required>
          <NInput v-model:value="taskForm.title" placeholder="如：一期系统交付 / 上线验收" />
        </NFormItem>
        <NFormItem label="任务类型">
          <NSelect
            v-model:value="taskForm.type"
            :options="Object.entries(TASK_TYPE_MAP).map(([v, m]) => ({ label: m.label, value: v }))"
          />
        </NFormItem>
        <NFormItem label="负责人">
          <NSelect
            v-model:value="taskForm.assignee"
            :options="STAFF_POOL.map(s => ({ label: s, value: s }))"
            filterable
          />
        </NFormItem>
        <NFormItem label="截止日期">
          <NDatePicker v-model:value="taskForm.dueDate" type="date" w-full />
        </NFormItem>
        <NFormItem label="优先级">
          <NSelect
            v-model:value="taskForm.priority"
            :options="[
              { label: '高', value: 'high' },
              { label: '中', value: 'medium' },
              { label: '低', value: 'low' }
            ]"
          />
        </NFormItem>
        <NFormItem label="任务说明">
          <NInput v-model:value="taskForm.description" type="textarea" :rows="2" />
        </NFormItem>
      </NForm>
      <template #footer>
        <div class="flex justify-end gap-2">
          <NButton @click="showAdd = false">取消</NButton>
          <NButton type="primary" :disabled="!canAdd" @click="submitTask">创建</NButton>
        </div>
      </template>
    </NModal>
  </div>
</template>
