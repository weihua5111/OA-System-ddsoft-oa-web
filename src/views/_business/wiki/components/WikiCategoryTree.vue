<script setup lang="ts">
/**
 * 百科目录树（空间页左侧 / 管理页共用）。
 *
 * 20261127-chenweihua：自引用递归而非 NTree——目录行需要左侧缩进、右侧计数、
 * 以及「点击即筛选」的整行点击区，NTree 的自定义渲染反而更绕；组件只向下 emit，
 * 选中态由父级 v-model 控制（无内部状态，便于跨页面复用）。
 */
import type { WikiCategoryNode } from '@/types/api/wiki';

withDefaults(defineProps<Props>(), { depth: 0 });

const emit = defineEmits<{ select: [id: string] }>();

defineOptions({ name: 'WikiCategoryTree' });

interface Props {
  nodes: WikiCategoryNode[];
  /** 当前选中的目录 id，'' 表示未选 */
  selected: string;
  /** 缩进层级，由递归自动递增 */
  depth?: number;
}
</script>

<template>
  <ul class="wiki-cat-tree">
    <li v-for="node in nodes" :key="node.id">
      <div
        class="wiki-cat-row"
        :class="{ active: selected === node.id }"
        :style="{ paddingLeft: `${12 + depth * 14}px` }"
        @click="emit('select', node.id)"
      >
        <span class="wiki-cat-name">{{ node.name }}</span>
        <span class="wiki-cat-count">{{ node.articleCount }}</span>
      </div>
      <!-- 自引用：Vue 3 SFC 通过 defineOptions 的 name 递归自身 -->
      <WikiCategoryTree
        v-if="node.children.length"
        :nodes="node.children"
        :selected="selected"
        :depth="depth + 1"
        @select="emit('select', $event)"
      />
    </li>
  </ul>
</template>

<style scoped>
.wiki-cat-tree {
  margin: 0;
  padding: 0;
  list-style: none;
}

.wiki-cat-row {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 7px 12px 7px 0;
  border-radius: 6px;
  font-size: 13px;
  color: var(--text-2);
  cursor: pointer;
  transition: background 0.15s;
}

.wiki-cat-row:hover {
  background: var(--fill-2);
}

.wiki-cat-row.active {
  color: rgb(var(--primary-color));
  background: rgb(var(--primary-color) / 0.09);
  font-weight: 600;
}

.wiki-cat-name {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.wiki-cat-count {
  flex: none;
  font-size: 12px;
  color: var(--text-3);
}
</style>
