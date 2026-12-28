<script setup lang="ts">
// 20261225-chenweihua：FE-W15-02 法规变更跟踪（倒计时、影响评估矩阵 7 维勾选 → 生成整改任务、闭环状态流转）。
import { computed, defineOptions, h, onMounted, reactive, ref } from 'vue';
import {
  NButton,
  NCheckbox,
  NDataTable,
  NDatePicker,
  NDrawer,
  NDrawerContent,
  NEmpty,
  NInput,
  NModal,
  NPopconfirm,
  NSpin,
  NTag
} from 'naive-ui';
import dayjs from 'dayjs';
import AuditPage from '../components/AuditPage.vue';
import PageAiAdvice from '../components/PageAiAdvice.vue';
import '../demo/ext/depth-advice-C02';
import PanelCard from '../components/PanelCard.vue';
import { complianceApi } from '../api/compliance-core-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import type {
  ImpactLevel,
  LawChange,
  LawImpactMatrix,
  LawRemediationTask,
  LawStatus
} from '../demo/ext/compliance-core';
import {
  DepthEditModal,
  type DepthField,
  TraceDrawer,
  addTrace,
  complianceState,
  genId,
  traceKey,
  upsertRow,
  useC02Depth
} from '../demo/ext/depth-C02';

defineOptions({ name: 'ComplianceLawChange' });

const loading = ref(false);
const err = ref('');
const rows = ref<LawChange[]>([]);

const IMPACT_MAP: Record<ImpactLevel, { label: string; type: 'error' | 'warning' | 'success' }> = {
  HIGH: { label: '高', type: 'error' },
  MEDIUM: { label: '中', type: 'warning' },
  LOW: { label: '低', type: 'success' }
};

const STATUS_MAP: Record<LawStatus, { label: string; type: 'default' | 'info' | 'warning' | 'success' }> = {
  TRACKING: { label: '跟踪中', type: 'default' },
  ASSESSED: { label: '已评估', type: 'info' },
  IN_REMEDIATION: { label: '整改中', type: 'warning' },
  CLOSED: { label: '已闭环', type: 'success' }
};

const MATRIX_LABELS: Array<{ key: keyof LawImpactMatrix; label: string; task: string }> = [
  { key: 'std', label: '制度', task: '制度条款修订与一致性核对' },
  { key: 'process', label: '流程', task: '业务流程调整与节点更新' },
  { key: 'control', label: '控制', task: '控制点补充与优化' },
  { key: 'contract', label: '合同', task: '合同模板与条款核对调整' },
  { key: 'system', label: '系统', task: '系统配置与数据改造' },
  { key: 'post', label: '岗位', task: '岗位职责与授权调整' },
  { key: 'training', label: '培训', task: '合规培训与宣贯承诺' }
];

const kpi = computed(() => ({
  total: rows.value.length,
  high: rows.value.filter(l => l.impactLevel === 'HIGH').length,
  remed: rows.value.filter(l => l.status === 'IN_REMEDIATION').length,
  closed: rows.value.filter(l => l.status === 'CLOSED').length
}));

function remainingDays(law: LawChange): number {
  return dayjs(law.effectiveDate).startOf('day').diff(dayjs().startOf('day'), 'day');
}

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    rows.value = await complianceApi.law.list();
  } catch (e) {
    err.value = errText(e);
    rows.value = [];
    toastError(e);
  } finally {
    loading.value = false;
  }
}

async function advance(law: LawChange, status: LawStatus): Promise<void> {
  try {
    await complianceApi.law.advance(law.id, status);
    toastOk(status === 'CLOSED' ? '变更已闭环' : `已流转为「${STATUS_MAP[status].label}」`);
    await load();
  } catch (e) {
    toastError(e);
  }
}

/** 状态流转按钮统一包裹二次确认，避免误操作且保留操作反馈 */
function advanceButton(opts: { law: LawChange; status: LawStatus; label: string; type: 'success' | 'warning' }) {
  const { law, status, label, type } = opts;
  return h(
    NPopconfirm,
    { onPositiveClick: () => advance(law, status) },
    {
      trigger: () => h(NButton, { text: true, type, size: 'tiny' }, () => label),
      default: () => `确认将法规变更「${law.code}」流转为「${STATUS_MAP[status].label}」？`
    }
  );
}

// ---------------- 影响评估矩阵 ----------------

const matrixModal = reactive({
  show: false,
  law: null as LawChange | null,
  matrix: {
    std: false,
    process: false,
    control: false,
    contract: false,
    system: false,
    post: false,
    training: false
  } as LawImpactMatrix,
  taskChecked: [] as boolean[],
  saving: false
});

async function openMatrix(law: LawChange): Promise<void> {
  try {
    const detail = await complianceApi.law.detail(law.id);
    matrixModal.law = detail;
    matrixModal.matrix = { ...detail.matrix };
    matrixModal.taskChecked = MATRIX_LABELS.map(m => detail.matrix[m.key]);
    matrixModal.show = true;
  } catch (e) {
    toastError(e);
  }
}

function onToggle(key: keyof LawImpactMatrix, idx: number): void {
  matrixModal.matrix[key] = !matrixModal.matrix[key];
  matrixModal.taskChecked[idx] = matrixModal.matrix[key];
}

async function saveMatrix(): Promise<void> {
  if (!matrixModal.law) return;
  const selectedTitles = MATRIX_LABELS.filter((_, i) => matrixModal.taskChecked[i]).map(m => m.task);
  if (!selectedTitles.length) {
    toastError('请至少勾选一个受影响维度并纳入整改任务');
    return;
  }
  matrixModal.saving = true;
  try {
    await complianceApi.law.saveMatrix(matrixModal.law.id, matrixModal.matrix, selectedTitles);
    toastOk('影响评估已保存，整改任务已生成');
    matrixModal.show = false;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    matrixModal.saving = false;
  }
}

// ---------------- 整改任务抽屉 ----------------

const taskDrawer = reactive({ show: false, law: null as LawChange | null, tasks: [] as LawRemediationTask[] });

async function openTasks(law: LawChange): Promise<void> {
  try {
    const detail = await complianceApi.law.detail(law.id);
    taskDrawer.law = detail;
    taskDrawer.tasks = detail.tasks;
    taskDrawer.show = true;
  } catch (e) {
    toastError(e);
  }
}

// ---------------- C02 深度：新增/编辑/删除/导出/轨迹/整改任务维护 ----------------

const EXPORT_COLUMNS = [
  { title: '变更编号', key: 'code' },
  { title: '法规名称', key: 'lawName' },
  { title: '变更事项', key: 'title' },
  { title: '发布机关', key: 'issuer' },
  { title: '发布日期', key: 'issueDate' },
  { title: '生效日期', key: 'effectiveDate' },
  { title: '影响级别', format: (l: LawChange) => IMPACT_MAP[l.impactLevel].label },
  { title: '状态', format: (l: LawChange) => STATUS_MAP[l.status].label },
  { title: '摘要', key: 'summary' }
];

const {
  traceShow,
  traceRows,
  openTraces,
  remove: removeLaw,
  exportCsvAll,
  exportWordAll,
  modalShow,
  editing,
  openCreate,
  openEdit
} = useC02Depth<LawChange>({
  entity: 'law-change',
  label: '法规变更',
  stateList: complianceState.laws,
  baseName: '法规变更跟踪',
  wordTitle: '法规变更跟踪台账',
  columns: EXPORT_COLUMNS,
  fetchAll: () => complianceApi.law.list(),
  reload: load
});

const lawFields: DepthField[] = [
  { key: 'code', label: '变更编号', required: true, placeholder: '如 LAW-2026-01' },
  { key: 'lawName', label: '法规名称', required: true },
  { key: 'issuer', label: '发布机关' },
  { key: 'issueDate', label: '发布日期', type: 'date' },
  { key: 'effectiveDate', label: '生效日期', type: 'date', required: true },
  {
    key: 'impactLevel',
    label: '影响级别',
    type: 'select',
    required: true,
    options: [
      { label: '高', value: 'HIGH' },
      { label: '中', value: 'MEDIUM' },
      { label: '低', value: 'LOW' }
    ]
  },
  {
    key: 'status',
    label: '跟踪状态',
    type: 'select',
    options: (Object.keys(STATUS_MAP) as LawStatus[]).map(v => ({ label: STATUS_MAP[v].label, value: v }))
  },
  { key: 'title', label: '变更事项', required: true, full: true },
  { key: 'summary', label: '变更摘要', type: 'textarea', full: true }
];

function saveLaw(form: Record<string, unknown>): void {
  const isEdit = Boolean(editing.value);
  const old = editing.value;
  const row: LawChange = {
    id: old?.id || genId('LAW'),
    code: String(form.code || ''),
    lawName: String(form.lawName || ''),
    issuer: String(form.issuer || ''),
    issueDate: String(form.issueDate || ''),
    effectiveDate: String(form.effectiveDate || ''),
    impactLevel: (form.impactLevel as ImpactLevel) || 'MEDIUM',
    title: String(form.title || ''),
    summary: String(form.summary || ''),
    status: (form.status as LawStatus) || 'TRACKING',
    matrix: old?.matrix || {
      std: false,
      process: false,
      control: false,
      contract: false,
      system: false,
      post: false,
      training: false
    },
    tasks: old?.tasks || []
  };
  upsertRow(complianceState.laws, row);
  addTrace(
    traceKey('law-change', row.id),
    isEdit ? '编辑法规变更' : '新增法规变更',
    `${row.code} ${row.lawName}；状态 ${STATUS_MAP[row.status].label}`
  );
  toastOk(isEdit ? '法规变更已更新（演示内存态）' : '法规变更已新增（演示内存态）');
  modalShow.value = false;
  load();
}

const newTask = reactive({ title: '', ownerName: '', dueDate: null as string | null });

async function refreshTasks(): Promise<void> {
  if (!taskDrawer.law) return;
  const detail = await complianceApi.law.detail(taskDrawer.law.id);
  taskDrawer.law = detail;
  taskDrawer.tasks = detail.tasks;
}

function addTask(): void {
  if (!taskDrawer.law) return;
  if (!newTask.title.trim()) {
    toastError('请填写任务标题');
    return;
  }
  const target = complianceState.laws.find(l => l.id === taskDrawer.law?.id);
  if (!target) {
    toastError('法规变更不存在');
    return;
  }
  const task: LawRemediationTask = {
    id: genId('LRT'),
    title: newTask.title.trim(),
    ownerName: newTask.ownerName.trim() || '待指派',
    dueDate: newTask.dueDate || '',
    status: 'TODO'
  };
  target.tasks.push(task);
  addTrace(
    traceKey('law-change', target.id),
    '新增整改任务',
    `${task.title}（责任人：${task.ownerName}，时限：${task.dueDate || '未指定'}）`
  );
  newTask.title = '';
  newTask.ownerName = '';
  newTask.dueDate = null;
  toastOk('整改任务已新增（演示内存态）');
  refreshTasks();
}

function cycleTask(t: LawRemediationTask): void {
  if (!taskDrawer.law) return;
  const target = complianceState.laws.find(l => l.id === taskDrawer.law?.id);
  const task = target?.tasks.find(x => x.id === t.id);
  if (!target || !task) return;
  let next: LawRemediationTask['status'] = 'TODO';
  if (task.status === 'TODO') next = 'IN_PROGRESS';
  else if (task.status === 'IN_PROGRESS') next = 'DONE';
  task.status = next;
  let label = '待启动';
  if (next === 'IN_PROGRESS') label = '进行中';
  else if (next === 'DONE') label = '已完成';
  addTrace(traceKey('law-change', target.id), '整改任务进度更新', `${task.title} → ${label}`);
  toastOk(`任务状态更新为「${label}」`);
  refreshTasks();
}

function removeTask(t: LawRemediationTask): void {
  if (!taskDrawer.law) return;
  const target = complianceState.laws.find(l => l.id === taskDrawer.law?.id);
  if (!target) return;
  const idx = target.tasks.findIndex(x => x.id === t.id);
  if (idx >= 0) {
    target.tasks.splice(idx, 1);
    addTrace(traceKey('law-change', target.id), '删除整改任务', t.title);
    toastOk('整改任务已删除');
    refreshTasks();
  }
}

const columns = [
  {
    title: '法规 / 变更事项',
    key: 'lawName',
    minWidth: 240,
    render: (l: LawChange) =>
      h('div', { class: 'cell-stack' }, [
        h('div', { class: 'cell-name' }, l.lawName),
        h('div', { class: 'cell-sub' }, `${l.title} · ${l.summary}`)
      ])
  },
  { title: '发布机关', key: 'issuer', width: 170, ellipsis: { tooltip: true } },
  {
    title: '生效日期',
    key: 'effectiveDate',
    width: 110,
    render: (l: LawChange) => h('span', { class: 'num' }, l.effectiveDate)
  },
  {
    title: '剩余倒计时',
    key: 'countdown',
    width: 110,
    render: (l: LawChange) => {
      const days = remainingDays(l);
      let cls = '';
      let text = `${days} 天`;
      if (days < 0) {
        cls = 'expired';
        text = '已生效';
      } else if (days === 0) {
        text = '今日生效';
      } else if (days <= 15) {
        cls = 'urgent';
      }
      return h('span', { class: ['countdown', cls] }, text);
    }
  },
  {
    title: '影响级别',
    key: 'impactLevel',
    width: 80,
    render: (l: LawChange) =>
      h(
        NTag,
        { size: 'small', bordered: false, type: IMPACT_MAP[l.impactLevel].type },
        () => IMPACT_MAP[l.impactLevel].label
      )
  },
  {
    title: '状态',
    key: 'status',
    width: 100,
    render: (l: LawChange) =>
      h(NTag, { size: 'small', bordered: false, type: STATUS_MAP[l.status].type }, () => STATUS_MAP[l.status].label)
  },
  {
    title: '操作',
    key: 'ops',
    width: 340,
    fixed: 'right' as const,
    render: (l: LawChange) => {
      const ops = [
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openMatrix(l) }, () => '影响评估矩阵'),
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openTasks(l) }, () => '整改任务'),
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openEdit(l) }, () => '编辑'),
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openTraces(l.id) }, () => '轨迹'),
        h(
          NPopconfirm,
          { onPositiveClick: () => removeLaw(l.id, l.code) },
          {
            trigger: () => h(NButton, { text: true, type: 'error', size: 'tiny' }, () => '删除'),
            default: () => `确认删除法规变更「${l.code}」？仅影响演示内存数据。`
          }
        )
      ];
      if (l.status === 'TRACKING') {
        ops.push(advanceButton({ law: l, status: 'ASSESSED', label: '标记已评估', type: 'success' }));
      }
      if (l.status === 'ASSESSED') {
        ops.push(advanceButton({ law: l, status: 'IN_REMEDIATION', label: '转入整改', type: 'warning' }));
      }
      if (l.status === 'IN_REMEDIATION') {
        ops.push(advanceButton({ law: l, status: 'CLOSED', label: '闭环', type: 'success' }));
      }
      return h('div', { class: 'ops' }, ops);
    }
  }
];

onMounted(load);
</script>

<template>
  <AuditPage
    title="法规变更跟踪"
    desc="监测法规发布与生效节点，按制度 / 流程 / 控制 / 合同 / 系统 / 岗位 / 培训七维开展影响评估，生成整改任务并跟踪闭环"
  >
    <PageAiAdvice page-key="compliance/law-change" />
    <div class="depth-btns">
      <NButton size="small" type="primary" @click="openCreate">新增法规变更</NButton>
      <NButton size="small" @click="exportCsvAll">导出 CSV</NButton>
      <NButton size="small" @click="exportWordAll">导出 Word</NButton>
    </div>
    <div v-if="err" class="err">加载失败：{{ err }}</div>
    <NSpin :show="loading">
      <div class="kpi-grid">
        <div class="kpi-card">
          <span class="kpi-num">{{ kpi.total }}</span>
          <span class="kpi-label">在跟踪变更</span>
        </div>
        <div class="kpi-card">
          <span class="kpi-num">{{ kpi.high }}</span>
          <span class="kpi-label">高影响变更</span>
        </div>
        <div class="kpi-card">
          <span class="kpi-num">{{ kpi.remed }}</span>
          <span class="kpi-label">整改中</span>
        </div>
        <div class="kpi-card">
          <span class="kpi-num">{{ kpi.closed }}</span>
          <span class="kpi-label">已闭环</span>
        </div>
      </div>

      <PanelCard title="法规变更清单">
        <NDataTable
          class="dt"
          :columns="columns"
          :data="rows"
          :bordered="false"
          size="small"
          :pagination="false"
          :row-key="(r: LawChange) => r.id"
        >
          <template #empty>
            <NEmpty description="暂无法规变更记录，可新增法规变更并跟踪影响" size="small">
              <template #extra>
                <NButton size="small" type="primary" @click="openCreate">新增法规变更</NButton>
              </template>
            </NEmpty>
          </template>
        </NDataTable>
      </PanelCard>
    </NSpin>

    <!-- 影响评估矩阵弹窗 -->
    <NModal
      v-model:show="matrixModal.show"
      preset="card"
      :title="matrixModal.law ? `影响评估矩阵 · ${matrixModal.law.code}` : '影响评估矩阵'"
      style="width: 720px"
    >
      <template v-if="matrixModal.law">
        <div class="law-summary">
          <div class="cell-name">{{ matrixModal.law.lawName }}</div>
          <div class="cell-sub">{{ matrixModal.law.summary }}</div>
        </div>
        <div class="matrix-grid">
          <div v-for="(m, i) in MATRIX_LABELS" :key="m.key" class="matrix-item">
            <NCheckbox :checked="matrixModal.matrix[m.key]" @update:checked="onToggle(m.key, i)">
              {{ m.label }}
            </NCheckbox>
            <div class="matrix-task">{{ m.task }}</div>
          </div>
        </div>
      </template>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="matrixModal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="matrixModal.saving" @click="saveMatrix">
            保存并生成整改任务
          </NButton>
        </div>
      </template>
    </NModal>

    <!-- 整改任务抽屉 -->
    <NDrawer v-model:show="taskDrawer.show" :width="520" placement="right">
      <NDrawerContent v-if="taskDrawer.law" :title="`整改任务 · ${taskDrawer.law.code}`" closable>
        <div class="law-summary">
          <div class="cell-name">{{ taskDrawer.law.lawName }}</div>
          <div class="cell-sub">{{ taskDrawer.law.title }}</div>
        </div>
        <div class="task-list">
          <div v-for="t in taskDrawer.tasks" :key="t.id" class="task-item">
            <div class="task-head">
              <span class="task-title">{{ t.title }}</span>
              <NTag
                size="tiny"
                :bordered="false"
                :type="t.status === 'DONE' ? 'success' : t.status === 'IN_PROGRESS' ? 'warning' : 'default'"
              >
                {{ t.status === 'DONE' ? '已完成' : t.status === 'IN_PROGRESS' ? '进行中' : '待启动' }}
              </NTag>
            </div>
            <div class="task-meta">
              <span>责任人：{{ t.ownerName }}</span>
              <span>时限：{{ t.dueDate || '未指定' }}</span>
            </div>
            <div class="task-ops">
              <NButton size="tiny" type="primary" text @click="cycleTask(t)">
                {{ t.status === 'TODO' ? '开始处理' : t.status === 'IN_PROGRESS' ? '标记完成' : '重新打开' }}
              </NButton>
              <NPopconfirm @positive-click="removeTask(t)">
                <template #trigger>
                  <NButton size="tiny" type="error" text>删除任务</NButton>
                </template>
                确认删除该整改任务？
              </NPopconfirm>
            </div>
          </div>
          <NEmpty
            v-if="!taskDrawer.tasks.length"
            description="尚未生成整改任务，可在下方手工新增，或先完成影响评估矩阵。"
            size="small"
          />
        </div>

        <div class="task-add">
          <div class="sub-title">新增整改任务</div>
          <NInput v-model:value="newTask.title" size="small" placeholder="任务标题，如：修订合同模板合规条款" />
          <div class="task-add-row">
            <NInput v-model:value="newTask.ownerName" size="small" placeholder="责任人" />
            <NDatePicker
              v-model:formatted-value="newTask.dueDate"
              type="date"
              value-format="yyyy-MM-dd"
              size="small"
              style="width: 170px"
            />
          </div>
          <NButton size="small" type="primary" block @click="addTask">新增任务</NButton>
        </div>

        <div class="d-actions">
          <NButton size="small" @click="openTraces(taskDrawer.law.id)">操作轨迹</NButton>
          <NPopconfirm
            @positive-click="
              removeLaw(taskDrawer.law.id, taskDrawer.law.code);
              taskDrawer.show = false;
            "
          >
            <template #trigger>
              <NButton size="small" type="error">删除法规变更</NButton>
            </template>
            确认删除该法规变更及其任务？仅影响演示内存数据。
          </NPopconfirm>
        </div>
      </NDrawerContent>
    </NDrawer>

    <DepthEditModal
      v-model:show="modalShow"
      :title="editing ? '编辑法规变更' : '新增法规变更'"
      :fields="lawFields"
      :row="editing"
      @save="saveLaw"
    />
    <TraceDrawer v-model:show="traceShow" :traces="traceRows" title="法规变更操作轨迹" />
  </AuditPage>
</template>

<style scoped>
.err {
  padding: 12px 16px;
  border: 1px solid var(--pv-error);
  border-radius: var(--pv-radius);
  color: var(--pv-error);
  font-size: 12px;
}
.kpi-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: 16px;
}
.kpi-card {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 16px 20px;
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: 10px;
  min-width: 0;
}
.kpi-num {
  font-size: 28px;
  font-weight: 600;
  color: var(--pv-text);
  font-variant-numeric: tabular-nums;
}
.kpi-label {
  font-size: 13px;
  color: var(--pv-text-2);
}
.cell-name {
  font-size: 12px;
  color: var(--pv-text);
}
.cell-sub {
  margin-top: 2px;
  font-size: 11px;
  color: var(--pv-muted);
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
  max-width: 420px;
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
.dt :deep(.cell-stack) {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}
.dt :deep(.cell-name) {
  font-size: 12px;
  color: var(--pv-text);
}
.dt :deep(.cell-sub) {
  margin-top: 2px;
  font-size: 11px;
  color: var(--pv-muted);
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
  max-width: 420px;
}
.dt :deep(.num) {
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
.dt :deep(.countdown) {
  font-size: 12px;
  font-variant-numeric: tabular-nums;
  color: var(--pv-text-2);
  white-space: nowrap;
}
.dt :deep(.countdown.urgent) {
  color: var(--pv-warning);
}
.dt :deep(.countdown.expired) {
  color: var(--pv-muted);
}
.dt :deep(.ops) {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  white-space: nowrap;
}
.law-summary {
  margin-bottom: 12px;
  padding: 12px 16px;
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
}
.matrix-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px 16px;
}
.matrix-item {
  padding: 12px;
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
}
.matrix-task {
  margin-top: 6px;
  font-size: 11px;
  color: var(--pv-muted);
}
.m-foot {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
}
.task-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.task-item {
  padding: 10px 12px;
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius-sm);
}
.task-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}
.task-title {
  font-size: 12px;
  color: var(--pv-text);
}
.task-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  margin-top: 4px;
  font-size: 11px;
  color: var(--pv-muted);
}
.task-ops {
  display: flex;
  gap: 8px;
  margin-top: 6px;
}
.task-add {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-top: 14px;
  padding: 12px;
  border: 1px dashed var(--pv-border-soft);
  border-radius: var(--pv-radius);
}
.task-add-row {
  display: flex;
  gap: 8px;
}
.d-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 16px;
  padding-top: 12px;
  border-top: 1px solid var(--pv-border-soft);
}
.depth-btns {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
  margin-bottom: 12px;
}
</style>
