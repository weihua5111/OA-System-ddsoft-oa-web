<script setup lang="ts">
// 20261225-chenweihua：FE-W16-02 年度保证计划。
// 计划列表（编号 / 项目 / 牵头部门 / 计划时间 / 状态 / 预算），年度 / 部门 / 状态 / 关键词筛选 + 分页；
// 甘特式 CSS 时间条；新增计划弹窗；审批 / 发布操作；详情抽屉。
import { computed, defineOptions, h, onMounted, reactive, ref } from 'vue';
import { NButton, NDataTable, NDrawer, NDrawerContent, NEmpty, NInput, NInputNumber, NModal, NPopconfirm, NSelect, NSpin, NTag } from 'naive-ui';
import AuditPage from '../components/AuditPage.vue';
import { assuranceCoreApi } from '../api/assurance-core-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import type { AssurancePlan, PlanStatus } from '../demo/ext/assurance-core';
import AuditFilterBar from '../components/AuditFilterBar.vue';

defineOptions({ name: 'AuditAssurancePlan' });

const STATUS_MAP: Record<PlanStatus, string> = {
  DRAFT: '草稿',
  APPROVED: '已审批',
  PUBLISHED: '已发布',
  DONE: '已完成'
};
const STATUS_TAG: Record<PlanStatus, 'default' | 'info' | 'success'> = {
  DRAFT: 'default',
  APPROVED: 'info',
  PUBLISHED: 'success',
  DONE: 'default'
};

const SPAN_MONTHS = 15; // 2026-01 ~ 2027-03

function monthIndex(date: string): number {
  if (!date || date === '—') return 0;
  const [y, m] = date.split('-').map(Number);
  return (y - 2026) * 12 + (m - 1);
}

function barStyle(p: AssurancePlan): Record<string, string> {
  const start = Math.max(0, monthIndex(p.startDate));
  const end = Math.min(SPAN_MONTHS - 1, monthIndex(p.endDate));
  const left = (start / SPAN_MONTHS) * 100;
  const width = Math.max(4, ((end - start + 1) / SPAN_MONTHS) * 100);
  return { left: `${left}%`, width: `${width}%` };
}

const loading = ref(false);
const err = ref('');
const rows = ref<AssurancePlan[]>([]);
const total = ref(0);

const query = reactive({
  year: null as number | null,
  leadDept: null as string | null,
  status: null as string | null,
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

const deptOptions = computed(() => [...new Set(rows.value.map(r => r.leadDept))].map(d => ({ label: d, value: d })));

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const list = await assuranceCoreApi.plan.list({
      year: query.year,
      leadDept: query.leadDept,
      status: query.status,
      keyword: query.keyword.trim(),
      pageNum: query.pageNum,
      pageSize: query.pageSize
    });
    const start = (query.pageNum - 1) * query.pageSize;
    rows.value = list.slice(start, start + query.pageSize);
    total.value = list.length;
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
  query.year = null;
  query.leadDept = null;
  query.status = null;
  query.keyword = '';
  query.pageNum = 1;
  load();
}

// ---------------- 新增计划 ----------------

const modal = reactive({
  show: false,
  saving: false,
  form: { title: '', leadDept: '审计部', year: 2026, org: '', startDate: '', endDate: '', scope: '', budget: 0 }
});

function openCreate(): void {
  modal.form = {
    title: '',
    leadDept: '审计部',
    year: 2026,
    org: '集团本部',
    startDate: '',
    endDate: '',
    scope: '',
    budget: 0
  };
  modal.show = true;
}

async function submit(): Promise<void> {
  const f = modal.form;
  if (!f.title.trim()) {
    toastError('请填写检查项目名称');
    return;
  }
  if (!f.startDate || !f.endDate) {
    toastError('请选择计划起止时间');
    return;
  }
  if (f.endDate < f.startDate) {
    toastError('结束日期不能早于开始日期');
    return;
  }
  modal.saving = true;
  try {
    await assuranceCoreApi.plan.create({
      title: f.title,
      leadDept: f.leadDept,
      year: f.year,
      org: f.org,
      startDate: f.startDate,
      endDate: f.endDate,
      scope: f.scope,
      budget: f.budget
    });
    toastOk('计划已创建，待审批');
    modal.show = false;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    modal.saving = false;
  }
}

// ---------------- 状态操作 ----------------

async function changeStatus(p: AssurancePlan, status: PlanStatus): Promise<void> {
  try {
    await assuranceCoreApi.plan.status(p.id, status);
    toastOk(status === 'PUBLISHED' ? '计划已发布' : '计划已审批');
    await load();
  } catch (e) {
    toastError(e);
  }
}

// ---------------- 详情 ----------------

const detail = reactive({ show: false, item: null as AssurancePlan | null });

function openDetail(p: AssurancePlan): void {
  detail.item = p;
  detail.show = true;
}

const planColumns = [
  { title: '编号', key: 'code', width: 110, render: (r: AssurancePlan) => h('span', { class: 'mono' }, r.code) },
  {
    title: '检查项目',
    key: 'title',
    minWidth: 200,
    render: (r: AssurancePlan) =>
      h('div', {}, [
        h('button', { class: 'link', type: 'button', onClick: () => openDetail(r) }, () => r.title),
        h('div', { class: 'sub-text' }, r.org)
      ])
  },
  { title: '牵头部门', key: 'leadDept', width: 130 },
  {
    title: '计划时间',
    key: 'dateRange',
    width: 150,
    render: (r: AssurancePlan) => h('span', { class: 'nowrap' }, `${r.startDate} ~ ${r.endDate}`)
  },
  {
    title: '时间窗口',
    key: 'window',
    width: 220,
    render: (r: AssurancePlan) =>
      h('div', { class: 'gantt-track' }, [h('div', { class: ['gantt-bar', `gantt-${r.status}`], style: barStyle(r) })])
  },
  {
    title: '状态',
    key: 'status',
    width: 90,
    render: (r: AssurancePlan) =>
      h(NTag, { size: 'small', bordered: false, type: STATUS_TAG[r.status] }, () => STATUS_MAP[r.status])
  },
  {
    title: '操作',
    key: 'ops',
    width: 150,
    render: (r: AssurancePlan) =>
      h('div', { class: 'ops' }, [
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openDetail(r) }, () => '详情'),
        r.status === 'DRAFT'
          ? h(
              NPopconfirm,
              { onPositiveClick: () => changeStatus(r, 'APPROVED') },
              {
                trigger: () => h(NButton, { text: true, type: 'info', size: 'tiny' }, () => '审批'),
                default: () => '确认审批通过该年度保证计划？'
              }
            )
          : null,
        r.status === 'APPROVED'
          ? h(
              NPopconfirm,
              { onPositiveClick: () => changeStatus(r, 'PUBLISHED') },
              {
                trigger: () => h(NButton, { text: true, type: 'success', size: 'tiny' }, () => '发布'),
                default: () => '确认发布该计划？发布后将对相关部门生效。'
              }
            )
          : null
      ])
  }
];
</script>

<template>
  <AuditPage title="年度保证计划" desc="三道防线年度监督检查计划：项目安排、牵头部门、时间窗口与预算口径">
    <template #actions>
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <AuditFilterBar>
        <NSelect
          v-model:value="query.year"
          size="small"
          placeholder="年度"
          clearable
          :options="[
            { label: '2026 年度', value: 2026 },
            { label: '2027 年度', value: 2027 }
          ]"
          style="width: 130px"
          @update:value="search"
        />
        <NSelect
          v-model:value="query.leadDept"
          size="small"
          placeholder="牵头部门"
          clearable
          :options="deptOptions"
          style="width: 170px"
          @update:value="search"
        />
        <NSelect
          v-model:value="query.status"
          size="small"
          placeholder="状态"
          clearable
          :options="(Object.keys(STATUS_MAP) as PlanStatus[]).map(s => ({ label: STATUS_MAP[s], value: s }))"
          style="width: 120px"
          @update:value="search"
        />
        <NInput
          v-model:value="query.keyword"
          size="small"
          placeholder="编号 / 项目 / 单位"
          clearable
          style="width: 210px"
          @keyup.enter="search"
        />
        <NButton size="small" type="primary" @click="search">查询</NButton>
        <NButton size="small" @click="reset">重置</NButton>
      </AuditFilterBar>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
      <NButton size="small" type="primary" @click="openCreate">新增计划</NButton>
    </template>

    <div v-if="err" class="err">加载失败：{{ err }}</div>

    <div class="card">
      <NSpin :show="loading">
        <NDataTable
          class="dt"
          :columns="planColumns"
          :data="rows"
          :bordered="false"
          size="small"
          :pagination="false"
          :row-key="r => r.id"
        >
          <template #empty>
            <NEmpty description="暂无保证计划" size="small" />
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
    </div>

    <NModal v-model:show="modal.show" preset="card" title="新增保证计划" style="width: 640px">
      <div class="form-grid">
        <div class="f-row span2">
          <label>
            检查项目
            <i>*</i>
          </label>
          <NInput
            v-model:value="modal.form.title"
            size="small"
            maxlength="120"
            placeholder="如：对外投资与投后管理专项审计"
          />
        </div>
        <div class="f-row">
          <label>牵头部门</label>
          <NInput v-model:value="modal.form.leadDept" size="small" />
        </div>
        <div class="f-row">
          <label>实施单位</label>
          <NInput v-model:value="modal.form.org" size="small" />
        </div>
        <div class="f-row">
          <label>
            开始日期<i>*</i>
          </label>
          <input v-model="modal.form.startDate" type="date" class="date-native" />
        </div>
        <div class="f-row">
          <label>
            结束日期<i>*</i>
          </label>
          <input v-model="modal.form.endDate" type="date" class="date-native" :min="modal.form.startDate" />
        </div>
        <div class="f-row">
          <label>预算（万元）</label>
          <NInputNumber v-model:value="modal.form.budget" size="small" :min="0" :show-button="false" style="width: 100%" />
        </div>
        <div class="f-row span2">
          <label>监督范围</label>
          <NInput v-model:value="modal.form.scope" type="textarea" size="small" :rows="3" />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="modal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="modal.saving" @click="submit">保存</NButton>
        </div>
      </template>
    </NModal>

    <NDrawer v-model:show="detail.show" :width="560" placement="right">
      <NDrawerContent v-if="detail.item" :title="`${detail.item.code} · ${detail.item.title}`" closable>
        <div class="d-meta">
          <NTag size="small" :bordered="false" :type="STATUS_TAG[detail.item.status]">
            {{ STATUS_MAP[detail.item.status] }}
          </NTag>
          <span>牵头：{{ detail.item.leadDept }}</span>
          <span>预算 {{ detail.item.budget }} 万元</span>
        </div>
        <div class="d-grid">
          <div>
            <label>实施单位</label>
            {{ detail.item.org }}
          </div>
          <div>
            <label>计划时间</label>
            {{ detail.item.startDate }} ~ {{ detail.item.endDate }}
          </div>
          <div>
            <label>检查事项</label>
            {{ detail.item.items }} 项
          </div>
        </div>
        <div class="d-block">
          <label>监督范围</label>
          <p>{{ detail.item.scope || '—' }}</p>
        </div>
        <div class="d-block">
          <label>责任人</label>
          <p>{{ detail.item.owner }}</p>
        </div>
      </NDrawerContent>
    </NDrawer>
  </AuditPage>
</template>

<style scoped>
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
  padding: 16px 20px;
  min-width: 0;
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
.dt :deep(.sub-text) {
  margin-top: 2px;
  font-size: 11px;
  color: var(--pv-muted);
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
.dt :deep(.nowrap) {
  white-space: nowrap;
}
.dt :deep(.ops) {
  display: flex;
  flex-wrap: nowrap;
  align-items: center;
  gap: 8px;
  white-space: nowrap;
}
.dt :deep(.gantt-track) {
  position: relative;
  height: 16px;
  background: rgb(var(--base-text-color) / 0.1);
  border-radius: var(--pv-radius-sm);
  min-width: 120px;
}
.dt :deep(.gantt-bar) {
  position: absolute;
  top: 3px;
  height: 10px;
  border-radius: var(--pv-radius-sm);
}
.dt :deep(.gantt-DRAFT) {
  background: var(--pv-muted);
}
.dt :deep(.gantt-APPROVED) {
  background: var(--pv-primary);
}
.dt :deep(.gantt-PUBLISHED) {
  background: var(--pv-success);
}
.dt :deep(.gantt-DONE) {
  background: var(--pv-info);
}
.mono {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11px;
  color: var(--pv-muted);
}
.sub-text {
  margin-top: 2px;
  font-size: 11px;
  color: var(--pv-muted);
}
.link {
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--pv-text);
  font-size: 12px;
  text-align: left;
  cursor: pointer;
}
.link:hover {
  color: var(--pv-primary);
  text-decoration: underline;
}
.nowrap {
  white-space: nowrap;
}
.ops {
  display: flex;
  flex-wrap: nowrap;
  gap: 8px;
  white-space: nowrap;
}
.gantt-track {
  position: relative;
  height: 16px;
  background: rgb(var(--base-text-color) / 0.1);
  border-radius: var(--pv-radius-sm);
  min-width: 120px;
}
.gantt-bar {
  position: absolute;
  top: 3px;
  height: 10px;
  border-radius: var(--pv-radius-sm);
}
.gantt-DRAFT {
  background: var(--pv-muted);
}
.gantt-APPROVED {
  background: var(--pv-primary);
}
.gantt-PUBLISHED {
  background: var(--pv-success);
}
.gantt-DONE {
  background: var(--pv-info);
}
.empty {
  padding: 20px;
  text-align: center;
  color: var(--pv-muted);
  font-size: 12px;
}
.pager {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 12px;
  padding-top: 12px;
  margin-top: 12px;
  border-top: 1px solid var(--pv-border-soft);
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
.date-native {
  width: 100%;
  height: 28px;
  padding: 0 10px;
  border: 1px solid var(--pv-border);
  border-radius: var(--pv-radius-sm);
  background: var(--pv-surface);
  color: var(--pv-text);
  font-size: 12px;
  box-sizing: border-box;
}
.date-native:focus {
  outline: none;
  border-color: var(--pv-primary);
}
.m-foot {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
}
.d-meta {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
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
  font-size: 12px;
}
.d-block label {
  display: block;
  margin-bottom: 4px;
  color: var(--pv-muted);
}
.d-block p {
  margin: 0;
  color: var(--pv-text);
  line-height: 1.55;
  white-space: pre-wrap;
}
</style>
