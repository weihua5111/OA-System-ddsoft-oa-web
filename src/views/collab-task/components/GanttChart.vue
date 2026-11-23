<script setup lang="ts">
/**
 * 自研甘特图（§6.3.1 / §6.3.7，F-P4-04 窗口化分片渲染）
 *
 * 实现能力（不依赖第三方甘特库，§13.1）：
 * - 日/周/月三档时间轴缩放；
 * - 任务条：状态着色（逾期红/预警黄/阻塞斜纹）、进度填充、里程碑菱形（分 1/2 级）、基线对比双条；
 * - 依赖箭头：FS/SS/FF/SF 四种类型（§8.4 兼容 frappe-gantt 语义，可无缝替换内核）；
 * - CPM 关键路径高亮：消费 GanttNode.totalFloat/critical（由 mock store 计算，§6.3.7①）；
 * - 交互：点击任务条选择、悬停显示浮动信息。
 *
 * F-P4-04 性能优化（万级任务）：
 * - 采用窗口化虚拟滚动（vertical windowing + 上下占位），仅渲染可视区 ± 缓冲行，
 *   任务条 DOM 数量恒定在「视口行数 + 2×缓冲」，万级数据依然流畅；
 * - 依赖箭头坐标用「行号索引 Map」O(1) 查表，规避 O(n) findIndex；
 * - 时间刻度/网格线按时间列渲染（数量取决于日期跨度而非任务数），不随任务量增长。
 */
import { computed, onBeforeUnmount, onMounted, ref, shallowRef } from 'vue';
import { NCard, NEmpty, NRadioButton, NRadioGroup, NTag } from 'naive-ui';
import type { Dependency, GanttNode } from '@/types/api/collab-task';
import { TASK_STATUS_COLOR, TASK_STATUS_LABEL } from '@/types/api/collab-task';

const props = withDefaults(
  defineProps<{
    nodes: GanttNode[];
    deps?: Dependency[];
    projectId?: string;
    height?: string;
    /** P2-07：基线快照（taskId → 计划起止），渲染双条对比 */
    baseline?: Record<string, { start?: string; end?: string }>;
  }>(),
  { deps: () => [], height: '600px', baseline: () => ({}) }
);

const emit = defineEmits<{
  (e: 'select', id: string): void;
  /** P2-08：拖拽改期（天偏移已换算为日期） */
  (e: 'reschedule', id: string, start: string | undefined, end: string | undefined): void;
  /** P2-08：从任务条右侧圆点拖到另一任务条建立依赖 */
  (e: 'create-dep', fromId: string, toId: string): void;
}>();

// 20261116-chenweihua：T0-08 演示层移除，逾期判定按原口径内联（终态/暂停不算逾期，
// 计划结束早于今天且进度未满即逾期）；原本 import 自 mock/store，禁止演示代码进生产。
function isOverdue(t: GanttNode): boolean {
  if (t.status === 'DONE' || t.status === 'CANCELLED' || t.status === 'VOID' || t.status === 'PAUSED') return false;
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  const today = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
  return Boolean(t.planEnd) && (t.planEnd as string) < today && t.progress < 100;
}

/* ===== P2-08 拖拽改期 / 拖拽建依赖 ===== */
type Mode = 'day' | 'week' | 'month';
const mode = ref<Mode>('week');
/** 列宽（像素） */
const colW = computed(() => (mode.value === 'day' ? 36 : mode.value === 'week' ? 90 : 120));

const dragState = ref<{ id: string; startX: number; delta: number; mode: 'move' | 'dep' } | null>(null);
/** 拖拽结束时间戳：pointerup 后浏览器仍派发 click，300ms 内忽略以免误触详情（审计 B2） */
let lastDragEnd = 0;

function onBarClick(r: Row) {
  if (Date.now() - lastDragEnd < 300) return;
  emit('select', r.id);
}

function shiftDate(d: string | undefined, days: number): string | undefined {
  if (!d) return d;
  const dt = new Date(d);
  dt.setDate(dt.getDate() + days);
  return dt.toISOString().slice(0, 10);
}

function onBarPointerDown(e: PointerEvent, r: Row) {
  if (e.button !== 0) return;
  dragState.value = { id: r.id, startX: e.clientX, delta: 0, mode: 'move' };
  (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
}

function onBarPointerMove(e: PointerEvent) {
  if (!dragState.value || dragState.value.mode !== 'move') return;
  dragState.value.delta = Math.round((e.clientX - dragState.value.startX) / colW.value);
}

function onBarPointerUp(r: Row) {
  const st = dragState.value;
  dragState.value = null;
  if (!st || st.mode !== 'move' || st.delta === 0) return;
  lastDragEnd = Date.now();
  emit('reschedule', r.id, shiftDate(r.planStart, st.delta), shiftDate(r.planEnd, st.delta));
}

function onDepHandleDown(e: PointerEvent, r: Row) {
  e.stopPropagation();
  dragState.value = { id: r.id, startX: e.clientX, delta: 0, mode: 'dep' };
  (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
}

function onDepHandleUp(e: PointerEvent, r: Row) {
  const st = dragState.value;
  dragState.value = null;
  if (!st || st.mode !== 'dep') return;
  const target = document.elementFromPoint(e.clientX, e.clientY)?.closest('[data-task-id]');
  const toId = target?.getAttribute('data-task-id');
  if (toId && toId !== r.id) emit('create-dep', toId, r.id);
}

function barDragStyle(r: Row): Record<string, string> {
  if (dragState.value?.id === r.id && dragState.value.mode === 'move' && dragState.value.delta !== 0) {
    return { transform: `translateX(${dragState.value.delta * colW.value}px)`, zIndex: '5' };
  }
  return {};
}

const ROW_H = 36;
const HEADER_H = 30;
const LEFT_W = 320;
/** 可视窗口上下缓冲行数（避免快速滚动时闪白） */
const BUFFER = 15;

/** 垂直滚动容器引用 / 状态 */
const scrollRef = shallowRef<HTMLElement | null>(null);
const scrollTop = ref(0);
const viewH = ref(0);
let rafId = 0;

/** 滚动处理（rAF 节流，避免高频率滚动导致重复渲染） */
function onScroll(e: Event) {
  if (rafId) return;
  rafId = requestAnimationFrame(() => {
    rafId = 0;
    const el = e.target as HTMLElement;
    scrollTop.value = el.scrollTop;
    viewH.value = el.clientHeight;
  });
}

/** 观测容器尺寸（保证首次渲染即有 viewH） */
let ro: ResizeObserver | undefined;
function bindObserver() {
  ro?.disconnect();
  const el = scrollRef.value;
  if (!el || typeof ResizeObserver === 'undefined') {
    viewH.value = 600;
    return;
  }
  ro = new ResizeObserver(() => {
    viewH.value = el.clientHeight;
  });
  ro.observe(el);
}
onMounted(bindObserver);
onBeforeUnmount(() => {
  ro?.disconnect();
  if (rafId) cancelAnimationFrame(rafId);
});

/** 扁平化树（含缩进层级） */
interface Row extends GanttNode {
  depth: number;
  hidden: boolean;
}
const rows = computed<Row[]>(() => {
  const out: Row[] = [];
  const walk = (list: GanttNode[], depth: number, parentHidden = false) => {
    list.forEach(n => {
      const hidden = parentHidden || n.status === 'DONE';
      out.push({ ...n, depth, hidden });
      if (n.children?.length) walk(n.children, depth + 1, hidden);
    });
  };
  walk(props.nodes, 0);
  return out;
});

/** 行号索引 Map：依赖坐标 O(1) 查表（F-P4-04） */
const rowIndex = computed(() => {
  const m = new Map<string, number>();
  rows.value.forEach((r, i) => m.set(r.id, i));
  return m;
});

/** 可视窗口 [start, end]（含缓冲，基于滚动位置与视口高度） */
const visible = computed(() => {
  const total = rows.value.length;
  if (!total) return { start: 0, end: -1 };
  const top = Math.max(0, Math.floor((scrollTop.value - HEADER_H) / ROW_H) - BUFFER);
  const vh = Math.max(viewH.value || 600, 10);
  const bottom = Math.min(total - 1, Math.ceil((scrollTop.value + vh - HEADER_H) / ROW_H) + BUFFER);
  return { start: top, end: bottom >= top ? bottom : top };
});

/** 仅渲染可视窗口的行（保留全局行号 i 用于绝对定位） */
const renderRows = computed<{ r: Row; i: number }[]>(() => {
  const { start, end } = visible.value;
  const list: { r: Row; i: number }[] = [];
  for (let i = start; i <= end; i++) list.push({ r: rows.value[i], i });
  return list;
});

const totalHeight = computed(() => HEADER_H + rows.value.length * ROW_H);

/** 时间范围（带 3 天边距） */
const range = computed(() => {
  const times = rows.value
    .map(r => [new Date(r.planStart || Date.now()).getTime(), new Date(r.planEnd || Date.now()).getTime()])
    .flat();
  const min = Math.min(...times) - 3 * 86400000;
  const max = Math.max(...times) + 3 * 86400000;
  return { min: new Date(min), max: new Date(max) };
});

/** 时间刻度列 */
interface Col {
  label: string;
  start: Date;
  end: Date;
}
const cols = computed<Col[]>(() => {
  const { min, max } = range.value;
  const list: Col[] = [];
  const cur = new Date(min);
  if (mode.value === 'day') {
    while (cur <= max) {
      const c = new Date(cur);
      list.push({ label: `${c.getMonth() + 1}/${c.getDate()}`, start: c, end: new Date(c.getTime() + 86400000) });
      cur.setDate(cur.getDate() + 1);
    }
  } else if (mode.value === 'week') {
    while (cur <= max) {
      const c = new Date(cur);
      const end = new Date(c.getTime() + 7 * 86400000);
      list.push({ label: `W${weekOf(c)}`, start: c, end });
      cur.setDate(cur.getDate() + 7);
    }
  } else {
    while (cur <= max) {
      const c = new Date(cur);
      const end = new Date(c.getFullYear(), c.getMonth() + 1, 1);
      list.push({ label: `${c.getFullYear()}-${c.getMonth() + 1}`, start: c, end });
      cur.setMonth(cur.getMonth() + 1);
    }
  }
  return list;
});

const axisWidth = computed(() => cols.value.length * colW.value);

/** 时刻 → X 坐标 */
function xOf(date?: string): number {
  if (!date) return 0;
  const t = new Date(date).getTime();
  const start = range.value.min.getTime();
  const end = range.value.max.getTime();
  return ((t - start) / (end - start)) * axisWidth.value;
}

/** 任务条样式（状态着色：逾期红/预警黄/阻塞斜纹） */
function barStyle(r: Row) {
  const overdue = isOverdue(r);
  const blocked = Boolean(r.blockReason);
  const color = overdue ? '#d03050' : blocked ? '#f0a020' : TASK_STATUS_COLOR[r.status] || '#909399';
  const left = xOf(r.planStart);
  const width = Math.max(10, xOf(r.planEnd) - left);
  return {
    left: `${left}px`,
    width: `${width}px`,
    background: blocked
      ? `repeating-linear-gradient(45deg, ${color}66, ${color}66 4px, ${color}22 4px, ${color}22 8px)`
      : `${color}33`,
    borderColor: color,
    borderStyle: 'solid',
    borderWidth: '1px'
  };
}

/** 进度填充 */
function progressStyle(r: Row) {
  const color = isOverdue(r) ? '#d03050' : TASK_STATUS_COLOR[r.status] || '#909399';
  return { width: `${Math.min(100, r.progress)}%`, background: color };
}

/** 里程碑菱形（一级 14px / 二级 10px） */
function milestoneStyle(r: Row) {
  const left = xOf(r.planStart);
  const size = r.milestoneLevel === 1 ? 14 : 10;
  return { left: `${left - size / 2}px`, top: `${ROW_H / 2 - size / 2}px`, width: `${size}px`, height: `${size}px` };
}

/** 周序号 */
function weekOf(d: Date): number {
  const jan1 = new Date(d.getFullYear(), 0, 1);
  return Math.ceil(((d.getTime() - jan1.getTime()) / 86400000 + jan1.getDay() + 1) / 7);
}

/** 依赖箭头路径（FS 前驱尾→后继头；SS 前驱头→后继头；FF 前驱尾→后继尾；SF 前驱头→后继尾） */
function depPath(d: Dependency): string | null {
  const i1 = rowIndex.value.get(d.targetId);
  const i2 = rowIndex.value.get(d.taskId);
  if (i1 === undefined || i2 === undefined) return null;
  const r1 = rows.value[i1];
  const r2 = rows.value[i2];
  const x1 = d.type === 'SS' || d.type === 'SF' ? xOf(r1.planStart) : xOf(r1.planEnd);
  const x2 = d.type === 'SS' || d.type === 'FS' ? xOf(r2.planStart) : xOf(r2.planEnd);
  const y1 = i1 * ROW_H + ROW_H / 2;
  const y2 = i2 * ROW_H + ROW_H / 2;
  const midX = (x1 + x2) / 2;
  return `M${x1} ${y1} L${midX} ${y1} L${midX} ${y2} L${x2} ${y2}`;
}
</script>

<template>
  <NCard size="small" :bordered="true">
    <!-- 工具栏：缩放 + 图例 -->
    <div style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 10px">
      <NRadioGroup v-model:value="mode" size="small">
        <NRadioButton value="day">日</NRadioButton>
        <NRadioButton value="week">周</NRadioButton>
        <NRadioButton value="month">月</NRadioButton>
      </NRadioGroup>
      <div style="display: flex; gap: 8px; font-size: 12px">
        <NTag size="small" :bordered="false" :color="{ color: '#d030501a', textColor: '#d03050' }">逾期</NTag>
        <NTag size="small" :bordered="false" :color="{ color: '#f0a0201a', textColor: '#f0a020' }">阻塞/预警</NTag>
        <NTag size="small" :bordered="false" :color="{ color: '#2080f01a', textColor: '#2080f0' }">关键路径</NTag>
        <NTag size="small" :bordered="false" :color="{ color: '#18a0581a', textColor: '#18a058' }">里程碑</NTag>
      </div>
    </div>

    <NEmpty v-if="!rows.length" description="暂无任务" />
    <!-- 单滚动容器承载行/右时间轴：垂直窗口化分片 + 水平随总宽度滚动 -->
    <div
      v-else
      ref="scrollRef"
      :style="{
        overflow: 'auto',
        border: '1px solid var(--line-color, #ececec)',
        borderRadius: '6px',
        height: props.height
      }"
      @scroll="onScroll"
    >
      <!-- 内层行布局：总高度由 rows 撑起，保证滚动条真实等于任务总量 -->
      <div :style="{ display: 'flex', height: totalHeight + 'px', width: LEFT_W + axisWidth + 'px' }">
        <!-- 左侧任务列表（上/下占位 + 可视行） -->
        <div
          :style="{
            width: LEFT_W + 'px',
            minWidth: LEFT_W + 'px',
            borderRight: '1px solid var(--line-color, #ececec)'
          }"
        >
          <div
            :style="{
              height: HEADER_H + 'px',
              lineHeight: HEADER_H + 'px',
              paddingLeft: '12px',
              fontWeight: 600,
              borderBottom: '1px solid var(--line-color, #ececec)'
            }"
          >
            任务
          </div>
          <div :style="{ height: visible.start * ROW_H + 'px' }" />
          <div
            v-for="{ r, i } in renderRows"
            :key="r.id"
            :style="{
              height: ROW_H + 'px',
              lineHeight: ROW_H + 'px',
              paddingLeft: 12 + r.depth * 18 + 'px',
              borderBottom: '1px solid #f5f5f5',
              cursor: 'pointer'
            }"
            role="button"
            tabindex="0"
            @click="onBarClick(r)"
            @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
            @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
          >
            <span style="font-size: 13px">{{ r.title }}</span>
            <span style="font-size: 11px; color: #999; margin-left: 6px">{{ r.progress }}%</span>
          </div>
          <div :style="{ height: Math.max(0, rows.length - 1 - visible.end) * ROW_H + 'px' }" />
        </div>

        <!-- 右侧时间轴（绝对定位；仅渲染可视条目，其余为矢量/占位） -->
        <div :style="{ position: 'relative', minWidth: axisWidth + 'px', height: totalHeight + 'px' }">
          <!-- 表头刻度 -->
          <div
            :style="{
              position: 'absolute',
              top: 0,
              left: 0,
              height: HEADER_H + 'px',
              display: 'flex',
              width: axisWidth + 'px',
              borderBottom: '1px solid var(--line-color, #ececec)'
            }"
          >
            <div
              v-for="(c, i) in cols"
              :key="i"
              :style="{
                width: colW + 'px',
                minWidth: colW + 'px',
                borderLeft: i ? '1px solid var(--line-color, #f0f0f0)' : 'none',
                fontSize: 11,
                lineHeight: HEADER_H + 'px',
                textAlign: 'center'
              }"
            >
              {{ c.label }}
            </div>
          </div>
          <!-- 垂直网格线（按时间列，非任务数） -->
          <div
            v-for="(c, i) in cols"
            :key="'g' + i"
            :style="{
              position: 'absolute',
              left: i * colW + 'px',
              top: HEADER_H + 'px',
              width: '1px',
              height: rows.length * ROW_H + 'px',
              background: 'var(--line-color, #f7f7f7)'
            }"
          />
          <!-- 任务条（仅可视窗口） -->
          <template v-for="{ r, i } in renderRows" :key="'b' + r.id">
            <!-- P2-07 基线条（主条下方灰条，偏差一眼可见） -->
            <div
              v-if="baseline[r.id] && (baseline[r.id].start || baseline[r.id].end)"
              :style="{
                position: 'absolute',
                height: '5px',
                borderRadius: '3px',
                background: '#90939966',
                left: xOf(baseline[r.id].start || baseline[r.id].end) + 'px',
                width:
                  Math.max(
                    6,
                    xOf(baseline[r.id].end || baseline[r.id].start) - xOf(baseline[r.id].start || baseline[r.id].end)
                  ) + 'px',
                top: HEADER_H + i * ROW_H + ROW_H - 9 + 'px'
              }"
              :title="`基线：${baseline[r.id].start || '?'} ~ ${baseline[r.id].end || '?'}`"
            />
            <div
              :data-task-id="r.id"
              :style="{
                position: 'absolute',
                height: ROW_H - 14 + 'px',
                borderRadius: '4px',
                overflow: 'visible',
                cursor: 'pointer',
                ...barStyle(r),
                ...barDragStyle(r),
                top: HEADER_H + i * ROW_H + 4 + 'px',
                boxShadow: r.critical ? '0 0 0 2px #2080f033' : 'none',
                opacity: r.hidden ? 0.7 : 1
              }"
              :title="`${r.title} [${TASK_STATUS_LABEL[r.status]}] 进度${r.progress}% 浮动${r.totalFloat}天（拖拽改期，右侧圆点拖出建依赖）`"
              role="button"
              tabindex="0"
              @click="onBarClick(r)"
              @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
              @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
              @pointerdown="onBarPointerDown($event, r)"
              @pointermove="onBarPointerMove"
              @pointerup="onBarPointerUp(r)"
            >
              <div :style="{ height: '100%', borderRadius: '4px', overflow: 'hidden', ...progressStyle(r) }" />
              <!-- 已完成任务给一个明确勾标识：只靠降透明在复盘时难以辨认（20261115-chenweihua） -->
              <span
                v-if="r.status === 'DONE'"
                :style="{
                  position: 'absolute',
                  right: '4px',
                  top: '50%',
                  transform: 'translateY(-50%)',
                  fontSize: '11px',
                  lineHeight: 1,
                  color: '#fff',
                  textShadow: '0 0 2px rgba(0,0,0,0.55)'
                }"
              >
                ✓
              </span>
              <!-- P2-08 依赖拖拽手柄 -->
              <span
                :style="{
                  position: 'absolute',
                  right: '-5px',
                  top: '50%',
                  transform: 'translateY(-50%)',
                  width: '10px',
                  height: '10px',
                  borderRadius: '50%',
                  background: '#f0a020',
                  border: '2px solid #fff',
                  cursor: 'crosshair',
                  zIndex: 6
                }"
                title="拖到另一任务条建立依赖"
                @pointerdown="onDepHandleDown($event, r)"
                @pointerup="onDepHandleUp($event, r)"
                @click.stop
              />
            </div>
            <!-- 里程碑菱形 -->
            <div
              v-if="r.milestone"
              :style="{
                position: 'absolute',
                ...milestoneStyle(r),
                top: HEADER_H + i * ROW_H + 2 + 'px',
                transform: 'rotate(45deg)',
                background: r.milestoneLevel === 1 ? '#f0a020' : '#18a058',
                zIndex: 3
              }"
              :title="`里程碑${r.milestoneLevel}级`"
            />
          </template>
          <!-- 依赖箭头（SVG 覆盖层，全量矢量绘制不占关键 DOM） -->
          <svg
            :width="axisWidth"
            :height="rows.length * ROW_H"
            :style="{ position: 'absolute', top: HEADER_H + 'px', left: 0, pointerEvents: 'none', zIndex: 2 }"
          >
            <path
              v-for="d in deps"
              :key="d.id"
              :d="depPath(d) || ''"
              fill="none"
              stroke="#f0a020"
              stroke-width="1.5"
              stroke-dasharray="4 2"
              marker-end="url(#arrow)"
            />
            <defs>
              <marker id="arrow" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto">
                <path d="M0,0 L8,4 L0,8 z" fill="#f0a020" />
              </marker>
            </defs>
          </svg>
        </div>
      </div>
    </div>
  </NCard>
</template>
