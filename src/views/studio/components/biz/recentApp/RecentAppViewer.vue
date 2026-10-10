<!--
  20261006-chenweihua
  RecentAppViewer — 最近应用
  横向时间线展示最近使用过的应用
-->
<script setup lang="ts">
/**
 * 20261006-chenweihua
 * 最近应用：横向列表 + 时间戳
 */
import { computed } from 'vue';
import PanelHeader, { type MoreAction } from '../shared/PanelHeader.vue';
import Avatar from '../shared/Avatar.vue';

interface RecentApp {
  id: string;
  name: string;
  icon?: string;
  time?: string;
  url?: string;
}

interface RecentAppConfig {
  title?: string;
  showMore?: boolean;
  moreUrl?: string;
  /**
   * 2026-10-10 chenweihua：「更多」按钮配置（标题 Tab 的「更多」开关写入）。
   * 优先于 showMore；showMore 仅保留为存量数据显式开启的兼容入口。
   */
  builtinMore?: MoreAction;
  appList?: RecentApp[];
  bgColor?: string;
}

const props = withDefaults(
  defineProps<{
    config: RecentAppConfig;
    width?: number;
    height?: number;
  }>(),
  { width: 360, height: 200 }
);

const defaultApps: RecentApp[] = [
  { id: '1', name: '请假', time: '2分钟前' },
  { id: '2', name: '报销', time: '1小时前' },
  { id: '3', name: '出差', time: '昨天' },
  { id: '4', name: '会议', time: '3天前' },
  { id: '5', name: '任务', time: '上周' }
];

const title = computed(() => props.config?.title || '最近应用');
/**
 * 2026-10-10 chenweihua：「更多」按钮改为读标题 Tab 的唯一真源。
 *
 * 原来写的是 `showMore !== false`（**默认 true**），而设置面板里唯一的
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
  return Array.isArray(list) && list.length ? list : defaultApps;
});

const rootStyle = computed(() => ({
  width: `${props.width}px`,
  height: `${props.height}px`,
  background: props.config?.bgColor || '#ffffff'
}));

function handleAppClick(app: RecentApp) {
  if (app.url) {
    window.open(app.url, '_blank', 'noopener');
  }
}
</script>

<template>
  <div class="ra" :style="rootStyle">
    <!-- 2026-10-10 chenweihua：补 show-title —— 此前漏传导致 PanelHeader 用默认 true，「开启标题」开关在这些组件上完全失效 -->
    <PanelHeader :title="title" :show-title="config.showBuiltinTitle !== false" :more="moreConfig" />
    <div class="ra__list">
      <button v-for="app in visibleApps" :key="app.id" type="button" class="ra__item" @click="handleAppClick(app)">
        <Avatar :name="app.name" :src="app.icon" size="md" />
        <span class="ra__name">{{ app.name }}</span>
        <span class="ra__time">{{ app.time }}</span>
      </button>
    </div>
  </div>
</template>

<style scoped>
.ra {
  display: flex;
  flex-direction: column;
  border-radius: 12px;
  overflow: hidden;
  font-size: 14px;
}
.ra__list {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 8px 12px;
  overflow-y: auto;
}
.ra__item {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 8px 6px;
  border: none;
  border-radius: 8px;
  background: transparent;
  cursor: pointer;
  transition: background 0.15s;
  text-align: left;
}
.ra__item:hover {
  background: #f9fafb;
}
.ra__name {
  flex: 1;
  font-size: 14px;
  color: #374151;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.ra__time {
  font-size: 12px;
  color: #9ca3af;
  white-space: nowrap;
}
</style>
