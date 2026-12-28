<script setup lang="ts">
// 20261225-chenweihua：FE-W16-03 处罚与问责台账（处罚种类、金额 / 期限、决定日期、执行状态与申诉标记）。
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
import type { CompliancePenalty, PenaltyExecStatus, PenaltyQuery, PenaltyType } from '../demo/ext/compliance-ops';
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

defineOptions({ name: 'CompliancePenalty' });

const router = useRouter();

const loading = ref(false);
const err = ref('');
const rows = ref<CompliancePenalty[]>([]);
const total = ref(0);
const stats = reactive({ total: 0, pending: 0, executing: 0, done: 0, appealed: 0 });

const query = reactive<PenaltyQuery & { keyword: string; pageNum: number; pageSize: number }>({
  penaltyType: undefined,
  execStatus: undefined,
  keyword: '',
  pageNum: 1,
  pageSize: 8
});

const TYPE_MAP: Record<PenaltyType, string> = {
  WARNING: '警告',
  CRITICISM: '通报批评',
  FINANCIAL: '经济处罚',
  DEMOTION: '降职',
  TERMINATE: '解除合同',
  JUDICIAL: '移送司法'
};
const TYPE_OPTIONS = (Object.keys(TYPE_MAP) as PenaltyType[]).map(v => ({ label: TYPE_MAP[v], value: v }));

const EXEC_MAP: Record<PenaltyExecStatus, { label: string; type: 'default' | 'info' | 'success' | 'warning' }> = {
  PENDING: { label: '待执行', type: 'default' },
  EXECUTING: { label: '执行中', type: 'info' },
  DONE: { label: '已执行', type: 'success' },
  APPEALED: { label: '已申诉', type: 'warning' }
};
const EXEC_OPTIONS = (Object.keys(EXEC_MAP) as PenaltyExecStatus[]).map(v => ({ label: EXEC_MAP[v].label, value: v }));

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
    const page = await complianceOpsApi.penalty.page({
      penaltyType: query.penaltyType,
      execStatus: query.execStatus,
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
    const s = await complianceOpsApi.penalty.stats();
    stats.total = s.total;
    stats.pending = s.pending;
    stats.executing = s.executing;
    stats.done = s.done;
    stats.appealed = s.appealed;
  } catch {
    /* 统计失败不阻断列表 */
  }
}

function search(): void {
  query.pageNum = 1;
  load();
}

function reset(): void {
  query.penaltyType = undefined;
  query.execStatus = undefined;
  query.keyword = '';
  query.pageNum = 1;
  load();
}

onMounted(async () => {
  await Promise.all([load(), loadStats()]);
});

// ---------------- 登记处罚 ----------------

const modal = reactive({
  show: false,
  saving: false,
  form: {
    caseCode: '',
    targetName: '',
    penaltyType: 'WARNING' as PenaltyType,
    amount: 0,
    term: '',
    basis: '',
    handler: ''
  }
});

function openCreate(): void {
  modal.form = { caseCode: '', targetName: '', penaltyType: 'WARNING', amount: 0, term: '', basis: '', handler: '' };
  modal.show = true;
}

async function submit(): Promise<void> {
  if (!modal.form.targetName.trim()) {
    toastError('请填写被处罚对象');
    return;
  }
  if (!modal.form.basis.trim()) {
    toastError('请填写处罚依据');
    return;
  }
  modal.saving = true;
  try {
    await complianceOpsApi.penalty.create(modal.form);
    toastOk('处罚决定已登记');
    modal.show = false;
    await Promise.all([load(), loadStats()]);
  } catch (e) {
    toastError(e);
  } finally {
    modal.saving = false;
  }
}

// ---------------- 详情 ----------------

const detail = reactive({ show: false, item: null as CompliancePenalty | null });

async function openDetail(row: CompliancePenalty): Promise<void> {
  try {
    detail.item = await complianceOpsApi.penalty.detail(row.id);
    detail.show = true;
  } catch (e) {
    toastError(e);
  }
}

async function execute(row: CompliancePenalty, status: PenaltyExecStatus): Promise<void> {
  try {
    await complianceOpsApi.penalty.execute(row.id, status);
    toastOk(status === 'DONE' ? '处罚已执行完毕' : '执行状态已更新');
    await Promise.all([load(), loadStats()]);
    if (detail.item && detail.item.id === row.id) await openDetail(row);
  } catch (e) {
    toastError(e);
  }
}

async function appeal(row: CompliancePenalty): Promise<void> {
  try {
    await complianceOpsApi.penalty.appeal(row.id);
    toastOk('已标记申诉');
    await Promise.all([load(), loadStats()]);
    if (detail.item && detail.item.id === row.id) await openDetail(row);
  } catch (e) {
    toastError(e);
  }
}

function goCase(): void {
  router.push('/audit/compliance/case');
}

// ---------------- C02 深度：编辑/删除/导出/轨迹 ----------------

const EXPORT_COLUMNS = [
  { title: '编号', key: 'code' },
  { title: '被处罚对象', key: 'targetName' },
  { title: '关联案件', key: 'caseCode' },
  { title: '处罚种类', format: (r: CompliancePenalty) => TYPE_MAP[r.penaltyType] },
  { title: '金额(万元)', key: 'amount' },
  { title: '期限/措施', key: 'term' },
  { title: '决定日期', key: 'decisionDate' },
  { title: '执行状态', format: (r: CompliancePenalty) => EXEC_MAP[r.execStatus].label },
  { title: '处罚依据', key: 'basis' },
  { title: '承办人', key: 'handler' }
];

async function reloadAll(): Promise<void> {
  await Promise.all([load(), loadStats()]);
}

const {
  traceShow,
  traceRows,
  openTraces,
  remove: removePenalty,
  exportCsvAll,
  exportWordAll,
  modalShow,
  editing,
  openEdit
} = useC02Depth<CompliancePenalty>({
  entity: 'compliance-penalty',
  label: '处罚问责',
  stateList: complianceOpsState.penalties,
  baseName: '处罚问责台账',
  wordTitle: '处罚与问责台账',
  columns: EXPORT_COLUMNS,
  fetchAll: () =>
    complianceOpsApi.penalty.page({
      penaltyType: query.penaltyType,
      execStatus: query.execStatus,
      keyword: query.keyword.trim() || undefined,
      pageNum: 1,
      pageSize: AUDIT_EXPORT_PAGE_SIZE
    }),
  reload: reloadAll
});

const editFields: DepthField[] = [
  { key: 'targetName', label: '被处罚对象', required: true },
  { key: 'caseCode', label: '关联案件编号' },
  { key: 'penaltyType', label: '处罚种类', type: 'select', required: true, options: TYPE_OPTIONS },
  { key: 'amount', label: '金额(万元)', type: 'number', min: 0 },
  { key: 'term', label: '期限/措施' },
  { key: 'decisionDate', label: '决定日期', type: 'date' },
  { key: 'handler', label: '承办人' },
  { key: 'basis', label: '处罚依据', type: 'textarea', required: true, full: true }
];

function savePenaltyEdit(form: Record<string, unknown>): void {
  const row = editing.value;
  if (!row) return;
  row.targetName = String(form.targetName || row.targetName);
  row.caseCode = String(form.caseCode || '');
  row.penaltyType = (form.penaltyType as PenaltyType) || row.penaltyType;
  if (form.amount !== undefined && form.amount !== null && form.amount !== '') row.amount = Number(form.amount);
  row.term = String(form.term || '');
  row.decisionDate = String(form.decisionDate || row.decisionDate);
  row.handler = String(form.handler || '');
  row.basis = String(form.basis || '');
  addTrace(traceKey('compliance-penalty', row.id), '编辑处罚决定', `更新对「${row.targetName}」的处罚信息`);
  toastOk('处罚记录已更新（演示内存态）');
  modalShow.value = false;
  reloadAll();
}

async function executeWithTrace(row: CompliancePenalty, status: PenaltyExecStatus): Promise<void> {
  await execute(row, status);
  addTrace(traceKey('compliance-penalty', row.id), '执行状态变更', `状态 → ${EXEC_MAP[status].label}`);
}

async function appealWithTrace(row: CompliancePenalty): Promise<void> {
  await appeal(row);
  addTrace(traceKey('compliance-penalty', row.id), '申诉标记', '当事人提出申诉，等待复核');
}

const columns = [
  { title: '编号', key: 'code', width: 120, render: (r: CompliancePenalty) => h('span', { class: 'mono' }, r.code) },
  {
    title: '被处罚对象',
    key: 'targetName',
    minWidth: 180,
    render: (r: CompliancePenalty) =>
      h('div', { class: 'cell-stack' }, [
        h('button', { class: 'link', type: 'button', onClick: () => openDetail(r) }, () => r.targetName),
        h('div', { class: 'cell-sub' }, `关联案件 ${r.caseCode}`)
      ])
  },
  {
    title: '处罚种类',
    key: 'penaltyType',
    width: 110,
    render: (r: CompliancePenalty) =>
      h(NTag, { size: 'small', bordered: false, type: 'info' }, () => TYPE_MAP[r.penaltyType])
  },
  {
    title: '金额 / 期限',
    key: 'amount',
    minWidth: 130,
    render: (r: CompliancePenalty) => {
      const main = r.amount > 0 ? `${r.amount.toFixed(1)} 万元` : r.term;
      const children = [h('div', null, main)];
      if (r.amount > 0 && r.term) children.push(h('div', { class: 'cell-sub' }, r.term));
      return h('div', { class: 'cell-stack' }, children);
    }
  },
  {
    title: '决定日期',
    key: 'decisionDate',
    width: 100,
    render: (r: CompliancePenalty) => h('span', { class: 'num' }, r.decisionDate)
  },
  {
    title: '执行状态',
    key: 'execStatus',
    width: 96,
    render: (r: CompliancePenalty) =>
      h(NTag, { size: 'small', bordered: false, type: EXEC_MAP[r.execStatus].type }, () => EXEC_MAP[r.execStatus].label)
  },
  {
    title: '操作',
    key: 'ops',
    width: 350,
    fixed: 'right' as const,
    render: (r: CompliancePenalty) => {
      const ops = [
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openDetail(r) }, () => '详情'),
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openEdit(r) }, () => '编辑'),
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openTraces(r.id) }, () => '轨迹')
      ];
      if (r.execStatus === 'PENDING') {
        ops.push(
          h(
            NPopconfirm,
            { onPositiveClick: () => executeWithTrace(r, 'EXECUTING') },
            {
              trigger: () => h(NButton, { text: true, type: 'primary', size: 'tiny' }, () => '执行中'),
              default: () => `确认将处罚「${r.code}」标记为执行中？`
            }
          )
        );
      }
      if (r.execStatus !== 'DONE') {
        ops.push(
          h(
            NPopconfirm,
            { onPositiveClick: () => executeWithTrace(r, 'DONE') },
            {
              trigger: () => h(NButton, { text: true, type: 'success', size: 'tiny' }, () => '已执行'),
              default: () => `确认处罚「${r.code}」已执行完毕？该状态将同步至合规统计。`
            }
          )
        );
      }
      if (r.execStatus !== 'DONE' && r.execStatus !== 'APPEALED') {
        ops.push(
          h(
            NPopconfirm,
            { onPositiveClick: () => appealWithTrace(r) },
            {
              trigger: () => h(NButton, { text: true, type: 'warning', size: 'tiny' }, () => '申诉标记'),
              default: () => `确认将处罚「${r.code}」标记为已申诉？申诉期间执行状态保持不变。`
            }
          )
        );
      }
      ops.push(
        h(
          NPopconfirm,
          { onPositiveClick: () => removePenalty(r.id, r.code) },
          {
            trigger: () => h(NButton, { text: true, type: 'error', size: 'tiny' }, () => '删除'),
            default: () => `确认删除处罚记录「${r.code}」？仅影响演示内存数据。`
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
    title="处罚与问责台账"
    desc="违规案件对应的处罚决定与问责措施台账：处罚种类、金额或期限、依据、执行状态与申诉标记"
  >
    <PageAiAdvice page-key="compliance/penalty" />
    <template #actions>
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <AuditFilterBar>
        <NSelect
          v-model:value="query.penaltyType"
          size="small"
          placeholder="处罚种类"
          clearable
          :options="TYPE_OPTIONS"
          style="width: 140px"
          @update:value="search"
        />
        <NSelect
          v-model:value="query.execStatus"
          size="small"
          placeholder="执行状态"
          clearable
          :options="EXEC_OPTIONS"
          style="width: 120px"
          @update:value="search"
        />
        <NInput
          v-model:value="query.keyword"
          size="small"
          placeholder="编号 / 对象 / 关联案件 / 依据"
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
      <NButton size="small" type="primary" @click="openCreate">登记处罚</NButton>
    </template>


    <div class="stats">
      <div class="stat-card">
        <span class="stat-num">{{ stats.total }}</span>
        <span class="stat-label">处罚决定总数</span>
      </div>
      <div class="stat-card">
        <span class="stat-num">{{ stats.pending }}</span>
        <span class="stat-label">待执行</span>
      </div>
      <div class="stat-card">
        <span class="stat-num">{{ stats.executing }}</span>
        <span class="stat-label">执行中</span>
      </div>
      <div class="stat-card">
        <span class="stat-num">{{ stats.done }}</span>
        <span class="stat-label">已执行</span>
      </div>
      <div class="stat-card">
        <span class="stat-num">{{ stats.appealed }}</span>
        <span class="stat-label">已申诉</span>
      </div>
    </div>

    <div v-if="err" class="err">加载失败：{{ err }}</div>
    <NSpin :show="loading">
      <PanelCard title="处罚问责清单">
        <NDataTable
          class="dt"
          :columns="columns"
          :data="rows"
          :bordered="false"
          size="small"
          :pagination="false"
          :row-key="(r: CompliancePenalty) => r.id"
        >
          <template #empty>
            <NEmpty description="暂无处罚记录，可登记处罚决定并跟踪执行" size="small">
              <template #extra>
                <NButton size="small" type="primary" @click="openCreate">登记处罚</NButton>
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

    <!-- 登记处罚 -->
    <NModal v-model:show="modal.show" preset="card" title="登记处罚决定" style="width: 680px">
      <div class="form-grid">
        <div class="f-row">
          <label>关联案件编号</label>
          <NInput v-model:value="modal.form.caseCode" size="small" placeholder="如：CMP-CASE-001" />
        </div>
        <div class="f-row">
          <label>
            处罚种类
            <i>*</i>
          </label>
          <NSelect v-model:value="modal.form.penaltyType" size="small" :options="TYPE_OPTIONS" />
        </div>
        <div class="f-row span2">
          <label>
            被处罚对象
            <i>*</i>
          </label>
          <NInput v-model:value="modal.form.targetName" size="small" maxlength="120" />
        </div>
        <div class="f-row">
          <label>金额(万元)</label>
          <NInputNumber v-model:value="modal.form.amount" size="small" :min="0" :precision="1" />
        </div>
        <div class="f-row">
          <label>处罚期限 / 措施</label>
          <NInput v-model:value="modal.form.term" size="small" placeholder="如：通报批评一次" />
        </div>
        <div class="f-row span2">
          <label>
            处罚依据
            <i>*</i>
          </label>
          <NInput v-model:value="modal.form.basis" size="small" maxlength="200" placeholder="制度条款或法规条款" />
        </div>
        <div class="f-row">
          <label>承办人</label>
          <NInput v-model:value="modal.form.handler" size="small" placeholder="姓名" />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="modal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="modal.saving" @click="submit">保存</NButton>
        </div>
      </template>
    </NModal>

    <!-- 详情抽屉 -->
    <NDrawer v-model:show="detail.show" :width="580" placement="right">
      <NDrawerContent v-if="detail.item" closable>
        <div class="d-head">
          <div class="d-name">{{ detail.item.targetName }}</div>
          <div class="d-meta">
            <NTag size="small" :bordered="false" :type="EXEC_MAP[detail.item.execStatus].type">
              {{ EXEC_MAP[detail.item.execStatus].label }}
            </NTag>
            <span>编号 {{ detail.item.code }}</span>
          </div>
        </div>

        <div class="d-grid">
          <div>
            <label>关联案件</label>
            {{ detail.item.caseCode }}
          </div>
          <div>
            <label>处罚种类</label>
            {{ TYPE_MAP[detail.item.penaltyType] }}
          </div>
          <div>
            <label>决定日期</label>
            {{ detail.item.decisionDate }}
          </div>
        </div>

        <div class="d-block">
          <label>处罚内容</label>
          <p>
            <span v-if="detail.item.amount > 0">经济处罚 {{ detail.item.amount.toFixed(1) }} 万元</span>
            <span v-if="detail.item.term">{{ detail.item.term }}</span>
          </p>
        </div>
        <div class="d-block">
          <label>处罚依据</label>
          <p>{{ detail.item.basis }}</p>
        </div>
        <div class="d-block">
          <label>承办人</label>
          <p>{{ detail.item.handler }}</p>
        </div>
        <div class="d-block">
          <label>关联跳转</label>
          <div class="rel-links">
            <NButton text type="primary" size="tiny" @click="goCase">查看违规案件</NButton>
          </div>
        </div>

        <div class="d-actions">
          <NButton size="small" type="primary" @click="openEdit(detail.item)">编辑</NButton>
          <NButton size="small" @click="openTraces(detail.item.id)">操作轨迹</NButton>
          <NPopconfirm
            @positive-click="
              removePenalty(detail.item.id, detail.item.code);
              detail.show = false;
            "
          >
            <template #trigger>
              <NButton size="small" type="error">删除记录</NButton>
            </template>
            确认删除该处罚记录？仅影响演示内存数据。
          </NPopconfirm>
        </div>
      </NDrawerContent>
    </NDrawer>

    <DepthEditModal
      v-model:show="modalShow"
      title="编辑处罚决定"
      :fields="editFields"
      :row="editing"
      @save="savePenaltyEdit"
    />
    <TraceDrawer v-model:show="traceShow" :traces="traceRows" title="处罚问责操作轨迹" />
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
  grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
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
</style>
