<script setup lang="ts">
// 20261225-chenweihua：FE-W24-04 监管处罚案例。
// 案例库列表（案例名/监管机构/被处罚对象/处罚类型/罚款万元/年份，机构与类型筛选 + 关键词 + 分页）；
// 详情抽屉（违规事实、依据、处罚结果、启示）；新增案例弹窗。数据出口：regCoreApi.penalty。
import { computed, defineOptions, h, onMounted, reactive, ref } from 'vue';
import {
  NButton,
  NDataTable,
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
import PageAiAdvice from '../components/PageAiAdvice.vue';
import '../demo/ext/depth-advice-C02';
import { regCoreApi } from '../api/reg-core-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import { PENALTY_TYPE_MAP, state as regState } from '../demo/ext/reg-core';
import type { PenaltyType, RegPenalty } from '../demo/ext/reg-core';
import {
  DepthEditModal,
  type DepthField,
  TraceDrawer,
  addTrace,
  batchRemoveRows,
  traceKey,
  useC02Depth
} from '../demo/ext/depth-C02';
import { AUDIT_EXPORT_PAGE_SIZE } from '../constants/pagination';
import AuditFilterBar from '../components/AuditFilterBar.vue';

defineOptions({ name: 'AuditRegPenalty' });

const currentYear = dayjs().year();

const AGENCY_OPTIONS = [
  { label: '国务院国资委', value: '国务院国资委' },
  { label: '中国证监会', value: '中国证监会' },
  { label: '上交所', value: '上交所' },
  { label: '国家市场监督管理总局', value: '国家市场监督管理总局' },
  { label: '财政部', value: '财政部' },
  { label: '审计署', value: '审计署' },
  { label: '行业主管部门', value: '行业主管部门' }
];

const TYPE_OPTIONS = [
  { label: '罚款', value: 'FINE' },
  { label: '没收违法所得', value: 'CONFISCATE' },
  { label: '警示函', value: 'WARNING' },
  { label: '责令整改', value: 'RECTIFY' },
  { label: '市场禁入', value: 'BAN' }
];

const loading = ref(false);
const err = ref('');
const rows = ref<RegPenalty[]>([]);
const total = ref(0);

const query = reactive({
  agency: null as string | null,
  penaltyType: null as PenaltyType | null,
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

// ---------------- C02 深度：编辑/删除/Word 台账/轨迹 ----------------

const EXPORT_COLUMNS = [
  { title: '案例名称', key: 'caseName' },
  { title: '监管机构', key: 'agency' },
  { title: '被处罚对象', key: 'target' },
  { title: '处罚类型', format: (r: RegPenalty) => PENALTY_TYPE_MAP[r.penaltyType] },
  { title: '罚款（万元）', key: 'fineWan' },
  { title: '年份', key: 'year' },
  { title: '违规事实', key: 'violation' },
  { title: '处罚依据', key: 'basis' },
  { title: '处罚结果', key: 'result' },
  { title: '合规启示', key: 'lesson' },
  { title: '标签', format: (r: RegPenalty) => r.tags.join('、') }
];

const {
  traceShow,
  traceRows,
  openTraces,
  remove: removePenalty,
  exportWordAll,
  modalShow,
  editing,
  openEdit
} = useC02Depth<RegPenalty>({
  entity: 'reg-penalty',
  label: '监管处罚案例',
  stateList: regState.penalties,
  baseName: '监管处罚案例台账',
  wordTitle: '监管处罚案例台账（当前筛选全量）',
  columns: EXPORT_COLUMNS,
  fetchAll: () =>
    regCoreApi.penalty.page({
      agency: query.agency,
      penaltyType: query.penaltyType,
      keyword: query.keyword.trim() || undefined,
      pageNum: 1,
      pageSize: AUDIT_EXPORT_PAGE_SIZE
    }),
  reload: load
});

const checkedKeys = ref<Array<string | number>>([]);
function onCheckChange(keys: Array<string | number>): void {
  checkedKeys.value = keys;
}
function batchRemoveSelected(): void {
  const keys = checkedKeys.value.map(String);
  if (!keys.length) return;
  batchRemoveRows({ list: regState.penalties, keys, entity: 'reg-penalty', label: '监管处罚案例', reload: load });
  checkedKeys.value = [];
}

const editFields: DepthField[] = [
  { key: 'caseName', label: '案例名称', required: true, full: true },
  { key: 'agency', label: '监管机构', type: 'select', options: AGENCY_OPTIONS },
  { key: 'target', label: '被处罚对象', required: true },
  { key: 'penaltyType', label: '处罚类型', type: 'select', options: TYPE_OPTIONS },
  { key: 'fineWan', label: '罚款（万元）', type: 'number', min: 0 },
  { key: 'year', label: '年份', type: 'number', min: currentYear - 10, max: currentYear + 1 },
  { key: 'tagsText', label: '标签（逗号分隔）', full: true },
  { key: 'violation', label: '违规事实', type: 'textarea', required: true, full: true },
  { key: 'basis', label: '处罚依据', type: 'textarea', required: true, full: true },
  { key: 'result', label: '处罚结果', type: 'textarea', required: true, full: true },
  { key: 'lesson', label: '合规启示', type: 'textarea', full: true }
];

const editRow = computed<Record<string, unknown> | null>(() =>
  editing.value ? { ...editing.value, tagsText: editing.value.tags.join('，') } : null
);

function savePenaltyEdit(form: Record<string, unknown>): void {
  const row = editing.value;
  if (!row) return;
  row.caseName = String(form.caseName || row.caseName);
  row.agency = String(form.agency || row.agency);
  row.target = String(form.target || row.target);
  row.penaltyType = (form.penaltyType as PenaltyType) || row.penaltyType;
  row.fineWan = Number(form.fineWan ?? row.fineWan) || 0;
  row.year = Number(form.year ?? row.year) || row.year;
  row.tags = String(form.tagsText || '')
    .split(/[,，、]/)
    .map(s => s.trim())
    .filter(Boolean);
  row.violation = String(form.violation || '');
  row.basis = String(form.basis || '');
  row.result = String(form.result || '');
  row.lesson = String(form.lesson || '');
  addTrace(traceKey('reg-penalty', row.id), '编辑处罚案例', `更新「${row.caseName}」`);
  toastOk('案例已更新（演示内存态）');
  modalShow.value = false;
  load();
}

const columns = [
  { type: 'selection' as const },
  {
    title: '案例名称',
    key: 'caseName',
    minWidth: 220,
    render: (r: RegPenalty) =>
      h('button', { class: 'link', type: 'button', onClick: () => openDetail(r) }, () => r.caseName)
  },
  { title: '监管机构', key: 'agency', width: 150 },
  { title: '被处罚对象', key: 'target', minWidth: 160, ellipsis: { tooltip: true } },
  {
    title: '处罚类型',
    key: 'penaltyType',
    width: 110,
    render: (r: RegPenalty) =>
      h(NTag, { size: 'tiny', bordered: false, type: 'warning' }, () => PENALTY_TYPE_MAP[r.penaltyType])
  },
  {
    title: '罚款（万元）',
    key: 'fineWan',
    width: 110,
    render: (r: RegPenalty) => h('span', { class: 'num' }, String(r.fineWan))
  },
  { title: '年份', key: 'year', width: 80, render: (r: RegPenalty) => h('span', { class: 'num' }, String(r.year)) },
  {
    title: '操作',
    key: 'ops',
    width: 230,
    fixed: 'right' as const,
    render: (r: RegPenalty) =>
      h('div', { class: 'ops' }, [
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openDetail(r) }, () => '详情'),
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openEdit(r) }, () => '编辑'),
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openTraces(r.id) }, () => '轨迹'),
        h(
          NPopconfirm,
          { onPositiveClick: () => removePenalty(r.id, r.caseName) },
          {
            trigger: () => h(NButton, { text: true, type: 'error', size: 'tiny' }, () => '删除'),
            default: () => `确认删除处罚案例「${r.caseName}」？仅影响演示内存数据。`
          }
        )
      ])
  }
];

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const p = await regCoreApi.penalty.page({
      agency: query.agency,
      penaltyType: query.penaltyType,
      keyword: query.keyword.trim() || undefined,
      pageNum: query.pageNum,
      pageSize: query.pageSize
    });
    rows.value = p.rows;
    total.value = p.total;
    if (!p.rows.length && p.total > 0 && query.pageNum > 1) {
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

function search(): void {
  query.pageNum = 1;
  load();
}

function reset(): void {
  query.agency = null;
  query.penaltyType = null;
  query.keyword = '';
  query.pageNum = 1;
  load();
}

// ---------------- 导出案例台账 CSV ----------------

function downloadBlob(filename: string, content: string, mime: string): void {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function csvCell(v: unknown): string {
  return `"${String(v ?? '').replace(/"/g, '""')}"`;
}

async function exportCsv(): Promise<void> {
  try {
    const p = await regCoreApi.penalty.page({
      agency: query.agency,
      penaltyType: query.penaltyType,
      keyword: query.keyword.trim() || undefined,
      pageNum: 1,
      pageSize: AUDIT_EXPORT_PAGE_SIZE
    });
    if (!p.rows.length) {
      toastError('当前筛选无处罚案例可导出');
      return;
    }
    const header = [
      '案例名称',
      '监管机构',
      '被处罚对象',
      '处罚类型',
      '罚款(万元)',
      '年份',
      '违规事实',
      '处罚依据',
      '处罚结果',
      '合规启示'
    ];
    const lines = p.rows.map(r =>
      [
        r.caseName,
        r.agency,
        r.target,
        PENALTY_TYPE_MAP[r.penaltyType],
        r.fineWan,
        r.year,
        r.violation,
        r.basis,
        r.result,
        r.lesson
      ]
        .map(csvCell)
        .join(',')
    );
    downloadBlob(
      `监管处罚案例台账-${dayjs().format('YYYYMMDD-HHmm')}.csv`,
      `\uFEFF${header.map(csvCell).join(',')}\n${lines.join('\n')}`,
      'text/csv;charset=utf-8'
    );
    toastOk(`已导出 ${p.rows.length} 条处罚案例`);
  } catch (e) {
    toastError(e);
  }
}

// ---------------- 详情抽屉 ----------------

const detail = reactive({ show: false, item: null as RegPenalty | null });

async function openDetail(item: RegPenalty): Promise<void> {
  try {
    detail.item = await regCoreApi.penalty.detail(item.id);
    detail.show = true;
  } catch (e) {
    toastError(e);
  }
}

// ---------------- 新增案例 ----------------

const modal = reactive({
  show: false,
  saving: false,
  form: {
    caseName: '',
    agency: '中国证监会',
    target: '',
    penaltyType: 'FINE' as PenaltyType,
    fineWan: 0,
    year: currentYear,
    violation: '',
    basis: '',
    result: '',
    lesson: ''
  }
});

function openCreate(): void {
  modal.form = {
    caseName: '',
    agency: '中国证监会',
    target: '',
    penaltyType: 'FINE',
    fineWan: 0,
    year: currentYear,
    violation: '',
    basis: '',
    result: '',
    lesson: ''
  };
  modal.show = true;
}

async function submit(): Promise<void> {
  if (!modal.form.caseName.trim()) {
    toastError('请填写案例名称');
    return;
  }
  if (!modal.form.target.trim()) {
    toastError('请填写被处罚对象');
    return;
  }
  if (!modal.form.violation.trim()) {
    toastError('请填写违规事实');
    return;
  }
  if (!modal.form.basis.trim()) {
    toastError('请填写处罚依据');
    return;
  }
  if (!modal.form.result.trim()) {
    toastError('请填写处罚结果');
    return;
  }
  if (!modal.form.year || modal.form.year < currentYear - 10 || modal.form.year > currentYear + 1) {
    toastError('请填写合理的处罚年份');
    return;
  }
  modal.saving = true;
  try {
    await regCoreApi.penalty.create(modal.form);
    const created = regState.penalties[0];
    if (created) addTrace(traceKey('reg-penalty', created.id), '新增处罚案例', created.caseName);
    toastOk('案例已录入');
    modal.show = false;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    modal.saving = false;
  }
}
</script>

<template>
  <AuditPage
    title="监管处罚案例"
    desc="同业监管处罚案例库：违规事实、处罚依据、结果与合规启示，支撑内控风险对照与警示教育"
  >
    <PageAiAdvice page-key="regtech/penalty" />
    <template #actions>
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <AuditFilterBar>
        <NSelect
          v-model:value="query.agency"
          size="small"
          placeholder="监管机构"
          clearable
          :options="AGENCY_OPTIONS"
          style="width: 180px"
          @update:value="search"
        />
        <NSelect
          v-model:value="query.penaltyType"
          size="small"
          placeholder="处罚类型"
          clearable
          :options="TYPE_OPTIONS"
          style="width: 130px"
          @update:value="search"
        />
        <NInput
          v-model:value="query.keyword"
          size="small"
          placeholder="案例 / 对象 / 标签"
          clearable
          style="width: 220px"
          @keyup.enter="search"
        />
        <NButton size="small" type="primary" @click="search">查询</NButton>
        <NButton size="small" @click="reset">重置</NButton>
      </AuditFilterBar>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
      <NPopconfirm @positive-click="batchRemoveSelected">
        <template #trigger>
          <NButton size="small" type="error" ghost :disabled="checkedKeys.length === 0">
            批量删除{{ checkedKeys.length ? `（已选 ${checkedKeys.length} 条）` : '' }}
          </NButton>
        </template>
        仅删除选中的 {{ checkedKeys.length }} 条演示内存数据，刷新页面后恢复种子，确认删除？
      </NPopconfirm>
      <NButton size="small" @click="exportCsv">导出 CSV</NButton>
      <NButton size="small" @click="exportWordAll">导出 Word</NButton>
      <NButton size="small" type="primary" @click="openCreate">新增案例</NButton>
    </template>

    <div v-if="err" class="err">加载失败：{{ err }}</div>

    <div class="card">
      <NSpin :show="loading">
        <NDataTable
          class="dt"
          :columns="columns"
          :data="rows"
          :bordered="false"
          size="small"
          :pagination="false"
          :row-key="(r: RegPenalty) => r.id"
          :checked-row-keys="checkedKeys"
          @update:checked-row-keys="onCheckChange"
        >
          <template #empty>
            <NEmpty description="暂无处罚案例，可录入同业监管处罚案例用于警示教育" size="small">
              <template #extra>
                <NButton size="small" type="primary" @click="openCreate">新增案例</NButton>
              </template>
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
    </div>

    <!-- 详情抽屉 -->
    <NDrawer v-model:show="detail.show" :width="600" placement="right">
      <NDrawerContent v-if="detail.item" closable>
        <div class="d-head">
          <div class="d-name">{{ detail.item.caseName }}</div>
          <div class="d-meta">
            <NTag size="small" :bordered="false" type="warning">{{ PENALTY_TYPE_MAP[detail.item.penaltyType] }}</NTag>
            <span>{{ detail.item.agency }}</span>
            <span>罚款 {{ detail.item.fineWan }} 万元</span>
            <span>{{ detail.item.year }} 年</span>
          </div>
        </div>

        <div class="d-grid">
          <div>
            <label>被处罚对象</label>
            {{ detail.item.target }}
          </div>
          <div>
            <label>处罚类型</label>
            {{ PENALTY_TYPE_MAP[detail.item.penaltyType] }}
          </div>
          <div>
            <label>罚款金额</label>
            {{ detail.item.fineWan }} 万元
          </div>
        </div>

        <div class="d-block">
          <label>违规事实</label>
          <p>{{ detail.item.violation }}</p>
        </div>
        <div class="d-block">
          <label>处罚依据</label>
          <p>{{ detail.item.basis }}</p>
        </div>
        <div class="d-block">
          <label>处罚结果</label>
          <p>{{ detail.item.result }}</p>
        </div>
        <div class="d-block">
          <label>合规启示</label>
          <p>{{ detail.item.lesson }}</p>
        </div>

        <div v-if="detail.item.tags.length" class="d-block">
          <label>标签</label>
          <div class="chips">
            <NTag v-for="t in detail.item.tags" :key="t" size="small" type="info" :bordered="false">{{ t }}</NTag>
          </div>
        </div>

        <div class="d-actions">
          <NButton size="small" @click="openEdit(detail.item)">编辑案例</NButton>
          <NButton size="small" @click="openTraces(detail.item.id)">操作轨迹</NButton>
          <NPopconfirm
            @positive-click="
              removePenalty(detail.item.id, detail.item.caseName);
              detail.show = false;
            "
          >
            <template #trigger>
              <NButton size="small" type="error">删除案例</NButton>
            </template>
            确认删除该处罚案例？仅影响演示内存数据。
          </NPopconfirm>
        </div>
      </NDrawerContent>
    </NDrawer>

    <DepthEditModal
      v-model:show="modalShow"
      title="编辑处罚案例"
      :fields="editFields"
      :row="editRow"
      @save="savePenaltyEdit"
    />
    <TraceDrawer v-model:show="traceShow" :traces="traceRows" title="处罚案例操作轨迹" />

    <!-- 新增案例 -->
    <NModal v-model:show="modal.show" preset="card" title="新增处罚案例" :style="{ width: '600px' }">
      <div class="form-grid">
        <div class="f-row span2">
          <label>
            案例名称
            <i>*</i>
          </label>
          <NInput v-model:value="modal.form.caseName" size="small" maxlength="100" />
        </div>
        <div class="f-row">
          <label>监管机构</label>
          <NSelect v-model:value="modal.form.agency" size="small" :options="AGENCY_OPTIONS" />
        </div>
        <div class="f-row">
          <label>被处罚对象</label>
          <NInput v-model:value="modal.form.target" size="small" />
        </div>
        <div class="f-row">
          <label>处罚类型</label>
          <NSelect v-model:value="modal.form.penaltyType" size="small" :options="TYPE_OPTIONS" />
        </div>
        <div class="f-row">
          <label>罚款（万元）</label>
          <NInputNumber v-model:value="modal.form.fineWan" :min="0" :step="10" size="small" />
        </div>
        <div class="f-row">
          <label>年份</label>
          <NInputNumber v-model:value="modal.form.year" :min="currentYear - 10" :max="currentYear + 1" size="small" />
        </div>
        <div class="f-row span2">
          <label>违规事实</label>
          <NInput v-model:value="modal.form.violation" type="textarea" size="small" :rows="2" />
        </div>
        <div class="f-row span2">
          <label>处罚依据</label>
          <NInput v-model:value="modal.form.basis" type="textarea" size="small" :rows="2" />
        </div>
        <div class="f-row span2">
          <label>处罚结果</label>
          <NInput v-model:value="modal.form.result" type="textarea" size="small" :rows="2" />
        </div>
        <div class="f-row span2">
          <label>合规启示</label>
          <NInput v-model:value="modal.form.lesson" type="textarea" size="small" :rows="2" />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="modal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="modal.saving" @click="submit">保存</NButton>
        </div>
      </template>
    </NModal>
  </AuditPage>
</template>

<style scoped>
.d-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 16px;
  padding-top: 12px;
  border-top: 1px solid var(--pv-border-soft);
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
.dt :deep(.num) {
  font-variant-numeric: tabular-nums;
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
  display: block;
  max-width: 320px;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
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
  grid-template-columns: 96px minmax(0, 1fr);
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
  flex-wrap: wrap;
  align-items: center;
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
.d-block p {
  margin: 0;
  color: var(--pv-text);
  line-height: 1.55;
  white-space: pre-wrap;
}
.chips {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
</style>
