<script setup lang="ts">
// 20261225-chenweihua：FE-W16-06 合规培训与宣贯（培训类型、计划时间、主办部门、应 / 已参训人数、参训率与名单）。
import { computed, defineOptions, h, onMounted, reactive, ref } from 'vue';
import {
  NButton,
  NDataTable,
  NDatePicker,
  NDrawer,
  NDrawerContent,
  NEmpty,
  NInput,
  NInputNumber,
  NModal,
  NPopconfirm,
  NSelect,
  NSpin,
  NTag
} from 'naive-ui';
import dayjs from 'dayjs';
import AuditPage from '../components/AuditPage.vue';
import PanelCard from '../components/PanelCard.vue';
import { complianceOpsApi } from '../api/compliance-ops-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import type { ComplianceTraining, TrainingQuery, TrainingStatus, TrainingType } from '../demo/ext/compliance-ops';
import AuditFilterBar from '../components/AuditFilterBar.vue';

defineOptions({ name: 'ComplianceTraining' });

const loading = ref(false);
const err = ref('');
const rows = ref<ComplianceTraining[]>([]);
const total = ref(0);
const stats = reactive({ total: 0, running: 0, ended: 0, avgRate: 0 });

const query = reactive<TrainingQuery & { keyword: string; pageNum: number; pageSize: number }>({
  type: undefined,
  status: undefined,
  keyword: '',
  pageNum: 1,
  pageSize: 8
});

const TYPE_MAP: Record<TrainingType, string> = {
  COMPLIANCE_MONTH: '合规月',
  SPECIAL: '专题培训',
  NEW_CADRE: '新任干部',
  ONLINE: '线上课程'
};
const TYPE_OPTIONS = (Object.keys(TYPE_MAP) as TrainingType[]).map(v => ({ label: TYPE_MAP[v], value: v }));

const STATUS_MAP: Record<TrainingStatus, { label: string; type: 'default' | 'info' | 'warning' | 'success' }> = {
  PREPARING: { label: '筹备', type: 'default' },
  ENROLLING: { label: '报名中', type: 'info' },
  RUNNING: { label: '进行中', type: 'warning' },
  ENDED: { label: '已结束', type: 'success' },
  ARCHIVED: { label: '已归档', type: 'default' }
};
const STATUS_OPTIONS = (Object.keys(STATUS_MAP) as TrainingStatus[]).map(v => ({
  label: STATUS_MAP[v].label,
  value: v
}));

const ATTENDEE_STATUS_MAP = { ATTENDED: '已参训', ENROLLED: '已报名', ABSENT: '缺席' } as const;

const pageCount = computed(() => Math.max(1, Math.ceil(total.value / query.pageSize)));
const rangeText = computed(() => {
  if (!total.value) return '共 0 条';
  const start = (query.pageNum - 1) * query.pageSize + 1;
  const end = Math.min(total.value, query.pageNum * query.pageSize);
  return `第 ${start}-${end} 条 / 共 ${total.value} 条`;
});

function rateOf(t: ComplianceTraining): number {
  if (!t.expectedCount) return 0;
  return Math.round((t.attendedCount / t.expectedCount) * 100);
}

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const page = await complianceOpsApi.training.page({
      type: query.type,
      status: query.status,
      keyword: query.keyword.trim() || undefined,
      pageNum: query.pageNum,
      pageSize: query.pageSize
    });
    rows.value = page.rows || [];
    total.value = page.total || 0;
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

async function loadStats(): Promise<void> {
  try {
    const p = await complianceOpsApi.training.page({ pageNum: 1, pageSize: 500 });
    stats.total = p.total;
    stats.running = p.rows.filter(r => r.status === 'RUNNING' || r.status === 'ENROLLING').length;
    stats.ended = p.rows.filter(r => r.status === 'ENDED' || r.status === 'ARCHIVED').length;
    const rates = p.rows.map(rateOf);
    stats.avgRate = rates.length ? Math.round(rates.reduce((s, v) => s + v, 0) / rates.length) : 0;
  } catch {
    /* 统计失败不阻断列表 */
  }
}

function search(): void {
  query.pageNum = 1;
  load();
}

function reset(): void {
  query.type = undefined;
  query.status = undefined;
  query.keyword = '';
  query.pageNum = 1;
  load();
}

onMounted(async () => {
  await Promise.all([load(), loadStats()]);
});

// ---------------- 新建培训 ----------------

const modal = reactive({
  show: false,
  saving: false,
  form: {
    title: '',
    type: 'SPECIAL' as TrainingType,
    planDate: dayjs().format('YYYY-MM-DD'),
    hostDept: '',
    expectedCount: 0
  }
});

function openCreate(): void {
  modal.form = { title: '', type: 'SPECIAL', planDate: dayjs().format('YYYY-MM-DD'), hostDept: '', expectedCount: 0 };
  modal.show = true;
}

async function submit(): Promise<void> {
  if (!modal.form.title.trim()) {
    toastError('请填写培训主题');
    return;
  }
  if (!modal.form.hostDept.trim()) {
    toastError('请填写主办部门');
    return;
  }
  if (!modal.form.planDate || !/^\d{4}-\d{2}-\d{2}$/.test(modal.form.planDate)) {
    toastError('请选择正确的计划日期');
    return;
  }
  modal.saving = true;
  try {
    await complianceOpsApi.training.create(modal.form);
    toastOk('培训已创建');
    modal.show = false;
    await Promise.all([load(), loadStats()]);
  } catch (e) {
    toastError(e);
  } finally {
    modal.saving = false;
  }
}

// ---------------- 名单抽屉 ----------------

const detail = reactive({ show: false, item: null as ComplianceTraining | null });

async function openDetail(row: ComplianceTraining): Promise<void> {
  try {
    detail.item = await complianceOpsApi.training.detail(row.id);
    detail.show = true;
  } catch (e) {
    toastError(e);
  }
}

async function endTraining(row: ComplianceTraining): Promise<void> {
  try {
    await complianceOpsApi.training.end(row.id);
    toastOk('培训已结束');
    await Promise.all([load(), loadStats()]);
    if (detail.item && detail.item.id === row.id) await openDetail(row);
  } catch (e) {
    toastError(e);
  }
}

function attendeeType(status: string): 'success' | 'info' | 'error' {
  if (status === 'ATTENDED') return 'success';
  if (status === 'ENROLLED') return 'info';
  return 'error';
}

const columns = [
  { title: '编号', key: 'code', width: 120, render: (r: ComplianceTraining) => h('span', { class: 'mono' }, r.code) },
  {
    title: '培训主题',
    key: 'title',
    minWidth: 180,
    render: (r: ComplianceTraining) =>
      h('button', { class: 'link', type: 'button', onClick: () => openDetail(r) }, () => r.title)
  },
  {
    title: '类型',
    key: 'type',
    width: 100,
    render: (r: ComplianceTraining) => h(NTag, { size: 'tiny', bordered: false, type: 'info' }, () => TYPE_MAP[r.type])
  },
  {
    title: '计划日期',
    key: 'planDate',
    width: 100,
    render: (r: ComplianceTraining) => h('span', { class: 'num' }, r.planDate)
  },
  { title: '主办部门', key: 'hostDept', width: 130, ellipsis: { tooltip: true } },
  {
    title: '参训率',
    key: 'rate',
    width: 160,
    render: (r: ComplianceTraining) =>
      h('div', { class: 'bar-row' }, [
        h('div', { class: 'bar-track' }, [h('div', { class: 'bar-fill', style: { width: `${rateOf(r)}%` } })]),
        h('span', { class: 'bar-num' }, `${r.attendedCount}/${r.expectedCount}`)
      ])
  },
  {
    title: '状态',
    key: 'status',
    width: 96,
    render: (r: ComplianceTraining) =>
      h(NTag, { size: 'small', bordered: false, type: STATUS_MAP[r.status].type }, () => STATUS_MAP[r.status].label)
  },
  {
    title: '操作',
    key: 'ops',
    width: 180,
    render: (r: ComplianceTraining) => {
      const ops = [
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openDetail(r) }, () => '名单')
      ];
      if (r.status !== 'ENDED' && r.status !== 'ARCHIVED') {
        ops.push(
          h(
            NPopconfirm,
            { onPositiveClick: () => endTraining(r) },
            {
              trigger: () => h(NButton, { text: true, type: 'success', size: 'tiny' }, () => '结束培训'),
              default: () => `确认结束培训「${r.title}」？`
            }
          )
        );
      }
      return h('div', { class: 'ops' }, ops);
    }
  }
];
</script>

<template>
  <AuditPage title="合规培训与宣贯" desc="合规月、专题培训、新任干部与线上课程的计划、参训人数、参训率与参训名单跟踪">
    <template #actions>
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <AuditFilterBar>
        <NSelect
          v-model:value="query.type"
          size="small"
          placeholder="培训类型"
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
          :options="STATUS_OPTIONS"
          style="width: 120px"
          @update:value="search"
        />
        <NInput
          v-model:value="query.keyword"
          size="small"
          placeholder="编号 / 主题 / 主办部门"
          clearable
          style="width: 230px"
          @keyup.enter="search"
        />
        <NButton size="small" type="primary" @click="search">查询</NButton>
        <NButton size="small" @click="reset">重置</NButton>
      </AuditFilterBar>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
      <NButton size="small" type="primary" @click="openCreate">新建培训</NButton>
    </template>

    <div class="stats">
      <div class="stat-card">
        <span class="stat-num">{{ stats.total }}</span>
        <span class="stat-label">培训总数</span>
      </div>
      <div class="stat-card">
        <span class="stat-num">{{ stats.running }}</span>
        <span class="stat-label">报名 / 进行中</span>
      </div>
      <div class="stat-card">
        <span class="stat-num">{{ stats.ended }}</span>
        <span class="stat-label">已结束 / 归档</span>
      </div>
      <div class="stat-card">
        <span class="stat-num">{{ stats.avgRate }}%</span>
        <span class="stat-label">平均参训率</span>
      </div>
    </div>

    <div v-if="err" class="err">加载失败：{{ err }}</div>
    <NSpin :show="loading">
      <PanelCard title="培训计划清单">
        <NDataTable
          class="dt"
          :columns="columns"
          :data="rows"
          :bordered="false"
          size="small"
          :pagination="false"
          :row-key="(r: ComplianceTraining) => r.id"
        >
          <template #empty>
            <NEmpty description="暂无培训计划" size="small" />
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
    </NSpin>

    <!-- 新建培训 -->
    <NModal v-model:show="modal.show" preset="card" title="新建培训" style="width: 640px">
      <div class="form-grid">
        <div class="f-row span2">
          <label>
            培训主题
            <i>*</i>
          </label>
          <NInput v-model:value="modal.form.title" size="small" maxlength="120" />
        </div>
        <div class="f-row">
          <label>
            培训类型
            <i>*</i>
          </label>
          <NSelect v-model:value="modal.form.type" size="small" :options="TYPE_OPTIONS" />
        </div>
        <div class="f-row">
          <label>计划日期</label>
          <NDatePicker
            v-model:formatted-value="modal.form.planDate"
            type="date"
            value-format="yyyy-MM-dd"
            size="small"
            class="date-picker-full"
          />
        </div>
        <div class="f-row">
          <label>
            主办部门
            <i>*</i>
          </label>
          <NInput v-model:value="modal.form.hostDept" size="small" />
        </div>
        <div class="f-row">
          <label>应参加人数</label>
          <NInputNumber v-model:value="modal.form.expectedCount" size="small" :min="0" :precision="0" />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="modal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="modal.saving" @click="submit">保存</NButton>
        </div>
      </template>
    </NModal>

    <!-- 参训名单抽屉 -->
    <NDrawer v-model:show="detail.show" :width="600" placement="right">
      <NDrawerContent v-if="detail.item" closable>
        <div class="d-head">
          <div class="d-name">{{ detail.item.title }}</div>
          <div class="d-meta">
            <NTag size="small" :bordered="false" :type="STATUS_MAP[detail.item.status].type">
              {{ STATUS_MAP[detail.item.status].label }}
            </NTag>
            <span>编号 {{ detail.item.code }}</span>
            <span>参训 {{ detail.item.attendedCount }} / 应到 {{ detail.item.expectedCount }}</span>
          </div>
        </div>

        <div class="d-grid">
          <div>
            <label>培训类型</label>
            {{ TYPE_MAP[detail.item.type] }}
          </div>
          <div>
            <label>计划日期</label>
            {{ detail.item.planDate }}
          </div>
          <div>
            <label>主办部门</label>
            {{ detail.item.hostDept }}
          </div>
        </div>

        <div class="d-block">
          <label>参训名单（{{ detail.item.attendees.length }}）</label>
          <div v-if="detail.item.attendees.length" class="att-list">
            <div v-for="a in detail.item.attendees" :key="a.name" class="att-row">
              <span class="att-name">{{ a.name }}</span>
              <span class="att-dept">{{ a.dept }}</span>
              <NTag size="tiny" :bordered="false" :type="attendeeType(a.status)">
                {{ ATTENDEE_STATUS_MAP[a.status] }}
              </NTag>
            </div>
          </div>
          <div v-else><NEmpty description="暂无参训人员记录" size="small" /></div>
        </div>
      </NDrawerContent>
    </NDrawer>
  </AuditPage>
</template>

<style scoped>
.date-picker-full {
  width: 100%;
}
.err {
  padding: 12px 16px;
  border: 1px solid var(--pv-error);
  border-radius: var(--pv-radius);
  color: var(--pv-error);
  font-size: 12px;
}
.stats {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: 16px;
}
.stat-card {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 16px 20px;
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  min-width: 0;
}
.stat-num {
  font-size: 24px;
  font-weight: 600;
  color: var(--pv-text);
  font-variant-numeric: tabular-nums;
}
.stat-label {
  font-size: 12px;
  color: var(--pv-muted);
}
.filters {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
  margin-bottom: 12px;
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
.dt :deep(.mono) {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11px;
  color: var(--pv-muted);
  white-space: nowrap;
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
  flex-wrap: wrap;
  gap: 8px;
  white-space: nowrap;
}
.dt :deep(.bar-row) {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}
.dt :deep(.bar-track) {
  flex: 1;
  min-width: 60px;
  height: 6px;
  border-radius: var(--pv-radius-sm);
  background: rgb(var(--base-text-color) / 0.1);
  overflow: hidden;
}
.dt :deep(.bar-fill) {
  height: 100%;
  border-radius: var(--pv-radius-sm);
  background: var(--pv-primary);
}
.dt :deep(.bar-num) {
  font-size: 11px;
  color: var(--pv-muted);
  font-variant-numeric: tabular-nums;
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
.att-list {
  display: flex;
  flex-direction: column;
}
.att-row {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 10px 0;
  border-bottom: 1px solid var(--pv-border-soft);
}
.att-name {
  width: 90px;
  color: var(--pv-text);
}
.att-dept {
  flex: 1;
  min-width: 0;
  color: var(--pv-text-2);
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}
</style>
