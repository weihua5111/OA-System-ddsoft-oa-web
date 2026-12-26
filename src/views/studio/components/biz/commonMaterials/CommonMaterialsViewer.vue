<!--
  20261006-chenweihua
  CommonMaterialsViewer — 常用资料
  列表/宫格双视图 + 分页；资料与视图方式走 config，无则展示默认 mock。
  相对 design 改进：去掉 ElPagination/ElSegmented 与 wecom/data 依赖，纯 CSS 实现，自包含。
-->
<script setup lang="ts">
/**
 * 20261006-chenweihua
 * 常用资料：列表 / 宫格双视图 + 分页
 */
import { computed, ref } from 'vue';
import PanelHeader, { type MoreAction } from '../shared/PanelHeader.vue';
import { resolveBizValue } from '../../../core/data/bizData';

interface MaterialItemData {
  id: string;
  name: string;
  icon?: string;
  color?: string;
  type?: string;
  size?: string;
  time?: string;
}

interface CommonMaterialsConfig {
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
  list?: MaterialItemData[];
  view?: 'list' | 'grid';
  pageSize?: number;
  bgColor?: string;
}

const props = withDefaults(
  defineProps<{
    config: CommonMaterialsConfig;
    width?: number;
    height?: number;
  }>(),
  { width: 300, height: 250 }
);

const typeLabels: Record<string, string> = {
  folder: '文件夹',
  html: '网页',
  css: '样式表',
  config: '配置',
  doc: 'Word',
  docx: 'Word',
  xls: 'Excel',
  pdf: 'PDF'
};

const defaultList: MaterialItemData[] = [
  {
    id: '1',
    name: '员工手册2026',
    icon: 'i-lucide-file-text',
    color: '#2563eb',
    type: 'docx',
    size: '1.2MB',
    time: '2026-09-30'
  },
  {
    id: '2',
    name: '报销制度细则',
    icon: 'i-lucide-receipt',
    color: '#ea580c',
    type: 'doc',
    size: '860KB',
    time: '2026-09-28'
  },
  {
    id: '3',
    name: '组织架构图',
    icon: 'i-lucide-folder',
    color: '#16a34a',
    type: 'folder',
    size: '—',
    time: '2026-09-25'
  },
  {
    id: '4',
    name: '办公用品清单',
    icon: 'i-lucide-clipboard-list',
    color: '#9333ea',
    type: 'xls',
    size: '320KB',
    time: '2026-09-20'
  },
  {
    id: '5',
    name: '假期管理规定',
    icon: 'i-lucide-calendar',
    color: '#0891b2',
    type: 'doc',
    size: '640KB',
    time: '2026-09-18'
  },
  {
    id: '6',
    name: '新员工入职指引',
    icon: 'i-lucide-book-open',
    color: '#ca8a04',
    type: 'pdf',
    size: '2.1MB',
    time: '2026-09-15'
  },
  {
    id: '7',
    name: '会议室预订说明',
    icon: 'i-lucide-door-open',
    color: '#db2777',
    type: 'html',
    size: '150KB',
    time: '2026-09-12'
  },
  {
    id: '8',
    name: '差旅标准表',
    icon: 'i-lucide-plane',
    color: '#65a30d',
    type: 'xls',
    size: '480KB',
    time: '2026-09-10'
  },
  {
    id: '9',
    name: '办公环境配置指引',
    icon: 'i-lucide-settings',
    color: '#64748b',
    type: 'config',
    size: '96KB',
    time: '2026-09-08'
  }
];

const current = ref(1);
const viewMode = ref<'list' | 'grid'>(initialViewMode());

/** 视图初始值取自 config（grid 才用宫格，其余走列表）；切换由用户交互写入本地状态 */
function initialViewMode(): 'list' | 'grid' {
  return props.config.view === 'grid' ? 'grid' : 'list';
}
const pageSize = computed(() => resolveBizValue(props.config, 'pageSize', { mock: 8 }) ?? 8);
const list = computed(() => {
  const custom = props.config.list;
  return Array.isArray(custom) && custom.length ? custom : defaultList;
});
const pagedCount = computed(() => Math.max(1, Math.ceil(list.value.length / pageSize.value)));
const pagedList = computed(() => {
  const page = Math.min(current.value, pagedCount.value);
  const start = (page - 1) * pageSize.value;
  return list.value.slice(start, start + pageSize.value);
});

// 20261013-chenweihua：原 `config.title || '常用资料'`。
// `||` 把「用户清空标题」当成「没配」⇒ 清空后仍冒出「常用资料」。
// mock 只在真的没配时兜底；配了空串就原样返回空，标题不显示（网页行为）。
const title = computed(() => resolveBizValue(props.config, 'title', { mock: '常用资料' }) ?? '');
/**
 * 2026-10-10 chenweihua：「更多」按钮改为读标题 Tab 的唯一真源。
 *
 * 原来写的是 `showMore !== false`（默认 true），而设置面板里唯一的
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
  height: `${props.height}px`
}));

function typeLabel(type?: string): string {
  return type ? typeLabels[type] || type : '文件';
}
</script>

<template>
  <div class="cm" :style="rootStyle">
    <div class="cm__head">
      <!-- 2026-10-10 chenweihua：补 show-title —— 此前漏传导致 PanelHeader 用默认 true，「开启标题」开关在这些组件上完全失效 -->
      <PanelHeader :title="title" :show-title="config.showBuiltinTitle !== false" :more="moreConfig" />
      <div class="cm__view-toggle">
        <button
          type="button"
          class="cm__toggle"
          :class="{ 'is-active': viewMode === 'list' }"
          @click="viewMode = 'list'"
        >
          <i class="i-lucide-list" />
        </button>
        <button
          type="button"
          class="cm__toggle"
          :class="{ 'is-active': viewMode === 'grid' }"
          @click="viewMode = 'grid'"
        >
          <i class="i-lucide-grid" />
        </button>
      </div>
    </div>
    <div v-if="viewMode === 'list'" class="cm__list">
      <div v-for="item in pagedList" :key="item.id" class="cm__row">
        <span class="cm__row-icon" :style="{ background: item.color + '14', color: item.color }">
          <i v-if="item.icon" :class="item.icon" />
          <span v-else>{{ typeLabel(item.type) }}</span>
        </span>
        <span class="cm__row-name">{{ item.name }}</span>
        <span class="cm__row-type">{{ typeLabel(item.type) }}</span>
        <span class="cm__row-size">{{ item.size || '—' }}</span>
        <span class="cm__row-time">{{ item.time || '—' }}</span>
      </div>
    </div>
    <div v-else class="cm__grid">
      <div v-for="item in pagedList" :key="item.id" class="cm__cell">
        <span class="cm__cell-icon" :style="{ color: item.color }">
          <i v-if="item.icon" :class="item.icon" />
          <span v-else>{{ typeLabel(item.type) }}</span>
        </span>
        <span class="cm__cell-name">{{ item.name }}</span>
      </div>
    </div>
    <div v-if="pagedCount > 1" class="cm__pager">
      <button
        v-for="page in pagedCount"
        :key="page"
        type="button"
        class="cm__page-btn"
        :class="{ 'is-active': current === page }"
        @click="current = page"
      >
        {{ page }}
      </button>
    </div>
  </div>
</template>

<style scoped>
.cm {
  display: flex;
  flex-direction: column;
  overflow: hidden;
  font-size: 13px;
}
.cm__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
}
.cm__view-toggle {
  display: flex;
  gap: 4px;
}
.cm__toggle {
  width: 26px;
  height: 26px;
  display: flex;
  align-items: center;
  justify-content: center;
  border: 1px solid #e5e7eb;
  background: rgb(var(--container-bg-color, 255 255 255));
  border-radius: 6px;
  color: #888;
  font-size: 13px;
  cursor: pointer;
}
.cm__toggle.is-active {
  background: #4a33b8;
  border-color: #4a33b8;
  color: #fff;
}
.cm__list {
  display: flex;
  flex-direction: column;
  gap: 2px;
  flex: 1;
  min-height: 0;
  overflow: auto;
}
.cm__row {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 7px 8px;
  border-radius: 8px;
}
.cm__row:hover {
  background: #f6f7fb;
}
.cm__row-icon {
  width: 30px;
  height: 30px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 8px;
  font-size: 15px;
  flex-shrink: 0;
}
.cm__row-name {
  flex: 1;
  min-width: 0;
  font-size: 13px;
  color: var(--text-1, rgb(26, 26, 26));
  font-weight: 500;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.cm__row-type {
  flex-shrink: 0;
  width: 50px;
  font-size: 11px;
  color: var(--text-3, rgb(136, 136, 136));
  text-align: center;
  white-space: nowrap;
}
.cm__row-size {
  flex-shrink: 0;
  width: 56px;
  font-size: 11px;
  color: #bbb;
  text-align: right;
  white-space: nowrap;
}
.cm__row-time {
  flex-shrink: 0;
  width: 78px;
  font-size: 11px;
  color: #bbb;
  text-align: right;
  white-space: nowrap;
}
.cm__grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(110px, 1fr));
  gap: 6px;
  flex: 1;
  min-height: 0;
  align-content: start;
  overflow: auto;
}
.cm__cell {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  padding: 10px 6px;
  border-radius: 10px;
}
.cm__cell:hover {
  background: #f6f7fb;
}
.cm__cell-icon {
  width: 36px;
  height: 36px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 20px;
}
.cm__cell-name {
  max-width: 100%;
  font-size: 12px;
  color: var(--text-1, rgb(26, 26, 26));
  text-align: center;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.cm__pager {
  display: flex;
  justify-content: center;
  gap: 6px;
  padding: 6px 0 2px;
}
.cm__page-btn {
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
.cm__page-btn.is-active {
  background: #4a33b8;
  border-color: #4a33b8;
  color: #fff;
}
</style>
