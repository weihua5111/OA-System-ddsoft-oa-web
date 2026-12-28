<script setup lang="ts">
// 20261225-chenweihua：FE-W08-03 我的工时填报。
// 周视图切换（上一周 / 下一周）；按项目 / 任务填报每日工时；批量填充；本周合计与提交；提交记录按周 / 状态筛选。
import { computed, defineOptions, h, onMounted, reactive, ref } from 'vue';
import {
  NButton,
  NDataTable,
  NEmpty,
  NInput,
  NInputNumber,
  NPopconfirm,
  NSelect,
  NSpin,
  NSwitch,
  NTag
} from 'naive-ui';
import dayjs from 'dayjs';
import AuditPage from '../components/AuditPage.vue';
import PanelCard from '../components/PanelCard.vue';
import AiAdvice from '../components/AiAdvice.vue';
import { resTimesheetApi } from '../api/res-timesheet-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import { c04Advice, downloadCsv } from '../demo/ext/depth-C04';
import type { TimesheetProject, TimesheetRecord, WeekEntry } from '../demo/ext/res-timesheet';
import GapAToolbar from '../components/gap/GapAToolbar.vue';
import GapAFormModal from '../components/gap/GapAFormModal.vue';
import { useGapAForm } from '../components/gap/gapA-kit';
import AuditFilterBar from '../components/AuditFilterBar.vue';

defineOptions({ name: 'AuditTimesheetMy' });

const loading = ref(false);
const err = ref('');
const weekOffset = ref(0);
const projects = ref<TimesheetProject[]>([]);
const entries = ref<WeekEntry[]>([]);
const records = ref<TimesheetRecord[]>([]);
const recordTotal = ref(0);
const weekOptions = ref<string[]>([]);

const query = reactive({
  keyword: '',
  week: null as string | null,
  status: null as string | null,
  pageNum: 1,
  pageSize: 8
});

const dayLabels = ['周一', '周二', '周三', '周四', '周五', '周六', '周日'];
const fillDaily = ref(8);
const includeWeekend = ref(false);

const statusMap: Record<string, { label: string; type: 'default' | 'warning' | 'success' | 'error' }> = {
  DRAFT: { label: '草稿', type: 'default' },
  SUBMITTED: { label: '待审批', type: 'warning' },
  APPROVED: { label: '已通过', type: 'success' },
  REJECTED: { label: '已驳回', type: 'error' }
};
const statusFallback = { label: '其他', type: 'default' as const };
const statusOf = (s: string) => statusMap[s] || statusFallback;

function monday(): dayjs.Dayjs {
  const d = dayjs();
  const dow = d.day() === 0 ? 7 : d.day();
  return d.subtract(dow - 1, 'day').add(weekOffset.value, 'week');
}

const weekLabel = computed(() => {
  const m = monday();
  return `${m.format('YYYY-MM-DD')} ~ ${m.add(6, 'day').format('YYYY-MM-DD')}`;
});

const weekTotal = computed(() =>
  entries.value.reduce((a, e) => a + e.hours.reduce((x, y) => x + (Number(y) || 0), 0), 0)
);
const entryTotal = (e: WeekEntry): number => e.hours.reduce((a, b) => a + (Number(b) || 0), 0);
const pageCount = computed(() => Math.max(1, Math.ceil(recordTotal.value / query.pageSize)));

const statusOptions = [
  { label: '待审批', value: 'SUBMITTED' },
  { label: '已通过', value: 'APPROVED' },
  { label: '已驳回', value: 'REJECTED' },
  { label: '草稿', value: 'DRAFT' }
];

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const [proj, week, rec] = await Promise.all([
      resTimesheetApi.projects(),
      resTimesheetApi.weekEntries(weekOffset.value),
      resTimesheetApi.myRecords(query)
    ]);
    projects.value = proj;
    entries.value = week;
    records.value = rec.rows;
    recordTotal.value = rec.total;
    weekOptions.value = await resTimesheetApi.myWeeks();
  } catch (e) {
    err.value = errText(e);
    entries.value = [];
    records.value = [];
    recordTotal.value = 0;
  } finally {
    loading.value = false;
  }
}

onMounted(load);

async function shiftWeek(delta: number): Promise<void> {
  weekOffset.value += delta;
  // 切换周次后按偏移重新加载该周草稿，避免仅改标题而数据不变
  try {
    entries.value = await resTimesheetApi.weekEntries(weekOffset.value);
  } catch (e) {
    toastError(e);
  }
}

function exportWeekCsv(): void {
  if (!entries.value.length) {
    toastError('本周暂无工时条目可导出');
    return;
  }
  downloadCsv(
    `我的工时_${weekLabel.value.replace(/[~\s]/g, '')}.csv`,
    ['项目', '任务', ...dayLabels, '周合计'],
    entries.value.map(e => [e.projectName, e.task, ...e.hours.map(dh => Number(dh) || 0), entryTotal(e)])
  );
  toastOk(`已导出本周 ${entries.value.length} 条工时（CSV）`);
}

function searchRecords(): void {
  query.pageNum = 1;
  resTimesheetApi
    .myRecords(query)
    .then(p => {
      records.value = p.rows;
      recordTotal.value = p.total;
    })
    .catch(e => toastError(e));
}

const addProjectId = ref<string | null>(null);

async function addEntry(): Promise<void> {
  if (!addProjectId.value) {
    toastError('请选择要填报的项目');
    return;
  }
  const p = projects.value.find(x => x.id === addProjectId.value);
  if (!p) return;
  try {
    await resTimesheetApi.upsertEntry(
      { projectId: p.id, task: p.task, hours: [0, 0, 0, 0, 0, 0, 0] },
      weekOffset.value
    );
    addProjectId.value = null;
    await load();
  } catch (e) {
    toastError(e);
  }
}

async function changeHour(entry: WeekEntry, dayIdx: number, val: number | null): Promise<void> {
  entry.hours[dayIdx] = Math.min(12, Math.max(0, Number(val) || 0));
  try {
    await resTimesheetApi.upsertEntry(
      { projectId: entry.projectId, task: entry.task, hours: entry.hours },
      weekOffset.value
    );
  } catch (e) {
    toastError(e);
  }
}

async function changeTask(entry: WeekEntry, task: string): Promise<void> {
  entry.task = task;
  try {
    await resTimesheetApi.upsertEntry({ projectId: entry.projectId, task, hours: entry.hours }, weekOffset.value);
  } catch (e) {
    toastError(e);
  }
}

async function removeEntry(entry: WeekEntry): Promise<void> {
  try {
    await resTimesheetApi.removeEntry(entry.projectId, weekOffset.value);
    toastOk('已移除该项目填报');
    await load();
  } catch (e) {
    toastError(e);
  }
}

async function fillAll(): Promise<void> {
  if (!entries.value.length) {
    toastError('当前周还没有填报项目，请先添加项目');
    return;
  }
  if (fillDaily.value === null || fillDaily.value === undefined || Number.isNaN(Number(fillDaily.value))) {
    toastError('请填写每日工时（0-12 小时）');
    return;
  }
  try {
    await Promise.all(
      entries.value.map(e =>
        resTimesheetApi.fillEntry({
          projectId: e.projectId,
          daily: Number(fillDaily.value),
          includeWeekend: includeWeekend.value,
          offset: weekOffset.value
        })
      )
    );
    toastOk('已按每日工时批量填充');
    await load();
  } catch (e) {
    toastError(e);
  }
}

async function submitWeek(): Promise<void> {
  if (weekTotal.value <= 0) {
    toastError('本周合计工时为 0，不能提交');
    return;
  }
  if (weekTotal.value > 60) {
    toastError(`周合计 ${weekTotal.value} 小时，超过 60 小时上限，请核对后再提交`);
    return;
  }
  try {
    await resTimesheetApi.submit(weekOffset.value);
    toastOk('工时已提交，等待审批');
    await load();
  } catch (e) {
    toastError(e);
  }
}

const entryColumns = [
  {
    title: '项目 / 任务',
    key: 'project',
    width: 220,
    // 20261228-chenweihua：项目名与任务输入同一行显示，不换行，压缩表格行高
    render: (e: WeekEntry) =>
      h('div', { class: 'proj-task' }, [
        h('div', { class: 'staff-name' }, e.projectName),
        h(NInput, {
          value: e.task,
          size: 'tiny',
          class: 'task-input',
          'onUpdate:value': (v: string) => {
            e.task = v;
          },
          onChange: () => changeTask(e, e.task)
        })
      ])
  },
  ...dayLabels.map((d, i) => ({
    title: d,
    key: `day-${i}`,
    width: 78,
    render: (e: WeekEntry) =>
      h(NInputNumber, {
        value: e.hours[i],
        size: 'small',
        min: 0,
        max: 12,
        step: 0.5,
        // 20261228-chenweihua：去掉右侧加减两个按钮，避免 78px 日工时列被按钮挤占
        showButton: false,
        style: 'width: 100%',
        'onUpdate:value': (v: number | null) => changeHour(e, i, v)
      })
  })),
  {
    title: '合计',
    key: 'total',
    width: 90,
    render: (e: WeekEntry) => h('span', { class: 'row-total' }, entryTotal(e))
  },
  {
    title: '操作',
    key: 'ops',
    width: 70,
    render: (e: WeekEntry) =>
      h(
        NPopconfirm,
        { onPositiveClick: () => removeEntry(e) },
        {
          trigger: () => h(NButton, { text: true, type: 'error', size: 'tiny' }, () => '移除'),
          default: () => `确认移除「${e.projectName}」本周填报？未提交的工时将被删除。`
        }
      )
  }
];

const recordColumns = [
  { title: '编号', key: 'code', width: 110, render: (r: TimesheetRecord) => h('span', { class: 'mono' }, r.code) },
  {
    title: '项目 / 任务',
    key: 'project',
    minWidth: 180,
    render: (r: TimesheetRecord) =>
      h('div', [h('div', { class: 'staff-name' }, r.projectName), h('div', { class: 'sub-text' }, r.task)])
  },
  {
    title: '周次',
    key: 'weekLabel',
    width: 120,
    render: (r: TimesheetRecord) => h('span', { class: 'sub-text' }, r.weekLabel)
  },
  {
    title: '合计工时',
    key: 'totalHours',
    width: 90,
    render: (r: TimesheetRecord) => h('span', { class: 'row-total' }, `${r.totalHours} h`)
  },
  {
    title: '状态',
    key: 'status',
    width: 100,
    render: (r: TimesheetRecord) =>
      h(NTag, { size: 'small', bordered: false, type: statusOf(r.status).type }, () => statusOf(r.status).label)
  },
  {
    title: '提交时间',
    key: 'appliedAt',
    width: 160,
    render: (r: TimesheetRecord) => h('span', { class: 'sub-text' }, r.appliedAt)
  }
];
// 20261227 L2-A：当前周工时任务内容编辑弹窗（演示内存态；表格内联录入与提交/移除流程保持不变，刷新复位）
const {
  selectedId: gapASelectedId,
  show: gapAShow,
  model: gapAModel,
  fields: gapAFields,
  rowOptions: gapAOptions,
  openEdit: openGapAEdit,
  submit: submitGapA
} = useGapAForm<WeekEntry>(entries, {
  label: '周工时填报行',
  idPrefix: 'TS-ENTRY',
  idKey: 'projectId',
  fields: [
    {
      key: 'task',
      label: '任务内容',
      required: true,
      span: true,
      type: 'textarea',
      placeholder: '请输入本周该项目的任务内容'
    }
  ],
  optionLabel: row => `${row.projectName} · ${row.task}`,
  toForm: row => ({ task: row.task }),
  toPatch: values => ({ task: String(values.task ?? '') })
});
</script>

<template>
  <AuditPage title="我的工时填报" desc="按周填报各审计项目工时，单日不超过 12 小时，周合计不超过 60 小时">
    <AiAdvice :advice="c04Advice('timesheet/my')" page-key="timesheet/my" />
    <template #actions>
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <AuditFilterBar>
        <NSelect
          v-model:value="query.week"
          size="small"
          placeholder="周次"
          clearable
          :options="weekOptions.map(w => ({ label: w, value: w }))"
          style="width: 260px"
          @update:value="searchRecords"
        />
        <NSelect
          v-model:value="query.status"
          size="small"
          placeholder="状态"
          clearable
          :options="statusOptions"
          style="width: 130px"
          @update:value="searchRecords"
        />
        <NInput
          v-model:value="query.keyword"
          size="small"
          placeholder="项目 / 任务 / 编号"
          clearable
          style="width: 220px"
          @keyup.enter="searchRecords"
        />
      </AuditFilterBar>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
      <NButton size="small" :disabled="!entries.length" @click="exportWeekCsv">导出本周 CSV</NButton>
      <NPopconfirm
        :disabled="weekTotal <= 0"
        positive-text="确认提交"
        negative-text="取消"
        @positive-click="submitWeek"
      >
        <template #trigger>
          <NButton size="small" type="primary" :disabled="weekTotal <= 0">提交本周工时（{{ weekTotal }} 小时）</NButton>
        </template>
        确认提交 {{ weekLabel }} 的工时（合计 {{ weekTotal }} 小时）？提交后进入审批，审批前可由审批人退回。
      </NPopconfirm>
    </template>

    <div v-if="err" class="err">
      <span>加载失败：{{ err }}</span>
      <NButton size="tiny" @click="load">重试</NButton>
    </div>

    <PanelCard :title="`本周填报 · ${weekLabel}`">
      <template #default>
        <div class="week-bar">
          <div class="week-nav">
            <NButton size="small" @click="shiftWeek(-1)">上一周</NButton>
            <span class="week-label">{{ weekLabel }}</span>
            <NButton size="small" @click="shiftWeek(1)">下一周</NButton>
          </div>
          <div class="fill-bar">
            <span class="fill-label">每日工时</span>
            <NInputNumber v-model:value="fillDaily" size="small" :min="0" :max="12" :step="1" style="width: 90px" />
            <span class="fill-label">含周末</span>
            <NSwitch v-model:value="includeWeekend" size="small" />
            <NButton size="small" @click="fillAll">批量填充</NButton>
          </div>
          <!-- 20261228-chenweihua：添加项目与周切换/批量填充合并到同一行工具栏 -->
          <div class="add-row">
            <NSelect
              v-model:value="addProjectId"
              class="add-select"
              size="small"
              placeholder="选择要填报的审计项目"
              :options="projects.map(p => ({ label: `${p.code} ${p.name}`, value: p.id }))"
            />
            <NButton size="small" type="primary" @click="addEntry">添加项目</NButton>
          </div>
        </div>

        <NSpin :show="loading">
          <div class="table-wrap">
            <NDataTable
              class="dt"
              :columns="entryColumns"
              :data="entries"
              :bordered="false"
              size="small"
              :pagination="false"
              :row-key="(e: WeekEntry) => e.projectId"
            >
              <template #empty>
                <NEmpty description="本周尚无填报项目，请选择项目添加" size="small" />
              </template>
            </NDataTable>
          </div>
        </NSpin>
      </template>
    </PanelCard>

    <PanelCard title="提交记录" :extra="`共 ${recordTotal} 条`">
      <template #default>
        <NDataTable
          class="dt"
          :columns="recordColumns"
          :data="records"
          :bordered="false"
          size="small"
          :pagination="false"
          :row-key="(r: TimesheetRecord) => r.id"
        >
          <template #empty>
            <NEmpty description="暂无提交记录" size="small" />
          </template>
        </NDataTable>
        <div class="pager">
          <span class="pager-text">第 {{ query.pageNum }} / {{ pageCount }} 页</span>
          <NButton size="tiny" :disabled="query.pageNum <= 1" @click="((query.pageNum -= 1), searchRecords())">
            上一页
          </NButton>
          <NButton size="tiny" :disabled="query.pageNum >= pageCount" @click="((query.pageNum += 1), searchRecords())">
            下一页
          </NButton>
        </div>
      </template>
    </PanelCard>
    <!-- 20261227 L2-A：工时行编辑（演示内存态，刷新复位；内联工时录入与提交确认保持原逻辑） -->
    <GapAToolbar
      v-model:selected-id="gapASelectedId"
      label="周工时填报行"
      :options="gapAOptions"
      :show-create="false"
      :show-delete="false"
      edit-text="编辑任务内容"
      @edit="openGapAEdit"
    />
    <GapAFormModal
      v-model:show="gapAShow"
      title="编辑周工时任务内容"
      :fields="gapAFields"
      :model="gapAModel"
      submit-text="保存修改"
      @submit="submitGapA"
    />
  </AuditPage>
</template>

<style scoped>
.week-bar {
  display: flex;
  /* 20261228-chenweihua：工具栏强制单行显示，不换行（超宽时横向滚动） */
  flex-wrap: nowrap;
  align-items: center;
  gap: 12px;
  margin-bottom: 12px;
  overflow-x: auto;
  white-space: nowrap;
}
.week-nav {
  flex: 0 0 auto;
  display: flex;
  align-items: center;
  gap: 8px;
}
.week-label {
  font-size: 13px;
  font-weight: 600;
  color: var(--pv-text);
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
.fill-bar {
  flex: 0 0 auto;
  display: flex;
  align-items: center;
  gap: 8px;
  white-space: nowrap;
}
.fill-label {
  font-size: 12px;
  color: var(--pv-muted);
  white-space: nowrap;
}
.table-wrap {
  overflow-x: auto;
  min-width: 0;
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
.dt :deep(.proj-task) {
  /* 20261228-chenweihua：项目名与任务输入同一行且不换行 */
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
  white-space: nowrap;
}
.dt :deep(.proj-task .staff-name) {
  flex: 0 1 auto;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.dt :deep(.staff-name) {
  font-size: 12px;
  color: var(--pv-text);
  font-weight: 600;
}
.dt :deep(.task-input) {
  flex: 1 1 0;
  min-width: 0;
}
.dt :deep(.row-total) {
  font-variant-numeric: tabular-nums;
  font-weight: 600;
  color: var(--pv-text);
  white-space: nowrap;
}
.add-row {
  flex: 1 1 240px;
  min-width: 200px;
  display: flex;
  align-items: center;
  gap: 8px;
  margin-top: 0;
}
.add-row :deep(.add-select) {
  flex: 1 1 auto;
  min-width: 0;
}
.filters {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
  margin-bottom: 12px;
}
.dt :deep(.sub-text) {
  font-size: 11px;
  color: var(--pv-muted);
}
.dt :deep(.mono) {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11px;
  color: var(--pv-muted);
  white-space: nowrap;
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
.err {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 12px 16px;
  border: 1px solid var(--pv-error);
  border-radius: var(--pv-radius);
  color: var(--pv-error);
  font-size: 12px;
}
</style>
