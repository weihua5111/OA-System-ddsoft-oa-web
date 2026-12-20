<script setup lang="ts">
// 20261219-chenweihua：资产模块面板容器（标题 + 口径说明 + 内容）。
// 依赖：无。被依赖：各页图表区、列表区、详情区。
// 约束：面板圆角 6px、1px 浅边、标题下 1px 分隔线；面板默认不做 hover（UI 规范 §4）。
withDefaults(defineProps<{ title: string; extra?: string; bodyClass?: string }>(), { extra: '', bodyClass: '' });
</script>

<template>
  <section class="as-panel">
    <header class="as-panel-head">
      <h3 class="as-panel-title">{{ title }}</h3>
      <span v-if="extra" class="as-panel-extra">{{ extra }}</span>
      <slot name="extra" />
    </header>
    <div class="as-panel-body" :class="bodyClass">
      <slot />
    </div>
  </section>
</template>

<style scoped>
.as-panel {
  display: flex;
  flex-direction: column;
  min-width: 0;
  padding: 16px 20px;
  background: var(--surface-bg-color);
  border: 1px solid var(--line-color);
  border-radius: 6px;
}

.as-panel-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 12px;
  padding-bottom: 12px;
  border-bottom: 1px solid var(--line-color);
}

.as-panel-title {
  margin: 0;
  font-size: 15px;
  font-weight: 600;
  color: var(--text-1);
  white-space: nowrap;
}

.as-panel-extra {
  min-width: 0;
  overflow: hidden;
  font-size: 12px;
  color: var(--text-3);
  white-space: nowrap;
  text-overflow: ellipsis;
}

.as-panel-body {
  min-width: 0;
}
</style>
