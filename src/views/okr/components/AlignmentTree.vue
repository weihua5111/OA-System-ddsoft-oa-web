<script setup lang="ts">
/**
 * OKR 组织对齐树（递归缩进 + CSS 连线）
 * 20261010-chenweihua:连线用 CSS border 画而非 SVG 路径 ——
 * 纯 SVG 在节点数量不定时没法响应式，而 border 画的竖线/横线天然跟随盒模型。
 */
import { computed } from 'vue';
import { ACHIEVEMENT_COLOR } from '@/types/api/okr';
import { calcAchievement, calcObjectiveScore } from '@/views/okr/utils/score';
import type { OkrKeyResult, OkrObjectiveNode } from '@/types/api/okr';
import StatusBadge from './StatusBadge.vue';
import ProgressRing from './ProgressRing.vue';

const props = withDefaults(
  defineProps<{
    /** 树根节点数组 */
    nodes: OkrObjectiveNode[];
    /** 目标 ID → 其下 KR，用于算节点达成度 */
    krsByObjective?: Record<string, OkrKeyResult[]>;
    /** 节点点击回调（跳详情） */
    onSelect?: (objective: OkrObjectiveNode) => void;
    /** 是否显示健康度热力（描边按达成度着色） */
    heatmap?: boolean;
    /** 展开到第几层，根为 1 */
    maxLevel?: number;
    /**
     * 20261104-chenweihua:只读模式默认 true，保持原有行为不变；
     * 父组件传 false 时节点侧出现「解除对齐 / 添加下级」操作按钮，
     * 按钮只 emit 事件、不自己调接口，由父组件决定写操作。
     */
    readonly?: boolean;
  }>(),
  { krsByObjective: () => ({}), onSelect: undefined, heatmap: true, maxLevel: 3, readonly: true }
);

/**
 * 20261104-chenweihua:unlink / addChild 只负责通知父组件，组件本身不持有写接口。
 * 解除对齐后调 updateObjective 把 parentId 置空；添加下级后由父组件开新建弹窗预填 parentId。
 */
const emit = defineEmits<{
  (e: 'unlink', node: OkrObjectiveNode): void;
  (e: 'addChild', node: OkrObjectiveNode): void;
}>();

/** 操作按钮点击时阻止冒泡，避免触发整行的 onSelect 跳详情 */
function stopPropagation(event: MouseEvent): void {
  event.stopPropagation();
}

/**
 * 节点达成度：0-100，由其下 KR 现算（不在数据里存，避免与 KR 列表漂移）
 * 20261010-chenweihua:直接复用 calcObjectiveScore ——
 * 这里曾经自己抄了一份加权 + 零跨度守卫，抄的那份没有单测覆盖，
 * 两处一旦漂移，对齐树热力颜色就会和目标详情页的汇总分对不上。
 */
function achievementOf(node: OkrObjectiveNode): number {
  const krs = props.krsByObjective[node.id] ?? [];
  if (krs.length === 0) return 0;
  return calcObjectiveScore(krs) * 100;
}

function heatColor(node: OkrObjectiveNode): string {
  const percent = achievementOf(node);
  if (percent === 0) return 'var(--okr-info)';
  return ACHIEVEMENT_COLOR[calcAchievement(percent / 100)];
}

/** 展平后的可见节点（按 maxLevel 截断），渲染用列表而非深层递归 DOM */
const flatNodes = computed(() => {
  const out: { node: OkrObjectiveNode; depth: number }[] = [];
  const walk = (list: OkrObjectiveNode[], depth: number) => {
    list.forEach(node => {
      if (depth > props.maxLevel) return;
      out.push({ node, depth });
      if (node.children?.length) walk(node.children, depth + 1);
    });
  };
  walk(props.nodes, 1);
  return out;
});
</script>

<template>
  <div class="okr-alignment-tree">
    <p v-if="!flatNodes.length" class="okr-alignment-tree__empty">暂无对齐数据</p>
    <div
      v-for="item in flatNodes"
      :key="item.node.id"
      class="okr-alignment-tree__node"
      :class="`okr-alignment-tree__node--depth-${item.depth}`"
      :style="{ marginLeft: `${(item.depth - 1) * 20}px` }"
      role="treeitem"
      :aria-level="item.depth"
      @click="onSelect?.(item.node)"
    >
      <span v-if="item.depth > 1" class="okr-alignment-tree__link" aria-hidden="true" />
      <span
        v-if="heatmap"
        class="okr-alignment-tree__heat"
        :style="{ background: heatColor(item.node) }"
        aria-hidden="true"
      />
      <div class="okr-alignment-tree__main">
        <div class="okr-alignment-tree__titles">
          <span class="okr-alignment-tree__title">{{ item.node.title }}</span>
          <span class="okr-alignment-tree__meta">{{ item.node.ownerName }} · 权重 {{ item.node.weight }}%</span>
        </div>
        <div class="okr-alignment-tree__side">
          <StatusBadge :status="item.node.status" size="tiny" />
          <ProgressRing
            :value="achievementOf(item.node)"
            :size="36"
            :stroke-width="4"
            show-value
            :color="heatmap ? heatColor(item.node) : 'var(--okr-primary)'"
          />
          <!-- 20261104-chenweihua:readonly=false 时才出现操作按钮；stopPropagation 防止点击触发整行跳详情 -->
          <div v-if="!readonly" class="okr-alignment-tree__actions" @click="stopPropagation">
            <NButton size="tiny" quaternary @click="emit('unlink', item.node)">解除对齐</NButton>
            <NButton size="tiny" quaternary type="primary" @click="emit('addChild', item.node)">添加下级</NButton>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.okr-alignment-tree {
  display: flex;
  flex-direction: column;
  gap: var(--okr-space-field);
  font-family: var(--okr-font-family);
}

.okr-alignment-tree__empty {
  margin: 0;
  padding: var(--okr-space-section);
  text-align: center;
  font-size: 12px;
  color: var(--okr-text-tertiary);
}

.okr-alignment-tree__node {
  position: relative;
  display: flex;
  align-items: center;
  gap: var(--okr-space-field);
  padding: 12px var(--okr-space-gap);
  background: var(--okr-surface);
  border: 1px solid var(--okr-border);
  border-radius: var(--okr-radius-card);
  cursor: pointer;
  transition: border-color 0.2s ease;
}

.okr-alignment-tree__node:hover {
  border-color: var(--okr-border-strong);
}

.okr-alignment-tree__node--depth-1 {
  background: var(--okr-primary-subtle);
}

.okr-alignment-tree__link {
  position: absolute;
  left: -12px;
  top: 50%;
  width: 10px;
  height: 1px;
  background: var(--okr-border);
}

.okr-alignment-tree__heat {
  width: 3px;
  align-self: stretch;
  border-radius: var(--okr-radius-pill);
}

.okr-alignment-tree__main {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--okr-space-gap);
  flex: 1;
  min-width: 0;
}

.okr-alignment-tree__titles {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.okr-alignment-tree__title {
  font-size: 14px;
  line-height: 22px;
  font-weight: 500;
  color: var(--okr-text);
}

.okr-alignment-tree__meta {
  font-size: 11px;
  line-height: var(--okr-font-micro-line);
  color: var(--okr-text-tertiary);
}

.okr-alignment-tree__side {
  display: flex;
  align-items: center;
  gap: var(--okr-space-field);
  flex-shrink: 0;
}

.okr-alignment-tree__actions {
  display: flex;
  align-items: center;
  gap: var(--okr-space-inline);
  margin-left: var(--okr-space-field);
  padding-left: var(--okr-space-field);
  border-left: 1px solid var(--okr-border);
}
</style>
