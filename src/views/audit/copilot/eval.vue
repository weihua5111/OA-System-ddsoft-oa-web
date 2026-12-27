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
  NModal,
  NPopconfirm,
  NSelect,
  NSpin,
  NTabPane,
  NTabs,
  NTag
} from 'naive-ui';
import AuditPage from '../components/AuditPage.vue';
import PanelCard from '../components/PanelCard.vue';
import { copilotApi } from '../api/copilot-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import type { EvalBatch, EvalSet, FailureCase, GateCheck, RedTeamSet } from '../demo/ext/copilot-ext';
import AuditFilterBar from '../components/AuditFilterBar.vue';

defineOptions({ name: 'AuditCopilotEval' });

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
    width: 130,
    render: (r: EvalBatch) =>
      h(
        NButton,
        { text: true, type: 'primary', size: 'tiny', disabled: !r.failures.length, onClick: () => openFailures(r) },
        () => `失败样例（${r.failures.length}）`
      )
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
                <NEmpty description="暂无评测批次" size="small" />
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
                <NEmpty description="暂无评测集" size="small" />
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
    <NDrawer v-model:show="failureDrawer.show" :width="680" placement="right">
      <NDrawerContent v-if="failureDrawer.batch" :title="`失败样例 · ${failureDrawer.batch.code}`" closable>
        <div class="fail-list">
          <div v-for="f in failureDrawer.failures" :key="f.id" class="fail-item">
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
          </div>
          <NEmpty v-if="!failureDrawer.failures.length" description="该批次暂无失败样例" size="small" />
        </div>
      </NDrawerContent>
    </NDrawer>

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
</style>
