<script setup lang="ts">
// 20261225-chenweihua：FE-W30-08 内控工作台。
// 个人待办卡（待审评价 / 待整改 / 待评估 / 待确认）+ 年度内控日历条 + 我的任务列表（类型 / 状态筛选 + 分页）+
// 快捷入口卡（跳转风险 / 控制 / RCM 等既有路由）+ 公告栏。
import { computed, defineOptions, h, onMounted, reactive, ref } from 'vue';
import { useRouter } from 'vue-router';
import { NButton, NDataTable, NEmpty, NInput, NSelect, NSpin, NTag } from 'naive-ui';
import AuditPage from '../components/AuditPage.vue';
import PanelCard from '../components/PanelCard.vue';
import { grcOpsApi } from '../api/grc-core-ops-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import type { WorkAnnouncement, WorkCalendarEvent, WorkTodo, WorkTodoType } from '../demo/ext/grc-core-ops';
import AuditFilterBar from '../components/AuditFilterBar.vue';

defineOptions({ name: 'AuditGrcWorkbench' });

const router = useRouter();

const TYPE_MAP: Record<WorkTodoType, string> = {
  REVIEW: '待审评价',
  REMEDIATE: '待整改',
  ASSESS: '待评估',
  CONFIRM: '待确认'
};
const TYPE_OPTIONS = (Object.keys(TYPE_MAP) as WorkTodoType[]).map(k => ({ label: TYPE_MAP[k], value: k }));
const STATUS_MAP = { TODO: '待办', DONE: '已完成' } as const;
const typeTag = (t: WorkTodoType): 'primary' | 'warning' | 'info' | 'success' => {
  if (t === 'REVIEW') return 'primary';
  if (t === 'REMEDIATE') return 'warning';
  if (t === 'ASSESS') return 'info';
  return 'success';
};

const QUICK_LINKS = [
  { label: '风险清单', desc: '风险台账与分级分类跟踪', path: '/audit/risk/list' },
  { label: '控制清单', desc: '关键控制与控制有效性测试', path: '/audit/control/list' },
  { label: 'RCM 矩阵', desc: '风险—控制矩阵覆盖关系', path: '/audit/rcm/matrix' },
  { label: '内控 KPI', desc: '指标目标、实际与趋势', path: '/audit/grc/kpi' },
  { label: '年度计划', desc: '内控计划里程碑与进度', path: '/audit/grc/plan' },
  { label: '内控检查', desc: '检查任务与问题整改跟踪', path: '/audit/grc/inspect' }
];

const loading = ref(false);
const err = ref('');
const todos = ref<WorkTodo[]>([]);
const rows = ref<WorkTodo[]>([]);
const total = ref(0);
const announcements = ref<WorkAnnouncement[]>([]);
const calendar = ref<WorkCalendarEvent[]>([]);

const query = reactive({
  type: null as WorkTodoType | null,
  status: null as WorkTodo['status'] | null,
  keyword: '',
  pageNum: 1,
  pageSize: 8
});

const pageCount = computed(() => Math.max(1, Math.ceil(total.value / query.pageSize)));
const rangeText = computed(() => {
  if (!total.value) return '共 0 条';
  const start = (query.pageNum - 1) * query.pageSize + 1;
  const end = Math.min(total.value, query.pageNum * query.pageSize);
  return `第 ${start}-${end} 条 / 共 ${total.value} 条`;
});
const typeCount = (t: WorkTodoType): number => todos.value.filter(x => x.type === t && x.status === 'TODO').length;
const todoCards = computed(() =>
  (Object.keys(TYPE_MAP) as WorkTodoType[]).map(t => ({
    type: t,
    label: TYPE_MAP[t],
    count: typeCount(t)
  }))
);

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const [todoList, taskPage, anns, cal] = await Promise.all([
      grcOpsApi.workbench.todos(),
      grcOpsApi.workbench.tasks({
        type: query.type || undefined,
        status: query.status || undefined,
        keyword: query.keyword.trim() || undefined,
        pageNum: query.pageNum,
        pageSize: query.pageSize
      }),
      grcOpsApi.workbench.announcements(),
      grcOpsApi.workbench.calendar()
    ]);
    todos.value = todoList || [];
    rows.value = taskPage.rows || [];
    total.value = taskPage.total || 0;
    announcements.value = anns || [];
    calendar.value = (cal || []).slice().sort((a, b) => a.date.localeCompare(b.date));
  } catch (e) {
    err.value = errText(e);
    rows.value = [];
    total.value = 0;
  } finally {
    loading.value = false;
  }
}

onMounted(load);

function search(): void {
  query.pageNum = 1;
  load();
}

function reset(): void {
  query.type = null;
  query.status = null;
  query.keyword = '';
  query.pageNum = 1;
  load();
}

function pickType(t: WorkTodoType): void {
  query.type = query.type === t ? null : t;
  search();
}

async function toggleDone(item: WorkTodo): Promise<void> {
  try {
    await grcOpsApi.workbench.toggleDone(item.id);
    toastOk(item.status === 'TODO' ? '已确认完成' : '已恢复为待办');
    await load();
  } catch (e) {
    toastError(e);
  }
}

function go(path: string): void {
  router.push(path);
}

const taskColumns = [
  { title: '任务事项', key: 'title', minWidth: 200 },
  {
    title: '类型',
    key: 'type',
    width: 100,
    render: (t: WorkTodo) => h(NTag, { size: 'tiny', bordered: false, type: typeTag(t.type) }, () => TYPE_MAP[t.type])
  },
  {
    title: '来源',
    key: 'source',
    minWidth: 160,
    render: (t: WorkTodo) => h('span', { class: 'ellipsis muted', title: t.source }, t.source)
  },
  { title: '截止日期', key: 'dueDate', width: 110, render: (t: WorkTodo) => h('span', { class: 'muted' }, t.dueDate) },
  {
    title: '状态',
    key: 'status',
    width: 90,
    render: (t: WorkTodo) =>
      h(
        NTag,
        { size: 'tiny', bordered: false, type: t.status === 'DONE' ? 'success' : 'warning' },
        () => STATUS_MAP[t.status]
      )
  },
  {
    title: '操作',
    key: 'ops',
    width: 130,
    render: (t: WorkTodo) =>
      h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => toggleDone(t) }, () =>
        t.status === 'TODO' ? '确认完成' : '撤销'
      )
  }
];
</script>

<template>
  <AuditPage title="内控工作台" desc="个人内控待办、任务跟踪、内控日历、公告与快捷入口汇总">
    <template #actions>
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <AuditFilterBar>
        <NSelect
          v-model:value="query.type"
          size="small"
          placeholder="任务类型"
          clearable
          :options="TYPE_OPTIONS"
          style="width: 130px"
          @update:value="search"
        />
        <NSelect
          v-model:value="query.status"
          size="small"
          placeholder="状态"
          clearable
          :options="[
            { label: '待办', value: 'TODO' },
            { label: '已完成', value: 'DONE' }
          ]"
          style="width: 110px"
          @update:value="search"
        />
        <NInput
          v-model:value="query.keyword"
          size="small"
          placeholder="任务 / 来源"
          clearable
          style="width: 200px"
          @keyup.enter="search"
        />
        <NButton size="small" type="primary" @click="search">查询</NButton>
        <NButton size="small" @click="reset">重置</NButton>
      </AuditFilterBar>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
    </template>

    <NSpin :show="loading">
      <div v-if="err" class="err">加载失败：{{ err }}</div>

      <div class="todo-grid">
        <div v-for="c in todoCards" :key="c.type" class="todo-card" @click="pickType(c.type)">
          <span class="todo-num">{{ c.count }}</span>
          <span class="todo-label">{{ c.label }}</span>
        </div>
      </div>

      <div class="quick-row">
        <div v-for="q in QUICK_LINKS" :key="q.path" class="quick-card" @click="go(q.path)">
          <div class="quick-label">{{ q.label }}</div>
          <div class="quick-desc">{{ q.desc }}</div>
        </div>
      </div>

      <div class="two-col">
        <PanelCard title="我的任务" :extra="rangeText">
          <NDataTable
            class="dt"
            :columns="taskColumns"
            :data="rows"
            :bordered="false"
            size="small"
            :pagination="false"
            :scroll-x="820"
            :row-key="(r: WorkTodo) => r.id"
          >
            <template #empty>
              <NEmpty description="暂无任务" size="small" />
            </template>
          </NDataTable>
          <div class="pager">
            <span class="pager-text">{{ rangeText }}</span>
            <NButton size="tiny" :disabled="query.pageNum <= 1" @click="((query.pageNum -= 1), load())">上一页</NButton>
            <span class="pager-cur">{{ query.pageNum }} / {{ pageCount }}</span>
            <NButton size="tiny" :disabled="query.pageNum >= pageCount" @click="((query.pageNum += 1), load())">
              下一页
            </NButton>
          </div>
        </PanelCard>

        <div class="side-col">
          <PanelCard title="内控日历">
            <div class="cal-list">
              <div v-for="c in calendar" :key="c.date + c.title" class="cal-row">
                <span class="cal-date">{{ c.date.slice(5) }}</span>
                <div class="cal-main">
                  <div class="cal-title">{{ c.title }}</div>
                  <div class="muted">{{ c.dept }}</div>
                </div>
              </div>
              <div v-if="!calendar.length"><NEmpty description="暂无日程安排" size="small" /></div>
            </div>
          </PanelCard>

          <PanelCard title="公告栏">
            <div class="ann-list">
              <div v-for="a in announcements" :key="a.id" class="ann-row">
                <div class="ann-head">
                  <span class="ann-title">{{ a.title }}</span>
                  <span class="muted">{{ a.date }}</span>
                </div>
                <div class="ann-content">{{ a.content }}</div>
                <div class="muted">发布部门：{{ a.dept }}</div>
              </div>
              <NEmpty v-if="!announcements.length" description="暂无公告" size="small" />
            </div>
          </PanelCard>
        </div>
      </div>
    </NSpin>
  </AuditPage>
</template>

<style scoped>
.todo-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
  gap: 16px;
}
.todo-card {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 16px 20px;
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: 10px;
  cursor: pointer;
  min-width: 0;
}
.todo-card:hover {
  border-color: var(--pv-primary);
}
.todo-num {
  font-size: 28px;
  font-weight: 600;
  color: var(--pv-text);
  font-variant-numeric: tabular-nums;
}
.todo-label {
  font-size: 13px;
  color: var(--pv-muted);
}
.quick-row {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
  gap: 16px;
}
.quick-card {
  padding: 12px 16px;
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  background: var(--pv-surface);
  cursor: pointer;
  min-width: 0;
}
.quick-card:hover {
  border-color: var(--pv-primary);
}
.quick-label {
  font-size: 14px;
  font-weight: 600;
  color: var(--pv-text);
  margin-bottom: 4px;
}
.quick-desc {
  font-size: 12px;
  color: var(--pv-muted);
}
.two-col {
  display: grid;
  grid-template-columns: minmax(0, 2fr) minmax(280px, 1fr);
  gap: 16px;
  /* 20261227-chenweihua：卡片同高，stretch 撑满行高 */
  align-items: stretch;
}
.side-col {
  display: flex;
  flex-direction: column;
  gap: 16px;
  min-width: 0;
}
/* 20261227-chenweihua：列内卡片平分列高，撑满整列避免底部留空 */
.side-col > .pc {
  flex: 1 1 0;
}
.filters {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
  margin-bottom: 12px;
}
.tbl {
  width: 100%;
  border-collapse: collapse;
  font-size: 12px;
}
.tbl th {
  padding: 10px 8px;
  text-align: left;
  font-weight: 600;
  color: var(--pv-muted);
  background: var(--pv-fill);
  white-space: nowrap;
}
.tbl td {
  padding: 10px 8px;
  border-bottom: 1px solid var(--pv-border-soft);
  color: var(--pv-text-2);
  vertical-align: middle;
}
.tbl tbody tr:last-child td {
  border-bottom: 0;
}
.ellipsis {
  max-width: 200px;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}
.ops {
  display: flex;
  flex-wrap: nowrap;
  align-items: center;
  gap: 8px;
  white-space: nowrap;
}
.muted {
  color: var(--pv-muted);
}
.empty {
  padding: 20px;
  text-align: center;
  color: var(--pv-muted);
  font-size: 12px;
}
.empty-inline {
  color: var(--pv-muted);
  font-size: 12px;
}
.pager {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 12px;
  padding-top: 12px;
  font-size: 12px;
  color: var(--pv-muted);
}
.pager-text {
  margin-right: auto;
}
.pager-cur {
  font-variant-numeric: tabular-nums;
  color: var(--pv-text-2);
}
.err {
  padding: 12px 16px;
  border: 1px solid var(--pv-error);
  border-radius: var(--pv-radius);
  color: var(--pv-error);
  font-size: 12px;
}
.cal-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.cal-row {
  display: flex;
  gap: 10px;
  align-items: flex-start;
}
.cal-date {
  flex: 0 0 44px;
  font-size: 12px;
  color: var(--pv-primary);
  font-variant-numeric: tabular-nums;
}
.cal-main {
  flex: 1 1 auto;
  min-width: 0;
}
.cal-title {
  font-size: 12px;
  color: var(--pv-text);
}
.ann-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.ann-row {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding-bottom: 10px;
  border-bottom: 1px solid var(--pv-border-soft);
}
.ann-row:last-child {
  border-bottom: 0;
  padding-bottom: 0;
}
.ann-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
.ann-title {
  font-size: 13px;
  color: var(--pv-text);
}
.ann-content {
  font-size: 12px;
  color: var(--pv-text-2);
  line-height: 1.55;
}
.dt :deep(.n-data-table-th) {
  padding: 10px 8px;
  font-size: 12px;
  font-weight: 600;
  color: var(--pv-muted);
  background: var(--pv-fill);
  white-space: nowrap;
}
.dt :deep(.n-data-table-td) {
  padding: 10px 8px;
  font-size: 12px;
  color: var(--pv-text-2);
  vertical-align: middle;
}
.dt :deep(.n-data-table-tr:last-child .n-data-table-td) {
  border-bottom: 0;
}
.dt :deep(.ops) {
  display: flex;
  flex-wrap: nowrap;
  align-items: center;
  gap: 8px;
  white-space: nowrap;
}
</style>
