<script setup lang="ts">
// 20261225-chenweihua：FE-W07-11 廉洁关系图谱。
// 纯 SVG 绘制员工—供应商—账户多跳关系图，支持 2/3 跳切换、关键词定位、右侧实体详情抽屉；
// 不引入第三方图表库。数据出口：fraudIntegrityApi.graph。
import { computed, defineOptions, onMounted, reactive, ref } from 'vue';
import { NButton, NDrawer, NDrawerContent, NEmpty, NInput, NModal, NPopconfirm, NSelect, NSpin, NTag } from 'naive-ui';
import AuditPage from '../components/AuditPage.vue';
import PageAiAdvice from '../components/PageAiAdvice.vue';
import PanelCard from '../components/PanelCard.vue';
import AuditFilterBar from '../components/AuditFilterBar.vue';
import { fraudIntegrityApi } from '../api/fraud-integrity-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import { downloadCsv, fileStamp } from '../demo/ext/depth-C07';
import type { GraphEdge, GraphNode, GraphNodeKind } from '../demo/ext/fraud-integrity';

defineOptions({ name: 'FraudGraph' });

const loading = ref(false);
const err = ref('');
const nodes = ref<GraphNode[]>([]);
const edges = ref<GraphEdge[]>([]);
const selected = ref<GraphNode | null>(null);
const detailShow = ref(false);
const keyword = ref('');
const hop = ref<2 | 3>(2);

const KIND_COLOR: Record<GraphNodeKind, string> = {
  EMPLOYEE: '#5b7bb5',
  SUPPLIER: '#d99a1c',
  ACCOUNT: '#6a5acd'
};
const KIND_LABEL: Record<GraphNodeKind, string> = {
  EMPLOYEE: '员工',
  SUPPLIER: '供应商',
  ACCOUNT: '账户'
};

const nodeMap = computed(() => new Map(nodes.value.map(n => [n.id, n])));

const adjacent = computed(() => {
  const m = new Map<string, GraphEdge[]>();
  edges.value.forEach(e => {
    const push = (id: string): void => {
      const list = m.get(id) || [];
      list.push(e);
      m.set(id, list);
    };
    push(e.from);
    push(e.to);
  });
  return m;
});

const visibleIds = computed(() => {
  const starts = nodes.value.filter(n => n.kind === 'EMPLOYEE').map(n => n.id);
  const seen = new Map<string, number>();
  starts.forEach(s => seen.set(s, 0));
  let frontier = starts;
  for (let d = 1; d <= hop.value; d += 1) {
    const next: string[] = [];
    frontier.forEach(id => {
      (adjacent.value.get(id) || []).forEach(e => {
        const other = e.from === id ? e.to : e.from;
        if (!seen.has(other)) {
          seen.set(other, d);
          next.push(other);
        }
      });
    });
    frontier = next;
  }
  return new Set(seen.keys());
});

const visibleEdges = computed(() =>
  edges.value.filter(e => visibleIds.value.has(e.from) && visibleIds.value.has(e.to))
);

function position(id: string): { x: number; y: number } {
  const n = nodeMap.value.get(id);
  if (!n) return { x: 0, y: 0 };
  const list = nodes.value.filter(x => x.kind === n.kind);
  const idx = Math.max(
    0,
    list.findIndex(x => x.id === id)
  );
  const colX: Record<GraphNodeKind, number> = { EMPLOYEE: 130, SUPPLIER: 390, ACCOUNT: 650 };
  const gapMap: Record<GraphNodeKind, number> = { EMPLOYEE: 100, SUPPLIER: 78, ACCOUNT: 90 };
  const gap = gapMap[n.kind];
  return { x: colX[n.kind], y: 70 + idx * gap };
}

function relatedEdges(node: GraphNode): GraphEdge[] {
  return edges.value.filter(e => e.from === node.id || e.to === node.id);
}

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const res = await fraudIntegrityApi.graph.entities();
    nodes.value = res.nodes || [];
    edges.value = res.edges || [];
  } catch (e) {
    err.value = errText(e);
    nodes.value = [];
    edges.value = [];
  } finally {
    loading.value = false;
  }
}

onMounted(load);

async function openNode(n: GraphNode): Promise<void> {
  selected.value = n;
  detailShow.value = true;
}

async function locate(): Promise<void> {
  if (!keyword.value.trim()) {
    toastError('请输入定位关键词');
    return;
  }
  try {
    const id = await fraudIntegrityApi.graph.locate(keyword.value.trim());
    if (!id) {
      toastError('未定位到相关实体');
      return;
    }
    const n = nodeMap.value.get(id);
    if (n) await openNode(n);
  } catch (e) {
    toastError(e);
  }
}

// ---------------- C07：实体 / 关系维护与导出 ----------------

const kindOptions = (Object.keys(KIND_LABEL) as GraphNodeKind[]).map(k => ({ label: KIND_LABEL[k], value: k }));
const nodeOptions = computed(() =>
  nodes.value.map(n => ({ label: `${n.label}（${KIND_LABEL[n.kind]}）`, value: n.id }))
);

const nodeModal = reactive({
  show: false,
  saving: false,
  editingId: null as string | null,
  form: { label: '', kind: 'EMPLOYEE' as GraphNodeKind, note: '' }
});

function openNodeCreate(): void {
  nodeModal.editingId = null;
  nodeModal.form = { label: '', kind: 'EMPLOYEE', note: '' };
  nodeModal.show = true;
}

function openNodeEdit(n: GraphNode): void {
  nodeModal.editingId = n.id;
  nodeModal.form = { label: n.label, kind: n.kind, note: n.note };
  nodeModal.show = true;
}

async function submitNode(): Promise<void> {
  if (!nodeModal.form.label.trim()) {
    toastError('请填写实体名称');
    return;
  }
  nodeModal.saving = true;
  try {
    const cmd = { label: nodeModal.form.label, kind: nodeModal.form.kind, note: nodeModal.form.note };
    if (nodeModal.editingId) {
      await fraudIntegrityApi.graph.nodeUpdate(nodeModal.editingId, cmd);
      toastOk('实体已更新');
    } else {
      await fraudIntegrityApi.graph.nodeAdd(cmd);
      toastOk('实体已新增（演示内存态，刷新后复位）');
    }
    nodeModal.show = false;
    await load();
    if (selected.value && nodeModal.editingId === selected.value.id) {
      selected.value = nodeMap.value.get(selected.value.id) || selected.value;
    }
  } catch (e) {
    toastError(e);
  } finally {
    nodeModal.saving = false;
  }
}

async function removeNode(n: GraphNode): Promise<void> {
  try {
    await fraudIntegrityApi.graph.nodeRemove(n.id);
    toastOk('实体及其关联关系已删除（演示内存态）');
    if (selected.value?.id === n.id) detailShow.value = false;
    await load();
  } catch (e) {
    toastError(e);
  }
}

const edgeModal = reactive({
  show: false,
  saving: false,
  form: { from: null as string | null, to: null as string | null, label: '' }
});

function openEdgeCreate(presetFrom?: string): void {
  edgeModal.form = { from: presetFrom || null, to: null, label: '' };
  edgeModal.show = true;
}

async function submitEdge(): Promise<void> {
  if (!edgeModal.form.from || !edgeModal.form.to) {
    toastError('请选择关系两端实体');
    return;
  }
  if (edgeModal.form.from === edgeModal.form.to) {
    toastError('关系两端不能是同一实体');
    return;
  }
  if (!edgeModal.form.label.trim()) {
    toastError('请填写关系名称（如：持股 / 任职 / 资金往来）');
    return;
  }
  edgeModal.saving = true;
  try {
    await fraudIntegrityApi.graph.edgeAdd({
      from: edgeModal.form.from,
      to: edgeModal.form.to,
      label: edgeModal.form.label.trim()
    });
    toastOk('关系已新增');
    edgeModal.show = false;
    await load();
    if (selected.value) selected.value = nodeMap.value.get(selected.value.id) || selected.value;
  } catch (e) {
    toastError(e);
  } finally {
    edgeModal.saving = false;
  }
}

async function removeEdge(edge: GraphEdge): Promise<void> {
  try {
    await fraudIntegrityApi.graph.edgeRemove(edge.from, edge.to, edge.label);
    toastOk('关系已解除');
    await load();
    if (selected.value) selected.value = nodeMap.value.get(selected.value.id) || selected.value;
  } catch (e) {
    toastError(e);
  }
}

function exportNodes(): void {
  if (!nodes.value.length) {
    toastError('暂无实体可导出');
    return;
  }
  downloadCsv(
    `廉洁关系图谱-实体_${fileStamp()}.csv`,
    ['实体ID', '名称', '类型', '备注'],
    nodes.value.map(n => [n.id, n.label, KIND_LABEL[n.kind], n.note])
  );
  toastOk(`已导出 ${nodes.value.length} 个实体（CSV）`);
}

function exportEdges(): void {
  if (!edges.value.length) {
    toastError('暂无关系可导出');
    return;
  }
  downloadCsv(
    `廉洁关系图谱-关系_${fileStamp()}.csv`,
    ['起点', '终点', '关系'],
    edges.value.map(e => [nodeMap.value.get(e.from)?.label || e.from, nodeMap.value.get(e.to)?.label || e.to, e.label])
  );
  toastOk(`已导出 ${edges.value.length} 条关系（CSV）`);
}
</script>

<template>
  <AuditPage
    title="廉洁关系图谱"
    desc="员工、供应商与关联账户之间的持股、任职与资金往来多跳关系，支持按跳转层级过滤与实体定位"
  >
    <PageAiAdvice page-key="fraud/graph" />
    <template #actions>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
      <NButton size="small" @click="exportNodes">导出实体 CSV</NButton>
      <NButton size="small" @click="exportEdges">导出关系 CSV</NButton>
      <NButton size="small" @click="openEdgeCreate()">新增关系</NButton>
      <NButton size="small" type="primary" @click="openNodeCreate">新增实体</NButton>
    </template>

    <PanelCard title="关系图谱" :extra="`当前 ${hop} 跳关系`">
      <div class="toolbar">
        <!-- 20261227-chenweihua：筛选条件收进可折叠筛选条，新增实体/关系按钮保留在右侧可见 -->
        <AuditFilterBar>
          <div class="search-line">
            <NInput
              v-model:value="keyword"
              size="small"
              placeholder="输入姓名 / 供应商 / 账户关键词"
              clearable
              style="width: 240px"
              @keyup.enter="locate"
            />
            <NButton size="small" type="primary" @click="locate">定位</NButton>
          </div>
          <NSelect
            v-model:value="hop"
            size="small"
            :options="[
              { label: '2 跳', value: 2 },
              { label: '3 跳', value: 3 }
            ]"
            style="width: 110px"
          />
        </AuditFilterBar>
        <div class="search-line">
          <NButton size="small" type="primary" ghost @click="openNodeCreate">新增实体</NButton>
          <NButton size="small" ghost @click="openEdgeCreate()">新增关系</NButton>
        </div>
      </div>

      <div v-if="err" class="err">加载失败：{{ err }}</div>

      <NSpin :show="loading">
        <div class="canvas">
          <NEmpty
            v-if="!loading && !nodes.length"
            description="图谱暂无实体，先新增员工 / 供应商 / 账户实体"
            class="canvas-empty"
          >
            <template #extra>
              <NButton size="small" type="primary" @click="openNodeCreate">新增实体</NButton>
            </template>
          </NEmpty>
          <svg v-else viewBox="0 0 760 460" role="img" aria-label="廉洁关系图谱">
            <line
              v-for="(e, i) in visibleEdges"
              :key="`e-${i}`"
              :x1="position(e.from).x"
              :y1="position(e.from).y"
              :x2="position(e.to).x"
              :y2="position(e.to).y"
              stroke="var(--pv-border-soft)"
              stroke-width="1.5"
            />
            <text
              v-for="(e, i) in visibleEdges"
              :key="`el-${i}`"
              :x="(position(e.from).x + position(e.to).x) / 2"
              :y="(position(e.from).y + position(e.to).y) / 2 - 6"
              text-anchor="middle"
              class="edge-label"
            >
              {{ e.label }}
            </text>
            <g v-for="n in nodes" v-show="visibleIds.has(n.id)" :key="n.id" class="node" @click="openNode(n)">
              <circle
                :cx="position(n.id).x"
                :cy="position(n.id).y"
                r="26"
                :fill="KIND_COLOR[n.kind]"
                :stroke="selected?.id === n.id ? 'var(--pv-primary)' : 'var(--pv-surface)'"
                :stroke-width="selected?.id === n.id ? 3 : 2"
              />
              <text :x="position(n.id).x" :y="position(n.id).y + 44" text-anchor="middle" class="node-label">
                {{ n.label }}
              </text>
            </g>
          </svg>
        </div>

        <div class="legend">
          <span v-for="(label, kind) in KIND_LABEL" :key="kind" class="legend-item">
            <span class="legend-dot" :style="{ background: KIND_COLOR[kind as GraphNodeKind] }"></span>
            {{ label }}
          </span>
        </div>
      </NSpin>
    </PanelCard>

    <!-- 实体详情抽屉 -->
    <NDrawer v-model:show="detailShow" :width="480" placement="right">
      <NDrawerContent v-if="selected" closable>
        <div class="d-head">
          <div class="d-name">{{ selected.label }}</div>
          <div class="d-meta">
            <NTag size="small" :bordered="false">{{ KIND_LABEL[selected.kind] }}</NTag>
            <span>{{ selected.note }}</span>
          </div>
        </div>

        <div class="d-block">
          <div class="block-head">
            <label>关联关系（{{ relatedEdges(selected).length }}）</label>
            <NButton size="tiny" type="primary" ghost @click="openEdgeCreate(selected.id)">新增关系</NButton>
          </div>
          <div class="rel-list">
            <div v-for="e in relatedEdges(selected)" :key="`${e.from}-${e.to}-${e.label}`" class="rel-row">
              <span class="rel-label">{{ e.label }}</span>
              <span class="rel-other">
                {{ nodeMap.get(e.from === selected.id ? e.to : e.from)?.label || '—' }}
              </span>
              <NPopconfirm @positive-click="removeEdge(e)">
                <template #trigger>
                  <NButton size="tiny" text type="error">解除</NButton>
                </template>
                确认解除该关系？
              </NPopconfirm>
            </div>
            <NEmpty v-if="!relatedEdges(selected).length" description="暂无关联关系，可点击右上角新增" size="small" />
          </div>
        </div>

        <template #footer>
          <div class="d-foot">
            <NButton size="small" @click="detailShow = false">关闭</NButton>
            <NButton size="small" type="primary" ghost @click="openNodeEdit(selected)">编辑实体</NButton>
            <NPopconfirm @positive-click="removeNode(selected)">
              <template #trigger>
                <NButton size="small" type="error" ghost>删除实体</NButton>
              </template>
              删除实体将同时解除其全部关联关系，确认继续？
            </NPopconfirm>
          </div>
        </template>
      </NDrawerContent>
    </NDrawer>

    <!-- 新增 / 编辑实体 -->
    <NModal
      v-model:show="nodeModal.show"
      preset="card"
      :title="nodeModal.editingId ? '编辑图谱实体' : '新增图谱实体'"
      style="width: 520px"
    >
      <div class="form-grid">
        <div class="f-row span2">
          <label>
            <i>*</i>
            实体名称
          </label>
          <NInput
            v-model:value="nodeModal.form.label"
            size="small"
            maxlength="40"
            placeholder="姓名 / 企业名称 / 账户标识"
          />
        </div>
        <div class="f-row">
          <label>实体类型</label>
          <NSelect v-model:value="nodeModal.form.kind" size="small" :options="kindOptions" />
        </div>
        <div class="f-row span2">
          <label>备注</label>
          <NInput v-model:value="nodeModal.form.note" type="textarea" size="small" :rows="3" maxlength="200" />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="nodeModal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="nodeModal.saving" @click="submitNode">保存</NButton>
        </div>
      </template>
    </NModal>

    <!-- 新增关系 -->
    <NModal v-model:show="edgeModal.show" preset="card" title="新增关联关系" style="width: 520px">
      <div class="form-grid">
        <div class="f-row">
          <label>
            <i>*</i>
            起点实体
          </label>
          <NSelect v-model:value="edgeModal.form.from" size="small" :options="nodeOptions" filterable />
        </div>
        <div class="f-row">
          <label>
            <i>*</i>
            终点实体
          </label>
          <NSelect v-model:value="edgeModal.form.to" size="small" :options="nodeOptions" filterable />
        </div>
        <div class="f-row span2">
          <label>
            <i>*</i>
            关系名称
          </label>
          <NInput
            v-model:value="edgeModal.form.label"
            size="small"
            maxlength="20"
            placeholder="如：持股 / 任职 / 资金往来 / 亲属"
          />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="edgeModal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="edgeModal.saving" @click="submitEdge">保存关系</NButton>
        </div>
      </template>
    </NModal>
  </AuditPage>
</template>

<style scoped>
.toolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 12px;
}
.search-line {
  display: flex;
  align-items: center;
  gap: 12px;
}
.canvas {
  min-width: 0;
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  background: var(--pv-layout);
  padding: 8px;
}
.canvas svg {
  display: block;
  width: 100%;
  height: auto;
}
.canvas-empty {
  padding: 60px 0;
}
.block-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 8px;
}
.block-head label {
  margin-bottom: 0;
}
.d-foot {
  display: flex;
  justify-content: flex-end;
  flex-wrap: wrap;
  gap: 8px;
}
.form-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
}
.f-row {
  display: grid;
  grid-template-columns: 84px minmax(0, 1fr);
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
.edge-label {
  font-size: 11px;
  fill: var(--pv-muted);
}
.node {
  cursor: pointer;
}
.node-label {
  font-size: 12px;
  fill: var(--pv-text);
}
.legend {
  display: flex;
  flex-wrap: wrap;
  gap: 16px;
  padding-top: 12px;
  font-size: 12px;
  color: var(--pv-text-2);
}
.legend-item {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}
.legend-dot {
  display: inline-block;
  width: 10px;
  height: 10px;
  border-radius: 50%;
}
.err {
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
.d-block {
  margin-top: 16px;
  font-size: 12px;
}
.d-block label {
  display: block;
  margin-bottom: 8px;
  color: var(--pv-muted);
}
.rel-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.rel-row {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 12px;
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius-sm);
}
.rel-label {
  color: var(--pv-text);
}
.rel-other {
  color: var(--pv-muted);
  font-size: 12px;
}
.muted {
  font-size: 12px;
  color: var(--pv-muted);
}
</style>
