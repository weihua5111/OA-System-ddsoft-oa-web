<script setup lang="ts">
/**
 * OKR 组织对齐树（递归缩进 + CSS 连线）
 * 20261010-chenweihua:连线用 CSS border 画而非 SVG 路径 ——
 * 纯 SVG 在节点数量不定时没法响应式，而 border 画的竖线/横线天然跟随盒模型。
 *
 * 20261106-chenweihua：接线真实契约，三处纠正：
 * 1. 节点类型从 mock 时代的 `OkrObjectiveNode` 换成 `OkrObjectiveTreeNode`
 *    （由 utils/tree.ts 从后端平铺列表装配；后端不返回 children）。
 * 2. 热力色改用评分页同一档口径（`scoreLevelOf` + `SCORE_LEVEL_COLOR`），
 *    旧的 `ACHIEVEMENT_COLOR/calcAchievement` 是 mock 自定的三档，后端无对应枚举。
 * 3. 操作区补「改对齐」：解除对齐只是 parentId→0 的特例，
 *    换父目标同样只能走 `POST /okr/goal/{id}/parent`（updateObjective 不改 parentId）。
 */
import { computed } from 'vue';
import { PLACEHOLDER, scoreLevelColor } from '@/views/okr/utils/format';
import { calcObjectiveScore, scoreLevelOf } from '@/views/okr/utils/score';
import { TOP_PARENT_ID } from '@/views/okr/utils/tree';
import type { OkrObjectiveTreeNode } from '@/views/okr/utils/tree';
import type { OkrKeyResult } from '@/types/api/okr';
import StatusBadge from './StatusBadge.vue';
import ProgressRing from './ProgressRing.vue';

const props = withDefaults(
  defineProps<{
    /** 树根节点数组（父组件用 buildObjectiveTree 装配好再传进来） */
    nodes: OkrObjectiveTreeNode[];
    /** 目标 ID → 其下 KR，用于算节点达成度 */
    krsByObjective?: Record<string, OkrKeyResult[]>;
    /** 节点点击回调（跳详情） */
    onSelect?: (node: OkrObjectiveTreeNode) => void;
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
 * 20261106-chenweihua:解除对齐与改对齐都落到 `POST /okr/goal/{id}/parent`（由父组件调）；
 * 添加下级后由父组件开新建弹窗预填 parentId。
 */
const emit = defineEmits<{
  (e: 'unlink', node: OkrObjectiveTreeNode): void;
  (e: 'reparent', node: OkrObjectiveTreeNode): void;
  (e: 'addChild', node: OkrObjectiveTreeNode): void;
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
 * 20261106-chenweihua:后端在「无可算 KR」时返回 null 而不是 0，界面按 0 画但不着色，
 * 与评分页把无数据统一显示 -- 的口径一致。
 */
function scoreOf(node: OkrObjectiveTreeNode): number | null {
  return calcObjectiveScore(props.krsByObjective[node.id] ?? []);
}

function achievementOf(node: OkrObjectiveTreeNode): number {
  return (scoreOf(node) ?? 0) * 100;
}

/** 中心读数：算不出就 --，不画成 0% */
function scoreText(node: OkrObjectiveTreeNode): string {
  const score = scoreOf(node);
  return score === null ? PLACEHOLDER : `${Math.round(score * 100)}%`;
}

function heatColor(node: OkrObjectiveTreeNode): string {
  return scoreLevelColor(scoreLevelOf(scoreOf(node)));
}

/** 已有下级时「添加下级」是补一级，已有父级时才能「解除对齐 / 改对齐」 */
function hasParent(node: OkrObjectiveTreeNode): boolean {
  return Boolean(node.parentId) && node.parentId !== TOP_PARENT_ID;
}

/** 展平后的可见节点（按 maxLevel 截断），渲染用列表而非深层递归 DOM */
const flatNodes = computed(() => {
  const out: { node: OkrObjectiveTreeNode; depth: number }[] = [];
  const walk = (list: OkrObjectiveTreeNode[], depth: number) => {
    list.forEach(node => {
      if (depth > props.maxLevel) return;
      out.push({ node, depth });
      if (node.children.length > 0) walk(node.children, depth + 1);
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
          <span class="okr-alignment-tree__meta">
            {{ item.node.ownerName || PLACEHOLDER }}
            · 权重
            {{ item.node.weight }}%
          </span>
        </div>
        <div class="okr-alignment-tree__side">
          <StatusBadge :status="item.node.status" size="tiny" />
          <ProgressRing
            :value="achievementOf(item.node)"
            :size="36"
            :stroke-width="4"
            :value-text="scoreText(item.node)"
            :color="heatmap ? heatColor(item.node) : 'var(--okr-primary)'"
          />
          <!-- 20261104-chenweihua:readonly=false 时才出现操作按钮；stopPropagation 防止点击触发整行跳详情 -->
          <div v-if="!readonly" class="okr-alignment-tree__actions" @click="stopPropagation">
            <!-- 顶层节点没有可解除的父级，按钮给了也只会调一个必然空转的写请求 -->
            <NButton v-if="hasParent(item.node)" size="tiny" quaternary @click="emit('unlink', item.node)">
              解除对齐
            </NButton>
            <NButton size="tiny" quaternary @click="emit('reparent', item.node)">改对齐</NButton>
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

/*
 * 20261107-chenweihua:树上这枚 36px 进度环沿用 20px 的中心百分比会撑满/溢出内圆
 * （内径仅 28px），这里按环径单独收小一档；其他尺寸的环不受影响。
 */
.okr-alignment-tree__side :deep(.okr-progress-ring__value) {
  font-size: 11px;
  line-height: 14px;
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
