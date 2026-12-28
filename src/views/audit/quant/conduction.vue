<script setup lang="ts">
// 20261225-chenweihua：FE-W29-02 风险传导链。
// 传导链选择 + SVG 节点连线图（节点带权重 / 弹性 / 当前值）；节点参数编辑弹窗；
// 传导计算面板（输入初始冲击 % → 沿链路逐级衰减计算 → 结果表：各节点影响值 / P50 / P90 / 预测值）。
// 数据出口：quantCoreApi（/audit/v1/quant/**）。
import { computed, defineOptions, h, onMounted, reactive, ref } from 'vue';
import { NButton, NDataTable, NEmpty, NInput, NInputNumber, NModal, NPopconfirm, NSelect, NSpin } from 'naive-ui';
import PageAiAdvice from '../components/PageAiAdvice.vue';
import AuditPage from '../components/AuditPage.vue';
import PanelCard from '../components/PanelCard.vue';
import { quantCoreApi } from '../api/quant-core-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import { c08Now } from '../demo/ext/depth-C08';
import type { ChainNode, ConductionChain, ConductionResultRow } from '../demo/ext/quant-core';

// 类型适配：NInput 的 value/type 声明未覆盖 number 场景（运行时原生透传）；
// 以下仅做模板类型收口，显示与赋值行为和原 v-model + type="number" 完全一致。
const numberInputType = 'number' as string as 'text';
const inputText = (v: unknown): string => (v === null || v === undefined ? '' : String(v));
const setInputValue = (target: object, key: string, value: string): void => {
  (target as Record<string, unknown>)[key] = value;
};

defineOptions({ name: 'QuantConduction' });

const loading = ref(false);
const err = ref('');
const chains = ref<ConductionChain[]>([]);
const activeId = ref('');
const result = ref<ConductionResultRow[]>([]);
const shock = ref(5);
const computing = ref(false);

const active = computed(() => chains.value.find(c => c.id === activeId.value) || chains.value[0]);

const nodePos = (idx: number): { x: number; y: number } => ({ x: 90 + idx * 180, y: 120 });

/** 节点较多时画布宽度自适应，避免横向溢出 */
const graphWidth = computed(() => Math.max(720, (active.value?.nodes.length || 1) * 180 + 60));

function csvCell(v: string | number): string {
  const s = String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

/** 导出本次传导计算结果 CSV */
function exportResult(): void {
  if (!result.value.length) {
    toastError('请先运行传导计算');
    return;
  }
  const lines = [
    ['传导链', active.value?.name || ''].map(csvCell).join(','),
    ['初始冲击(%)', shock.value].map(csvCell).join(','),
    [],
    ['节点', '影响值(%)', '当前值', '预测值', 'P50', 'P90'].map(csvCell).join(','),
    ...result.value.map(r =>
      [r.name, r.impactPct, r.currentValue, r.predictedValue, r.p50, r.p90].map(csvCell).join(',')
    )
  ];
  const blob = new Blob([`${String.fromCharCode(0xfeff)}${lines.join('\n')}`], {
    type: 'text/csv;charset=utf-8'
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `风险传导测算-${active.value?.name || 'chain'}-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
  toastOk(`已导出 ${result.value.length} 个节点的传导结果`);
}

const nodeOptions = computed(() =>
  active.value ? active.value.nodes.map(n => ({ label: `${n.name}（权重 ${n.weight}）`, value: n.id })) : []
);

const editModal = reactive({ show: false, nodeId: '', weight: 0, elasticity: 0, currentValue: 0, saving: false });

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    chains.value = await quantCoreApi.conduction.list();
    if (!activeId.value && chains.value.length) activeId.value = chains.value[0].id;
    result.value = [];
  } catch (e) {
    err.value = errText(e);
    chains.value = [];
  } finally {
    loading.value = false;
  }
}

onMounted(load);

async function switchChain(id: string): Promise<void> {
  activeId.value = id;
  result.value = [];
}

async function compute(): Promise<void> {
  if (!active.value) return;
  const s = Number(shock.value);
  if (!Number.isFinite(s)) {
    toastError('初始冲击幅度须为数字');
    return;
  }
  computing.value = true;
  try {
    result.value = await quantCoreApi.conduction.compute(active.value.id, s);
    toastOk('传导计算完成');
  } catch (e) {
    toastError(e);
  } finally {
    computing.value = false;
  }
}

function openEdit(nodeId: string): void {
  const node = active.value?.nodes.find(n => n.id === nodeId);
  if (!node) return;
  editModal.nodeId = nodeId;
  editModal.weight = node.weight;
  editModal.elasticity = node.elasticity;
  editModal.currentValue = node.currentValue;
  editModal.show = true;
}

async function submitEdit(): Promise<void> {
  if (!active.value) return;
  const w = Number(editModal.weight);
  const e = Number(editModal.elasticity);
  const v = Number(editModal.currentValue);
  if (!Number.isFinite(w) || w < 0 || w > 1) {
    toastError('节点权重须在 0–1 之间');
    return;
  }
  if (!Number.isFinite(e) || e < 0 || e > 2) {
    toastError('节点弹性须在 0–2 之间');
    return;
  }
  if (!Number.isFinite(v)) {
    toastError('当前值须为数字');
    return;
  }
  editModal.saving = true;
  try {
    await quantCoreApi.conduction.updateNode(active.value.id, editModal.nodeId, {
      weight: w,
      elasticity: e,
      currentValue: v
    });
    toastOk('节点参数已保存');
    editModal.show = false;
    await load();
  } catch (ex) {
    toastError(ex);
  } finally {
    editModal.saving = false;
  }
}

// ---------------- 传导链 / 节点维护（前端演示内存态，刷新复位） ----------------

const chainModal = reactive({
  show: false,
  form: { name: '', source: '', target: '', description: '' }
});

function openChainCreate(): void {
  chainModal.form = { name: '', source: '', target: '', description: '' };
  chainModal.show = true;
}

function submitChain(): void {
  const f = chainModal.form;
  if (!f.name.trim() || !f.source.trim() || !f.target.trim()) {
    toastError('请填写链路名称、起点风险因子与终点影响对象');
    return;
  }
  const id = `CH-NEW-${Date.now()}`;
  const chain: ConductionChain = {
    id,
    code: `CH-NEW-${String(chains.value.length + 1).padStart(2, '0')}`,
    name: f.name.trim(),
    source: f.source.trim(),
    target: f.target.trim(),
    description: f.description.trim() || '本会话新建传导链（演示内存态）',
    nodes: [],
    edges: [],
    updatedAt: c08Now()
  };
  chains.value.push(chain);
  activeId.value = id;
  result.value = [];
  chainModal.show = false;
  toastOk('传导链已新增，可继续维护节点（演示内存态）');
}

function removeChain(c: ConductionChain): void {
  chains.value = chains.value.filter(x => x.id !== c.id);
  if (activeId.value === c.id) activeId.value = chains.value[0]?.id || '';
  result.value = [];
  toastOk(`传导链「${c.name}」已删除（演示内存态，刷新复位）`);
}

const nodeModal = reactive({
  show: false,
  form: { name: '', weight: 0.5, elasticity: 1, currentValue: 0 }
});

function openNodeCreate(): void {
  if (!active.value) {
    toastError('请先选择或新增传导链');
    return;
  }
  nodeModal.form = { name: '', weight: 0.5, elasticity: 1, currentValue: 0 };
  nodeModal.show = true;
}

function rebuildEdges(chain: ConductionChain): void {
  chain.edges = chain.nodes.slice(0, -1).map((n, i) => ({
    from: n.id,
    to: chain.nodes[i + 1].id,
    weight: chain.edges[i]?.weight ?? 1
  }));
}

function submitNode(): void {
  const chain = active.value;
  if (!chain) return;
  const f = nodeModal.form;
  if (!f.name.trim()) {
    toastError('请填写节点名称');
    return;
  }
  if (!Number.isFinite(f.weight) || f.weight < 0 || f.weight > 1) {
    toastError('节点权重须在 0–1 之间');
    return;
  }
  if (!Number.isFinite(f.elasticity) || f.elasticity < 0 || f.elasticity > 2) {
    toastError('节点弹性须在 0–2 之间');
    return;
  }
  if (!Number.isFinite(f.currentValue)) {
    toastError('当前值须为数字');
    return;
  }
  const node: ChainNode = {
    id: `N-NEW-${Date.now()}`,
    name: f.name.trim(),
    weight: f.weight,
    elasticity: f.elasticity,
    currentValue: f.currentValue,
    level: chain.nodes.length
  };
  chain.nodes.push(node);
  rebuildEdges(chain);
  nodeModal.show = false;
  toastOk('节点已新增（演示内存态）');
}

function removeNode(node: ChainNode): void {
  const chain = active.value;
  if (!chain) return;
  chain.nodes = chain.nodes.filter(n => n.id !== node.id);
  rebuildEdges(chain);
  editModal.show = false;
  toastOk(`节点「${node.name}」已删除（演示内存态）`);
}

function removeEditingNode(): void {
  const node = active.value?.nodes.find(n => n.id === editModal.nodeId);
  if (node) removeNode(node);
}

const resultColumns = [
  { title: '节点', key: 'name' },
  {
    title: '影响值（%）',
    key: 'impactPct',
    width: 120,
    render: (r: ConductionResultRow) =>
      h('span', { class: ['num', r.impactPct < 0 ? 'neg' : 'pos'] }, `${r.impactPct.toFixed(2)}%`)
  },
  {
    title: '当前值',
    key: 'currentValue',
    width: 120,
    render: (r: ConductionResultRow) => h('span', { class: 'num' }, r.currentValue.toFixed(2))
  },
  {
    title: '预测值',
    key: 'predictedValue',
    width: 120,
    render: (r: ConductionResultRow) => h('span', { class: 'num' }, r.predictedValue.toFixed(2))
  },
  {
    title: 'P50',
    key: 'p50',
    width: 120,
    render: (r: ConductionResultRow) => h('span', { class: 'num' }, r.p50.toFixed(2))
  },
  {
    title: 'P90',
    key: 'p90',
    width: 120,
    render: (r: ConductionResultRow) => h('span', { class: 'num' }, r.p90.toFixed(2))
  }
];
</script>

<template>
  <AuditPage title="风险传导链" desc="风险因子沿链路逐级传导 · 节点权重与弹性参数 · 冲击情景下的影响测算与分位数区间">
    <PageAiAdvice page-key="quant/conduction" />
    <template #actions>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
      <NButton size="small" type="primary" @click="openChainCreate">新增传导链</NButton>
    </template>

    <div v-if="err" class="err">加载失败：{{ err }}</div>

    <NSpin :show="loading">
      <PanelCard title="传导链选择" :extra="active ? `${active.source} → ${active.target}` : ''">
        <div class="chain-list">
          <div
            v-for="c in chains"
            :key="c.id"
            class="chain-item"
            :class="{ active: c.id === activeId }"
            @click="switchChain(c.id)"
          >
            <span class="chain-name">{{ c.name }}</span>
            <span class="chain-desc">{{ c.description }}</span>
            <NPopconfirm @positive-click.stop="removeChain(c)">
              <template #trigger>
                <NButton text type="error" size="tiny" class="chain-del" @click.stop>删除</NButton>
              </template>
              确认删除传导链「{{ c.name }}」及其节点？演示内存态，刷新复位。
            </NPopconfirm>
          </div>
          <NEmpty v-if="!chains.length" description="暂无传导链，可新增" size="small">
            <NButton size="small" type="primary" @click="openChainCreate">新增传导链</NButton>
          </NEmpty>
        </div>
      </PanelCard>

      <PanelCard title="传导结构图" :extra="active ? `更新于 ${active.updatedAt}` : ''">
        <div v-if="active" class="graph-wrap">
          <svg :viewBox="`0 0 ${graphWidth} 240`" class="graph" role="img">
            <g v-for="(n, i) in active.nodes" :key="`edge-${n.id}`">
              <template v-if="i < active.nodes.length - 1">
                <line
                  :x1="nodePos(i).x + 60"
                  :y1="nodePos(i).y"
                  :x2="nodePos(i + 1).x - 60"
                  :y2="nodePos(i + 1).y"
                  class="edge-line"
                />
                <polygon
                  :points="`${nodePos(i + 1).x - 60},${nodePos(i + 1).y} ${nodePos(i + 1).x - 70},${nodePos(i + 1).y - 5} ${nodePos(i + 1).x - 70},${nodePos(i + 1).y + 5}`"
                  class="edge-arrow"
                />
                <text :x="(nodePos(i).x + nodePos(i + 1).x) / 2" :y="nodePos(i).y - 12" class="edge-w">
                  权重 {{ active.edges[i]?.weight ?? n.weight }}
                </text>
              </template>
            </g>
            <g v-for="(n, i) in active.nodes" :key="n.id" class="node" @click="openEdit(n.id)">
              <rect :x="nodePos(i).x - 60" :y="nodePos(i).y - 34" width="120" height="68" rx="6" class="node-box" />
              <text :x="nodePos(i).x" :y="nodePos(i).y - 10" class="node-name">{{ n.name }}</text>
              <text :x="nodePos(i).x" :y="nodePos(i).y + 10" class="node-meta">弹性 {{ n.elasticity }}</text>
              <text :x="nodePos(i).x" :y="nodePos(i).y + 28" class="node-meta">现值 {{ n.currentValue }}</text>
            </g>
          </svg>
          <div class="graph-hint">
            <span>点击节点可编辑权重 / 弹性 / 当前值</span>
            <NButton size="tiny" type="primary" ghost @click="openNodeCreate">新增节点</NButton>
          </div>
        </div>
        <NEmpty v-else description="请先选择或新增传导链" size="small">
          <NButton size="small" type="primary" @click="openChainCreate">新增传导链</NButton>
        </NEmpty>
      </PanelCard>

      <PanelCard title="传导计算" extra="影响沿链路按边权重与节点弹性逐级衰减，区间为弹性调整后的分位数估计">
        <div class="calc-bar">
          <NSelect
            v-model:value="activeId"
            size="small"
            placeholder="选择传导链"
            class="chain-select"
            :options="chains.map(c => ({ label: c.name, value: c.id }))"
            @update:value="switchChain"
          />
          <div class="calc-input">
            <label>初始冲击（%）</label>
            <NInput
              :value="inputText(shock)"
              size="small"
              :type="numberInputType"
              class="shock-input"
              @update:value="(v: string) => (shock = v as unknown as number)"
            />
          </div>
          <NButton size="small" type="primary" :loading="computing" @click="compute">运行传导计算</NButton>
          <NButton size="small" ghost type="primary" :disabled="!result.length" @click="exportResult">
            导出结果 CSV
          </NButton>
        </div>

        <NDataTable
          class="dt"
          :columns="resultColumns"
          :data="result"
          :bordered="false"
          size="small"
          :pagination="false"
          :row-key="(r: ConductionResultRow) => r.nodeId"
        >
          <template #empty>
            <NEmpty description="输入初始冲击幅度后运行计算，结果在此展示" size="small" />
          </template>
        </NDataTable>
      </PanelCard>
    </NSpin>

    <!-- 节点参数编辑弹窗 -->
    <NModal v-model:show="editModal.show" preset="card" class="node-modal" title="节点参数编辑">
      <div class="form-grid">
        <div class="f-row">
          <label>链路节点</label>
          <NSelect v-model:value="editModal.nodeId" size="small" :options="nodeOptions" disabled />
        </div>
        <div class="f-row">
          <label>权重（0–1）</label>
          <NInput
            :value="inputText(editModal.weight)"
            size="small"
            :type="numberInputType"
            @update:value="(v: string) => setInputValue(editModal, 'weight', v)"
          />
        </div>
        <div class="f-row">
          <label>弹性（0–2）</label>
          <NInput
            :value="inputText(editModal.elasticity)"
            size="small"
            :type="numberInputType"
            @update:value="(v: string) => setInputValue(editModal, 'elasticity', v)"
          />
        </div>
        <div class="f-row">
          <label>当前值</label>
          <NInput
            :value="inputText(editModal.currentValue)"
            size="small"
            :type="numberInputType"
            @update:value="(v: string) => setInputValue(editModal, 'currentValue', v)"
          />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NPopconfirm v-if="active" @positive-click="removeEditingNode()">
            <template #trigger>
              <NButton size="small" type="error" ghost>删除节点</NButton>
            </template>
            确认删除该节点？链路将自动重连。
          </NPopconfirm>
          <NButton size="small" @click="editModal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="editModal.saving" @click="submitEdit">保存</NButton>
        </div>
      </template>
    </NModal>

    <!-- 新增传导链 -->
    <NModal v-model:show="chainModal.show" preset="card" class="c08-modal" title="新增风险传导链">
      <div class="form-grid">
        <div class="f-row span2">
          <label>
            链路名称
            <i>*</i>
          </label>
          <NInput v-model:value="chainModal.form.name" size="small" placeholder="如：房地产融资风险传导链" />
        </div>
        <div class="f-row">
          <label>
            起点风险因子
            <i>*</i>
          </label>
          <NInput v-model:value="chainModal.form.source" size="small" placeholder="如：利率上行" />
        </div>
        <div class="f-row">
          <label>
            终点影响对象
            <i>*</i>
          </label>
          <NInput v-model:value="chainModal.form.target" size="small" placeholder="如：房企信用敞口" />
        </div>
        <div class="f-row span2">
          <label>链路说明</label>
          <NInput v-model:value="chainModal.form.description" type="textarea" size="small" :rows="2" />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="chainModal.show = false">取消</NButton>
          <NButton size="small" type="primary" @click="submitChain">创建并维护节点</NButton>
        </div>
      </template>
    </NModal>

    <!-- 新增节点 -->
    <NModal v-model:show="nodeModal.show" preset="card" class="c08-modal" title="新增传导节点">
      <div class="form-grid">
        <div class="f-row span2">
          <label>
            节点名称
            <i>*</i>
          </label>
          <NInput v-model:value="nodeModal.form.name" size="small" placeholder="如：城投平台现金流" />
        </div>
        <div class="f-row">
          <label>权重（0–1）</label>
          <NInputNumber
            v-model:value="nodeModal.form.weight"
            size="small"
            :min="0"
            :max="1"
            :step="0.1"
            :show-button="false"
            class="full-width"
          />
        </div>
        <div class="f-row">
          <label>弹性（0–2）</label>
          <NInputNumber
            v-model:value="nodeModal.form.elasticity"
            size="small"
            :min="0"
            :max="2"
            :step="0.1"
            :show-button="false"
            class="full-width"
          />
        </div>
        <div class="f-row span2">
          <label>当前值</label>
          <NInputNumber
            v-model:value="nodeModal.form.currentValue"
            size="small"
            :show-button="false"
            class="full-width"
          />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="nodeModal.show = false">取消</NButton>
          <NButton size="small" type="primary" @click="submitNode">保存节点</NButton>
        </div>
      </template>
    </NModal>
  </AuditPage>
</template>

<style scoped>
.chain-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.chain-item {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 12px 16px;
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  background: transparent;
  text-align: left;
  cursor: pointer;
  transition: border-color 0.15s ease;
}
.chain-item:hover {
  border-color: var(--pv-primary);
}
.chain-item.active {
  border-color: rgb(var(--primary-color) / 0.6);
  background: var(--pv-primary-soft);
}
.chain-name {
  font-size: 13px;
  font-weight: 600;
  color: var(--pv-text);
}
.chain-desc {
  font-size: 12px;
  line-height: 1.6;
  color: var(--pv-muted);
}
.graph-wrap {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
}
.node-modal {
  width: 480px;
  max-width: calc(100vw - 32px);
}
.graph {
  width: 100%;
  max-width: 760px;
  height: auto;
}
.edge-line {
  stroke: var(--pv-border);
  stroke-width: 1.5;
}
.edge-arrow {
  fill: var(--pv-border);
}
.edge-w {
  font-size: 11px;
  fill: var(--pv-muted);
  text-anchor: middle;
}
.node {
  cursor: pointer;
}
.node-box {
  fill: var(--pv-fill);
  stroke: var(--pv-border-soft);
  stroke-width: 1;
}
.node:hover .node-box {
  stroke: var(--pv-primary);
}
.node-name {
  font-size: 12px;
  font-weight: 600;
  fill: var(--pv-text);
  text-anchor: middle;
}
.node-meta {
  font-size: 11px;
  fill: var(--pv-muted);
  text-anchor: middle;
}
.graph-hint {
  font-size: 12px;
  color: var(--pv-muted);
}
.calc-bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
  margin-bottom: 12px;
}
.calc-input {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 12px;
  color: var(--pv-text-2);
}
.chain-select {
  width: 300px;
  max-width: 100%;
}
.shock-input {
  width: 120px;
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
  color: var(--pv-text);
  white-space: nowrap;
}
.dt :deep(.num.neg) {
  color: rgb(var(--error-color));
}
.dt :deep(.num.pos) {
  color: var(--pv-text);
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
.f-row label {
  color: var(--pv-text-2);
}
.m-foot {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
}
.err {
  padding: 12px 16px;
  border: 1px solid var(--pv-error);
  border-radius: var(--pv-radius);
  color: var(--pv-error);
  font-size: 12px;
}
</style>
