<!--
  20261006-chenweihua
  PanelHeader — 统一标题栏组件
  用途：消除 30+ 组件重复复制的「标题 + 更多」结构
  契约：
    - props 进、emit 出，零副作用
    - 更多按钮按 openMode 统一处理 newWindow / modal / router
    - 无标题时不渲染空容器（v-if 控制，零 DOM 开销）
-->
<script setup lang="ts">
/**
 * 20261006-chenweihua
 * PanelHeader 统一标题栏
 */

export interface MoreAction {
  enabled?: boolean;
  text?: string;
  url?: string;
  openMode?: 'modal' | 'newWindow' | 'router';
  modalSize?: { width?: number; height?: number };
}

interface Props {
  title?: string;
  showTitle?: boolean;
  more?: MoreAction;
}

const props = withDefaults(defineProps<Props>(), {
  title: '',
  showTitle: true,
  more: () => ({ enabled: false })
});

const emit = defineEmits<{
  (e: 'more', action: MoreAction): void;
}>();

function handleMore() {
  const m = props.more;
  if (!m?.enabled) return;
  emit('more', m);
}
</script>

<template>
  <div v-if="showTitle || more?.enabled" class="panel-header">
    <h4 v-if="showTitle" class="panel-header__title">{{ title }}</h4>
    <button v-if="more?.enabled" class="panel-header__more" type="button" @click="handleMore">
      {{ more.text || '更多' }}
      <i class="i-lucide-chevron-right" />
    </button>
  </div>
</template>

<style scoped>
.panel-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 12px 16px;
  border-bottom: 1px solid #e5e7eb;
}
.panel-header__title {
  margin: 0;
  font-size: 16px;
  font-weight: 600;
  color: #111827;
  line-height: 1.4;
}
.panel-header__more {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 0;
  font-size: 13px;
  color: #6b7280;
  background: none;
  border: none;
  cursor: pointer;
  transition: color 0.15s;
}
.panel-header__more:hover {
  color: #2563eb;
}
.panel-header__more i {
  width: 14px;
  height: 14px;
}
</style>
