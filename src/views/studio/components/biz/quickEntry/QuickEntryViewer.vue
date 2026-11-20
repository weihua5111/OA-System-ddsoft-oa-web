<!--
  20261006-chenweihua
  QuickEntryViewer — 常用入口
  应用宫格（3 列 × 2 行/页分页），配置 appList 覆盖时优先；无则展示默认 mock。
  相对 design 改进：去掉 wecom/data 与 WecomIcon 依赖，自包含静态数据；分页用纯 CSS 实现。
-->
<script setup lang="ts">
/**
 * 20261006-chenweihua
 * 常用入口：3 列宫格 + 简单分页
 */
import { computed, ref } from 'vue';
import PanelHeader, { type MoreAction } from '../shared/PanelHeader.vue';
import { resolveBizList, resolveBizValue } from '../../../core/data/bizData';

interface QuickApp {
  id: string;
  name: string;
  icon?: string;
  color?: string;
  url?: string;
  badge?: string | number;
}

interface QuickEntryConfig {
  title?: string;
  showMore?: boolean;
  moreUrl?: string;
  /**
   * 2026-10-10 chenweihua：「更多」按钮配置（标题 Tab 的「更多」开关写入）。
   * 优先于 showMore；showMore 仅保留为存量数据显式开启的兼容入口。
   */
  builtinMore?: MoreAction;
  appList?: QuickApp[];
  pageSize?: number;
  bgColor?: string;
}

const props = withDefaults(
  defineProps<{
    config: QuickEntryConfig;
    width?: number;
    height?: number;
  }>(),
  { width: 300, height: 200 }
);

const defaultApps: QuickApp[] = [
  { id: '1', name: '请假', icon: 'i-lucide-clock', color: '#e7f0ff', url: '' },
  { id: '2', name: '报销', icon: 'i-lucide-wallet', color: '#fdede7', url: '' },
  { id: '3', name: '出差', icon: 'i-lucide-plane', color: '#eaf6f0', url: '' },
  { id: '4', name: '采购', icon: 'i-lucide-shopping-cart', color: '#fdf1dc', url: '' },
  { id: '5', name: '用车', icon: 'i-lucide-car', color: '#f1eafe', url: '' },
  { id: '6', name: '公章', icon: 'i-lucide-stamp', color: '#e7f5f7', url: '' },
  { id: '7', name: '入职', icon: 'i-lucide-user-plus', color: '#fceaf3', url: '' },
  { id: '8', name: '离职', icon: 'i-lucide-user-minus', color: '#eaf6ea', url: '' }
];

const current = ref(1);
const pageSize = computed(() => resolveBizValue(props.config, 'pageSize', { mock: 6 }) ?? 6);
const list = computed(() => {
  // 20261013-chenweihua：原写法 `custom.length ? custom : defaultApps` 把
  // 「明确配置了空数组」当成「没配」⇒ 用户清空列表后看到的还是 8 条写死数据。
  return resolveBizList<{ id: string; name: string; icon: string; color: string; url: string }>(
    props.config,
    'appList',
    { mock: defaultApps }
  );
});
const pagedCount = computed(() => Math.max(1, Math.ceil(list.value.length / pageSize.value)));
const pagedApps = computed(() => {
  const page = Math.min(current.value, pagedCount.value);
  const start = (page - 1) * pageSize.value;
  return list.value.slice(start, start + pageSize.value);
});

// 20261013-chenweihua：同 CommonMaterials，清空标题不应回落到默认值。
const title = computed(() => resolveBizValue(props.config, 'title', { mock: '常用入口' }) ?? '');
/**
 * 2026-10-10 chenweihua：「更多」按钮改为读标题 Tab 的唯一真源。
 *
 * 原来写的是 `showMore !== false`（**默认 true**），而设置面板里唯一的
 * 「更多」开关写的是 `config.more` / 镜像字段 `config.builtinMore` ——
 * 两套开关互不相通，用户在面板取消勾选后画布按钮仍在（用户截图反馈）。
 * 现改为读 builtinMore（面板提交时同步镜像），showMore 仅作显式开启的兼容入口。
 */
const moreConfig = computed(() => ({
  enabled: props.config.builtinMore?.enabled ?? props.config.showMore === true,
  text: props.config.builtinMore?.text || '更多',
  url: props.config.builtinMore?.url || props.config.moreUrl || '',
  openMode: (props.config.builtinMore?.openMode || 'newWindow') as 'newWindow' | 'modal'
}));

const rootStyle = computed(() => ({
  width: `${props.width}px`,
  height: `${props.height}px`,
  background: props.config.bgColor || '#ffffff'
}));

function handleOpen(app: QuickApp) {
  if (app.url) window.open(app.url, '_blank', 'noopener');
}
</script>

<template>
  <div class="qe" :style="rootStyle">
    <!-- 2026-10-10 chenweihua：补 show-title —— 此前漏传导致 PanelHeader 用默认 true，「开启标题」开关在这些组件上完全失效 -->
    <PanelHeader :title="title" :show-title="config.showBuiltinTitle !== false" :more="moreConfig" />
    <div class="qe__grid">
      <button v-for="app in pagedApps" :key="app.id" type="button" class="qe__item" @click="handleOpen(app)">
        <span class="qe__icon" :style="{ background: app.color || '#f3f1fa' }">
          <i v-if="app.icon" :class="app.icon" />
          <span v-else class="qe__char">{{ app.name.charAt(0) }}</span>
          <b v-if="app.badge" class="qe__badge">{{ app.badge }}</b>
        </span>
        <span class="qe__name">{{ app.name }}</span>
      </button>
    </div>
    <div v-if="pagedCount > 1" class="qe__pager">
      <button
        v-for="page in pagedCount"
        :key="page"
        type="button"
        class="qe__page-btn"
        :class="{ 'is-active': current === page }"
        @click="current = page"
      >
        {{ page }}
      </button>
    </div>
  </div>
</template>

<style scoped>
.qe {
  display: flex;
  flex-direction: column;
  border-radius: 12px;
  overflow: hidden;
  font-size: 13px;
}
.qe__grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 10px;
  flex: 1;
  align-content: start;
  padding: 4px 0 8px;
}
.qe__item {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  padding: 10px 4px;
  border: 0;
  background: transparent;
  border-radius: 10px;
  cursor: pointer;
  font: inherit;
  color: #555;
}
.qe__item:hover {
  background: #f6f7fb;
}
.qe__icon {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 44px;
  height: 44px;
  border-radius: 12px;
  font-size: 20px;
  color: inherit;
}
.qe__char {
  font-size: 16px;
  font-weight: 600;
  color: #4a5568;
}
.qe__badge {
  position: absolute;
  top: -4px;
  right: -6px;
  min-width: 16px;
  height: 16px;
  padding: 0 4px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: #ef4444;
  color: #fff;
  font-size: 10px;
  font-weight: 600;
  border-radius: 50%;
  line-height: 1;
}
.qe__name {
  font-size: 12px;
  color: #555;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  max-width: 100%;
}
.qe__pager {
  display: flex;
  justify-content: center;
  gap: 6px;
  padding: 6px 0 2px;
}
.qe__page-btn {
  min-width: 24px;
  height: 24px;
  padding: 0 6px;
  border: 1px solid #e5e7eb;
  background: rgb(var(--container-bg-color, 255 255 255));
  border-radius: 6px;
  font-size: 12px;
  color: #555;
  cursor: pointer;
}
.qe__page-btn.is-active {
  background: #4a33b8;
  border-color: #4a33b8;
  color: #fff;
}
</style>
