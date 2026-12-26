<script setup lang="ts">
/**
 * 思维导图（§6.3.2 中心辐射）：自研 SVG 渲染
 * - 中心为根任务，子任务按层级径向展开；
 * - 节点颜色区分状态（复用 TASK_STATUS_COLOR）；支持悬停高亮与点击选择；
 * - 导出 PNG 由调用方通过 toDataURL 实现。
 */
import { computed } from 'vue';
import { NCard, NEmpty, NTag } from 'naive-ui';
import type { GanttNode } from '@/types/api/collab-task';
import { TASK_STATUS_COLOR, TASK_STATUS_LABEL } from '@/types/api/collab-task';

/**
 * 懒分片（F-P4-04）：任务量较大时仅展开前 initialExpandedLevel 层，
 * 避免一次性绘制全部子节点导致卡顿；初始默认展开 1 层。
 */
const props = withDefaults(defineProps<{ nodes: GanttNode[]; initialExpandedLevel?: number }>(), {
  initialExpandedLevel: 1
});

const emit = defineEmits<{ (e: 'select', id: string): void }>();

const W = 900;
const H = 600;
const CX = W / 2;
const CY = H / 2;

interface MindNode {
  id: string;
  title: string;
  status: string;
  level: number;
  x: number;
  y: number;
  children: MindNode[];
}

/** 将所有节点扁平化并计算径向坐标 */
const mind = computed<MindNode[]>(() => {
  const roots = props.nodes.filter(n => !n.parentId || !props.nodes.some(p => p.id === n.parentId));
  const out: MindNode[] = [];
  const walk = (list: GanttNode[], level: number, startAngle: number, span: number, parent?: MindNode): void => {
    const n = list.length;
    list.forEach((t, i) => {
      const angle = startAngle + (span * (i + 0.5)) / n;
      const r = 90 + level * 130;
      const node: MindNode = {
        id: t.id,
        title: t.title.length > 8 ? `${t.title.slice(0, 8)}…` : t.title,
        status: t.status,
        level,
        x: CX + r * Math.cos(angle),
        y: CY + r * Math.sin(angle) * 0.7,
        children: []
      };
      if (parent) parent.children.push(node);
      out.push(node);
      // 懒分片：未超过展开层时才递归子节点，避免万级数据一次性全量绘制
      if (t.children?.length && level < props.initialExpandedLevel) {
        const childSpan = Math.min(span / Math.max(1, list.length), Math.PI / 2);
        walk(t.children, level + 1, angle - childSpan / 2, childSpan, node);
      }
    });
  };
  walk(roots, 0, 0, Math.PI * 2);
  return out;
});

/** 连线：父 → 子 */
const links = computed(() => {
  const res: { x1: number; y1: number; x2: number; y2: number }[] = [];
  const all = mind.value;
  all.forEach(n => {
    n.children.forEach(c => {
      const a = all.find(x => x.id === n.id)!;
      res.push({ x1: a.x, y1: a.y, x2: c.x, y2: c.y });
    });
  });
  return res;
});

const nodeById = (id: string) => mind.value.find(n => n.id === id);
</script>

<template>
  <NCard size="small" :bordered="true">
    <div style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 8px">
      <span style="font-weight: 600">任务思维导图</span>
      <NTag size="small" :bordered="false" :color="{ color: '#2080f01a', textColor: '#2080f0' }">点击节点跳转详情</NTag>
    </div>
    <NEmpty v-if="!mind.length" description="暂无任务" />
    <svg
      v-else
      :width="W"
      :height="H"
      :viewBox="`0 0 ${W} ${H}`"
      style="max-width: 100%; background: var(--hover-bg-color); border-radius: 6px"
    >
      <!-- 连线 -->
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
      <!-- 节点 -->
      <g
        v-for="n in mind"
        :key="n.id"
        :transform="`translate(${n.x}, ${n.y})`"
        style="cursor: pointer"
        @click="emit('select', n.id)"
      >
        <title>{{ nodeById(n.id)?.title }}｜{{ (TASK_STATUS_LABEL as Record<string, string>)[n.status] }}</title>
        <circle
          :r="n.level === 0 ? 26 : 20"
          :fill="(TASK_STATUS_COLOR as Record<string, string>)[n.status]"
          :opacity="n.level === 0 ? 0.9 : 0.7"
          stroke="#fff"
          stroke-width="2"
        />
        <text y="4" text-anchor="middle" fill="#fff" font-size="12">{{ n.title }}</text>
      </g>
    </svg>
  </NCard>
</template>
