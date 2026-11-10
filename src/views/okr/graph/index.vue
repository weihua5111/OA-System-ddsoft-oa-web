<!-- eslint-disable vue/multi-word-component-names -->
<!--
  OKR 关系图谱页（/okr/graph?id=目标id）

  20261110-chenweihua：
  入口在目标详情页按钮区「关系图谱」。围绕一个目标把
  周期 / 父目标 / 子目标 / KR / 关联任务 / 项目 / 打卡角标一次画全，
  替详情页逐条翻表格才能看清结构的问题。

  实现要点：
  - 取数全走现成接口：fetchChainByObjective 一次给 KR+任务+项目，
    对齐关系用 fetchObjectiveById / fetchObjectiveTree，打卡按 KR 并发聚合；
  - 布局不在这里算 —— 全部收口在 utils/graph.ts 纯函数（可单测、坐标稳定不漂），
    本页只负责「模型 → SVG」与视口（滚轮缩放 / 拖拽平移 / 适应画布）；
  - 手写 SVG 而非引关系图组件库：卡片要显示进度条、打卡角标这类多行内容，
    echarts graph 的标签排版反而受限；项目里雷达图 / 对齐树也是手写 SVG，风格统一。
  被依赖：src/router/routes/index.ts（path: /okr/graph）、objective/detail.vue 入口按钮。
-->
<script setup lang="ts">
import type { ComponentPublicInstance } from 'vue';
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { NButton } from 'naive-ui';
import {
  fetchChainByObjective,
  fetchCheckinHistory,
  fetchCycleById,
  fetchObjectiveById,
  fetchObjectiveTree
} from '@/service/api/okr';
import EmptyState from '@/views/okr/components/EmptyState.vue';
import type { ApiResult, OkrChainView } from '@/types/api/okr';
import { buildObjectiveGraph, graphBounds } from '../utils/graph';
import type { GraphEdge, GraphModel, GraphNode, KrCheckinSummary } from '../utils/graph';

defineOptions({ name: 'OkrGraph' });

const route = useRoute();
const router = useRouter();

/** 图谱模型；数据加载完成后由 buildObjectiveGraph 一次性替换 */
const model = ref<GraphModel>({ nodes: [], edges: [] });
const loading = ref(true);
/** 目标 id 缺失 / 目标已删 —— 整页给空态，不画半张图 */
const failed = ref(false);

/** 视口变换：graphX' = graphX * view.k + view.tx（屏幕像素系） */
const view = ref({ k: 1, tx: 0, ty: 0 });
const canvasEl = ref<Element | null>(null);

/** 拖拽平移进行中标记（切换 grab/grabbing 光标） */
const panning = ref(false);
/** 用户是否手动调过视口；没调过才允许窗口 resize 时自动重新适应 */
const userAdjusted = ref(false);

/** id → 节点，连线端点查表用 */
const nodeById = computed(() => new Map(model.value.nodes.map(n => [n.id, n])));

/* ============================== 数据装载 ============================== */

/**
 * 附属数据软失败：周期 / 父目标 / 子目标 / 打卡历史任一查不到，只是图上少一块，
 * 吞成 null 让页面继续画；主数据（目标本身、KR 链路）不套这层，失败就整页空态。
 */
function soft<T>(p: Promise<ApiResult<T>>): Promise<ApiResult<T> | null> {
  return p.catch(() => null);
}

async function load(): Promise<void> {
  const id = String(route.query.id ?? '');
  if (!id) {
    failed.value = true;
    loading.value = false;
    return;
  }
  loading.value = true;
  failed.value = false;
  try {
    const objRes = await fetchObjectiveById(id);
    const objective = objRes.data;
    if (!objective) {
      failed.value = true;
      return;
    }

    // 周期 / 父目标 / 同周期目标树（取子级）/ 链路：互不依赖，一次并发发出。
    // 链路是主数据，失败就整页空态；其余三块只是画图上少一块，用 soft 吞掉异常。
    const [chainRes, cycleRes, parentRes, treeRes] = await Promise.all([
      fetchChainByObjective(id),
      soft(fetchCycleById(objective.cycleId)),
      objective.parentId !== '0' ? soft(fetchObjectiveById(objective.parentId)) : null,
      soft(fetchObjectiveTree(objective.cycleId))
    ]);
    const chains: OkrChainView[] = chainRes.data ?? [];

    // 打卡聚合：每条 KR 一次历史查询（目标下 KR 数量有限，并发可控），
    // 最近一次的口径与 KR 详情页一致：按 cycleWeek 降序、再按创建时间降序
    const checkinRes = await Promise.all(chains.map(chain => soft(fetchCheckinHistory(chain.keyResult.keyResultId))));
    const checkinsByKr: Record<string, KrCheckinSummary> = {};
    chains.forEach((chain, index) => {
      const list = checkinRes[index]?.data ?? [];
      if (list.length === 0) return;
      const latest = [...list].sort(
        (a, b) => b.cycleWeek - a.cycleWeek || String(b.createTime).localeCompare(String(a.createTime))
      )[0];
      checkinsByKr[chain.keyResult.keyResultId] = { count: list.length, confidence: latest.confidence ?? null };
    });

    model.value = buildObjectiveGraph({
      objective,
      cycle: cycleRes?.data ?? null,
      parent: parentRes?.data ?? null,
      // 对齐关系在后端是全局 parentId 指针；这里取同周期树过滤，跨周期子目标属于极端数据，暂不进图
      children: (treeRes?.data ?? []).filter(item => item.parentId === objective.id),
      chains,
      checkinsByKr
    });
    // 首次适应不用手动触发：画布容器由 v-if 渲染，挂载时 ResizeObserver
    // 的首次回调会带着最终尺寸自动 fitView
  } catch {
    // fetch 层已弹错，这里只负责把页面切到空态，不让半张图糊在屏上
    failed.value = true;
  } finally {
    loading.value = false;
  }
}

onMounted(load);

/* ============================== 视口：缩放 / 平移 / 适应 ============================== */

/** 把整张图缩放到恰好铺满画布（上限 1:1，小图不放大糊字） */
function fitView(): void {
  const el = canvasEl.value;
  const bounds = graphBounds(model.value);
  if (!el || !bounds || bounds.w <= 0 || bounds.h <= 0) return;
  const pad = 24;
  const k = Math.min((el.clientWidth - pad * 2) / bounds.w, (el.clientHeight - pad * 2) / bounds.h, 1);
  const safeK = Math.max(0.15, k);
  view.value = {
    k: safeK,
    tx: el.clientWidth / 2 - (bounds.minX + bounds.w / 2) * safeK,
    ty: el.clientHeight / 2 - (bounds.minY + bounds.h / 2) * safeK
  };
}

/** 工具条「适应画布」：重新自动跟随视口尺寸 */
function resetView(): void {
  userAdjusted.value = false;
  fitView();
}

/** 以画布中心为锚点的按钮缩放 */
function zoomBy(factor: number): void {
  const el = canvasEl.value;
  if (!el) return;
  userAdjusted.value = true;
  const cx = el.clientWidth / 2;
  const cy = el.clientHeight / 2;
  const k = Math.min(2.5, Math.max(0.15, view.value.k * factor));
  view.value = {
    k,
    tx: cx - ((cx - view.value.tx) / view.value.k) * k,
    ty: cy - ((cy - view.value.ty) / view.value.k) * k
  };
}

/** 滚轮缩放：保持光标下的图坐标不动；触控板捏合（ctrlKey）加大步长 */
function onWheel(e: WheelEvent): void {
  const el = canvasEl.value;
  if (!el) return;
  userAdjusted.value = true;
  const rect = el.getBoundingClientRect();
  const cx = e.clientX - rect.left;
  const cy = e.clientY - rect.top;
  const step = e.ctrlKey ? 0.01 : 0.0015;
  const k = Math.min(2.5, Math.max(0.15, view.value.k * Math.exp(-e.deltaY * step)));
  view.value = {
    k,
    tx: cx - ((cx - view.value.tx) / view.value.k) * k,
    ty: cy - ((cy - view.value.ty) / view.value.k) * k
  };
}

/** 位移超过 4px 视为拖拽，落点节点不触发跳转（与全局面板拖动阈值口径一致） */
const DRAG_THRESHOLD = 4;
let dragOrigin = { x: 0, y: 0, tx: 0, ty: 0 };
let dragMoved = false;

function onPointerDown(e: PointerEvent): void {
  if (e.pointerType === 'mouse' && e.button !== 0) return;
  panning.value = true;
  dragMoved = false;
  dragOrigin = { x: e.clientX, y: e.clientY, tx: view.value.tx, ty: view.value.ty };
}

function onPointerMove(e: PointerEvent): void {
  if (!panning.value) return;
  const dx = e.clientX - dragOrigin.x;
  const dy = e.clientY - dragOrigin.y;
  if (!dragMoved && Math.abs(dx) + Math.abs(dy) <= DRAG_THRESHOLD) return;
  if (!dragMoved) {
    dragMoved = true;
    // 确认是拖拽之后才接管指针：setPointerCapture 会把兼容的 mouseup/click 落点
    // 改写到捕获元素（画布）上，一按下就捕获会让节点 <g> 的 @click 收不到事件；
    // 而拖出画布边界后仍需继续收到 move，所以这一步也不能省。
    (e.currentTarget as Element).setPointerCapture(e.pointerId);
  }
  view.value = { ...view.value, tx: dragOrigin.tx + dx, ty: dragOrigin.ty + dy };
}

function onPointerUp(): void {
  panning.value = false;
}

// 画布尺寸变化：用户没手动调过视口时自动重新适应，避免大屏切小屏图谱出界。
// 用 ref 回调而不是 onMounted 一次性 observe —— 画布容器本身是 v-if 出来的，
// 首次挂载时它还不存在，v-if 翻转后才会有元素进来。
let resizeObserver: ResizeObserver | null = null;

function setCanvasEl(el: Element | ComponentPublicInstance | null): void {
  canvasEl.value = el instanceof Element ? el : null;
  resizeObserver?.disconnect();
  resizeObserver = null;
  if (el && typeof ResizeObserver !== 'undefined') {
    resizeObserver = new ResizeObserver(() => {
      if (!userAdjusted.value) fitView();
    });
    resizeObserver.observe(el);
  }
}

onBeforeUnmount(() => {
  resizeObserver?.disconnect();
  resizeObserver = null;
});

/* ============================== 连线几何 ============================== */

interface EdgeEnds {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

/** 端点贴在两卡相向的边沿：目标在右则「右缘出发、左缘接入」，镜像同理 */
function edgeEnds(edge: GraphEdge): EdgeEnds | null {
  const from = nodeById.value.get(edge.from);
  const to = nodeById.value.get(edge.to);
  if (!from || !to) return null;
  const toRight = to.x >= from.x;
  return {
    x1: toRight ? from.x + from.w / 2 : from.x - from.w / 2,
    y1: from.y,
    x2: toRight ? to.x - to.w / 2 : to.x + to.w / 2,
    y2: to.y
  };
}

/** 三次贝塞尔；水平控制柄让线在中段平缓过渡，垂直落差再大也不穿卡片 */
function edgePath(edge: GraphEdge): string {
  const ends = edgeEnds(edge);
  if (!ends) return '';
  const { x1, y1, x2, y2 } = ends;
  const bow = Math.max(48, Math.abs(x2 - x1) / 2) * Math.sign(x2 - x1 || 1);
  return `M${x1},${y1} C${x1 + bow},${y1} ${x2 - bow},${y2} ${x2},${y2}`;
}

/** 该贝塞尔在 t=0.5 处恰为端点均值，标签直接放中点 */
function edgeLabelPos(edge: GraphEdge): { x: number; y: number } | null {
  const ends = edgeEnds(edge);
  if (!ends) return null;
  return { x: (ends.x1 + ends.x2) / 2, y: (ends.y1 + ends.y2) / 2 - 6 };
}

/* ============================== 卡片内部排版 ============================== */

/** 首行标题基线：带角标的 KR 卡下移 8px 给角标让位 */
function titleStartY(node: GraphNode): number {
  return -node.h / 2 + (node.badge ? 32 : 24);
}

function metaY(node: GraphNode): number {
  return titleStartY(node) + node.titleLines.length * 17 + 3;
}

function barTopY(node: GraphNode): number {
  return node.h / 2 - 14;
}

/** 进度条填充宽：按 0-100 钳位，后端偶发脏值不画爆卡片 */
function barWidth(node: GraphNode): number {
  const pct = Math.min(100, Math.max(0, node.progress ?? 0));
  return ((node.w - 28) * pct) / 100;
}

/** 角标胶囊宽：近似按 6.6px/字符估算，再钳到卡宽内 */
function badgeWidth(node: GraphNode): number {
  const text = node.badge ?? '';
  return Math.min(node.w - 20, text.length * 6.6 + 16);
}

/* ============================== 节点跳转 ============================== */

/**
 * 解析站内路由 → 浏览器地址。
 *
 * 20261110-chenweihua：图谱点节点一律**新开窗口**，图谱本身留在原地 ——
 * 这张图的价值是「一眼看清结构」，任何一次跳转都不该把它冲掉，
 * 看完详情回来还得重新选目标、重新缩放平移。
 * 用 router.resolve 而不是手拼 URL：项目 router 的 history/hash 模式由运行期选择，
 * 手拼 `${origin}/xxx` 在 hash 模式下会 404，resolve 出来的 href 两种模式都正确。
 */
function openInNewWindow(to: Parameters<typeof router.resolve>[0]): void {
  window.open(router.resolve(to).href, '_blank', 'noopener');
}

/** 节点类型 → 原详情页；拖拽后的 click 被 dragMoved 吃掉，不会误跳 */
function openNode(node: GraphNode): void {
  if (dragMoved) return;
  switch (node.kind) {
    case 'cycle':
      openInNewWindow({ path: '/okr/cycle' });
      break;
    case 'objective':
      openInNewWindow({ path: '/okr/objective/detail', query: { id: node.refId } });
      break;
    case 'keyResult':
      openInNewWindow({ path: '/okr/key-result/detail', query: { id: node.refId } });
      break;
    case 'task':
      openInNewWindow({ path: `/collab-task/report/detail/${node.refId}` });
      break;
    case 'project':
      openInNewWindow({ path: `/project/management/detail/${node.refId}` });
      break;
    default:
      // kind 联合已全部覆盖，此分支仅为 lint 兜底：未来新增类型时静默不跳，不误进别的详情
      break;
  }
}
</script>

<template>
  <div class="okr-graph-page">
    <!-- 工具条：返回 / 标题 / 图例 / 视口操作 -->
    <div class="okr-graph__toolbar" role="none">
      <NButton size="small" @click="router.back()">返回</NButton>
      <h2 class="okr-graph__title">OKR 关系图谱</h2>

      <div class="okr-graph__legend" role="none">
        <span class="okr-graph__legend-group">
          <i class="okr-graph__line-sample okr-graph__line-sample--solid" />
          执行链路
        </span>
        <span class="okr-graph__legend-group">
          <i class="okr-graph__line-sample okr-graph__line-sample--dashed" />
          对齐 / 周期
        </span>
        <span class="okr-graph__legend-sep">|</span>
        <span class="okr-graph__legend-group">
          <i class="okr-graph__dot okr-graph__dot--success" />
          完成
        </span>
        <span class="okr-graph__legend-group">
          <i class="okr-graph__dot okr-graph__dot--primary" />
          ≥70%
        </span>
        <span class="okr-graph__legend-group">
          <i class="okr-graph__dot okr-graph__dot--warning" />
          ≥40%
        </span>
        <span class="okr-graph__legend-group">
          <i class="okr-graph__dot okr-graph__dot--danger" />
          &lt;40%
        </span>
      </div>

      <div class="okr-graph__viewport-btns" role="none">
        <NButton size="tiny" @click="zoomBy(1 / 1.25)">－</NButton>
        <NButton size="tiny" @click="zoomBy(1.25)">＋</NButton>
        <NButton size="tiny" @click="resetView()">适应画布</NButton>
      </div>
    </div>

    <!-- 画布：拖拽平移、滚轮缩放；加载中/失败时不渲染半成品 -->
    <div
      v-if="!loading && !failed"
      :ref="setCanvasEl"
      class="okr-graph__canvas"
      :class="{ 'is-panning': panning }"
      role="none"
      @wheel.prevent="onWheel"
      @pointerdown="onPointerDown"
      @pointermove="onPointerMove"
      @pointerup="onPointerUp"
      @pointercancel="onPointerUp"
    >
      <svg class="okr-graph__svg">
        <g :transform="`translate(${view.tx},${view.ty}) scale(${view.k})`">
          <!-- 连线先画：压在所有卡片下面，交叉时不遮文字 -->
          <g
            v-for="edge in model.edges"
            :key="edge.id"
            class="okr-graph__edge"
            :class="`okr-graph__edge--${edge.kind}`"
          >
            <path :d="edgePath(edge)" />
            <text v-if="edge.label && edgeLabelPos(edge)" :x="edgeLabelPos(edge)!.x" :y="edgeLabelPos(edge)!.y">
              {{ edge.label }}
            </text>
          </g>

          <g
            v-for="node in model.nodes"
            :key="node.id"
            class="okr-graph__node"
            :class="[
              `okr-graph__node--${node.kind}`,
              `okr-graph__node--${node.tone}`,
              { 'okr-graph__node--main': node.main }
            ]"
            :transform="`translate(${node.x},${node.y})`"
            role="none"
            @click="openNode(node)"
          >
            <rect class="okr-graph__card" :x="-node.w / 2" :y="-node.h / 2" :width="node.w" :height="node.h" rx="8" />

            <text class="okr-graph__title" :x="-node.w / 2 + 14">
              <tspan
                v-for="(line, index) in node.titleLines"
                :key="index"
                :x="-node.w / 2 + 14"
                :y="titleStartY(node) + index * 17"
              >
                {{ line }}
              </tspan>
            </text>

            <text v-if="node.meta" class="okr-graph__meta" :x="-node.w / 2 + 14" :y="metaY(node)">{{ node.meta }}</text>

            <template v-if="node.progress !== null">
              <text class="okr-graph__pct" :x="node.w / 2 - 14" :y="metaY(node)" text-anchor="end">
                {{ Math.round(node.progress) }}%
              </text>
              <rect
                class="okr-graph__track"
                :x="-node.w / 2 + 14"
                :y="barTopY(node)"
                :width="node.w - 28"
                height="4"
                rx="2"
              />
              <rect
                class="okr-graph__bar"
                :x="-node.w / 2 + 14"
                :y="barTopY(node)"
                :width="barWidth(node)"
                height="4"
                rx="2"
              />
            </template>

            <!-- KR 打卡角标：次数 + 最近信心度，不单独画节点，图面保持克制 -->
            <g v-if="node.badge" class="okr-graph__badge">
              <rect
                :x="node.w / 2 - 10 - badgeWidth(node)"
                :y="-node.h / 2 + 8"
                :width="badgeWidth(node)"
                height="18"
                rx="9"
              />
              <text :x="node.w / 2 - 10 - badgeWidth(node) / 2" :y="-node.h / 2 + 21" text-anchor="middle">
                {{ node.badge }}
              </text>
            </g>
          </g>
        </g>
      </svg>
    </div>

    <div v-else-if="failed" class="okr-graph__empty">
      <EmptyState description="缺少目标参数或目标不存在，无法生成关系图谱" />
      <NButton size="small" type="primary" @click="router.push({ path: '/okr/objective' })">去目标列表</NButton>
    </div>
    <div v-else class="okr-graph__loading">
      <div class="okr-graph__loading-dot" />
      <span>图谱加载中…</span>
    </div>
  </div>
</template>

<style scoped>
/* 全部走 var(--okr-*) 主题令牌（OKR 模块有禁止硬编码色值的 grep 门禁），
   卡片底色 / 描边 / 文字自动跟随明暗主题 */
.okr-graph-page {
  display: flex;
  flex-direction: column;
  /* 框架内容区布局：用 100% 而不是 100vh，双模式页约定 */
  height: 100%;
  min-height: 420px;
  font-family: var(--okr-font-family);
}

.okr-graph__toolbar {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px 14px;
  padding: 2px 0 12px;
}

.okr-graph__title {
  margin: 0;
  font-size: 16px;
  font-weight: 600;
  color: var(--okr-text);
}

.okr-graph__legend {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-left: 8px;
  font-size: 11px;
  color: var(--okr-text-secondary);
}

.okr-graph__legend-group {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  white-space: nowrap;
}

.okr-graph__legend-sep {
  color: var(--okr-border-strong);
}

.okr-graph__line-sample {
  display: inline-block;
  width: 20px;
  border-top: 2px solid var(--okr-primary);
}

.okr-graph__line-sample--dashed {
  border-top-style: dashed;
  border-top-color: var(--okr-text-tertiary);
}

.okr-graph__dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  display: inline-block;
}

.okr-graph__dot--success {
  background: var(--okr-success);
}
.okr-graph__dot--primary {
  background: var(--okr-primary);
}
.okr-graph__dot--warning {
  background: var(--okr-warning);
}
.okr-graph__dot--danger {
  background: var(--okr-danger);
}

.okr-graph__viewport-btns {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-left: auto;
}

.okr-graph__canvas {
  position: relative;
  flex: 1;
  min-height: 0;
  overflow: hidden;
  /* 图谱自己处理 pointerdown/move 平移，禁掉浏览器原生滑动手势，触摸板上拖拽才不会被滚动吞掉 */
  touch-action: none;
  background: var(--okr-surface-muted);
  border: 1px solid var(--okr-border);
  border-radius: 12px;
  cursor: grab;
}

.okr-graph__canvas.is-panning {
  cursor: grabbing;
}

.okr-graph__svg {
  display: block;
  width: 100%;
  height: 100%;
}

/* ---------- 连线 ---------- */

.okr-graph__edge path {
  fill: none;
  stroke: var(--okr-primary);
  stroke-width: 1.5;
  stroke-opacity: 0.4;
}

/* 对齐/周期用虚线灰，和「实线=执行、虚线=关系」的图例对应 */
.okr-graph__edge--cycle path,
.okr-graph__edge--align path,
.okr-graph__edge--sub path {
  stroke: var(--okr-text-tertiary);
  stroke-opacity: 0.55;
  stroke-dasharray: 5 5;
}

.okr-graph__edge text {
  font-size: 10px;
  fill: var(--okr-text-secondary);
  /* 描一圈底色把线从文字下顶开，避免加背景矩形 */
  stroke: var(--okr-surface);
  stroke-width: 4;
  paint-order: stroke;
  text-anchor: middle;
}

/* ---------- 节点卡片 ---------- */

.okr-graph__node {
  cursor: pointer;
}

.okr-graph__card {
  fill: var(--okr-surface);
  stroke: var(--okr-border-strong);
  stroke-width: 1;
  transition: stroke 0.15s ease;
}

.okr-graph__node:hover .okr-graph__card {
  stroke: var(--okr-primary);
}

/* 主目标：蓝色加粗描边 + 极淡的蓝色卡底，一眼锁定图谱中心 */
.okr-graph__node--main .okr-graph__card {
  stroke: var(--okr-primary);
  stroke-width: 2;
  fill: var(--okr-primary-subtle);
}

.okr-graph__title {
  font-size: 13px;
  font-weight: 500;
  fill: var(--okr-text);
}

.okr-graph__node--main .okr-graph__title {
  font-size: 15px;
  font-weight: 600;
}

.okr-graph__meta {
  font-size: 11px;
  fill: var(--okr-text-tertiary);
}

.okr-graph__pct {
  font-size: 12px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
}

.okr-graph__track {
  fill: var(--okr-surface-muted);
}

.okr-graph__bar {
  fill: var(--okr-border-strong);
}

/* 色档：条与百分比同色，档位语义和详情页加权分保持一致 */
.okr-graph__node--primary .okr-graph__bar,
.okr-graph__node--primary .okr-graph__pct {
  fill: var(--okr-primary);
}
.okr-graph__node--success .okr-graph__bar,
.okr-graph__node--success .okr-graph__pct {
  fill: var(--okr-success);
}
.okr-graph__node--warning .okr-graph__bar,
.okr-graph__node--warning .okr-graph__pct {
  fill: var(--okr-warning);
}
.okr-graph__node--danger .okr-graph__bar,
.okr-graph__node--danger .okr-graph__pct {
  fill: var(--okr-danger);
}
.okr-graph__node--info .okr-graph__bar,
.okr-graph__node--info .okr-graph__pct {
  fill: var(--okr-text-tertiary);
}

.okr-graph__badge rect {
  fill: var(--okr-primary-subtle);
  stroke: var(--okr-border);
}

.okr-graph__badge text {
  font-size: 10px;
  fill: var(--okr-primary-hover);
}

/* ---------- 非画布态 ---------- */

.okr-graph__empty,
.okr-graph__loading {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 14px;
  flex: 1;
  min-height: 320px;
  font-size: 12px;
  color: var(--okr-text-secondary);
}

.okr-graph__loading-dot {
  width: 14px;
  height: 14px;
  border-radius: 50%;
  background: var(--okr-primary);
  animation: okr-graph-pulse 1s ease-in-out infinite;
}

@keyframes okr-graph-pulse {
  50% {
    opacity: 0.3;
  }
}

@media (max-width: 768px) {
  .okr-graph__legend {
    display: none;
  }
}
</style>
