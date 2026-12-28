<script setup lang="ts">
// 20261225-chenweihua：FE-W06-02 数据采集任务。任务调度、执行结果与采集行数；新建任务、立即运行（内存追加执行日志）、
// 重试失败任务、暂停/启用、详情抽屉（执行日志列表）、状态/数据源筛选 + 分页。
import { computed, defineOptions, h, onMounted, reactive, ref } from 'vue';
import {
  NButton,
  NDataTable,
  NDrawer,
  NDrawerContent,
  NEmpty,
  NInput,
  NPopconfirm,
  NSelect,
  NSpin,
  NTag
} from 'naive-ui';
import PageAiAdvice from '../components/PageAiAdvice.vue';
import GapAToolbar from '../components/gap/GapAToolbar.vue';
import GapAFormModal from '../components/gap/GapAFormModal.vue';
import { useGapAForm } from '../components/gap/gapA-kit';
import AuditPage from '../components/AuditPage.vue';
import PanelCard from '../components/PanelCard.vue';
import { analyticsCoreApi } from '../api/analytics-core-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import { c08FilterDeleted, useC08Delete } from '../demo/ext/depth-C08';
import {
  COLLECT_SCHEDULE_MAP,
  COLLECT_SCHEDULE_OPTIONS,
  COLLECT_STATUS_MAP,
  COLLECT_STATUS_OPTIONS
} from '../demo/ext/analytics-core';
import type { AuditSource, CollectSchedule, CollectStatus, CollectTask } from '../demo/ext/analytics-core';
import AuditFilterBar from '../components/AuditFilterBar.vue';

defineOptions({ name: 'AuditAnalyticsCollect' });

const loading = ref(false);
const err = ref('');
const rows = ref<CollectTask[]>([]);
const total = ref(0);
const sources = ref<AuditSource[]>([]);
const detail = reactive({ show: false, item: null as CollectTask | null });
/** 行级触发动作 loading，防止重复提交 */
const busyId = ref('');

const query = reactive({
  keyword: '',
  status: null as string | null,
  sourceId: null as string | null,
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

const sourceOptions = computed(() => sources.value.map(s => ({ label: s.name, value: s.id })));

function statusTagType(status: CollectStatus): 'success' | 'error' | 'warning' | 'info' | 'default' {
  switch (status) {
    case 'SUCCESS':
      return 'success';
    case 'FAILED':
      return 'error';
    case 'PAUSED':
      return 'warning';
    case 'RUNNING':
      return 'info';
    default:
      return 'default';
  }
}

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const [page, srcPage] = await Promise.all([
      analyticsCoreApi.collect.page({
        keyword: query.keyword.trim() || undefined,
        status: query.status || undefined,
        sourceId: query.sourceId || undefined,
        pageNum: query.pageNum,
        pageSize: query.pageSize
      }),
      analyticsCoreApi.source.page({ pageNum: 1, pageSize: 500 })
    ]);
    rows.value = c08FilterDeleted('analytics.collect', page.rows || []);
    total.value = page.total;
    sources.value = srcPage.rows;
    if (!rows.value.length && total.value > 0 && query.pageNum > 1) {
      query.pageNum -= 1;
      await load();
    }
  } catch (e) {
    err.value = errText(e);
    rows.value = [];
    total.value = 0;
  } finally {
    loading.value = false;
  }
}

onMounted(load);

const { removingId, removeOne } = useC08Delete('analytics.collect', load, { entityLabel: '采集任务' });

function search(): void {
  query.pageNum = 1;
  load();
}

function resetQuery(): void {
  query.keyword = '';
  query.status = null;
  query.sourceId = null;
  search();
}

// ---------------- 新建任务 ----------------

const modal = reactive({
  show: false,
  saving: false,
  form: {
    name: '',
    sourceId: '',
    targetTable: '',
    schedule: 'DAILY' as CollectSchedule
  }
});

function openCreate(): void {
  modal.form = { name: '', sourceId: sources.value[0]?.id || '', targetTable: '', schedule: 'DAILY' };
  modal.show = true;
}

async function submit(): Promise<void> {
  const f = modal.form;
  if (!f.name.trim()) {
    toastError('请填写任务名称');
    return;
  }
  if (!f.sourceId) {
    toastError('请选择数据源');
    return;
  }
  if (!f.targetTable.trim()) {
    toastError('请填写采集目标表（如 ods_audit_voucher）');
    return;
  }
  modal.saving = true;
  try {
    await analyticsCoreApi.collect.create(f);
    toastOk('采集任务已创建');
    modal.show = false;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    modal.saving = false;
  }
}

// ---------------- 操作 ----------------

async function runNow(item: CollectTask): Promise<void> {
  busyId.value = item.id;
  try {
    await analyticsCoreApi.collect.runNow(item.id);
    toastOk('任务已触发，执行日志已追加留痕');
    await load();
    if (detail.item?.id === item.id) await openDetail(item);
  } catch (e) {
    toastError(e);
  } finally {
    busyId.value = '';
  }
}

async function retry(item: CollectTask): Promise<void> {
  busyId.value = item.id;
  try {
    await analyticsCoreApi.collect.retry(item.id);
    toastOk('失败任务已重新执行，重试记录已写入日志');
    await load();
    if (detail.item?.id === item.id) await openDetail(item);
  } catch (e) {
    toastError(e);
  } finally {
    busyId.value = '';
  }
}

async function togglePause(item: CollectTask): Promise<void> {
  busyId.value = item.id;
  try {
    await analyticsCoreApi.collect.togglePause(item.id);
    toastOk(item.status === 'PAUSED' ? '任务已恢复启用' : '任务已暂停调度');
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    busyId.value = '';
  }
}

// ---------------- 详情抽屉 ----------------

async function openDetail(item: CollectTask): Promise<void> {
  try {
    detail.item = await analyticsCoreApi.collect.detail(item.id);
    detail.show = true;
  } catch (e) {
    toastError(e);
  }
}

const columns = [
  { title: '任务编号', key: 'code', width: 110, render: (r: CollectTask) => h('span', { class: 'mono' }, r.code) },
  {
    title: '任务名称',
    key: 'name',
    minWidth: 150,
    render: (r: CollectTask) =>
      h('button', { class: 'link', type: 'button', onClick: () => openDetail(r) }, () => r.name)
  },
  {
    title: '数据源',
    key: 'sourceName',
    minWidth: 140,
    render: (r: CollectTask) => h('span', { class: 'ellipsis', title: r.sourceName }, r.sourceName)
  },
  {
    title: '采集对象表',
    key: 'targetTable',
    width: 140,
    render: (r: CollectTask) => h('span', { class: 'mono' }, r.targetTable)
  },
  { title: '调度', key: 'schedule', width: 90, render: (r: CollectTask) => COLLECT_SCHEDULE_MAP[r.schedule] },
  {
    title: '上次执行',
    key: 'lastRunAt',
    width: 140,
    render: (r: CollectTask) => h('span', { class: 'num' }, r.lastRunAt)
  },
  {
    title: '耗时(秒)',
    key: 'durationSec',
    width: 90,
    render: (r: CollectTask) => h('span', { class: 'num' }, r.durationSec || '-')
  },
  {
    title: '采集行数',
    key: 'rowCount',
    width: 90,
    render: (r: CollectTask) => h('span', { class: 'num' }, r.rowCount || '-')
  },
  {
    title: '状态',
    key: 'status',
    width: 90,
    render: (r: CollectTask) =>
      h(NTag, { size: 'small', bordered: false, type: statusTagType(r.status) }, () => COLLECT_STATUS_MAP[r.status])
  },
  {
    title: '操作',
    key: 'ops',
    width: 306,
    fixed: 'right' as const,
    render: (r: CollectTask) =>
      h('div', { class: 'ops' }, [
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openDetail(r) }, () => '详情'),
        h(
          NPopconfirm,
          { onPositiveClick: () => removeOne(r.id, r.name) },
          {
            trigger: () =>
              h(NButton, { text: true, type: 'error', size: 'tiny', loading: removingId.value === r.id }, () => '删除'),
            default: () => `确认删除采集任务「${r.name}」？删除为前端演示内存态，刷新复位。`
          }
        ),
        h(
          NPopconfirm,
          { onPositiveClick: () => runNow(r), positiveText: '确认运行', negativeText: '取消' },
          {
            trigger: () =>
              h(NButton, { text: true, type: 'info', size: 'tiny', loading: busyId.value === r.id }, () => '立即运行'),
            default: () => `确认立即触发任务「${r.name}」？执行结果将追加到执行日志。`
          }
        ),
        r.status === 'FAILED'
          ? h(
              NPopconfirm,
              { onPositiveClick: () => retry(r), positiveText: '确认重试', negativeText: '取消' },
              {
                trigger: () =>
                  h(
                    NButton,
                    { text: true, type: 'warning', size: 'tiny', loading: busyId.value === r.id },
                    () => '重试'
                  ),
                default: () => `确认重新执行失败任务「${r.name}」？`
              }
            )
          : null,
        h(
          NPopconfirm,
          { onPositiveClick: () => togglePause(r), positiveText: '确认', negativeText: '取消' },
          {
            trigger: () =>
              h(
                NButton,
                {
                  text: true,
                  type: r.status === 'PAUSED' ? 'success' : 'warning',
                  size: 'tiny',
                  loading: busyId.value === r.id
                },
                () => (r.status === 'PAUSED' ? '启用' : '暂停')
              ),
            default: () =>
              r.status === 'PAUSED'
                ? `确认恢复任务「${r.name}」的调度？`
                : `确认暂停任务「${r.name}」的调度？暂停后不再按计划执行。`
          }
        )
      ])
  }
];
// 20261227 L2-A：采集任务编辑演示内存态收口（新增任务沿用既有弹窗与接口）
const collectScheduleOptions = [
  { label: '每日', value: 'DAILY' },
  { label: '每周', value: 'WEEKLY' },
  { label: '每月', value: 'MONTHLY' },
  { label: '手动', value: 'MANUAL' },
  { label: '实时', value: 'REALTIME' }
];
const collectStatusOptions = [
  { label: '等待中', value: 'WAITING' },
  { label: '运行中', value: 'RUNNING' },
  { label: '成功', value: 'SUCCESS' },
  { label: '失败', value: 'FAILED' },
  { label: '已暂停', value: 'PAUSED' }
];
const {
  selectedId: gapASelectedId,
  show: gapAShow,
  model: gapAModel,
  fields: gapAFields,
  rowOptions: gapAOptions,
  openEdit: openGapAEdit,
  submit: submitGapA
} = useGapAForm<CollectTask>(rows, {
  label: '数据采集任务',
  idPrefix: 'DA-COL',
  fields: [
    { key: 'name', label: '任务名称', required: true, span: true },
    { key: 'sourceName', label: '数据来源' },
    { key: 'targetTable', label: '目标表' },
    { key: 'schedule', label: '调度频率', type: 'select', options: collectScheduleOptions },
    { key: 'status', label: '状态', type: 'select', options: collectStatusOptions }
  ],
  optionLabel: row => `${row.code} ${row.name}`,
  toForm: row => ({
    name: row.name,
    sourceName: row.sourceName,
    targetTable: row.targetTable,
    schedule: row.schedule,
    status: row.status
  }),
  toPatch: values => ({
    name: String(values.name ?? ''),
    sourceName: String(values.sourceName ?? ''),
    targetTable: String(values.targetTable ?? ''),
    schedule: values.schedule as CollectTask['schedule'],
    status: values.status as CollectTask['status']
  })
});
</script>

<template>
  <AuditPage
    title="数据采集任务"
    desc="按数据源与调度频率采集凭证、合同、采购、报销等业务数据，记录执行结果、耗时与采集行数"
  >
    <PageAiAdvice page-key="analytics/collect" />
    <template #actions>
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <AuditFilterBar>
        <NInput
          v-model:value="query.keyword"
          size="small"
          placeholder="任务名称 / 表名 / 编号"
          clearable
          class="f-keyword"
          @keyup.enter="search"
        />
        <NSelect
          v-model:value="query.sourceId"
          size="small"
          placeholder="数据源"
          clearable
          class="f-select"
          :options="sourceOptions"
          @update:value="search"
        />
        <NSelect
          v-model:value="query.status"
          size="small"
          placeholder="状态"
          clearable
          class="f-select"
          :options="COLLECT_STATUS_OPTIONS"
          @update:value="search"
        />
        <NButton size="small" type="primary" @click="search">查询</NButton>
        <NButton size="small" @click="resetQuery">重置</NButton>
      </AuditFilterBar>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
      <NButton size="small" type="primary" @click="openCreate">新建采集任务</NButton>
    </template>

    <div v-if="err" class="err">加载失败：{{ err }}</div>

    <PanelCard title="任务清单" extra="演示态内存执行，运行/重试/暂停均实时更新状态并追加日志">
      <NSpin :show="loading">
        <NDataTable
          class="dt"
          :columns="columns"
          :data="rows"
          :bordered="false"
          size="small"
          :pagination="false"
          :row-key="(r: CollectTask) => r.id"
        >
          <template #empty>
            <NEmpty description="暂无符合条件的采集任务，可新建调度任务" size="small">
              <NButton size="small" type="primary" @click="openCreate">新建采集任务</NButton>
            </NEmpty>
          </template>
        </NDataTable>
      </NSpin>

      <div class="pager">
        <span class="pager-text">{{ rangeText }}</span>
        <NButton size="tiny" :disabled="query.pageNum <= 1" @click="((query.pageNum -= 1), load())">上一页</NButton>
        <span class="pager-cur">{{ query.pageNum }} / {{ pageCount }}</span>
        <NButton size="tiny" :disabled="query.pageNum >= pageCount" @click="((query.pageNum += 1), load())">
          下一页
        </NButton>
      </div>
    </PanelCard>

    <!-- 新建任务 -->
    <NDrawer v-model:show="modal.show" :width="560" placement="right">
      <NDrawerContent title="新建采集任务" closable>
        <div class="form-grid">
          <div class="f-row span2">
            <label>
              任务名称
              <i>*</i>
            </label>
            <NInput v-model:value="modal.form.name" size="small" maxlength="80" />
          </div>
          <div class="f-row span2">
            <label>
              数据源
              <i>*</i>
            </label>
            <NSelect v-model:value="modal.form.sourceId" size="small" :options="sourceOptions" />
          </div>
          <div class="f-row span2">
            <label>
              采集对象表
              <i>*</i>
            </label>
            <NInput v-model:value="modal.form.targetTable" size="small" placeholder="如 ods_audit_voucher" />
          </div>
          <div class="f-row span2">
            <label>调度方式</label>
            <NSelect v-model:value="modal.form.schedule" size="small" :options="COLLECT_SCHEDULE_OPTIONS" />
          </div>
        </div>
        <template #footer>
          <div class="m-foot">
            <NButton size="small" @click="modal.show = false">取消</NButton>
            <NButton size="small" type="primary" :loading="modal.saving" @click="submit">保存</NButton>
          </div>
        </template>
      </NDrawerContent>
    </NDrawer>

    <!-- 详情抽屉 -->
    <NDrawer v-model:show="detail.show" :width="600" placement="right">
      <NDrawerContent v-if="detail.item" closable>
        <div class="d-head">
          <div class="d-name">{{ detail.item.name }}</div>
          <div class="d-meta">
            <NTag size="small" :bordered="false" :type="statusTagType(detail.item.status)">
              {{ COLLECT_STATUS_MAP[detail.item.status] }}
            </NTag>
            <span>编号 {{ detail.item.code }}</span>
          </div>
        </div>
        <div class="d-grid">
          <div>
            <label>数据源</label>
            {{ detail.item.sourceName }}
          </div>
          <div>
            <label>采集对象表</label>
            {{ detail.item.targetTable }}
          </div>
          <div>
            <label>调度方式</label>
            {{ COLLECT_SCHEDULE_MAP[detail.item.schedule] }}
          </div>
          <div>
            <label>上次执行</label>
            {{ detail.item.lastRunAt }}
          </div>
          <div>
            <label>耗时(秒)</label>
            {{ detail.item.durationSec || '-' }}
          </div>
          <div>
            <label>采集行数</label>
            {{ detail.item.rowCount || '-' }}
          </div>
        </div>
        <div class="d-block">
          <label>执行日志</label>
          <div v-for="log in detail.item.logs" :key="`${log.time}-${log.message}`" class="log-row">
            <span class="log-time">{{ log.time }}</span>
            <NTag
              size="tiny"
              :bordered="false"
              :type="log.level === 'ERROR' ? 'error' : log.level === 'WARN' ? 'warning' : 'info'"
            >
              {{ log.level }}
            </NTag>
            <span class="log-msg">{{ log.message }}</span>
          </div>
          <NEmpty v-if="!detail.item.logs.length" description="暂无执行日志" size="small" />
        </div>
      </NDrawerContent>
    </NDrawer>
    <!-- 20261227 L2-A：采集任务编辑（演示内存态，刷新复位） -->
    <GapAToolbar
      label="数据采集任务"
      :options="gapAOptions"
      v-model:selected-id="gapASelectedId"
      :show-create="false"
      :show-delete="false"
      edit-text="编辑任务"
      @edit="openGapAEdit"
    />
    <GapAFormModal
      v-model:show="gapAShow"
      title="编辑数据采集任务"
      :fields="gapAFields"
      :model="gapAModel"
      submit-text="保存修改"
      @submit="submitGapA"
    />
  </AuditPage>
</template>

<style scoped>
.filters {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
  margin-bottom: 12px;
}
.f-keyword {
  width: 230px;
}
.f-select {
  width: 150px;
}
.err {
  padding: 10px 12px;
  border: 1px solid var(--pv-error);
  border-radius: var(--pv-radius);
  color: var(--pv-error);
  font-size: 12px;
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
.dt :deep(.mono) {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11px;
  color: var(--pv-muted);
  white-space: nowrap;
}
.dt :deep(.num) {
  text-align: right;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
.dt :deep(.ellipsis) {
  display: block;
  max-width: 200px;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}
.dt :deep(.link) {
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--pv-text);
  font-size: 12px;
  text-align: left;
  cursor: pointer;
}
.dt :deep(.link:hover) {
  color: var(--pv-primary);
  text-decoration: underline;
}
.dt :deep(.ops) {
  display: flex;
  flex-wrap: nowrap;
  align-items: center;
  gap: 8px;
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
.pager-cur {
  font-variant-numeric: tabular-nums;
  color: var(--pv-text-2);
}
.form-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
}
.f-row {
  display: grid;
  grid-template-columns: 104px minmax(0, 1fr);
  align-items: center;
  gap: 12px;
  font-size: 12px;
}
.f-row.span2 {
  grid-column: 1 / -1;
}
.f-row label {
  color: var(--pv-text-2);
}
.f-row label i {
  color: var(--pv-error);
  font-style: normal;
}
.m-foot {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
}
.d-head {
  margin-bottom: 12px;
}
.d-name {
  font-size: 16px;
  font-weight: 600;
  color: var(--pv-text);
}
.d-meta {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
  margin-top: 8px;
  font-size: 12px;
  color: var(--pv-muted);
}
.d-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 16px;
  margin: 16px 0;
  font-size: 12px;
  color: var(--pv-text);
}
.d-grid label {
  display: block;
  margin-bottom: 2px;
  color: var(--pv-muted);
}
.d-block {
  margin-bottom: 12px;
  font-size: 12px;
}
.d-block label {
  display: block;
  margin-bottom: 4px;
  color: var(--pv-muted);
}
.log-row {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 0;
  border-bottom: 1px solid var(--pv-border-soft);
}
.log-row:last-child {
  border-bottom: 0;
}
.log-time {
  font-size: 11px;
  color: var(--pv-muted);
  font-variant-numeric: tabular-nums;
}
.log-msg {
  color: var(--pv-text);
  line-height: 1.5;
}
@media (max-width: 1280px) {
  .d-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
</style>
