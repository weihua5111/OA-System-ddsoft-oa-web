<script setup lang="ts">
/**
 * 20261229-chenweihua：工作台顶栏（命令面板 / 移动端抽屉开关），
 * 已移除「全部流程页面」「传统视图」「AI 入口」按钮。
 */

const emit = defineEmits<{
  (e: 'openPalette'): void;
  (e: 'toggleSidebar'): void;
  (e: 'toggleContext'): void;
}>();

defineOptions({ name: 'WorkspaceTopbar' });

function onOpenPalette(): void {
  emit('openPalette');
}

function onToggleSidebar(): void {
  emit('toggleSidebar');
}

function onToggleContext(): void {
  emit('toggleContext');
}
</script>

<template>
  <header class="wfaw-topbar">
    <div class="wfaw-brand">
      <button type="button" class="wfaw-icon-btn only-narrow" aria-label="打开任务侧栏" @click="onToggleSidebar">
        ☰
      </button>
      <div class="wfaw-brand-text">
        <strong>流程智能工作台</strong>
        <span>确定性 Planner · 真实 Action Gateway</span>
      </div>
    </div>
    <div class="wfaw-top-actions">
      <button type="button" class="wfaw-top-btn" aria-label="打开命令面板" @click="onOpenPalette">命令 Ctrl+K</button>
      <button type="button" class="wfaw-top-btn only-narrow" aria-label="打开上下文检查器" @click="onToggleContext">
        上下文
      </button>
    </div>
  </header>
</template>
