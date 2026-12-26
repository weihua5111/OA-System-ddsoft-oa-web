<!--
  20261006-chenweihua
  QuickAppViewer — 快捷应用
  宫格展示常用应用入口，支持分类与搜索过滤
-->
<script setup lang="ts">
/**
 * 20261006-chenweihua
 * 快捷应用：宫格展示 + 点击跳转
 * 应用数据走 config.appList，无则展示默认 mock
 */
import { computed } from 'vue';
import { sanitizeRichTextHtml } from '@/utils/sanitizeHtml';
import PanelHeader, { type MoreAction } from '../shared/PanelHeader.vue';
import { resolveBizValue } from '../../../core/data/bizData';

interface QuickApp {
  id: string;
  name: string;
  icon?: string;
  iconColor?: string;
  color?: string;
  url?: string;
  badge?: string | number;
}

interface QuickAppConfig {
  title?: string;
  /** 是否显示内置标题栏（默认 true），与全局 BusinessComponentConfig 契约对齐 */
  showBuiltinTitle?: boolean;
  showMore?: boolean;
  moreUrl?: string;
  /**
   * 2026-10-10 chenweihua：「更多」按钮配置（标题 Tab 的「更多」开关写入）。
   * 优先于 showMore；showMore 仅保留为存量数据显式开启的兼容入口。
   */
  builtinMore?: MoreAction;
  appList?: QuickApp[];
  columns?: number;
  bgColor?: string;
}

const props = withDefaults(
  defineProps<{
    config: QuickAppConfig;
    width?: number;
    height?: number;
  }>(),
  { width: 360, height: 280 }
);

const defaultApps: QuickApp[] = [
  { id: '1', name: '请假', color: '#e7f0ff', iconColor: '#2563eb' },
  { id: '2', name: '报销', color: '#fdede7', iconColor: '#ea580c' },
  { id: '3', name: '出差', color: '#eaf6f0', iconColor: '#16a34a' },
  { id: '4', name: '采购', color: '#fdf1dc', iconColor: '#ca8a04' },
  { id: '5', name: '用车', color: '#f1eafe', iconColor: '#9333ea' },
  { id: '6', name: '公章', color: '#e7f5f7', iconColor: '#0891b2' },
  { id: '7', name: '入职', color: '#fceaf3', iconColor: '#db2777' },
  { id: '8', name: '离职', color: '#eaf6ea', iconColor: '#65a30d' }
];

const title = computed(() => props.config?.title || '快捷应用');
/**
 * 2026-10-10 chenweihua：「更多」按钮改为读标题 Tab 的唯一真源。
 *
 * 原来写的是 `showMore !== false`（默认 true），而设置面板里唯一的
 * 「更多」开关写的是 `config.more` / 镜像字段 `config.builtinMore` ——
 * 两套开关互不相通，用户在面板取消勾选后画布按钮仍在（用户截图反馈）。
 * 现改为读 builtinMore（面板提交时同步镜像），showMore 仅作显式开启的兼容入口。
 */
const moreConfig = computed(() => ({
  enabled: props.config?.builtinMore?.enabled ?? props.config?.showMore === true,
  text: props.config?.builtinMore?.text || '更多',
  url: props.config?.builtinMore?.url || props.config?.moreUrl || '',
  openMode: (props.config?.builtinMore?.openMode || 'newWindow') as 'newWindow' | 'modal'
}));

const visibleApps = computed(() => {
  const list = props.config?.appList;
  const apps = Array.isArray(list) && list.length ? list : defaultApps;
  // 图标为可配置 HTML，渲染前统一消毒，避免 XSS
  return apps.map(a => ({ ...a, icon: sanitizeRichTextHtml(a.icon) }));
});

const rootStyle = computed(() => ({
  width: `${props.width}px`,
  height: `${props.height}px`,
  '--qa-cols': String(resolveBizValue(props.config, 'columns', { mock: 4 }) ?? 4)
}));

function handleAppClick(app: QuickApp) {
  if (app.url) {
    window.open(app.url, '_blank', 'noopener');
  }
}
</script>

<template>
  <div class="qa" :style="rootStyle">
    <!-- 2026-10-10 chenweihua：补 show-title —— 此前漏传导致 PanelHeader 用默认 true，「开启标题」开关在这些组件上完全失效 -->
    <PanelHeader :title="title" :show-title="config.showBuiltinTitle !== false" :more="moreConfig" />
    <div class="qa__grid">
      <button v-for="app in visibleApps" :key="app.id" type="button" class="qa__item" @click="handleAppClick(app)">
        <span class="qa__icon" :style="{ background: app.color || '#f3f1fa', color: app.iconColor || '#4a33b8' }">
          <!-- eslint-disable-next-line vue/no-v-html -- icon 已在 visibleApps 数据层消毒，无 XSS 风险 -->
          <span v-if="app.icon" class="qa__icon-inner" v-html="sanitizeRichTextHtml(app.icon)" />
          <span v-else>{{ app.name.charAt(0) }}</span>
        </span>
        <span class="qa__name">{{ app.name }}</span>
        <span v-if="app.badge" class="qa__badge">{{ app.badge }}</span>
      </button>
    </div>
  </div>
</template>

<style scoped>
.qa {
  display: flex;
  flex-direction: column;
  overflow: hidden;
  font-size: 14px;
}
.qa__grid {
  flex: 1;
  display: grid;
  grid-template-columns: repeat(var(--qa-cols, 4), 1fr);
  gap: 8px;
  padding: 12px 16px;
  overflow-y: auto;
}
.qa__item {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  padding: 10px 4px;
  border: none;
  border-radius: 10px;
  background: transparent;
  cursor: pointer;
  transition: background 0.15s;
}
.qa__item:hover {
  background: #f9fafb;
}
.qa__icon {
  width: 40px;
  height: 40px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 10px;
  font-size: 16px;
  font-weight: 700;
}
.qa__icon-inner {
  display: flex;
  align-items: center;
  justify-content: center;
}
.qa__icon-inner :deep(svg) {
  width: 20px;
  height: 20px;
}
.qa__name {
  font-size: 12px;
  color: #374151;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  max-width: 100%;
}
.qa__badge {
  position: absolute;
  top: 6px;
  right: 6px;
  min-width: 16px;
  height: 16px;
  padding: 0 4px;
  border-radius: 8px;
  background: #ef4444;
  color: #fff;
  font-size: 10px;
  font-weight: 700;
  line-height: 16px;
}
</style>
