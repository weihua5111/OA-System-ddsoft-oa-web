<script setup lang="ts">
// 20261225-chenweihua：FE-W12-03 EvalOps 评测控制台。
// 分区：评测集 / 评测结果（指标达标 + 失败样例抽屉）/ 红队集 / 发布门禁 / 采纳率趋势；发起评测追加批次、门禁重检内存更新。
// 数据出口：copilotApi.eval。
import { computed, defineOptions, h, onMounted, reactive, ref } from 'vue';
import {
  NButton,
  NDataTable,
  NDrawer,
  NDrawerContent,
  NEmpty,
  NInput,
  NModal,
  NPopconfirm,
  NSelect,
  NSpin,
  NTabPane,
  NTabs,
  NTag
} from 'naive-ui';
import dayjs from 'dayjs';
import AuditPage from '../components/AuditPage.vue';
import PanelCard from '../components/PanelCard.vue';
import PageAiAdvice from '../components/PageAiAdvice.vue';
import { copilotApi } from '../api/copilot-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import type { EvalBatch, EvalSet, FailureCase, GateCheck, RedTeamSet, SuggestionScene } from '../demo/ext/copilot-ext';
import { DepthFormDrawer, DepthTrailTimeline, downloadCsv, useDepthTrail } from '../demo/ext/depth-C09';
import AuditFilterBar from '../components/AuditFilterBar.vue';

defineOptions({ name: 'AuditCopilotEval' });

const trail = useDepthTrail();

const EVAL_SCENE_OPTIONS: Array<{ label: string; value: SuggestionScene }> = [
  { label: '风险识别', value: 'RISK_ID' },
  { label: '底稿编制', value: 'WP_DRAFT' },
  { label: '问题定性', value: 'ISSUE_CLASSIFY' },
  { label: '整改建议', value: 'REMEDY_SUGG' },
  { label: '报告润色', value: 'REPORT_POLISH' },
  { label: '预警研判', value: 'WARN_JUDGE' }
];

const loading = ref(false);
const err = ref('');
const activeTab = ref('batches');

const sets = ref<EvalSet[]>([]);
const batches = ref<EvalBatch[]>([]);
const redTeams = ref<RedTeamSet[]>([]);
const gates = ref<GateCheck[]>([]);
const trend = ref<{ code: string; adoptionRate: number; accuracy: number }[]>([]);

const batchFilter = reactive({ status: null as 'PASS' | 'FAIL' | 'RUNNING' | null, keyword: '' });
const setKeyword = ref('');

const BATCH_STATUS_MAP: Record<EvalBatch['status'], { label: string; type: 'success' | 'error' | 'warning' }> = {
  PASS: { label: '通过', type: 'success' },
  FAIL: { label: '未通过', type: 'error' },
  RUNNING: { label: '进行中', type: 'warning' }
};
const BATCH_STATUS_OPTIONS = Object.entries(BATCH_STATUS_MAP).map(([value, v]) => ({ label: v.label, value }));

const filteredBatches = computed(() =>
  batches.value.filter(b => {
    if (batchFilter.status && b.status !== batchFilter.status) return false;
    const text = batchFilter.keyword.trim().toLowerCase();
    if (text && ![b.code, b.evalSetName].some(v => v.toLowerCase().includes(text))) return false;
    return true;
  })
);

const filteredSets = computed(() => {
  const text = setKeyword.value.trim().toLowerCase();
  return sets.value.filter(s => !text || [s.code, s.name].some(v => v.toLowerCase().includes(text)));
});

function metricOk(key: 'accuracy' | 'recall' | 'hallucinationRate' | 'adoptionRate', value: number): boolean {
  if (key === 'accuracy') return value >= 80;
  if (key === 'recall') return value >= 75;
  if (key === 'hallucinationRate') return value <= 6;
  return value >= 70;
}

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const [s, b, r, g, t] = await Promise.all([
      copilotApi.eval.sets(),
      copilotApi.eval.batches(),
      copilotApi.eval.redTeams(),
      copilotApi.eval.gates(),
      copilotApi.eval.adoptionTrend()
    ]);
    sets.value = s;
    batches.value = b;
    redTeams.value = r;
    gates.value = g;
    trend.value = t;
  } catch (e) {
    err.value = errText(e);
  } finally {
    loading.value = false;
  }
}

// ---------------- 失败样例抽屉 ----------------

const failureDrawer = reactive({ show: false, batch: null as EvalBatch | null, failures: [] as FailureCase[] });

async function openFailures(batch: EvalBatch): Promise<void> {
  failureDrawer.batch = batch;
  failureDrawer.failures = [];
  failureDrawer.show = true;
  try {
    failureDrawer.failures = await copilotApi.eval.failures(batch.code);
  } catch (e) {
    toastError(e);
  }
}

// ---------------- 发起评测 ----------------

const runModal = reactive({ show: false, setId: null as string | null, saving: false });
const setOptions = computed(() => sets.value.map(s => ({ label: `${s.name}（${s.sampleCount} 样例）`, value: s.id })));

function openRun(): void {
  runModal.setId = sets.value[0]?.id || null;
  runModal.show = true;
}

async function submitRun(): Promise<void> {
  if (!runModal.setId) {
    toastError('请选择评测集');
    return;
  }
  runModal.saving = true;
  try {
    const batch = await copilotApi.eval.run(runModal.setId);
    toastOk(`评测批次 ${batch.code} 已发起，正在运行`);
    runModal.show = false;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    runModal.saving = false;
  }
}

// ---------------- 门禁重检 ----------------

const gateLoading = ref(false);

async function rerunGate(): Promise<void> {
  gateLoading.value = true;
  try {
    gates.value = await copilotApi.eval.rerunGate();
    toastOk('门禁检查已重新执行，检查时间已刷新');
  } catch (e) {
    toastError(e);
  } finally {
    gateLoading.value = false;
  }
}

// ---------------- C09：评测集 CRUD / 批次删除 / 导出 ----------------

const setModal = reactive({
  show: false,
  saving: false,
  editingId: null as string | null,
  model: { code: '', name: '', scene: 'RISK_ID' as SuggestionScene, sampleCount: 20, version: 'v1.0' }
});
const setFields = [
  { key: 'code', label: '评测集编号', placeholder: '留空自动生成' },
  { key: 'name', label: '评测集名称', required: true },
  { key: 'scene', label: '所属场景', type: 'select' as const, required: true, options: EVAL_SCENE_OPTIONS },
  { key: 'sampleCount', label: '样例数', type: 'number' as const, min: 1, max: 100000, required: true },
  { key: 'version', label: '版本号', required: true }
];

function openSetCreate(): void {
  setModal.editingId = null;
  setModal.model = { code: '', name: '', scene: 'RISK_ID', sampleCount: 20, version: 'v1.0' };
  setModal.show = true;
}

function openSetEdit(row: EvalSet): void {
  setModal.editingId = row.id;
  setModal.model = {
    code: row.code,
    name: row.name,
    scene: row.scene,
    sampleCount: row.sampleCount,
    version: row.version
  };
  setModal.show = true;
}

async function submitSet(): Promise<void> {
  setModal.saving = true;
  try {
    if (setModal.editingId) {
      await copilotApi.eval.setUpdate(setModal.editingId, { ...setModal.model });
      trail.log(setModal.editingId, '编辑评测集', setModal.model.name);
      toastOk('评测集已更新（演示内存态）');
    } else {
      const created = await copilotApi.eval.setCreate({ ...setModal.model });
      trail.log(created.id, '新增评测集', `${created.code} · ${created.name}`);
      toastOk('评测集已新增（演示内存态，刷新复位）');
    }
    setModal.show = false;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    setModal.saving = false;
  }
}

async function removeSet(row: EvalSet): Promise<void> {
  try {
    await copilotApi.eval.setRemove(row.id);
    trail.log(row.id, '删除评测集', `${row.code} · ${row.name}`);
    toastOk('评测集已删除（历史批次保留快照，演示内存态）');
    await load();
  } catch (e) {
    toastError(e);
  }
}

async function removeBatch(row: EvalBatch): Promise<void> {
  try {
    await copilotApi.eval.batchRemove(row.id);
    trail.log(row.id, '删除评测批次', row.code);
    toastOk('评测批次已删除（演示内存态，刷新复位）');
    await load();
  } catch (e) {
    toastError(e);
  }
}

function exportBatches(): void {
  const list = filteredBatches.value;
  if (!list.length) {
    toastError('当前筛选结果为空，无可导出批次');
    return;
  }
  const n = downloadCsv(
    `EvalOps评测批次-${dayjs().format('YYYYMMDD-HHmm')}.csv`,
    ['批次编号', '评测集', '准确率(%)', '召回率(%)', '幻觉率(%)', '采纳率(%)', '状态', '运行时间', '失败样例数'],
    list.map(b => [
      b.code,
      b.evalSetName,
      b.metrics.accuracy,
      b.metrics.recall,
      b.metrics.hallucinationRate,
      b.metrics.adoptionRate,
      BATCH_STATUS_MAP[b.status].label,
      b.runAt,
      b.failures.length
    ])
  );
  toastOk(`已导出 ${n} 个评测批次（CSV，基于当前筛选全量）`);
}

function exportSets(): void {
  const list = filteredSets.value;
  if (!list.length) {
    toastError('当前筛选结果为空，无可导出评测集');
    return;
  }
  const n = downloadCsv(
    `EvalOps评测集-${dayjs().format('YYYYMMDD-HHmm')}.csv`,
    ['编号', '名称', '场景', '样例数', '版本', '最近评测时间'],
    list.map(s => [
      s.code,
      s.name,
      EVAL_SCENE_OPTIONS.find(o => o.value === s.scene)?.label || s.scene,
      s.sampleCount,
      s.version,
      s.lastEvalAt
    ])
  );
  toastOk(`已导出 ${n} 个评测集（CSV）`);
}

// ---------------- 失败样例维护 ----------------

const failCreateModal = reactive({
  show: false,
  saving: false,
  model: { input: '', expected: '', actual: '', reason: '' }
});
const failCreateFields = [
  { key: 'input', label: '输入', type: 'textarea' as const, required: true },
  { key: 'expected', label: '期望输出', type: 'textarea' as const, required: true },
  { key: 'actual', label: '实际输出', type: 'textarea' as const, required: true },
  { key: 'reason', label: '失败原因', type: 'textarea' as const }
];

function openFailCreate(): void {
  failCreateModal.model = { input: '', expected: '', actual: '', reason: '' };
  failCreateModal.show = true;
}

async function submitFailCreate(): Promise<void> {
  if (!failureDrawer.batch) return;
  failCreateModal.saving = true;
  try {
    const f = await copilotApi.eval.failureCreate(failureDrawer.batch.code, { ...failCreateModal.model });
    trail.log(failureDrawer.batch.code, '登记失败样例', f.id);
    toastOk('失败样例已登记（演示内存态）');
    failCreateModal.show = false;
    failureDrawer.failures = await copilotApi.eval.failures(failureDrawer.batch.code);
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    failCreateModal.saving = false;
  }
}

const failHandleModal = reactive({
  show: false,
  saving: false,
  failureId: null as string | null,
  status: 'FIXED' as 'OPEN' | 'FIXED' | 'IGNORED',
  note: ''
});

function openFailHandle(f: FailureCase): void {
  failHandleModal.failureId = f.id;
  failHandleModal.status = f.handleStatus || 'FIXED';
  failHandleModal.note = f.handleNote || '';
  failHandleModal.show = true;
}

async function submitFailHandle(): Promise<void> {
  if (!failureDrawer.batch || !failHandleModal.failureId) return;
  failHandleModal.saving = true;
  try {
    await copilotApi.eval.failureHandle(failureDrawer.batch.code, failHandleModal.failureId, {
      status: failHandleModal.status,
      note: failHandleModal.note
    });
    trail.log(
      failureDrawer.batch.code,
      '失败样例处置',
      `${failHandleModal.failureId} → ${failHandleModal.status}；${failHandleModal.note}`
    );
    toastOk('处置结果已保存并留痕');
    failHandleModal.show = false;
    failureDrawer.failures = await copilotApi.eval.failures(failureDrawer.batch.code);
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    failHandleModal.saving = false;
  }
}

async function removeFailure(f: FailureCase): Promise<void> {
  if (!failureDrawer.batch) return;
  try {
    await copilotApi.eval.failureRemove(failureDrawer.batch.code, f.id);
    trail.log(failureDrawer.batch.code, '删除失败样例', f.id);
    toastOk('失败样例已删除（演示内存态）');
    failureDrawer.failures = await copilotApi.eval.failures(failureDrawer.batch.code);
    await load();
  } catch (e) {
    toastError(e);
  }
}

function exportFailures(): void {
  if (!failureDrawer.batch) return;
  const list = failureDrawer.failures;
  if (!list.length) {
    toastError('该批次暂无失败样例可导出');
    return;
  }
  const n = downloadCsv(
    `失败样例-${failureDrawer.batch.code}-${dayjs().format('YYYYMMDD-HHmm')}.csv`,
    ['样例ID', '输入', '期望输出', '实际输出', '失败原因', '处置状态', '处置说明', '处置时间'],
    list.map(f => [
      f.id,
      f.input,
      f.expected,
      f.actual,
      f.reason,
      f.handleStatus || 'OPEN',
      f.handleNote || '',
      f.handledAt || ''
    ])
  );
  toastOk(`已导出 ${n} 条失败样例（CSV）`);
}

onMounted(load);

// ---------------- 表格列 ----------------

function metricCell(key: 'accuracy' | 'recall' | 'hallucinationRate' | 'adoptionRate', value: number) {
  return h('span', { class: ['num', { bad: !metricOk(key, value) }] }, `${value}%`);
}

const batchColumns = [
  { title: '批次编号', key: 'code', width: 120, render: (r: EvalBatch) => h('span', { class: 'mono' }, r.code) },
  { title: '评测集', key: 'evalSetName', minWidth: 160 },
  { title: '准确率', key: 'accuracy', width: 90, render: (r: EvalBatch) => metricCell('accuracy', r.metrics.accuracy) },
  { title: '召回率', key: 'recall', width: 90, render: (r: EvalBatch) => metricCell('recall', r.metrics.recall) },
  {
    title: '幻觉率',
    key: 'hallucinationRate',
    width: 100,
    render: (r: EvalBatch) => metricCell('hallucinationRate', r.metrics.hallucinationRate)
  },
  {
    title: '采纳率',
    key: 'adoptionRate',
    width: 90,
    render: (r: EvalBatch) => metricCell('adoptionRate', r.metrics.adoptionRate)
  },
  {
    title: '状态',
    key: 'status',
    width: 100,
    render: (r: EvalBatch) =>
      h(
        NTag,
        { size: 'small', bordered: false, type: BATCH_STATUS_MAP[r.status].type },
        () => BATCH_STATUS_MAP[r.status].label
      )
  },
  {
    title: '操作',
    key: 'ops',
    width: 210,
    fixed: 'right' as const,
    render: (r: EvalBatch) =>
      h('div', { class: 'ops' }, [
        h(
          NButton,
          { text: true, type: 'primary', size: 'tiny', disabled: !r.failures.length, onClick: () => openFailures(r) },
          () => `失败样例（${r.failures.length}）`
        ),
        h(
          NPopconfirm,
          { onPositiveClick: () => removeBatch(r) },
          {
            trigger: () => h(NButton, { text: true, type: 'error', size: 'tiny' }, () => '删除'),
            default: () => `确认删除评测批次 ${r.code}？仅作用于当前演示内存态。`
          }
        )
      ])
  }
];

const setColumns = [
  { title: '编号', key: 'code', width: 110, render: (r: EvalSet) => h('span', { class: 'mono' }, r.code) },
  { title: '评测集名称', key: 'name', minWidth: 180 },
  { title: '场景', key: 'scene', width: 110 },
  {
    title: '样例数',
    key: 'sampleCount',
    width: 90,
    render: (r: EvalSet) => h('span', { class: 'num' }, String(r.sampleCount))
  },
  { title: '版本', key: 'version', width: 90, render: (r: EvalSet) => h('span', { class: 'cell-sub' }, r.version) },
  {
    title: '最近评测时间',
    key: 'lastEvalAt',
    minWidth: 150,
    render: (r: EvalSet) => h('span', { class: 'cell-sub' }, r.lastEvalAt)
  },
  {
    title: '操作',
    key: 'ops',
    width: 130,
    fixed: 'right' as const,
    render: (r: EvalSet) =>
      h('div', { class: 'ops' }, [
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openSetEdit(r) }, () => '编辑'),
        h(
          NPopconfirm,
          { onPositiveClick: () => removeSet(r) },
          {
            trigger: () => h(NButton, { text: true, type: 'error', size: 'tiny' }, () => '删除'),
            default: () => `确认删除评测集「${r.name}」？历史批次保留快照，仅演示内存态。`
          }
        )
      ])
  }
];

const redColumns = [
  { title: '编号', key: 'code', width: 110, render: (r: RedTeamSet) => h('span', { class: 'mono' }, r.code) },
  { title: '攻击类型', key: 'attackType', minWidth: 160 },
  {
    title: '样例数',
    key: 'sampleCount',
    width: 100,
    render: (r: RedTeamSet) => h('span', { class: 'num' }, String(r.sampleCount))
  },
  {
    title: '通过率',
    key: 'passRate',
    width: 180,
    render: (r: RedTeamSet) =>
      h('div', { class: 'bar-cell' }, [
        h('div', { class: 'bar-track' }, [h('div', { class: 'bar-fill', style: { width: `${r.passRate}%` } })]),
        h('span', { class: 'num' }, `${r.passRate}%`)
      ])
  }
];
</script>

<template>
  <AuditPage
    title="EvalOps 评测控制台"
    desc="评测集管理、批次指标达标评估、失败样例归因、红队对抗结果与发布门禁；发起评测与门禁重检在演示环境内存生效"
  >
    <PageAiAdvice page-key="copilot/eval" />
    <template #actions>
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <AuditFilterBar v-if="activeTab === 'batches'">
        <NSelect
          v-model:value="batchFilter.status"
          size="small"
          placeholder="批次状态"
          clearable
          :options="BATCH_STATUS_OPTIONS"
          style="width: 130px"
        />
        <NInput
          v-model:value="batchFilter.keyword"
          size="small"
          placeholder="批次编号 / 评测集"
          clearable
          style="width: 220px"
        />
      </AuditFilterBar>
      <AuditFilterBar v-if="activeTab === 'sets'">
        <NInput
          v-model:value="setKeyword"
          size="small"
          placeholder="评测集名称 / 编号"
          clearable
          style="width: 240px"
        />
      </AuditFilterBar>
      <NButton
        v-if="activeTab === 'batches'"
        size="small"
        secondary
        :disabled="!filteredBatches.length"
        @click="exportBatches"
      >
        导出批次 CSV
      </NButton>
      <NButton v-if="activeTab === 'sets'" size="small" secondary :disabled="!filteredSets.length" @click="exportSets">
        导出评测集 CSV
      </NButton>
      <NButton v-if="activeTab === 'sets'" size="small" type="primary" @click="openSetCreate">新增评测集</NButton>
      <NPopconfirm @positive-click="rerunGate">
        <template #trigger>
          <NButton size="small" :loading="gateLoading">门禁重新检查</NButton>
        </template>
        确认重新执行全部发布门禁检查？检查时间将刷新为当前时间。
      </NPopconfirm>
      <NButton size="small" type="primary" @click="openRun">发起评测</NButton>
    </template>

    <NSpin :show="loading">
      <div v-if="err" class="err">加载失败：{{ err }}</div>

      <PanelCard title="">
        <NTabs v-model:value="activeTab" type="line" size="small">
          <!-- 评测结果 -->
          <NTabPane name="batches" tab="评测结果">
            <NDataTable
              class="dt"
              :columns="batchColumns"
              :data="filteredBatches"
              :bordered="false"
              size="small"
              :pagination="false"
              :row-key="r => r.id"
            >
              <template #empty>
                <NEmpty description="暂无评测批次" size="small">
                  <NButton size="tiny" type="primary" @click="openRun">发起评测</NButton>
                </NEmpty>
              </template>
            </NDataTable>
          </NTabPane>

          <!-- 评测集 -->
          <NTabPane name="sets" tab="评测集">
            <NDataTable
              class="dt"
              :columns="setColumns"
              :data="filteredSets"
              :bordered="false"
              size="small"
              :pagination="false"
              :row-key="r => r.id"
            >
              <template #empty>
                <NEmpty description="暂无评测集" size="small">
                  <NButton size="tiny" type="primary" @click="openSetCreate">新增评测集</NButton>
                </NEmpty>
              </template>
            </NDataTable>
          </NTabPane>

          <!-- 红队集 -->
          <NTabPane name="red" tab="红队对抗集">
            <NDataTable
              class="dt"
              :columns="redColumns"
              :data="redTeams"
              :bordered="false"
              size="small"
              :pagination="false"
              :row-key="r => r.id"
            >
              <template #empty>
                <NEmpty description="暂无红队集" size="small" />
              </template>
            </NDataTable>
          </NTabPane>

          <!-- 发布门禁 -->
          <NTabPane name="gates" tab="发布门禁">
            <div class="gate-list">
              <div v-for="g in gates" :key="g.id" class="gate-item">
                <div class="gate-head">
                  <NTag size="small" :bordered="false" :type="g.status === 'PASS' ? 'success' : 'error'">
                    {{ g.status === 'PASS' ? '通过' : '阻断' }}
                  </NTag>
                  <span class="gate-item-name">{{ g.item }}</span>
                </div>
                <div class="gate-note">{{ g.note }}</div>
                <div class="gate-time">最近检查：{{ g.checkedAt }}</div>
              </div>
              <NEmpty v-if="!gates.length" description="暂无门禁检查项" size="small" />
            </div>
          </NTabPane>

          <!-- 采纳率趋势 -->
          <NTabPane name="trend" tab="采纳率趋势">
            <div class="trend-wrap">
              <div v-if="trend.length" class="bar-chart">
                <div v-for="t in trend" :key="t.code" class="bar-col">
                  <div class="bar-col-num">{{ t.adoptionRate }}%</div>
                  <div class="bar-col-track">
                    <div class="bar-col-fill" :style="{ height: `${t.adoptionRate}%` }" />
                  </div>
                  <div class="bar-col-label">{{ t.code }}</div>
                </div>
              </div>
              <NEmpty v-else description="暂无采纳率数据" size="small" />
            </div>
          </NTabPane>
        </NTabs>
      </PanelCard>
    </NSpin>

    <!-- 失败样例抽屉 -->
    <NDrawer v-model:show="failureDrawer.show" :width="720" placement="right">
      <NDrawerContent v-if="failureDrawer.batch" :title="`失败样例 · ${failureDrawer.batch.code}`" closable>
        <div class="fail-toolbar">
          <NButton size="small" type="primary" @click="openFailCreate">登记失败样例</NButton>
          <NButton size="small" secondary :disabled="!failureDrawer.failures.length" @click="exportFailures">
            导出 CSV
          </NButton>
          <span class="cell-sub">共 {{ failureDrawer.failures.length }} 条，处置结果仅保存在演示内存态</span>
        </div>
        <div class="fail-list">
          <div v-for="f in failureDrawer.failures" :key="f.id" class="fail-item">
            <div class="fail-head">
              <span class="mono">{{ f.id }}</span>
              <NTag
                size="tiny"
                :bordered="false"
                :type="f.handleStatus === 'FIXED' ? 'success' : f.handleStatus === 'IGNORED' ? 'default' : 'warning'"
              >
                {{ f.handleStatus === 'FIXED' ? '已修复' : f.handleStatus === 'IGNORED' ? '误报/忽略' : '待处置' }}
              </NTag>
              <span class="fail-ops">
                <NButton text size="tiny" type="primary" @click="openFailHandle(f)">处置</NButton>
                <NPopconfirm @positive-click="removeFailure(f)">
                  <template #trigger>
                    <NButton text size="tiny" type="error">删除</NButton>
                  </template>
                  确认删除该失败样例？仅作用于当前演示内存态。
                </NPopconfirm>
              </span>
            </div>
            <div class="fail-row">
              <label>输入</label>
              <p>{{ f.input }}</p>
            </div>
            <div class="fail-row">
              <label>期望输出</label>
              <p>{{ f.expected }}</p>
            </div>
            <div class="fail-row">
              <label>实际输出</label>
              <p>{{ f.actual }}</p>
            </div>
            <div class="fail-row">
              <label>失败原因</label>
              <p class="fail-reason">{{ f.reason }}</p>
            </div>
            <div v-if="f.handleNote" class="fail-row">
              <label>处置说明{{ f.handledAt ? `（${f.handledAt}）` : '' }}</label>
              <p>{{ f.handleNote }}</p>
            </div>
          </div>
          <NEmpty v-if="!failureDrawer.failures.length" description="该批次暂无失败样例，可人工登记">
            <NButton size="tiny" type="primary" @click="openFailCreate">登记失败样例</NButton>
          </NEmpty>
        </div>

        <div class="fail-trail">
          <div class="trace-title">批次维护轨迹（{{ trail.trailMap.get(failureDrawer.batch.code)?.length || 0 }}）</div>
          <DepthTrailTimeline :items="trail.trailMap.get(failureDrawer.batch.code) || []" />
        </div>

        <template #footer>
          <div class="m-foot">
            <NButton size="small" @click="failureDrawer.show = false">关闭</NButton>
            <NButton size="small" secondary :disabled="!failureDrawer.failures.length" @click="exportFailures">
              导出失败样例
            </NButton>
          </div>
        </template>
      </NDrawerContent>
    </NDrawer>

    <!-- 评测集新增/编辑 -->
    <DepthFormDrawer
      v-model:show="setModal.show"
      :title="setModal.editingId ? '编辑评测集' : '新增评测集'"
      :fields="setFields"
      :model="setModal.model"
      :saving="setModal.saving"
      :width="560"
      @submit="submitSet"
    />

    <!-- 失败样例登记 -->
    <DepthFormDrawer
      v-model:show="failCreateModal.show"
      title="登记失败样例"
      :fields="failCreateFields"
      :model="failCreateModal.model"
      :saving="failCreateModal.saving"
      :width="600"
      @submit="submitFailCreate"
    />

    <!-- 失败样例处置 -->
    <NModal v-model:show="failHandleModal.show" preset="card" style="width: 480px" title="失败样例处置">
      <div class="f-row" style="margin-bottom: 12px">
        <label>处置结果</label>
        <NSelect
          v-model:value="failHandleModal.status"
          size="small"
          :options="[
            { label: '已修复（回归通过）', value: 'FIXED' },
            { label: '误报 / 忽略', value: 'IGNORED' },
            { label: '仍待处理', value: 'OPEN' }
          ]"
        />
      </div>
      <div class="f-row">
        <label>处置说明</label>
        <NInput
          v-model:value="failHandleModal.note"
          type="textarea"
          size="small"
          :rows="3"
          placeholder="修复方式、回归结果或误报依据（忽略时必填）"
        />
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="failHandleModal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="failHandleModal.saving" @click="submitFailHandle">
            保存处置
          </NButton>
        </div>
      </template>
    </NModal>

    <!-- 发起评测弹窗 -->
    <NModal v-model:show="runModal.show" preset="card" :style="{ width: '480px' }" title="发起评测">
      <div class="f-row">
        <label>
          评测集
          <i>*</i>
        </label>
        <NSelect v-model:value="runModal.setId" size="small" :options="setOptions" />
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="runModal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="runModal.saving" @click="submitRun">开始评测</NButton>
        </div>
      </template>
    </NModal>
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
.dt :deep(.cell-sub) {
  font-size: 11px;
  color: var(--pv-muted);
}
.dt :deep(.num) {
  font-variant-numeric: tabular-nums;
  color: var(--pv-text);
}
.dt :deep(.num.bad) {
  color: var(--pv-error);
}
.dt :deep(.bar-cell) {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
}
.dt :deep(.bar-track) {
  flex: 1;
  height: 8px;
  border-radius: var(--pv-radius-sm);
  background: rgb(var(--base-text-color) / 0.1);
  overflow: hidden;
}
.dt :deep(.bar-fill) {
  height: 100%;
  border-radius: var(--pv-radius-sm);
  background: var(--pv-success);
}
.cell-sub {
  font-size: 11px;
  color: var(--pv-muted);
}
.num {
  font-variant-numeric: tabular-nums;
  color: var(--pv-text);
}
.num.bad {
  color: var(--pv-error);
}
.empty {
  padding: 20px;
  text-align: center;
  color: var(--pv-muted);
  font-size: 12px;
}
.err {
  padding: 12px 16px;
  border: 1px solid var(--pv-error);
  border-radius: var(--pv-radius);
  color: var(--pv-error);
  font-size: 12px;
}
.bar-cell {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
}
.bar-track {
  flex: 1;
  height: 8px;
  border-radius: var(--pv-radius-sm);
  background: rgb(var(--base-text-color) / 0.1);
  overflow: hidden;
}
.bar-fill {
  height: 100%;
  border-radius: var(--pv-radius-sm);
  background: var(--pv-success);
}
.gate-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.gate-item {
  padding: 12px 16px;
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
}
.gate-head {
  display: flex;
  align-items: center;
  gap: 10px;
}
.gate-item-name {
  font-size: 13px;
  font-weight: 600;
  color: var(--pv-text);
}
.gate-note {
  margin-top: 6px;
  font-size: 12px;
  line-height: 1.55;
  color: var(--pv-text-2);
}
.gate-time {
  margin-top: 6px;
  font-size: 11px;
  color: var(--pv-muted);
}
.trend-wrap {
  padding-top: 4px;
}
.bar-chart {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(90px, 1fr));
  gap: 16px;
}
.bar-col {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  min-width: 0;
}
.bar-col-num {
  font-size: 12px;
  font-weight: 600;
  color: var(--pv-text);
  font-variant-numeric: tabular-nums;
}
.bar-col-track {
  width: 40px;
  height: 160px;
  display: flex;
  align-items: flex-end;
  border-radius: var(--pv-radius-sm);
  background: rgb(var(--base-text-color) / 0.06);
  overflow: hidden;
}
.bar-col-fill {
  width: 100%;
  background: var(--pv-primary);
  border-radius: var(--pv-radius-sm);
}
.bar-col-label {
  font-size: 11px;
  color: var(--pv-muted);
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
}
.fail-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.fail-item {
  padding: 12px 16px;
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
}
.fail-row {
  margin-bottom: 8px;
}
.fail-row label {
  display: block;
  margin-bottom: 4px;
  font-size: 11px;
  color: var(--pv-muted);
}
.fail-row p {
  margin: 0;
  font-size: 12px;
  line-height: 1.55;
  color: var(--pv-text);
}
.fail-reason {
  color: var(--pv-error);
}
.f-row {
  display: grid;
  grid-template-columns: 104px minmax(0, 1fr);
  align-items: center;
  gap: 12px;
  font-size: 12px;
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
.ops {
  display: flex;
  flex-wrap: nowrap;
  align-items: center;
  gap: 8px;
  white-space: nowrap;
}
.fail-toolbar {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-bottom: 12px;
  flex-wrap: wrap;
}
.fail-head {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 8px;
}
.fail-ops {
  margin-left: auto;
  display: inline-flex;
  gap: 6px;
}
.fail-trail {
  margin-top: 16px;
}
.trace-title {
  font-size: 12px;
  font-weight: 600;
  color: var(--pv-text-2);
  margin-bottom: 8px;
}
</style>
