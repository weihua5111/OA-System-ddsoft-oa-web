<script setup lang="ts">
/**
 * 上下级结构图（§6.3.3 树状结构）：自研 SVG 树
 * - 自上而下树形展开父子任务层级；
 * - 节点显示 任务名/负责人/状态/进度；按状态着色；
 * - 支持按层级收起/展开（点击节点切换子分支显隐）。
 */
import { computed, onMounted, ref, watch } from 'vue';
import { NCard, NEmpty, NTag } from 'naive-ui';
import type { GanttNode } from '@/types/api/collab-task';
import { TASK_STATUS_COLOR, TASK_STATUS_LABEL } from '@/types/api/collab-task';

/**
 * F-P4-04 懒分片：任务量较大时默认只展开前 initialExpandedLevel 层，
 * 更深层自动收敛（点击节点再展开），使首屏 DOM 数量可控、万级数据下仍流畅。
 */
const props = withDefaults(defineProps<{ nodes: GanttNode[]; initialExpandedLevel?: number }>(), {
  initialExpandedLevel: 1
});
const emit = defineEmits<{ (e: 'select', id: string): void }>();

/** 收起的分支根 id 集合 */
const collapsed = ref<Set<string>>(new Set());

/** 依据层级初值收敛深层分支（懒分片） */
function syncCollapsed() {
  const s = new Set<string>();
  const walk = (list: GanttNode[], depth: number) => {
    list.forEach(n => {
      if (depth >= props.initialExpandedLevel && (n.children?.length || 0) > 0) s.add(n.id);
      if (n.children?.length) walk(n.children, depth + 1);
    });
  };
  walk(props.nodes, 0);
  collapsed.value = s;
}
onMounted(syncCollapsed);
watch(() => props.nodes, syncCollapsed);

const W = 1000;
const NODE_W = 150;
const NODE_H = 56;
const LEVEL_H = 110;

interface TNode extends GanttNode {
  x: number;
  y: number;
  children: TNode[];
}

/** 计算树布局（同层均分宽度） */
const tree = computed<TNode[]>(() => {
  const roots = props.nodes.filter(n => !n.parentId || !props.nodes.some(p => p.id === n.parentId));
  const out: TNode[] = [];
  const walk = (list: GanttNode[], depth: number, minX: number, maxX: number): number => {
    const n = list.length;
    const step = (maxX - minX) / n;
    list.forEach((t, i) => {
      const center = minX + step * (i + 0.5);
      const node: TNode = { ...t, x: center, y: 40 + depth * LEVEL_H, children: [] };
      out.push(node);
      const isCollapsed = collapsed.value.has(t.id);
      if (t.children?.length && !isCollapsed) {
        walk(t.children, depth + 1, center - step / 2, center + step / 2);
      }
    });
    return n;
  };
  walk(roots, 0, 50, W - 50);
  return out;
});

const links = computed(() => {
  const res: { x1: number; y1: number; x2: number; y2: number }[] = [];
  tree.value.forEach(n => {
    n.children.forEach(c => res.push({ x1: n.x, y1: n.y + NODE_H / 2, x2: c.x, y2: c.y - NODE_H / 2 }));
  });
  return res;
});

function toggleCollapse(id: string) {
  const s = new Set(collapsed.value);
  s.has(id) ? s.delete(id) : s.add(id);
  collapsed.value = s;
}
</script>

<template>
  <NCard size="small" :bordered="true">
    <div style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 8px">
      <span style="font-weight: 600">任务上下级结构图</span>
      <NTag size="small" :bordered="false" :color="{ color: '#18a0581a', textColor: '#18a058' }">
        点击节点收起/展开
      </NTag>
    </div>
    <NEmpty v-if="!tree.length" description="暂无任务" />
    <svg
      v-else
      :width="W"
      :height="Math.max(...tree.map(n => n.y)) + 120"
      :viewBox="`0 0 ${W} ${Math.max(...tree.map(n => n.y)) + 120}`"
      style="max-width: 100%; background: var(--hover-bg-color); border-radius: 6px"
    >
      <!-- 连接线 -->
      <line
        v-for="(l, i) in links"
        :key="'l' + i"
        :x1="l.x1"
        :y1="l.y1"
        :x2="l.x2"
        :y2="l.y2"
        stroke="#d9d9d9"
        stroke-width="1.5"
      />
      <!-- 节点卡片 -->
      <g
        v-for="n in tree"
        :key="n.id"
        :transform="`translate(${n.x - NODE_W / 2}, ${n.y})`"
        style="cursor: pointer"
        @click="
          toggleCollapse(n.id);
          emit('select', n.id);
        "
      >
        <rect
          :width="NODE_W"
          :height="NODE_H"
          rx="8"
          fill="#fff"
          :stroke-width="n.status === 'DONE' ? 1 : 2"
          :stroke="(TASK_STATUS_COLOR as Record<string, string>)[n.status] ?? '#e5e7eb'"
        />
        <text x="10" y="20" font-size="12" font-weight="600">
          {{ n.title.length > 12 ? n.title.slice(0, 12) + '…' : n.title }}
        </text>
        <text x="10" y="38" font-size="11" fill="#666">
          {{ n.assigneeName || '未分配' }}｜{{ TASK_STATUS_LABEL[n.status] }}
        </text>
        <text x="10" y="52" font-size="11" fill="#2080f0">{{ n.progress }}%</text>
        <text v-if="n.children?.length" :x="NODE_W - 12" y="20" font-size="14" fill="#999" text-anchor="middle">
          {{ collapsed.has(n.id) ? '▶' : '▼' }}
        </text>
      </g>
    </svg>
  </NCard>
</template>
