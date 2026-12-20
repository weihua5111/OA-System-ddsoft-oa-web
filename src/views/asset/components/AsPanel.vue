<script setup lang="ts">
// 20261219-chenweihua：资产模块面板容器（标题 + 口径说明 + 内容）。
// 依赖：无。被依赖：各页图表区、列表区、详情区。
// 约束：面板圆角 6px、1px 浅边、标题下 1px 分隔线；面板默认不做 hover（UI 规范 §4）。
import { provide, ref } from 'vue';
import { AS_PANEL_HEAD_KEY } from './panel-head';

withDefaults(defineProps<{ title: string; extra?: string; bodyClass?: string }>(), { extra: '', bodyClass: '' });

/**
 * 20261220-chenweihua：标题行里的检索条挂载点。
 * AsTable / AsAssetCards 会把自己的工具栏 Teleport 到这里，于是全模块的检索条都跟标题同一行，
 * 页面无需各自搬模板；没有表格的面板这个容器宽 0，不占位。
 */
const headSearchEl = ref<HTMLElement | null>(null);
provide(AS_PANEL_HEAD_KEY, headSearchEl);
</script>

<template>
  <section class="as-panel">
    <header class="as-panel-head">
      <h3 class="as-panel-title">{{ title }}</h3>
      <span v-if="extra" class="as-panel-extra">{{ extra }}</span>
      <div ref="headSearchEl" class="as-panel-head-search" />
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

/*
 * 20261220-chenweihua：标题行里的页签统一用 naive-ui 的 NTabs（line 型），
 * 压紧标签的上下内边距与标签间距，使其贴合标题行高度；去掉 tabs 自带底线，
 * 避免与标题行自身的分隔线叠成两条。
 */
.as-panel-head :deep(.n-tabs) {
  flex: 0 0 auto;
  width: auto;
}

.as-panel-head :deep(.n-tabs.n-tabs--line-type .n-tabs-nav .n-tabs-nav-scroll-content) {
  border-bottom: none;
}

.as-panel-head :deep(.n-tabs-tab) {
  padding: 2px 0;
  font-size: 13px;
}

.as-panel-head :deep(.n-tabs-tab-pad) {
  width: 20px;
}

.as-panel-extra {
  flex: 0 1 auto;
  min-width: 0;
  overflow: hidden;
  font-size: 12px;
  color: var(--text-3);
  white-space: nowrap;
  text-overflow: ellipsis;
}

/* 检索条挂载点：表格工具栏 Teleport 进来后吃掉剩余宽度；没有内容时宽 0 不占位 */
.as-panel-head-search {
  display: flex;
  flex: 1 1 auto;
  align-items: center;
  min-width: 0;
}

.as-panel-head-search:empty {
  flex: 0 0 auto;
}

/*
 * Teleport 进来的工具栏（AsTable / AsAssetCards 的 .as-toolbar）：
 * 铺满标题行、恒为一行；条件展开后放不下就自身横向滚动，不把面板头顶成两行。
 */
.as-panel-head-search :deep(.as-toolbar) {
  flex: 1 1 auto;
  flex-wrap: nowrap;
  width: 100%;
  overflow-x: auto;
}

.as-panel-body {
  min-width: 0;
}
</style>
