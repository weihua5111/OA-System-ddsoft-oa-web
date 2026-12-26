<script setup lang="ts">
// 20261225-chenweihua：FE-W22-05 审计知识图谱。
// 纯 SVG 关系图：制度—风险—控制—审计程序—问题—法规六类节点按类型着色；节点类型图例；关键词定位；
// 点击节点弹详情抽屉（属性、关联节点、关联记录与跳转按钮）。不引入第三方图表库。数据出口：talentKnowledgeApi.graph。
import { computed, defineOptions, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import { NButton, NDrawer, NDrawerContent, NInput, NSpin, NTag } from 'naive-ui';
import AuditPage from '../components/AuditPage.vue';
import { talentKnowledgeApi } from '../api/talent-knowledge-ext-api';
import { errText, toastError } from '../feedback';
import { GRAPH_TYPE_MAP } from '../demo/ext/talent-knowledge';
import type { GraphEdge, GraphNode, GraphNodeType } from '../demo/ext/talent-knowledge';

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
    desc="制度、风险、控制、审计程序、问题与法规之间的关联关系，按节点类型着色，支持关键词定位与关联跳转"
  >
    <template #actions>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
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

    <div v-if="err" class="err">加载失败：{{ err }}</div>

    <div class="canvas">
      <NSpin :show="loading">
        <svg viewBox="0 0 1160 460" role="img" aria-label="审计知识图谱">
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
    <NDrawer v-model:show="detailShow" :width="560" placement="right">
      <NDrawerContent v-if="selected" closable>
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
          <label>关联节点</label>
          <div v-if="relatedNodes(selected).length" class="rel-list">
            <button v-for="r in relatedNodes(selected)" :key="r.id" class="rel-link" @click="openNode(r)">
              <span class="rel-dot" :style="{ background: TYPE_COLOR[r.type] }"></span>
              <span>{{ r.label }}</span>
              <span class="rel-type">{{ GRAPH_TYPE_MAP[r.type] }}</span>
            </button>
          </div>
          <div v-else><NEmpty description="暂无关联节点" size="small" /></div>
        </div>

        <div class="d-block">
          <label>关联记录</label>
          <div v-if="selected.records.length" class="rel-records">
            <NButton
              v-for="rec in selected.records"
              :key="rec.route"
              size="small"
              type="primary"
              ghost
              @click="jump(rec.route)"
            >
              {{ rec.label }}
            </NButton>
          </div>
          <div v-else><NEmpty description="暂无关联记录" size="small" /></div>
        </div>
      </NDrawerContent>
    </NDrawer>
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
</style>
