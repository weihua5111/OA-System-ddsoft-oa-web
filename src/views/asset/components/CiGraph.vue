<script setup lang="ts">
// CMDB 依赖图：自研 SVG 分层节点-边渲染（列对齐 + 留白 + 箭头/虚线图例），无第三方图库；沿「依赖」边逐层扩散并防环。
// 依赖：demo/f1-types。被依赖：itsm.vue。约束：颜色走 CSS 变量，无 emoji，节点点击交由父页做影响分析。
import { computed, watch } from 'vue';
import type { CiRelation } from '../demo/f1-types';

interface ImpactAsset {
  assetId: string;
  assetName: string;
  relationType: string;
}
interface ImpactLevelData {
  level: number;
  assets: ImpactAsset[];
}

const props = withDefaults(
  defineProps<{
    relations: CiRelation[];
    impactLevels: ImpactLevelData[];
    selectedId: string;
    localAnalysis?: boolean;
  }>(),
  { localAnalysis: true }
);
const emit = defineEmits<{ (e: 'select', id: string): void; (e: 'impact', levels: ImpactLevelData[]): void }>();

// 影响分析只沿「依赖」边正向遍历：visited 防环、深度上限防超长链路拖垮渲染。
function analyzeImpact(root: string, relations: CiRelation[]): ImpactLevelData[] {
  const visited = new Set<string>([root]);
  let frontier = [root];
  const out: ImpactLevelData[] = [];
  for (let depth = 0; frontier.length && depth < 5; depth += 1) {
    const next: string[] = [];
    const assets: ImpactAsset[] = [];
    frontier.forEach(cur =>
      relations
        .filter(r => r.status === '有效' && r.relationType === '依赖' && r.fromAssetId === cur)
        .forEach(r => {
          if (visited.has(r.toAssetId)) return;
          visited.add(r.toAssetId);
          next.push(r.toAssetId);
          assets.push({ assetId: r.toAssetId, assetName: r.toAssetName || r.toAssetId, relationType: r.relationType });
        })
    );
    if (assets.length) out.push({ level: depth + 1, assets });
    frontier = next;
  }
  return out;
}

watch(
  () => [props.selectedId, props.relations, props.localAnalysis] as const,
  ([id]) => {
    if (props.localAnalysis) emit('impact', id ? analyzeImpact(id, props.relations) : []);
  },
  { immediate: true }
);

const NODE_W = 156;
const NODE_H = 56;
const COL_GAP = 74;
const ROW_GAP = 18;
const PAD_X = 24;
const PAD_Y = 22;

const graph = computed(() => {
  const edges = props.relations.filter(r => r.status === '有效');
  const names = new Map<string, string>();
  edges.forEach(r => {
    names.set(r.fromAssetId, r.fromAssetName || r.fromAssetId);
    names.set(r.toAssetId, r.toAssetName || r.toAssetId);
  });
  const ids = [...names.keys()];
  // 按最长上游链分层（拓扑深度），环上节点按已访问集合断开，避免整条链路被压成一列
  const depth = new Map<string, number>();
  const visit = (id: string, stack: Set<string>): number => {
    const cached = depth.get(id);
    if (cached !== undefined) return cached;
    if (stack.has(id)) return 0;
    stack.add(id);
    const preds = edges.filter(e => e.toAssetId === id).map(e => e.fromAssetId);
    const value = preds.length ? Math.min(6, Math.max(...preds.map(p => visit(p, stack) + 1))) : 0;
    stack.delete(id);
    depth.set(id, value);
    return value;
  };
  ids.forEach(id => visit(id, new Set()));
  const cols = new Map<number, string[]>();
  ids.forEach(id => {
    const k = depth.get(id) ?? 0;
    cols.set(k, [...(cols.get(k) ?? []), id]);
  });
  const maxDepth = Math.max(0, ...cols.keys());
  const maxCol = Math.max(1, ...[...cols.values()].map(c => c.length));
  const width = PAD_X * 2 + (maxDepth + 1) * NODE_W + maxDepth * COL_GAP;
  const height = PAD_Y * 2 + maxCol * NODE_H + (maxCol - 1) * ROW_GAP;
  const level = new Map<string, number>();
  props.impactLevels.forEach(l => l.assets.forEach(a => level.set(a.assetId, l.level)));
  const hasSelection = Boolean(props.selectedId);
  const nodes = ids.map(id => {
    const k = depth.get(id) ?? 0;
    const col = cols.get(k) ?? [];
    const i = col.indexOf(id);
    const colHeight = col.length * NODE_H + (col.length - 1) * ROW_GAP;
    const top = PAD_Y + (height - PAD_Y * 2 - colHeight) / 2;
    const parts = (names.get(id) ?? id).split(' ');
    const lv = id === props.selectedId ? 0 : (level.get(id) ?? -1);
    return {
      id,
      name: parts[0] ?? id,
      code: parts.slice(1).join(' ') || id,
      x: PAD_X + k * (NODE_W + COL_GAP),
      y: top + i * (NODE_H + ROW_GAP),
      level: lv,
      dim: hasSelection && lv < 0
    };
  });
  const byId = new Map(nodes.map(n => [n.id, n]));
  const links = edges.flatMap(e => {
    const a = byId.get(e.fromAssetId);
    const b = byId.get(e.toAssetId);
    if (!a || !b) return [];
    const x1 = a.x + NODE_W;
    const y1 = a.y + NODE_H / 2;
    const x2 = b.x;
    const y2 = b.y + NODE_H / 2;
    // 同列（理论少见）走外侧弧线，跨列走水平 S 曲线
    const sameCol = Math.abs(x1 - x2) < 4;
    const ctrl = sameCol ? 46 : Math.max(28, Math.abs(x2 - x1) * 0.45);
    const path = sameCol
      ? `M ${x1} ${y1} C ${x1 + ctrl} ${y1}, ${x2 + ctrl} ${y2}, ${x2} ${y2}`
      : `M ${x1} ${y1} C ${x1 + ctrl} ${y1}, ${x2 - ctrl} ${y2}, ${x2} ${y2}`;
    const hot = a.level >= 0 && b.level >= 0 && (a.level === 0 || b.level === 0);
    return [
      {
        id: e.id,
        type: e.relationType,
        d: path,
        hot,
        dim: hasSelection && !hot,
        title: `${e.fromAssetName || e.fromAssetId} → ${e.toAssetName || e.toAssetId} · ${e.relationType}`
      }
    ];
  });
  return { nodes, links, width, height };
});
</script>

<template>
  <div class="ci-graph">
    <div v-if="!graph.nodes.length" class="ci-empty">暂无有效依赖关系，无法绘制配置图</div>
    <div v-else class="ci-canvas">
      <svg
        :viewBox="`0 0 ${graph.width} ${graph.height}`"
        :style="{ minWidth: `${Math.min(graph.width, 720)}px`, maxWidth: `${Math.round(graph.width * 1.3)}px` }"
        class="ci-svg"
        role="img"
        aria-label="配置项依赖关系图"
      >
        <defs>
          <marker id="ci-arrow" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" orient="auto">
            <path d="M 0 0 L 8 4 L 0 8 z" class="arrow-head" />
          </marker>
        </defs>

        <g
          v-for="link in graph.links"
          :key="link.id"
          class="edge"
          :class="[
            `edge-${link.type === '依赖' ? 'dep' : link.type === '承载于' ? 'host' : 'rev'}`,
            { 'is-hot': link.hot, 'is-dim': link.dim }
          ]"
        >
          <title>{{ link.title }}</title>
          <path class="edge-line" :d="link.d" marker-end="url(#ci-arrow)" />
        </g>

        <g
          v-for="node in graph.nodes"
          :key="node.id"
          class="node"
          :class="[`lvl-${node.level === -1 ? 'none' : node.level}`, { 'is-dim': node.dim }]"
          @click="emit('select', node.id)"
        >
          <title>{{ node.name }} {{ node.code }} · {{ node.id }}（点击分析影响）</title>
          <rect class="node-box" :x="node.x" :y="node.y" :width="NODE_W" :height="NODE_H" rx="8" />
          <rect class="node-strip" :x="node.x" :y="node.y + 10" width="3" height="36" rx="1.5" />
          <text class="node-name" :x="node.x + 14" :y="node.y + 24">{{ node.name }}</text>
          <text class="node-code" :x="node.x + 14" :y="node.y + 42">{{ node.code }}</text>
          <g v-if="node.level === 0">
            <rect class="node-badge-bg" :x="node.x + NODE_W - 40" :y="node.y - 9" width="36" height="18" rx="9" />
            <text class="node-badge-text" :x="node.x + NODE_W - 22" :y="node.y + 4" text-anchor="middle">起点</text>
          </g>
        </g>
      </svg>
    </div>

    <div class="ci-legend">
      <div class="legend-block">
        <span class="legend-title">影响层级</span>
        <span>
          <i class="dot lvl-0" />
          起始节点
        </span>
        <span>
          <i class="dot lvl-1" />
          直接受影响
        </span>
        <span>
          <i class="dot lvl-2" />
          二级影响
        </span>
        <span>
          <i class="dot lvl-3" />
          三级及以上
        </span>
      </div>
      <div class="legend-block">
        <span class="legend-title">关系类型</span>
        <span>
          <i class="line dep" />
          依赖（扩散方向）
        </span>
        <span>
          <i class="line host" />
          承载于
        </span>
        <span>
          <i class="line rev" />
          被依赖
        </span>
      </div>
    </div>
  </div>
</template>

<style scoped>
.ci-graph {
  min-width: 0;
}
.ci-canvas {
  overflow-x: auto;
}
.ci-svg {
  display: block;
  width: 100%;
  height: auto;
  margin: 0 auto;
}
.ci-empty {
  padding: 28px 0;
  font-size: 12px;
  color: var(--text-3);
  text-align: center;
}
.lvl-0 {
  --nc: rgb(var(--primary-color));
}
.lvl-1 {
  --nc: rgb(var(--error-color));
}
.lvl-2 {
  --nc: rgb(var(--warning-color));
}
.lvl-3 {
  --nc: rgb(var(--info-color));
}
.lvl-none {
  --nc: var(--line-color);
}
.node {
  cursor: pointer;
  transition: opacity 0.15s ease;
}
.node.is-dim {
  opacity: 0.5;
}
.node-box {
  fill: var(--surface-bg-color);
  stroke: var(--nc);
  stroke-width: 1px;
  transition: stroke-width 0.15s ease;
}
.node.lvl-0 .node-box,
.node.lvl-1 .node-box,
.node.lvl-2 .node-box,
.node.lvl-3 .node-box {
  stroke-width: 1.6px;
}
.node:hover .node-box {
  stroke-width: 2.2px;
}
.node-strip {
  fill: var(--nc);
}
.node-name {
  font-size: 11.5px;
  font-weight: 600;
  fill: var(--text-1);
}
.node-code {
  font-size: 10px;
  fill: var(--text-3);
}
.node-badge-bg {
  fill: rgb(var(--primary-color));
}
.node-badge-text {
  font-size: 9.5px;
  fill: #fff;
}
.edge-dep {
  --ec: rgb(var(--primary-color));
}
.edge-host {
  --ec: rgb(var(--warning-color));
}
.edge-rev {
  --ec: rgb(var(--info-color));
}
.edge {
  transition: opacity 0.15s ease;
}
.edge.is-dim {
  opacity: 0.3;
}
.edge-line {
  fill: none;
  stroke: var(--ec);
  stroke-width: 1.2px;
  opacity: 0.62;
}
.edge-host .edge-line {
  stroke-dasharray: 6 4;
}
.edge-rev .edge-line {
  stroke-dasharray: 2 4;
}
.edge.is-hot .edge-line {
  stroke-width: 2.2px;
  opacity: 1;
}
.arrow-head {
  fill: var(--ec);
  opacity: 0.85;
}
.ci-legend {
  display: flex;
  flex-wrap: wrap;
  gap: 10px 28px;
  margin-top: 12px;
  padding-top: 10px;
  font-size: 11px;
  color: var(--text-3);
  border-top: 1px solid var(--line-color);
}
.legend-block {
  display: inline-flex;
  flex-wrap: wrap;
  gap: 12px;
  align-items: center;
}
.legend-title {
  font-weight: 600;
  color: var(--text-2);
}
.legend-block span {
  display: inline-flex;
  gap: 6px;
  align-items: center;
}
.dot {
  width: 8px;
  height: 8px;
  background: var(--nc);
  border-radius: 2px;
}
.line {
  display: inline-block;
  width: 18px;
  height: 0;
  border-top: 2px solid var(--ec);
}
.line.host {
  border-top-style: dashed;
}
.line.rev {
  border-top-style: dotted;
}
</style>
