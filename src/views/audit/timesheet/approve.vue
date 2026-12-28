<script setup lang="ts">
// 20261225-chenweihua：FE-W08-04 工时审批。
// 统计卡（待审批条数 / 待审批工时 / 已通过）；人员 / 状态 / 周次 + 关键词筛选；多选批量通过 / 批量驳回（弹窗填意见）；详情抽屉。
import { computed, defineOptions, h, onMounted, reactive, ref } from 'vue';
import {
  NButton,
  NCheckbox,
  NDataTable,
  NDrawer,
  NDrawerContent,
  NEmpty,
  NInput,
  NSelect,
  NSpin,
  NTag
} from 'naive-ui';
import AuditPage from '../components/AuditPage.vue';
import AiAdvice from '../components/AiAdvice.vue';
import GapBReadonlyBadge from '../components/gap/gapB-ReadonlyBadge.vue';
import { resTimesheetApi } from '../api/res-timesheet-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import { c04Advice, downloadCsv } from '../demo/ext/depth-C04';
import type { TimesheetRecord } from '../demo/ext/res-timesheet';
import { AUDIT_EXPORT_PAGE_SIZE } from '../constants/pagination';
import AuditFilterBar from '../components/AuditFilterBar.vue';

defineOptions({ name: 'AuditTimesheetApprove' });

const loading = ref(false);
const err = ref('');
const rows = ref<TimesheetRecord[]>([]);
const total = ref(0);
const staffs = ref<string[]>([]);
const weekOptions = ref<string[]>([]);
const stats = reactive({ pending: 0, pendingHours: 0, approved: 0 });
const checked = ref<Set<string>>(new Set());

const query = reactive({
  keyword: '',
  staff: null as string | null,
  status: null as string | null,
  week: null as string | null,
  pageNum: 1,
  pageSize: 8
});

const statusMap: Record<string, { label: string; type: 'default' | 'warning' | 'success' | 'error' }> = {
  DRAFT: { label: '草稿', type: 'default' },
  SUBMITTED: { label: '待审批', type: 'warning' },
  APPROVED: { label: '已通过', type: 'success' },
  REJECTED: { label: '已驳回', type: 'error' }
};
const statusFallback = { label: '其他', type: 'default' as const };
const statusOf = (s: string) => statusMap[s] || statusFallback;

const statusOptions = [
  { label: '待审批', value: 'SUBMITTED' },
  { label: '已通过', value: 'APPROVED' },
  { label: '已驳回', value: 'REJECTED' }
];

const pageCount = computed(() => Math.max(1, Math.ceil(total.value / query.pageSize)));
const allChecked = computed(() => rows.value.length > 0 && rows.value.every(r => checked.value.has(r.id)));
const dayLabels = ['周一', '周二', '周三', '周四', '周五', '周六', '周日'];

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const [page, stat, staff, weeks] = await Promise.all([
      resTimesheetApi.page(query),
      resTimesheetApi.stats(),
      resTimesheetApi.staffs(),
      resTimesheetApi.myWeeks()
    ]);
    rows.value = page.rows;
    total.value = page.total;
    Object.assign(stats, stat);
    staffs.value = staff;
    weekOptions.value = weeks;
  } catch (e) {
    err.value = errText(e);
    rows.value = [];
    total.value = 0;
  } finally {
    loading.value = false;
  }
}

onMounted(load);

async function exportCsv(): Promise<void> {
  try {
    const page = await resTimesheetApi.page({ ...query, pageNum: 1, pageSize: AUDIT_EXPORT_PAGE_SIZE });
    if (!page.rows.length) {
      toastError('当前筛选下没有可导出的工时记录');
      return;
    }
    downloadCsv(
      '工时审批台账导出.csv',
      [
        '单号',
        '人员',
        '部门',
        '周次',
        '周起始',
        '项目',
        '任务',
        ...dayLabels,
        '周合计',
        '状态',
        '审批意见',
        '提交时间'
      ],
      page.rows.map(r => [
        r.code,
        r.staffName,
        r.dept,
        r.weekLabel,
        r.weekStart,
        r.projectName,
        r.task,
        ...r.daily.map(dh => Number(dh) || 0),
        r.totalHours,
        statusOf(r.status).label,
        r.opinion,
        r.appliedAt
      ])
    );
    toastOk(`已导出 ${page.rows.length} 条工时记录（CSV）`);
  } catch (e) {
    toastError(e, '导出失败，请稍后重试');
  }
}

function search(): void {
  query.pageNum = 1;
  load();
}

function toggleAll(): void {
  if (allChecked.value) {
    checked.value = new Set();
  } else {
    checked.value = new Set(rows.value.map(r => r.id));
  }
}

function toggleOne(id: string): void {
  const next = new Set(checked.value);
  if (next.has(id)) next.delete(id);
  else next.add(id);
  checked.value = next;
}

// ---------------- 详情抽屉 ----------------

const detail = reactive({ show: false, item: null as TimesheetRecord | null });

async function openDetail(r: TimesheetRecord): Promise<void> {
  try {
    detail.item = await resTimesheetApi.get(r.id);
    detail.show = true;
  } catch (e) {
    toastError(e);
  }
}

// ---------------- 审批弹窗（单条 / 批量） ----------------

const approveModal = reactive({
  show: false,
  pass: true,
  opinion: '',
  saving: false,
  ids: [] as string[]
});

function openBatch(pass: boolean): void {
  const ids = [...checked.value].filter(id => rows.value.find(r => r.id === id && r.status === 'SUBMITTED'));
  if (!ids.length) {
    toastError('请先勾选待审批记录');
    return;
  }
  approveModal.pass = pass;
  approveModal.ids = ids;
  approveModal.opinion = '';
  approveModal.show = true;
}

async function openOneApprove(r: TimesheetRecord, pass: boolean): Promise<void> {
  approveModal.pass = pass;
  approveModal.ids = [r.id];
  approveModal.opinion = '';
  approveModal.show = true;
}

async function submitApprove(): Promise<void> {
  if (!approveModal.opinion.trim()) {
    toastError(approveModal.pass ? '请填写审批意见' : '请填写驳回意见');
    return;
  }
  approveModal.saving = true;
  try {
    if (approveModal.ids.length === 1) {
      await resTimesheetApi.approveOne(approveModal.ids[0], approveModal.pass, approveModal.opinion);
    } else {
      await resTimesheetApi.approveBatch(approveModal.ids, approveModal.pass, approveModal.opinion);
    }
    toastOk(approveModal.pass ? '已通过所选工时' : '已驳回所选工时');
    approveModal.show = false;
    detail.show = false;
    checked.value = new Set();
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    approveModal.saving = false;
  }
}

const columns = [
  {
    title: () => h(NCheckbox, { checked: allChecked.value, 'onUpdate:checked': toggleAll }),
    key: 'check',
    width: 36,
    render: (r: TimesheetRecord) =>
      h(NCheckbox, { checked: checked.value.has(r.id), 'onUpdate:checked': () => toggleOne(r.id) })
  },
  { title: '编号', key: 'code', width: 110, render: (r: TimesheetRecord) => h('span', { class: 'mono' }, r.code) },
  {
    title: '人员 / 部门',
    key: 'staff',
    minWidth: 140,
    render: (r: TimesheetRecord) =>
      h('div', [h('div', { class: 'staff-name' }, r.staffName), h('div', { class: 'sub-text' }, r.dept)])
  },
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
    title: '操作',
    key: 'ops',
    width: 150,
    render: (r: TimesheetRecord) =>
      h('div', { class: 'ops' }, [
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openDetail(r) }, () => '详情'),
        r.status === 'SUBMITTED'
          ? h(
              NButton,
              { text: true, type: 'success', size: 'tiny', onClick: () => openOneApprove(r, true) },
              () => '通过'
            )
          : null,
        r.status === 'SUBMITTED'
          ? h(
              NButton,
              { text: true, type: 'error', size: 'tiny', onClick: () => openOneApprove(r, false) },
              () => '驳回'
            )
          : null
      ])
  }
];
</script>

<template>
  <AuditPage title="工时审批" desc="审批各审计人员周填报工时，通过 / 驳回均需填写意见并留痕">
    <AiAdvice :advice="c04Advice('timesheet/approve')" page-key="timesheet/approve" />
    <template #actions>
      <GapBReadonlyBadge
        reason="工时记录由审计人员按周填报，本页为审批工作台而非台账维护页：仅支持筛选、导出与单条/批量通过、驳回（弹窗必填审批意见并留痕），不提供手工新增、编辑、删除，避免绕过填报与审批口径。"
      />
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <AuditFilterBar>
        <NSelect
          v-model:value="query.staff"
          size="small"
          placeholder="人员"
          clearable
          :options="staffs.map(s => ({ label: s, value: s }))"
          style="width: 140px"
          @update:value="search"
        />
        <NSelect
          v-model:value="query.status"
          size="small"
          placeholder="状态"
          clearable
          :options="statusOptions"
          style="width: 130px"
          @update:value="search"
        />
        <NSelect
          v-model:value="query.week"
          size="small"
          placeholder="周次"
          clearable
          :options="weekOptions.map(w => ({ label: w, value: w }))"
          style="width: 260px"
          @update:value="search"
        />
        <NInput
          v-model:value="query.keyword"
          size="small"
          placeholder="项目 / 任务 / 编号"
          clearable
          style="width: 220px"
          @keyup.enter="search"
        />
        <NButton size="small" type="primary" @click="search">查询</NButton>
        <NButton size="small" :disabled="!checked.size" @click="openBatch(true)">批量通过</NButton>
        <NButton size="small" :disabled="!checked.size" @click="openBatch(false)">批量驳回</NButton>
      </AuditFilterBar>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
      <NButton size="small" @click="exportCsv">导出 CSV</NButton>
    </template>

    <div class="stats">
      <div class="stat-card">
        <span class="stat-num warn">{{ stats.pending }}</span>
        <span class="stat-label">待审批条数</span>
      </div>
      <div class="stat-card">
        <span class="stat-num">{{ stats.pendingHours }}</span>
        <span class="stat-label">待审批工时（h）</span>
      </div>
      <div class="stat-card">
        <span class="stat-num">{{ stats.approved }}</span>
        <span class="stat-label">已通过记录</span>
      </div>
    </div>

    <div v-if="err" class="err">
      <span>加载失败：{{ err }}</span>
      <NButton size="tiny" @click="load">重试</NButton>
    </div>

    <div class="card">
      <NSpin :show="loading">
        <NDataTable
          class="dt"
          :columns="columns"
          :data="rows"
          :bordered="false"
          size="small"
          :pagination="false"
          :row-key="(r: TimesheetRecord) => r.id"
        >
          <template #empty>
            <NEmpty description="暂无工时记录" size="small" />
          </template>
        </NDataTable>
      </NSpin>

      <div class="pager">
        <span class="pager-text">第 {{ query.pageNum }} / {{ pageCount }} 页 · 共 {{ total }} 条</span>
        <NButton size="tiny" :disabled="query.pageNum <= 1" @click="((query.pageNum -= 1), load())">上一页</NButton>
        <NButton size="tiny" :disabled="query.pageNum >= pageCount" @click="((query.pageNum += 1), load())">
          下一页
        </NButton>
      </div>
    </div>

    <!-- 详情抽屉 -->
    <NDrawer v-model:show="detail.show" :width="560" placement="right">
      <NDrawerContent v-if="detail.item" closable>
        <div class="d-head">
          <div class="d-name">{{ detail.item.projectName }}</div>
          <div class="d-meta">
            <NTag size="small" :bordered="false" :type="statusOf(detail.item.status).type">
              {{ statusOf(detail.item.status).label }}
            </NTag>
            <span>{{ detail.item.staffName }} · {{ detail.item.dept }}</span>
            <span>{{ detail.item.weekLabel }}</span>
          </div>
        </div>

        <div class="d-block">
          <label>任务内容</label>
          <p>{{ detail.item.task }}</p>
        </div>

        <div class="daily-grid">
          <div v-for="(h, i) in detail.item.daily" :key="i" class="daily-cell">
            <span class="sub-text">{{ dayLabels[i] }}</span>
            <span class="row-total">{{ h }} h</span>
          </div>
          <div v-if="!detail.item.daily.length" class="daily-empty">
            <NEmpty description="暂无每日工时" size="small" />
          </div>
        </div>

        <div class="d-block">
          <label>周合计</label>
          <p>{{ detail.item.totalHours }} 小时</p>
        </div>

        <div class="d-block">
          <label>审批意见</label>
          <p>{{ detail.item.opinion || '暂无意见' }}</p>
        </div>
        <template #footer>
          <div class="m-foot">
            <NButton size="small" @click="detail.show = false">关闭</NButton>
            <template v-if="detail.item.status === 'SUBMITTED'">
              <NButton size="small" type="error" @click="openOneApprove(detail.item, false)">驳回</NButton>
              <NButton size="small" type="success" @click="openOneApprove(detail.item, true)">通过</NButton>
            </template>
          </div>
        </template>
      </NDrawerContent>
    </NDrawer>

    <!-- 审批弹窗 -->
    <NDrawer v-model:show="approveModal.show" :width="480" placement="right">
      <NDrawerContent :title="approveModal.pass ? '通过工时审批' : '驳回工时审批'" closable>
        <div class="d-block">
          <label>处理记录</label>
          <p>共 {{ approveModal.ids.length }} 条工时记录</p>
        </div>
        <div class="d-block">
          <label>
            意见
            <i>*</i>
          </label>
          <NInput v-model:value="approveModal.opinion" type="textarea" size="small" :rows="4" />
        </div>
        <template #footer>
          <div class="m-foot">
            <NButton size="small" @click="approveModal.show = false">取消</NButton>
            <NButton
              size="small"
              :type="approveModal.pass ? 'primary' : 'error'"
              :loading="approveModal.saving"
              @click="submitApprove"
            >
              {{ approveModal.pass ? '确认通过' : '确认驳回' }}
            </NButton>
          </div>
        </template>
      </NDrawerContent>
    </NDrawer>
  </AuditPage>
</template>

<style scoped>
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
  font-size: 28px;
  font-weight: 600;
  color: var(--pv-text);
  font-variant-numeric: tabular-nums;
}
.stat-num.warn {
  color: var(--pv-warning);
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
}
.card {
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  padding: 12px 16px 16px;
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
.dt :deep(.staff-name) {
  font-size: 12px;
  color: var(--pv-text);
  font-weight: 600;
}
.sub-text {
  font-size: 11px;
  color: var(--pv-muted);
}
.dt :deep(.sub-text) {
  font-size: 11px;
  color: var(--pv-muted);
}
.row-total {
  font-variant-numeric: tabular-nums;
  font-weight: 600;
  color: var(--pv-text);
}
.dt :deep(.row-total) {
  font-variant-numeric: tabular-nums;
  font-weight: 600;
  color: var(--pv-text);
  white-space: nowrap;
}
.dt :deep(.mono) {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11px;
  color: var(--pv-muted);
  white-space: nowrap;
}
.dt :deep(.ops) {
  display: flex;
  flex-wrap: nowrap;
  align-items: center;
  gap: 8px;
  white-space: nowrap;
}
.daily-empty {
  grid-column: 1 / -1;
  display: flex;
  justify-content: center;
  padding: 8px 0;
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
.daily-grid {
  display: grid;
  grid-template-columns: repeat(7, minmax(0, 1fr));
  gap: 8px;
  margin: 12px 0;
}
.daily-cell {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  padding: 8px 4px;
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius-sm);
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
.d-block label i {
  color: var(--pv-error);
  font-style: normal;
}
.d-block p {
  margin: 0;
  color: var(--pv-text);
  line-height: 1.55;
  white-space: pre-wrap;
}
.m-foot {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
}
</style>
