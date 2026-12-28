<script setup lang="ts">
// 20261225-chenweihua：FE-W22-05 审计知识图谱。
// 纯 SVG 关系图：制度—风险—控制—审计程序—问题—法规六类节点按类型着色；节点类型图例；关键词定位；
// 点击节点弹详情抽屉（属性、关联节点、关联记录与跳转按钮）。不引入第三方图表库。数据出口：talentKnowledgeApi.graph。
import { computed, defineOptions, onMounted, reactive, ref } from 'vue';
import { useRouter } from 'vue-router';
import { NButton, NDrawer, NDrawerContent, NEmpty, NInput, NModal, NPopconfirm, NSelect, NSpin, NTag } from 'naive-ui';
import AuditPage from '../components/AuditPage.vue';
import PanelCard from '../components/PanelCard.vue';
import AiAdvice from '../components/AiAdvice.vue';
import { talentKnowledgeApi } from '../api/talent-knowledge-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import { c12Advice, downloadJson, fileStamp, pushTrace } from '../demo/ext/depth-C12';
import type { DepthTrace } from '../demo/ext/depth-C12';
import { GRAPH_TYPE_MAP } from '../demo/ext/talent-knowledge';
import type { GraphEdge, GraphNode, GraphNodeType, GraphRecord } from '../demo/ext/talent-knowledge';

// NTag 的 color 类型声明为 TagColor 对象，运行时同样接受颜色字符串；仅做类型适配，传入值保持不变。
const asTagColor = (color: string): { color?: string; borderColor?: string; textColor?: string } =>
  color as unknown as { color?: string; borderColor?: string; textColor?: string };

defineOptions({ name: 'KnowledgeGraph' });

const router = useRouter();
const loading = ref(false);
const err = ref('');
const nodes = ref<GraphNode[]>([]);
const edges = ref<GraphEdge[]>([]);
const selected = ref<GraphNode | null>(null);
const detailShow = ref(false);
const keyword = ref('');
const traces = ref<DepthTrace[]>([]);
function addTrace(action: string, note?: string): void {
  pushTrace(traces.value, action, { note });
}

const typeOptions = Object.entries(GRAPH_TYPE_MAP).map(([value, label]) => ({ label, value }));
const nodeOptions = computed(() =>
  nodes.value.map(n => ({ label: `${n.label}（${GRAPH_TYPE_MAP[n.type]}）`, value: n.id }))
);

async function refreshSelected(): Promise<void> {
  if (!selected.value) return;
  try {
    selected.value = await talentKnowledgeApi.graph.node(selected.value.id);
  } catch (e) {
    toastError(e);
  }
}

function exportGraph(): void {
  if (!nodes.value.length) {
    toastError('图谱暂无节点，无可导出内容');
    return;
  }
  downloadJson(`审计知识图谱-${fileStamp()}.json`, {
    exportedAt: new Date().toISOString(),
    nodes: nodes.value,
    edges: edges.value
  });
  addTrace('导出知识图谱 JSON', `${nodes.value.length} 节点 / ${edges.value.length} 关系`);
  toastOk('图谱 JSON 已下载（含节点属性与关系）');
}

// ---------------- 节点维护 ----------------

const nodeModal = reactive({
  show: false,
  saving: false,
  id: '',
  form: { type: 'RISK' as GraphNodeType, label: '' },
  attrs: [] as Array<{ key: string; value: string }>
});

function openNodeCreate(): void {
  nodeModal.id = '';
  nodeModal.form = { type: 'RISK', label: '' };
  nodeModal.attrs = [{ key: '', value: '' }];
  nodeModal.show = true;
}

function openNodeEdit(n: GraphNode): void {
  nodeModal.id = n.id;
  nodeModal.form = { type: n.type, label: n.label };
  nodeModal.attrs = Object.entries(n.attrs).map(([key, value]) => ({ key, value }));
  if (!nodeModal.attrs.length) nodeModal.attrs = [{ key: '', value: '' }];
  nodeModal.show = true;
}

function addAttrRow(): void {
  nodeModal.attrs.push({ key: '', value: '' });
}

function removeAttrRow(i: number): void {
  nodeModal.attrs.splice(i, 1);
}

async function submitNode(): Promise<void> {
  if (!nodeModal.form.label.trim()) {
    toastError('请填写节点名称');
    return;
  }
  const attrs: Record<string, string> = {};
  nodeModal.attrs.forEach(a => {
    if (a.key.trim()) attrs[a.key.trim()] = a.value.trim();
  });
  nodeModal.saving = true;
  try {
    const id = await talentKnowledgeApi.graph.nodeSave({
      id: nodeModal.id || undefined,
      type: nodeModal.form.type,
      label: nodeModal.form.label.trim(),
      attrs
    });
    addTrace(nodeModal.id ? '编辑图谱节点' : '新增图谱节点', nodeModal.form.label);
    toastOk('节点已保存（演示内存态，刷新复位）');
    nodeModal.show = false;
    await load();
    if (selected.value?.id === id) await refreshSelected();
  } catch (e) {
    toastError(e);
  } finally {
    nodeModal.saving = false;
  }
}

async function removeNode(n: GraphNode): Promise<void> {
  try {
    await talentKnowledgeApi.graph.nodeRemove(n.id);
    addTrace('删除图谱节点', n.label);
    toastOk('节点及其关系已删除');
    if (selected.value?.id === n.id) detailShow.value = false;
    await load();
  } catch (e) {
    toastError(e);
  }
}

// ---------------- 关系维护 ----------------

const edgeModal = reactive({ show: false, saving: false, form: { from: '', to: '', label: '' } });

function openEdgeCreate(): void {
  edgeModal.form = { from: selected.value?.id || '', to: '', label: '' };
  edgeModal.show = true;
}

async function submitEdge(): Promise<void> {
  if (!edgeModal.form.from || !edgeModal.form.to) {
    toastError('请选择起止节点');
    return;
  }
  if (edgeModal.form.from === edgeModal.form.to) {
    toastError('起止节点不能相同');
    return;
  }
  edgeModal.saving = true;
  try {
    await talentKnowledgeApi.graph.edgeSave({ ...edgeModal.form, label: edgeModal.form.label.trim() || '关联' });
    addTrace('新增图谱关系', `${edgeModal.form.from} → ${edgeModal.form.to}`);
    toastOk('关系连线已保存');
    edgeModal.show = false;
    await load();
    await refreshSelected();
  } catch (e) {
    toastError(e);
  } finally {
    edgeModal.saving = false;
  }
}

async function removeEdge(edge: GraphEdge): Promise<void> {
  try {
    await talentKnowledgeApi.graph.edgeRemove(edge.from, edge.to, edge.label);
    addTrace('删除图谱关系', `${edge.from} → ${edge.to}（${edge.label}）`);
    toastOk('关系已删除');
    await load();
    await refreshSelected();
  } catch (caught) {
    toastError(caught);
  }
}

function edgesOf(n: GraphNode): GraphEdge[] {
  return edges.value.filter(edge => edge.from === n.id || edge.to === n.id);
}

function edgeOther(edge: GraphEdge, n: GraphNode): GraphNode | undefined {
  const otherId = edge.from === n.id ? edge.to : edge.from;
  return nodes.value.find(x => x.id === otherId);
}

// ---------------- 关联记录维护 ----------------

const recordModal = reactive({ show: false, saving: false, index: -1, form: { label: '', route: '' } });

function openRecordCreate(): void {
  recordModal.index = -1;
  recordModal.form = { label: '', route: '' };
  recordModal.show = true;
}

function openRecordEdit(r: GraphRecord, index: number): void {
  recordModal.index = index;
  recordModal.form = { label: r.label, route: r.route };
  recordModal.show = true;
}

async function submitRecord(): Promise<void> {
  if (!selected.value) return;
  if (!recordModal.form.label.trim() || !recordModal.form.route.trim()) {
    toastError('请填写记录名称与前端路由');
    return;
  }
  recordModal.saving = true;
  try {
    await talentKnowledgeApi.graph.recordSave(
      selected.value.id,
      { ...recordModal.form },
      recordModal.index >= 0 ? recordModal.index : undefined
    );
    addTrace(recordModal.index >= 0 ? '编辑关联记录' : '新增关联记录', selected.value.label);
    toastOk('关联记录已保存');
    recordModal.show = false;
    await refreshSelected();
  } catch (e) {
    toastError(e);
  } finally {
    recordModal.saving = false;
  }
}

async function removeRecord(index: number): Promise<void> {
  if (!selected.value) return;
  try {
    await talentKnowledgeApi.graph.recordRemove(selected.value.id, index);
    addTrace('删除关联记录', selected.value.label);
    toastOk('关联记录已删除');
    await refreshSelected();
  } catch (e) {
    toastError(e);
  }
}

const TYPE_COLOR: Record<GraphNodeType, string> = {
  INSTITUTION: '#5b7bb5',
  RISK: '#c0392b',
  CONTROL: '#2f9e6e',
  PROCEDURE: '#2b8fa8',
  ISSUE: '#d99a1c',
  LAW: '#6a5acd'
};

const COL_X: Record<GraphNodeType, number> = {
  INSTITUTION: 110,
  RISK: 300,
  CONTROL: 490,
  PROCEDURE: 680,
  ISSUE: 870,
  LAW: 1060
};

const nodeMap = computed(() => new Map(nodes.value.map(n => [n.id, n])));

function position(id: string): { x: number; y: number } {
  const n = nodeMap.value.get(id);
  if (!n) return { x: 0, y: 0 };
  const list = nodes.value.filter(x => x.type === n.type);
  const idx = Math.max(
    0,
    list.findIndex(x => x.id === id)
  );
  return { x: COL_X[n.type], y: 60 + idx * 92 };
}

function truncate(label: string): string {
  return label.length > 10 ? `${label.slice(0, 10)}…` : label;
}

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const res = await talentKnowledgeApi.graph.entities();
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
  try {
    selected.value = await talentKnowledgeApi.graph.node(n.id);
    detailShow.value = true;
  } catch (e) {
    toastError(e);
  }
}

async function locate(): Promise<void> {
  if (!keyword.value.trim()) {
    toastError('请输入定位关键词');
    return;
  }
  try {
    const id = await talentKnowledgeApi.graph.locate(keyword.value.trim());
    if (!id) {
      toastError('未定位到相关节点');
      return;
    }
    const n = nodeMap.value.get(id);
    if (n) await openNode(n);
  } catch (e) {
    toastError(e);
  }
}

function jump(route: string): void {
  detailShow.value = false;
  router.push(route);
}

function relatedNodes(n: GraphNode): GraphNode[] {
  return n.related.map(id => nodeMap.value.get(id)).filter((x): x is GraphNode => Boolean(x));
}
</script>

<template>
  <AuditPage
    title="审计知识图谱"
    desc="制度、风险、控制、审计程序、问题与法规之间的关联关系，按节点类型着色，支持关键词定位、节点/关系/关联记录维护与跳转（演示写操作仅保存在当前页面内存，刷新复位）"
  >
    <AiAdvice :advice="c12Advice('knowledge/graph')" page-key="knowledge/graph" />
    <template #actions>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
      <NButton size="small" @click="exportGraph">导出 JSON</NButton>
      <NButton size="small" @click="openEdgeCreate">新增关系</NButton>
      <NButton size="small" type="primary" @click="openNodeCreate">新增节点</NButton>
    </template>

    <div class="toolbar">
      <div class="search-line">
        <NInput
          v-model:value="keyword"
          size="small"
          placeholder="输入制度 / 风险 / 法规关键词"
          clearable
          style="width: 240px"
          @keyup.enter="locate"
        />
        <NButton size="small" type="primary" @click="locate">定位</NButton>
      </div>
      <div class="legend">
        <span v-for="(label, type) in GRAPH_TYPE_MAP" :key="type" class="legend-item">
          <span class="legend-dot" :style="{ background: TYPE_COLOR[type as GraphNodeType] }"></span>
          {{ label }}
        </span>
      </div>
    </div>

    <div v-if="err" class="err">
      加载失败：{{ err }}
      <NButton size="tiny" type="primary" @click="load">重试</NButton>
    </div>

    <PanelCard title="操作轨迹（当前会话，演示态刷新复位）" class="trace-panel">
      <NEmpty v-if="!traces.length" description="暂无操作轨迹" size="small" />
      <div v-for="(t, i) in traces" :key="i" class="trace-list">
        <div class="trace-item">
          <span class="trace-at">{{ t.at }}</span>
          <span class="trace-action">{{ t.action }}</span>
          <span class="trace-note">{{ t.note }}</span>
          <span class="trace-op">{{ t.operator }}</span>
        </div>
      </div>
    </PanelCard>

    <div class="canvas">
      <NEmpty v-if="!loading && !nodes.length" description="图谱暂无节点" class="canvas-empty">
        <template #extra>
          <NButton size="small" type="primary" @click="openNodeCreate">新增节点</NButton>
        </template>
      </NEmpty>
      <NSpin :show="loading">
        <svg v-if="nodes.length" viewBox="0 0 1160 460" role="img" aria-label="审计知识图谱">
          <line
            v-for="(e, i) in edges"
            :key="`e-${i}`"
            :x1="position(e.from).x"
            :y1="position(e.from).y"
            :x2="position(e.to).x"
            :y2="position(e.to).y"
            stroke="var(--pv-border-soft)"
            stroke-width="1.5"
          />
          <text
            v-for="(e, i) in edges"
            :key="`el-${i}`"
            :x="(position(e.from).x + position(e.to).x) / 2"
            :y="(position(e.from).y + position(e.to).y) / 2 - 6"
            text-anchor="middle"
            class="edge-label"
          >
            {{ e.label }}
          </text>
          <g v-for="n in nodes" :key="n.id" class="node" @click="openNode(n)">
            <rect
              :x="position(n.id).x - 80"
              :y="position(n.id).y - 24"
              width="160"
              height="48"
              rx="6"
              :fill="TYPE_COLOR[n.type]"
              :fill-opacity="0.14"
              :stroke="TYPE_COLOR[n.type]"
              :stroke-width="selected?.id === n.id ? 3 : 1.5"
            />
            <text :x="position(n.id).x" :y="position(n.id).y + 4" text-anchor="middle" class="node-label">
              {{ truncate(n.label) }}
            </text>
            <title>{{ n.label }}</title>
          </g>
        </svg>
      </NSpin>
    </div>

    <!-- 节点详情抽屉 -->
    <NDrawer v-model:show="detailShow" :width="600" placement="right">
      <NDrawerContent v-if="selected" closable>
        <template #footer>
          <div class="drawer-footer">
            <NButton @click="detailShow = false">关闭</NButton>
            <NButton type="primary" @click="openNodeEdit(selected)">编辑节点</NButton>
            <NButton @click="openEdgeCreate">新增关系</NButton>
            <NPopconfirm @positive-click="removeNode(selected)">
              <template #trigger>
                <NButton type="error">删除节点</NButton>
              </template>
              删除节点将同时删除其全部关系连线，确认继续？
            </NPopconfirm>
          </div>
        </template>
        <div class="d-head">
          <div class="d-name">{{ selected.label }}</div>
          <div class="d-meta">
            <NTag size="small" :bordered="false" :color="asTagColor(TYPE_COLOR[selected.type])" text-color="#fff">
              {{ GRAPH_TYPE_MAP[selected.type] }}
            </NTag>
            <span class="mono">{{ selected.id }}</span>
          </div>
        </div>

        <div class="d-block">
          <label>节点属性</label>
          <div class="attr-grid">
            <div v-for="(value, key) in selected.attrs" :key="key" class="attr-row">
              <span class="attr-key">{{ key }}</span>
              <span class="attr-value">{{ value }}</span>
            </div>
          </div>
        </div>

        <div class="d-block">
          <div class="sub-head">
            <label>关系连线（{{ edgesOf(selected).length }}）</label>
            <NButton size="tiny" type="primary" @click="openEdgeCreate">新增关系</NButton>
          </div>
          <div v-if="edgesOf(selected).length" class="edge-list">
            <div v-for="(e, i) in edgesOf(selected)" :key="`${e.from}-${e.to}-${e.label}-${i}`" class="edge-row">
              <button class="rel-link" @click="edgeOther(e, selected) && openNode(edgeOther(e, selected)!)">
                <span class="rel-dot" :style="{ background: TYPE_COLOR[edgeOther(e, selected)?.type || 'LAW'] }"></span>
                <span class="edge-label-text">{{ edgeOther(e, selected)?.label || e.to }}</span>
                <span class="rel-type">{{ e.label }}</span>
              </button>
              <NPopconfirm @positive-click="removeEdge(e)">
                <template #trigger>
                  <NButton text type="error" size="tiny">移除</NButton>
                </template>
                确认移除该关系连线？
              </NPopconfirm>
            </div>
          </div>
          <NEmpty v-else description="暂无关系连线" size="small">
            <template #extra>
              <NButton size="tiny" type="primary" @click="openEdgeCreate">新增关系</NButton>
            </template>
          </NEmpty>
        </div>

        <div class="d-block">
          <label>关联节点（{{ relatedNodes(selected).length }}）</label>
          <div v-if="relatedNodes(selected).length" class="rel-list">
            <button v-for="r in relatedNodes(selected)" :key="r.id" class="rel-link" @click="openNode(r)">
              <span class="rel-dot" :style="{ background: TYPE_COLOR[r.type] }"></span>
              <span>{{ r.label }}</span>
              <span class="rel-type">{{ GRAPH_TYPE_MAP[r.type] }}</span>
            </button>
          </div>
          <NEmpty v-else description="暂无关联节点" size="small" />
        </div>

        <div class="d-block">
          <div class="sub-head">
            <label>关联记录（{{ selected.records.length }}）</label>
            <NButton size="tiny" type="primary" @click="openRecordCreate">新增记录</NButton>
          </div>
          <div v-if="selected.records.length" class="record-list">
            <div v-for="(rec, i) in selected.records" :key="`${rec.route}-${i}`" class="record-row">
              <NButton size="small" type="primary" ghost @click="jump(rec.route)">{{ rec.label }}</NButton>
              <span class="record-route mono">{{ rec.route }}</span>
              <span class="record-ops">
                <NButton text type="primary" size="tiny" @click="openRecordEdit(rec, i)">编辑</NButton>
                <NPopconfirm @positive-click="removeRecord(i)">
                  <template #trigger>
                    <NButton text type="error" size="tiny">删除</NButton>
                  </template>
                  确认删除该关联记录？
                </NPopconfirm>
              </span>
            </div>
          </div>
          <NEmpty v-else description="暂无关联记录" size="small">
            <template #extra>
              <NButton size="tiny" type="primary" @click="openRecordCreate">新增记录</NButton>
            </template>
          </NEmpty>
        </div>
      </NDrawerContent>
    </NDrawer>

    <!-- 节点弹窗 -->
    <NModal
      v-model:show="nodeModal.show"
      preset="card"
      :title="nodeModal.id ? '编辑图谱节点' : '新增图谱节点'"
      style="width: 520px"
    >
      <div class="modal-form">
        <div class="f-row">
          <label>节点类型</label>
          <NSelect v-model:value="nodeModal.form.type" size="small" :options="typeOptions" />
        </div>
        <div class="f-row">
          <label>节点名称</label>
          <NInput
            v-model:value="nodeModal.form.label"
            size="small"
            maxlength="60"
            placeholder="如：资金支付审批越权风险"
          />
        </div>
        <div class="attr-edit">
          <div class="attr-edit-head">
            <label>节点属性</label>
            <NButton size="tiny" @click="addAttrRow">添加属性</NButton>
          </div>
          <div v-for="(a, i) in nodeModal.attrs" :key="i" class="attr-edit-row">
            <NInput v-model:value="a.key" size="small" placeholder="属性名" style="width: 130px" />
            <NInput v-model:value="a.value" size="small" placeholder="属性值" />
            <NButton size="tiny" type="error" ghost @click="removeAttrRow(i)">删</NButton>
          </div>
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="nodeModal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="nodeModal.saving" @click="submitNode">保存</NButton>
        </div>
      </template>
    </NModal>

    <!-- 关系弹窗 -->
    <NModal v-model:show="edgeModal.show" preset="card" title="新增关系连线" style="width: 480px">
      <div class="modal-form">
        <div class="f-row">
          <label>起点节点</label>
          <NSelect
            v-model:value="edgeModal.form.from"
            size="small"
            filterable
            :options="nodeOptions"
            placeholder="选择起点"
          />
        </div>
        <div class="f-row">
          <label>终点节点</label>
          <NSelect
            v-model:value="edgeModal.form.to"
            size="small"
            filterable
            :options="nodeOptions"
            placeholder="选择终点"
          />
        </div>
        <div class="f-row">
          <label>关系标签</label>
          <NInput
            v-model:value="edgeModal.form.label"
            size="small"
            maxlength="20"
            placeholder="如：对应控制 / 审计依据"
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

    <!-- 关联记录弹窗 -->
    <NModal
      v-model:show="recordModal.show"
      preset="card"
      :title="recordModal.index >= 0 ? '编辑关联记录' : '新增关联记录'"
      style="width: 460px"
    >
      <div class="modal-form">
        <div class="f-row">
          <label>记录名称</label>
          <NInput v-model:value="recordModal.form.label" size="small" maxlength="40" placeholder="如：进入风险库" />
        </div>
        <div class="f-row">
          <label>前端路由</label>
          <NInput
            v-model:value="recordModal.form.route"
            size="small"
            maxlength="120"
            placeholder="如：/audit/risk/list"
          />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="recordModal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="recordModal.saving" @click="submitRecord">保存</NButton>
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
}
.search-line {
  display: flex;
  align-items: center;
  gap: 12px;
}
.legend {
  display: flex;
  flex-wrap: wrap;
  gap: 16px;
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
.edge-label {
  font-size: 11px;
  fill: var(--pv-muted);
}
.node {
  cursor: pointer;
}
.node-label {
  font-size: 11px;
  fill: var(--pv-text);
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
.mono {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11px;
  color: var(--pv-muted);
}
.d-block {
  margin-bottom: 16px;
  font-size: 12px;
}
.d-block label {
  display: block;
  margin-bottom: 8px;
  color: var(--pv-muted);
}
.attr-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px 16px;
}
.attr-row {
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.attr-key {
  font-size: 11px;
  color: var(--pv-muted);
}
.attr-value {
  color: var(--pv-text);
}
.rel-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.rel-link {
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
  padding: 10px 12px;
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius-sm);
  background: transparent;
  cursor: pointer;
  color: var(--pv-text);
  font-size: 12px;
  text-align: left;
}
.rel-link:hover {
  border-color: var(--pv-primary);
}
.rel-dot {
  display: inline-block;
  width: 8px;
  height: 8px;
  border-radius: 50%;
}
.rel-type {
  margin-left: auto;
  color: var(--pv-muted);
  font-size: 11px;
}
.rel-records {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
}
.muted {
  font-size: 12px;
  color: var(--pv-muted);
}
.canvas-empty {
  padding: 48px 0;
}
.trace-panel {
  margin: 12px 0;
}
.trace-list {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.trace-item {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  font-size: 12px;
  color: var(--pv-text-2);
}
.trace-at {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  color: var(--pv-muted);
}
.trace-action {
  font-weight: 600;
  color: var(--pv-text);
}
.trace-note {
  flex: 1;
  min-width: 120px;
}
.trace-op {
  color: var(--pv-muted);
}
.drawer-footer {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  flex-wrap: wrap;
}
.sub-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 8px;
}
.sub-head label {
  margin-bottom: 0;
}
.edge-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.edge-row {
  display: flex;
  align-items: center;
  gap: 8px;
}
.edge-row .rel-link {
  flex: 1;
}
.edge-label-text {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.record-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.record-row {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}
.record-route {
  font-size: 11px;
}
.record-ops {
  margin-left: auto;
  display: inline-flex;
  gap: 4px;
}
.modal-form {
  display: flex;
  flex-direction: column;
  gap: 14px;
}
.f-row {
  display: grid;
  grid-template-columns: 84px minmax(0, 1fr);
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
.attr-edit {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.attr-edit-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
}
.attr-edit-head label {
  color: var(--pv-muted);
  font-size: 12px;
}
.attr-edit-row {
  display: flex;
  gap: 8px;
  align-items: center;
}
</style>
