<script setup lang="ts">
// 20261225-chenweihua：FE-W16-02 违规案件管理（来源、涉案单位、违规类型、涉案金额、办理阶段、承办人与流转闭环）。
import { computed, defineOptions, h, onMounted, reactive, ref } from 'vue';
import { useRouter } from 'vue-router';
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
import AuditPage from '../components/AuditPage.vue';
import PageAiAdvice from '../components/PageAiAdvice.vue';
import '../demo/ext/depth-advice-C02';
import PanelCard from '../components/PanelCard.vue';
import { complianceOpsApi } from '../api/compliance-ops-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import type { CaseQuery, CaseSource, CaseStage, ComplianceCase } from '../demo/ext/compliance-ops';
import {
  DepthEditModal,
  type DepthField,
  TraceDrawer,
  addTrace,
  complianceOpsState,
  traceKey,
  useC02Depth
} from '../demo/ext/depth-C02';
import { AUDIT_EXPORT_PAGE_SIZE } from '../constants/pagination';
import AuditFilterBar from '../components/AuditFilterBar.vue';

defineOptions({ name: 'ComplianceCase' });

const router = useRouter();

const loading = ref(false);
const err = ref('');
const rows = ref<ComplianceCase[]>([]);
const total = ref(0);
const stats = reactive({ total: 0, open: 0, closed: 0, transferred: 0 });

const query = reactive<CaseQuery & { keyword: string; pageNum: number; pageSize: number }>({
  source: undefined,
  stage: undefined,
  keyword: '',
  pageNum: 1,
  pageSize: 8
});

const SOURCE_MAP: Record<CaseSource, string> = {
  CHECK: '检查发现',
  REPORT: '举报',
  SELF_REPORT: '自报',
  EXTERNAL: '外部转办'
};
const SOURCE_OPTIONS = (Object.keys(SOURCE_MAP) as CaseSource[]).map(v => ({ label: SOURCE_MAP[v], value: v }));

const STAGE_MAP: Record<CaseStage, { label: string; type: 'default' | 'info' | 'warning' | 'success' | 'error' }> = {
  FILED: { label: '已立案', type: 'default' },
  INVESTIGATING: { label: '调查中', type: 'info' },
  TRIAL: { label: '审理中', type: 'warning' },
  CLOSED: { label: '已结案', type: 'success' },
  TRANSFERRED: { label: '已移送', type: 'error' }
};
const STAGE_OPTIONS = (Object.keys(STAGE_MAP) as CaseStage[]).map(v => ({ label: STAGE_MAP[v].label, value: v }));

const pageCount = computed(() => Math.max(1, Math.ceil(total.value / query.pageSize)));
const rangeText = computed(() => {
  if (!total.value) return '共 0 条';
  const start = (query.pageNum - 1) * query.pageSize + 1;
  const end = Math.min(total.value, query.pageNum * query.pageSize);
  return `第 ${start}-${end} 条 / 共 ${total.value} 条`;
});

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const page = await complianceOpsApi.case.page({
      source: query.source,
      stage: query.stage,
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
    const p = await complianceOpsApi.case.page({ pageNum: 1, pageSize: 500 });
    stats.total = p.total;
    stats.open = p.rows.filter(r => r.stage === 'FILED' || r.stage === 'INVESTIGATING' || r.stage === 'TRIAL').length;
    stats.closed = p.rows.filter(r => r.stage === 'CLOSED').length;
    stats.transferred = p.rows.filter(r => r.stage === 'TRANSFERRED').length;
  } catch {
    /* 统计失败不阻断列表 */
  }
}

function search(): void {
  query.pageNum = 1;
  load();
}

function reset(): void {
  query.source = undefined;
  query.stage = undefined;
  query.keyword = '';
  query.pageNum = 1;
  load();
}

onMounted(async () => {
  await Promise.all([load(), loadStats()]);
});

// ---------------- 立案 ----------------

const modal = reactive({
  show: false,
  saving: false,
  form: { source: 'CHECK' as CaseSource, targetUnit: '', dept: '', violationType: '', amount: 0, summary: '' }
});

function openCreate(): void {
  modal.form = { source: 'CHECK', targetUnit: '', dept: '', violationType: '', amount: 0, summary: '' };
  modal.show = true;
}

async function submit(): Promise<void> {
  if (!modal.form.targetUnit.trim()) {
    toastError('请填写涉案单位 / 部门');
    return;
  }
  if (!modal.form.violationType.trim()) {
    toastError('请填写违规类型');
    return;
  }
  modal.saving = true;
  try {
    await complianceOpsApi.case.create(modal.form);
    toastOk('案件已立案');
    modal.show = false;
    await Promise.all([load(), loadStats()]);
  } catch (e) {
    toastError(e);
  } finally {
    modal.saving = false;
  }
}

// ---------------- 详情与流转 ----------------

const detail = reactive({ show: false, item: null as ComplianceCase | null });

async function openDetail(row: ComplianceCase): Promise<void> {
  try {
    detail.item = await complianceOpsApi.case.detail(row.id);
    detail.show = true;
  } catch (e) {
    toastError(e);
  }
}

const flowModal = reactive({
  show: false,
  saving: false,
  currentId: '',
  action: 'advance' as 'advance' | 'close' | 'transfer',
  note: ''
});

function openFlow(row: ComplianceCase, action: 'advance' | 'close' | 'transfer'): void {
  flowModal.currentId = row.id;
  flowModal.action = action;
  flowModal.note = '';
  flowModal.show = true;
}

async function submitFlow(): Promise<void> {
  flowModal.saving = true;
  try {
    let flowLabel = '案件移送';
    if (flowModal.action === 'advance') flowLabel = '阶段流转';
    else if (flowModal.action === 'close') flowLabel = '案件结案';
    if (flowModal.action === 'advance') {
      await complianceOpsApi.case.advance(flowModal.currentId, flowModal.note);
      toastOk('案件已流转');
    } else if (flowModal.action === 'close') {
      await complianceOpsApi.case.close(flowModal.currentId, flowModal.note);
      toastOk('案件已结案');
    } else {
      await complianceOpsApi.case.transfer(flowModal.currentId, flowModal.note);
      toastOk('案件已移送');
    }
    addTrace(traceKey('compliance-case', flowModal.currentId), flowLabel, flowModal.note || '未填写说明');
    flowModal.show = false;
    await Promise.all([load(), loadStats()]);
    if (detail.item) await openDetail(detail.item);
  } catch (e) {
    toastError(e);
  } finally {
    flowModal.saving = false;
  }
}

function goCheck(): void {
  router.push('/audit/compliance/check');
}

function goPenalty(): void {
  router.push('/audit/compliance/penalty');
}

// ---------------- C02 深度：编辑/删除/导出/轨迹 ----------------

const EXPORT_COLUMNS = [
  { title: '编号', key: 'code' },
  { title: '涉案单位/部门', key: 'targetUnit' },
  { title: '所属部门', key: 'dept' },
  { title: '违规类型', key: 'violationType' },
  { title: '涉案金额(万元)', key: 'amount' },
  { title: '立案日期', key: 'fileDate' },
  { title: '承办人', key: 'handler' },
  { title: '线索来源', format: (r: ComplianceCase) => SOURCE_MAP[r.source] },
  { title: '阶段', format: (r: ComplianceCase) => STAGE_MAP[r.stage].label },
  { title: '案情摘要', key: 'summary' }
];

async function reloadAll(): Promise<void> {
  await Promise.all([load(), loadStats()]);
}

const {
  traceShow,
  traceRows,
  openTraces,
  remove: removeCase,
  exportCsvAll,
  exportWordAll,
  modalShow,
  editing,
  openEdit
} = useC02Depth<ComplianceCase>({
  entity: 'compliance-case',
  label: '违规案件',
  stateList: complianceOpsState.cases,
  baseName: '违规案件台账',
  wordTitle: '违规案件管理台账',
  columns: EXPORT_COLUMNS,
  fetchAll: () =>
    complianceOpsApi.case.page({
      source: query.source,
      stage: query.stage,
      keyword: query.keyword.trim() || undefined,
      pageNum: 1,
      pageSize: AUDIT_EXPORT_PAGE_SIZE
    }),
  reload: reloadAll
});

const editFields: DepthField[] = [
  { key: 'targetUnit', label: '涉案单位/部门', required: true },
  { key: 'dept', label: '所属部门' },
  { key: 'violationType', label: '违规类型', required: true },
  { key: 'amount', label: '涉案金额(万元)', type: 'number', min: 0 },
  { key: 'handler', label: '承办人' },
  {
    key: 'source',
    label: '线索来源',
    type: 'select',
    options: SOURCE_OPTIONS
  },
  { key: 'summary', label: '案情摘要', type: 'textarea', full: true }
];

function saveCaseEdit(form: Record<string, unknown>): void {
  const row = editing.value;
  if (!row) return;
  row.targetUnit = String(form.targetUnit || row.targetUnit);
  row.dept = String(form.dept || '');
  row.violationType = String(form.violationType || row.violationType);
  if (form.amount !== undefined && form.amount !== null && form.amount !== '') row.amount = Number(form.amount);
  row.handler = String(form.handler || '');
  row.source = (form.source as CaseSource) || row.source;
  row.summary = String(form.summary || '');
  addTrace(traceKey('compliance-case', row.id), '编辑案件信息', `更新「${row.targetUnit}」案件信息`);
  toastOk('案件信息已更新（演示内存态）');
  modalShow.value = false;
  reloadAll();
}

const columns = [
  { title: '编号', key: 'code', width: 120, render: (r: ComplianceCase) => h('span', { class: 'mono' }, r.code) },
  {
    title: '涉案单位 / 部门',
    key: 'targetUnit',
    minWidth: 180,
    render: (r: ComplianceCase) =>
      h('div', { class: 'cell-stack' }, [
        h('button', { class: 'link', type: 'button', onClick: () => openDetail(r) }, () => r.targetUnit),
        h('div', { class: 'cell-sub' }, r.dept)
      ])
  },
  { title: '违规类型', key: 'violationType', minWidth: 140, ellipsis: { tooltip: true } },
  {
    title: '涉案金额(万元)',
    key: 'amount',
    width: 110,
    render: (r: ComplianceCase) => h('span', { class: 'num' }, r.amount.toFixed(1))
  },
  {
    title: '立案日期',
    key: 'fileDate',
    width: 100,
    render: (r: ComplianceCase) => h('span', { class: 'num' }, r.fileDate)
  },
  { title: '承办人', key: 'handler', width: 80 },
  {
    title: '阶段',
    key: 'stage',
    width: 96,
    render: (r: ComplianceCase) =>
      h(NTag, { size: 'small', bordered: false, type: STAGE_MAP[r.stage].type }, () => STAGE_MAP[r.stage].label)
  },
  {
    title: '操作',
    key: 'ops',
    width: 340,
    fixed: 'right' as const,
    render: (r: ComplianceCase) => {
      const ops = [
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openDetail(r) }, () => '详情'),
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openEdit(r) }, () => '编辑'),
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openTraces(r.id) }, () => '轨迹')
      ];
      if (r.stage === 'FILED' || r.stage === 'INVESTIGATING' || r.stage === 'TRIAL') {
        ops.push(
          h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openFlow(r, 'advance') }, () => '流转')
        );
      }
      if (r.stage === 'INVESTIGATING' || r.stage === 'TRIAL') {
        ops.push(
          h(NButton, { text: true, type: 'success', size: 'tiny', onClick: () => openFlow(r, 'close') }, () => '结案')
        );
        ops.push(
          h(NButton, { text: true, type: 'error', size: 'tiny', onClick: () => openFlow(r, 'transfer') }, () => '移送')
        );
      }
      ops.push(
        h(
          NPopconfirm,
          { onPositiveClick: () => removeCase(r.id, r.code) },
          {
            trigger: () => h(NButton, { text: true, type: 'error', size: 'tiny' }, () => '删除'),
            default: () => `确认删除案件「${r.code}」？删除后办理时间线一并移除，仅影响演示内存数据。`
          }
        )
      );
      return h('div', { class: 'ops' }, ops);
    }
  }
];
</script>

<template>
  <AuditPage
    title="违规案件管理"
    desc="违规案件立案、调查、审理、结案与移送全流程台账：线索来源、涉案单位、违规类型、涉案金额与承办人"
  >
    <PageAiAdvice page-key="compliance/case" />
    <template #actions>
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <AuditFilterBar>
        <NSelect
          v-model:value="query.source"
          size="small"
          placeholder="线索来源"
          clearable
          :options="SOURCE_OPTIONS"
          style="width: 140px"
          @update:value="search"
        />
        <NSelect
          v-model:value="query.stage"
          size="small"
          placeholder="办理阶段"
          clearable
          :options="STAGE_OPTIONS"
          style="width: 120px"
          @update:value="search"
        />
        <NInput
          v-model:value="query.keyword"
          size="small"
          placeholder="编号 / 单位 / 违规类型 / 承办人"
          clearable
          style="width: 230px"
          @keyup.enter="search"
        />
        <NButton size="small" type="primary" @click="search">查询</NButton>
        <NButton size="small" @click="reset">重置</NButton>
      </AuditFilterBar>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
      <NButton size="small" @click="exportCsvAll">导出 CSV</NButton>
      <NButton size="small" @click="exportWordAll">导出 Word</NButton>
      <NButton size="small" type="primary" @click="openCreate">立案登记</NButton>
    </template>


    <div class="stats">
      <div class="stat-card">
        <span class="stat-num">{{ stats.total }}</span>
        <span class="stat-label">案件总数</span>
      </div>
      <div class="stat-card">
        <span class="stat-num">{{ stats.open }}</span>
        <span class="stat-label">办理中</span>
      </div>
      <div class="stat-card">
        <span class="stat-num">{{ stats.closed }}</span>
        <span class="stat-label">已结案</span>
      </div>
      <div class="stat-card">
        <span class="stat-num">{{ stats.transferred }}</span>
        <span class="stat-label">已移送</span>
      </div>
    </div>

    <div v-if="err" class="err">加载失败：{{ err }}</div>
    <NSpin :show="loading">
      <PanelCard title="案件清单">
        <NDataTable
          class="dt"
          :columns="columns"
          :data="rows"
          :bordered="false"
          size="small"
          :pagination="false"
          :row-key="(r: ComplianceCase) => r.id"
        >
          <template #empty>
            <NEmpty description="暂无违规案件，可先立案登记并跟踪办理流转" size="small">
              <template #extra>
                <NButton size="small" type="primary" @click="openCreate">立案登记</NButton>
              </template>
            </NEmpty>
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

    <!-- 立案登记 -->
    <NModal v-model:show="modal.show" preset="card" title="案件立案登记" style="width: 680px">
      <div class="form-grid">
        <div class="f-row">
          <label>
            线索来源
            <i>*</i>
          </label>
          <NSelect v-model:value="modal.form.source" size="small" :options="SOURCE_OPTIONS" />
        </div>
        <div class="f-row">
          <label>涉案金额(万元)</label>
          <NInputNumber v-model:value="modal.form.amount" size="small" :min="0" :precision="1" />
        </div>
        <div class="f-row span2">
          <label>
            涉案单位 / 部门
            <i>*</i>
          </label>
          <NInput v-model:value="modal.form.targetUnit" size="small" maxlength="120" />
        </div>
        <div class="f-row">
          <label>所属部门</label>
          <NInput v-model:value="modal.form.dept" size="small" placeholder="部门" />
        </div>
        <div class="f-row">
          <label>
            违规类型
            <i>*</i>
          </label>
          <NInput v-model:value="modal.form.violationType" size="small" placeholder="如：招投标程序违规" />
        </div>
        <div class="f-row span2">
          <label>案情摘要</label>
          <NInput v-model:value="modal.form.summary" type="textarea" size="small" :rows="3" maxlength="500" />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="modal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="modal.saving" @click="submit">立案</NButton>
        </div>
      </template>
    </NModal>

    <!-- 流转 / 结案 / 移送 -->
    <NModal
      v-model:show="flowModal.show"
      preset="card"
      :title="flowModal.action === 'advance' ? '阶段流转' : flowModal.action === 'close' ? '案件结案' : '移送司法机关'"
      style="width: 560px"
    >
      <div class="form-grid">
        <div class="f-row span2">
          <label>办理意见 / 说明</label>
          <NInput v-model:value="flowModal.note" type="textarea" size="small" :rows="3" maxlength="300" />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="flowModal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="flowModal.saving" @click="submitFlow">确认</NButton>
        </div>
      </template>
    </NModal>

    <!-- 详情抽屉 -->
    <NDrawer v-model:show="detail.show" :width="620" placement="right">
      <NDrawerContent v-if="detail.item" closable>
        <div class="d-head">
          <div class="d-name">{{ detail.item.targetUnit }}</div>
          <div class="d-meta">
            <NTag size="small" :bordered="false" :type="STAGE_MAP[detail.item.stage].type">
              {{ STAGE_MAP[detail.item.stage].label }}
            </NTag>
            <span>编号 {{ detail.item.code }}</span>
            <span>来源：{{ SOURCE_MAP[detail.item.source] }}</span>
          </div>
        </div>

        <div class="d-grid">
          <div>
            <label>违规类型</label>
            {{ detail.item.violationType }}
          </div>
          <div>
            <label>涉案金额</label>
            {{ detail.item.amount.toFixed(1) }} 万元
          </div>
          <div>
            <label>立案日期</label>
            {{ detail.item.fileDate }}
          </div>
        </div>

        <div class="d-block">
          <label>案情摘要</label>
          <p>{{ detail.item.summary || '-' }}</p>
        </div>

        <div class="d-block">
          <label>关联与跳转</label>
          <div class="rel-links">
            <NButton v-if="detail.item.linkedCheckCode" text type="primary" size="tiny" @click="goCheck">
              关联检查 {{ detail.item.linkedCheckCode }}
            </NButton>
            <NButton text type="primary" size="tiny" @click="goPenalty">查看处罚问责台账</NButton>
          </div>
        </div>

        <div class="d-block">
          <label>办理时间线（{{ detail.item.timeline.length }}）</label>
          <div v-if="detail.item.timeline.length" class="timeline">
            <div v-for="t in detail.item.timeline" :key="t.at" class="tl-item">
              <div class="tl-head">
                <NTag size="tiny" :bordered="false" :type="STAGE_MAP[t.stage].type">
                  {{ STAGE_MAP[t.stage].label }}
                </NTag>
                <span class="tl-action">{{ t.action }}</span>
                <span class="tl-time">{{ t.at }}</span>
              </div>
              <div class="tl-note">{{ t.note }}</div>
              <div class="tl-by">承办：{{ t.by }}</div>
            </div>
          </div>
          <NEmpty v-else description="暂无办理记录" size="small" />
        </div>

        <div class="d-actions">
          <NButton size="small" type="primary" @click="openFlow(detail.item, 'advance')">阶段流转</NButton>
          <NButton size="small" type="success" @click="openFlow(detail.item, 'close')">结案</NButton>
          <NButton size="small" type="warning" @click="openFlow(detail.item, 'transfer')">移送</NButton>
          <NButton size="small" @click="openEdit(detail.item)">编辑</NButton>
          <NButton size="small" @click="openTraces(detail.item.id)">操作轨迹</NButton>
          <NPopconfirm
            @positive-click="
              removeCase(detail.item.id, detail.item.code);
              detail.show = false;
            "
          >
            <template #trigger>
              <NButton size="small" type="error">删除案件</NButton>
            </template>
            确认删除该案件？仅影响演示内存数据。
          </NPopconfirm>
        </div>
      </NDrawerContent>
    </NDrawer>

    <DepthEditModal
      v-model:show="modalShow"
      title="编辑案件信息"
      :fields="editFields"
      :row="editing"
      @save="saveCaseEdit"
    />
    <TraceDrawer v-model:show="traceShow" :traces="traceRows" title="违规案件操作轨迹" />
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
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
.dt :deep(.cell-stack) {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}
.dt :deep(.cell-sub) {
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
.dt :deep(.ops) {
  display: flex;
  flex-wrap: wrap;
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
.d-block p {
  margin: 0;
  color: var(--pv-text);
  line-height: 1.55;
  white-space: pre-wrap;
}
.rel-links {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.timeline {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.tl-item {
  padding: 12px 0;
  border-bottom: 1px solid var(--pv-border-soft);
}
.tl-head {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 4px;
}
.tl-action {
  color: var(--pv-text);
}
.tl-time {
  margin-left: auto;
  font-size: 11px;
  color: var(--pv-muted);
  font-variant-numeric: tabular-nums;
}
.tl-note {
  font-size: 11px;
  color: var(--pv-text-2);
}
.tl-by {
  margin-top: 2px;
  font-size: 11px;
  color: var(--pv-muted);
}
</style>
