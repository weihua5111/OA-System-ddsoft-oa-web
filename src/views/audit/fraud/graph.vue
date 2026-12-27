<script setup lang="ts">
// 20261225-chenweihua：FE-W07-11 廉洁关系图谱。
// 纯 SVG 绘制员工—供应商—账户多跳关系图，支持 2/3 跳切换、关键词定位、右侧实体详情抽屉；
// 不引入第三方图表库。数据出口：fraudIntegrityApi.graph。
import { computed, defineOptions, onMounted, ref } from 'vue';
import { NButton, NDrawer, NDrawerContent, NInput, NSelect, NSpin, NTag } from 'naive-ui';
import AuditPage from '../components/AuditPage.vue';
import PanelCard from '../components/PanelCard.vue';
import AuditFilterBar from '../components/AuditFilterBar.vue';
import { fraudIntegrityApi } from '../api/fraud-integrity-ext-api';
import { errText, toastError } from '../feedback';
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
</script>

<template>
  <AuditPage
    title="廉洁关系图谱"
    desc="员工、供应商与关联账户之间的持股、任职与资金往来多跳关系，支持按跳转层级过滤与实体定位"
  >
    <template #actions>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
    </template>

    <PanelCard title="关系图谱" :extra="`当前 ${hop} 跳关系`">
      <div class="toolbar">
        <!-- 20261227-chenweihua：筛选条件收进可折叠筛选条 -->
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
      </div>

      <div v-if="err" class="err">加载失败：{{ err }}</div>

      <NSpin :show="loading">
        <div class="canvas">
          <svg viewBox="0 0 760 460" role="img" aria-label="廉洁关系图谱">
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
          <label>关联关系</label>
          <div class="rel-list">
            <div v-for="e in relatedEdges(selected)" :key="e.from + e.to" class="rel-row">
              <span class="rel-label">{{ e.label }}</span>
              <span class="rel-other">
                {{ nodeMap.get(e.from === selected.id ? e.to : e.from)?.label || '—' }}
              </span>
            </div>
            <div v-if="!relatedEdges(selected).length"><NEmpty description="暂无关联关系" size="small" /></div>
          </div>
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
