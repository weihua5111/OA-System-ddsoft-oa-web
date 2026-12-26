<script setup lang="ts">
// 20261225-chenweihua：FE-W15-02 法规变更跟踪（倒计时、影响评估矩阵 7 维勾选 → 生成整改任务、闭环状态流转）。
import { computed, defineOptions, h, onMounted, reactive, ref } from 'vue';
import {
  NButton,
  NCheckbox,
  NDataTable,
  NDrawer,
  NDrawerContent,
  NEmpty,
  NModal,
  NPopconfirm,
  NSpin,
  NTag
} from 'naive-ui';
import dayjs from 'dayjs';
import AuditPage from '../components/AuditPage.vue';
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
    width: 240,
    render: (l: LawChange) => {
      const ops = [
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openMatrix(l) }, () => '影响评估矩阵'),
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openTasks(l) }, () => '整改任务')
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
            <NEmpty description="暂无法规变更记录" size="small" />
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
              <span>时限：{{ t.dueDate }}</span>
            </div>
          </div>
          <NEmpty v-if="!taskDrawer.tasks.length" description="尚未生成整改任务，请先完成影响评估矩阵。" size="small" />
        </div>
      </NDrawerContent>
    </NDrawer>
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
</style>
