<!--
  20261006-chenweihua
  SystemAppsViewer — 系统应用
  分类切换 + 应用宫格；分类与应用数据走 config，无则展示默认 mock。
  相对 design 改进：去掉 ElSegmented 与 wecom/data 依赖，纯 CSS 标签切换，自包含。
-->
<script setup lang="ts">
/**
 * 20261006-chenweihua
 * 系统应用：分类标签 + 应用列表
 */
import { computed, ref } from 'vue';
import PanelHeader, { type MoreAction } from '../shared/PanelHeader.vue';
import { resolveBizValue } from '../../../core/data/bizData';

interface SysApp {
  id: string;
  name: string;
  icon?: string;
  color?: string;
  desc?: string;
  url?: string;
  badge?: string | number;
  isNew?: boolean;
}

interface SysCategory {
  id: string;
  name: string;
  badge?: string | number;
  apps: SysApp[];
}

interface SystemAppsConfig {
  title?: string;
  showMore?: boolean;
  moreUrl?: string;
  /**
   * 2026-10-10 chenweihua：「更多」按钮配置（标题 Tab 的「更多」开关写入）。
   * 优先于 showMore；showMore 仅保留为存量数据显式开启的兼容入口。
   */
  builtinMore?: MoreAction;
  categories?: SysCategory[];
  bgColor?: string;
}

const props = withDefaults(
  defineProps<{
    config: SystemAppsConfig;
    width?: number;
    height?: number;
  }>(),
  { width: 300, height: 250 }
);

const defaultCategories: SysCategory[] = [
  {
    id: '1',
    name: '办公',
    apps: [
      { id: 'a1', name: '文档中心', icon: 'i-lucide-file-text', color: '#2563eb', desc: '协作文档' },
      { id: 'a2', name: '企业网盘', icon: 'i-lucide-hard-drive', color: '#16a34a', desc: '文件存储' },
      { id: 'a3', name: '审批中心', icon: 'i-lucide-check-square', color: '#ea580c', desc: '流程审批' },
      { id: 'a4', name: '通讯录', icon: 'i-lucide-book-user', color: '#9333ea', desc: '组织架构' }
    ]
  },
  {
    id: '2',
    name: '人事',
    badge: 3,
    apps: [
      { id: 'b1', name: '考勤打卡', icon: 'i-lucide-fingerprint', color: '#0891b2', desc: '上下班打卡' },
      { id: 'b2', name: '薪资查询', icon: 'i-lucide-banknote', color: '#ca8a04', desc: '工资明细' },
      { id: 'b3', name: '绩效管理', icon: 'i-lucide-trending-up', color: '#db2777', desc: '绩效考核' },
      { id: 'b4', name: '培训学习', icon: 'i-lucide-graduation-cap', color: '#65a30d', desc: '课程中心' }
    ]
  },
  {
    id: '3',
    name: '财务',
    apps: [
      { id: 'c1', name: '报销申请', icon: 'i-lucide-wallet', color: '#2563eb', desc: '费用报销' },
      { id: 'c2', name: '发票管理', icon: 'i-lucide-receipt', color: '#ea580c', desc: '发票台账' },
      { id: 'c3', name: '预算看板', icon: 'i-lucide-pie-chart', color: '#16a34a', desc: '预算执行' }
    ]
  }
];

const activeId = ref(defaultCategories[0].id ?? '1');
const categories = computed(() => {
  const custom = props.config.categories;
  return Array.isArray(custom) && custom.length ? custom : defaultCategories;
});
const activeApps = computed(
  () => categories.value.find(c => c.id === activeId.value)?.apps || categories.value[0]?.apps || []
);

// 20261013-chenweihua：同 CommonMaterials，清空标题不应回落到默认值。
const title = computed(() => resolveBizValue(props.config, 'title', { mock: '系统应用' }) ?? '');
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

function handleOpen(app: SysApp) {
  if (app.url) window.open(app.url, '_blank', 'noopener');
}
</script>

<template>
  <div class="sa" :style="rootStyle">
    <!-- 2026-10-10 chenweihua：补 show-title —— 此前漏传导致 PanelHeader 用默认 true，「开启标题」开关在这些组件上完全失效 -->
    <PanelHeader :title="title" :show-title="config.showBuiltinTitle !== false" :more="moreConfig" />
    <div class="sa__tabs">
      <button
        v-for="cat in categories"
        :key="cat.id"
        type="button"
        class="sa__tab"
        :class="{ 'is-active': activeId === cat.id }"
        @click="activeId = cat.id"
      >
        {{ cat.name }}
        <b v-if="cat.badge" class="sa__tab-badge">{{ cat.badge }}</b>
      </button>
    </div>
    <div class="sa__grid">
      <button v-for="app in activeApps" :key="app.id" type="button" class="sa__tile" @click="handleOpen(app)">
        <span class="sa__tile-icon" :style="{ background: app.color || '#f3f1fa' }">
          <i v-if="app.icon" :class="app.icon" />
          <span v-else class="sa__char">{{ app.name.charAt(0) }}</span>
          <b v-if="app.badge" class="sa__tile-badge">{{ app.badge }}</b>
          <b v-if="app.isNew" class="sa__tile-new">NEW</b>
        </span>
        <span class="sa__tile-info">
          <span class="sa__tile-name">{{ app.name }}</span>
          <span v-if="app.desc" class="sa__tile-desc">{{ app.desc }}</span>
        </span>
        <i class="sa__tile-arrow i-lucide-chevron-right" />
      </button>
    </div>
  </div>
</template>

<style scoped>
.sa {
  display: flex;
  flex-direction: column;
  border-radius: 12px;
  overflow: hidden;
  font-size: 13px;
}
.sa__tabs {
  display: flex;
  gap: 6px;
  padding: 2px 0 10px;
}
.sa__tab {
  position: relative;
  padding: 6px 12px;
  border: 1px solid #e5e7eb;
  background: rgb(var(--container-bg-color, 255 255 255));
  border-radius: 20px;
  font-size: 12px;
  color: #666;
  cursor: pointer;
  white-space: nowrap;
}
.sa__tab.is-active {
  background: #4a33b8;
  border-color: #4a33b8;
  color: #fff;
}
.sa__tab-badge {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 15px;
  height: 15px;
  padding: 0 4px;
  margin-left: 4px;
  background: #ef4444;
  color: #fff;
  font-size: 10px;
  border-radius: 50%;
  line-height: 1;
}
.sa__grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(230px, 1fr));
  gap: 10px;
  flex: 1;
  min-height: 0;
  align-content: start;
  overflow: auto;
}
.sa__tile {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 12px;
  border: 1px solid #eef0f5;
  background: rgb(var(--container-bg-color, 255 255 255));
  border-radius: 12px;
  cursor: pointer;
  font: inherit;
  text-align: left;
}
.sa__tile:hover {
  border-color: #d8dbe3;
}
.sa__tile-icon {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 40px;
  height: 40px;
  border-radius: 10px;
  font-size: 18px;
  color: #fff;
  flex-shrink: 0;
}
.sa__char {
  font-size: 15px;
  font-weight: 600;
  color: #fff;
}
.sa__tile-new {
  position: absolute;
  top: -5px;
  right: -6px;
  padding: 1px 4px;
  background: rgb(var(--container-bg-color, 255 255 255));
  border: 1px solid #ff4d4f;
  color: #ff4d4f;
  font-size: 9px;
  font-weight: 700;
  border-radius: 4px;
  line-height: 1.3;
}
.sa__tile-badge {
  position: absolute;
  top: -5px;
  right: -6px;
  min-width: 16px;
  height: 16px;
  padding: 0 4px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: #ff4d4f;
  color: #fff;
  font-size: 9px;
  font-weight: 700;
  border-radius: 50%;
  line-height: 1;
}
.sa__tile-info {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.sa__tile-name {
  font-size: 13px;
  font-weight: 600;
  color: #1a1a1a;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.sa__tile-desc {
  font-size: 11px;
  color: var(--text-3, rgb(136, 136, 136));
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.sa__tile-arrow {
  flex-shrink: 0;
  width: 20px;
  height: 20px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 50%;
  background: rgba(0, 0, 0, 0.04);
  color: #999;
  font-size: 12px;
}
</style>
