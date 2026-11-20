<!--
  20261006-chenweihua
  AppViewer — 应用宫格
  对标 design/editor：分类 Tab 切换 + 样式1（图标在上）/ 样式2（图标在左+描述）
-->
<script setup lang="ts">
/**
 * 20261006-chenweihua
 * AppViewer — 应用宫格
 * 支持分类 Tab + 双样式（icon-top / icon-left）
 */
import { computed, ref } from 'vue';
import PanelHeader from '../shared/PanelHeader.vue';
import { resolveBizList, resolveBizValue } from '../../../core/data/bizData';

interface AppItem {
  id: string;
  name: string;
  icon?: string;
  url?: string;
  category?: string;
  description?: string;
  color?: string;
  openMode?: 'newWindow' | 'current';
}

interface AppConfig {
  title?: string;
  showBuiltinTitle?: boolean;
  builtinMore?: { enabled?: boolean; text?: string; url?: string };
  apps?: AppItem[];
  style?: 'icon-top' | 'icon-left';
  cols?: number;
  itemsPerRow?: number;
}

interface Props {
  config: AppConfig;
  width?: number;
  height?: number;
}

const props = withDefaults(defineProps<Props>(), { width: 400, height: 300 });

defineEmits<{ more: [action: unknown] }>();

const active = ref(0);
// 20261013-chenweihua：`|| []` 对空数组无害，但配置面板写坏值时
// （比如存成字符串）会把非数组丢给 v-for ⇒ 页面直接报错。resolveBizList 兼做类型守卫。
const apps = computed(() => resolveBizList<AppItem>(props.config, 'apps'));

/* ---------- 分类 ---------- */
const tabCount = computed(() => {
  const map: Record<string, number> = {};
  apps.value.forEach(a => {
    const c = a.category || '未分类';
    map[c] = (map[c] || 0) + 1;
  });
  return map;
});

const tabs = computed(() => Object.keys(tabCount.value));

const filtered = computed(() => {
  const list = tabs.value;
  if (list.length <= 1) return apps.value;
  const cat = list[active.value];
  return apps.value.filter(a => (a.category || '未分类') === cat);
});

/* ---------- 样式 ---------- */
const effectiveStyle = computed(() => props.config.style || 'icon-top');
const cols = computed(
  () => resolveBizValue(props.config, 'cols', { mock: resolveBizValue(props.config, 'itemsPerRow', { mock: 4 }) }) ?? 4
);

const gridTemplateStyle = computed(() => ({
  gridTemplateColumns: `repeat(${cols.value}, 1fr)`
}));

/* ---------- 辅助 ---------- */
function iconBg(app: AppItem) {
  return { backgroundColor: app.color || '#3b82f6' };
}
function thumbBg(app: AppItem) {
  return {
    backgroundColor: app.color || '#f3f4f6',
    border: '1px solid #e5e7eb'
  };
}

function handleClick(app: AppItem) {
  if (!app.url) return;
  if (app.openMode === 'current') {
    window.location.href = app.url;
  } else {
    window.open(app.url, '_blank');
  }
}
</script>

<template>
  <div class="appv" :style="{ width: width + 'px', height: height + 'px' }">
    <PanelHeader
      :title="config.title"
      :show-title="config.showBuiltinTitle"
      :more="config.builtinMore"
      @more="$emit('more', $event)"
    />

    <!-- 分类 Tab -->
    <div v-if="tabs.length > 1" class="appv__tabs">
      <button
        v-for="(t, idx) in tabs"
        :key="t"
        type="button"
        class="appv__tab"
        :class="{ 'appv__tab--active': active === idx }"
        @click="active = idx"
      >
        {{ t }}({{ tabCount[t] }})
      </button>
    </div>

    <!-- 宫格 -->
    <div class="appv__body">
      <div v-if="effectiveStyle === 'icon-left'" class="appv__list" :style="gridTemplateStyle">
        <a
          v-for="app in filtered"
          :key="app.id"
          class="appv__card"
          :href="app.url || '#'"
          @click.prevent="handleClick(app)"
        >
          <div class="appv__thumb" :style="thumbBg(app)">
            <img v-if="app.icon" :src="app.icon" :alt="app.name" />
            <span v-else>{{ app.name.charAt(0) }}</span>
          </div>
          <div class="appv__info">
            <div class="appv__name">{{ app.name }}</div>
            <div v-if="app.description" class="appv__desc">{{ app.description }}</div>
          </div>
        </a>
      </div>

      <div v-else class="appv__grid" :style="gridTemplateStyle">
        <a
          v-for="app in filtered"
          :key="app.id"
          class="appv__cell"
          :href="app.url || '#'"
          @click.prevent="handleClick(app)"
        >
          <div class="appv__icon" :style="iconBg(app)">
            <img v-if="app.icon" :src="app.icon" :alt="app.name" />
            <span v-else>{{ app.name.charAt(0) }}</span>
          </div>
          <span class="appv__label">{{ app.name }}</span>
        </a>
      </div>
    </div>
  </div>
</template>

<style scoped>
.appv {
  display: flex;
  flex-direction: column;
  background: rgb(var(--container-bg-color, 255 255 255));
  border-radius: 8px;
  overflow: hidden;
  box-sizing: border-box;
}

/* Tab */
.appv__tabs {
  display: flex;
  gap: 2px;
  padding: 0 12px;
  border-bottom: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));
  flex-shrink: 0;
  overflow-x: auto;
}
.appv__tab {
  position: relative;
  padding: 10px 14px;
  font-size: 13px;
  color: var(--text-2, rgb(102, 102, 102));
  background: none;
  border: none;
  cursor: pointer;
  white-space: nowrap;
  transition: color 0.15s;
}
.appv__tab:hover {
  color: #409eff;
}
.appv__tab--active {
  color: #409eff;
  font-weight: 500;
}
.appv__tab--active::after {
  content: '';
  position: absolute;
  bottom: -1px;
  left: 10px;
  right: 10px;
  height: 2px;
  background: #409eff;
}

/* 主体 */
.appv__body {
  flex: 1;
  overflow-y: auto;
  padding: 12px;
}

/* 样式1：icon-top */
.appv__grid {
  display: grid;
  gap: 12px;
}
.appv__cell {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  padding: 10px 6px;
  text-decoration: none;
  border-radius: 8px;
  cursor: pointer;
  transition: background 0.12s;
}
.appv__cell:hover {
  background: #f9fafb;
}
.appv__icon {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 48px;
  height: 48px;
  border-radius: 12px;
  color: #fff;
  font-size: 18px;
  font-weight: 600;
  overflow: hidden;
}
.appv__icon img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}
.appv__label {
  font-size: 12px;
  color: #374151;
  text-align: center;
  line-height: 1.3;
}

/* 样式2：icon-left */
.appv__list {
  display: grid;
  gap: 10px;
}
.appv__card {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 12px;
  text-decoration: none;
  border-radius: 8px;
  background: rgb(var(--container-bg-color, 255 255 255));
  box-shadow: 0 1px 4px rgba(0, 0, 0, 0.06);
  cursor: pointer;
  transition:
    transform 0.12s,
    box-shadow 0.12s;
}
.appv__card:hover {
  transform: translateY(-1px);
  box-shadow: 0 3px 10px rgba(0, 0, 0, 0.08);
}
.appv__thumb {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 40px;
  height: 40px;
  border-radius: 10px;
  flex-shrink: 0;
  overflow: hidden;
  font-size: 14px;
  font-weight: 600;
  color: #6b7280;
}
.appv__thumb img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}
.appv__info {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.appv__name {
  font-size: 14px;
  font-weight: 500;
  color: #1f2937;
  line-height: 1.3;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.appv__desc {
  font-size: 12px;
  color: #9ca3af;
  line-height: 1.3;
  overflow: hidden;
  text-overflow: ellipsis;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
}
</style>
