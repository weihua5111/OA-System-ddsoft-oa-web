<script lang="ts" setup>
import { computed, ref } from 'vue';
import type { AppConfig, AppItem } from '@/views/design/types/businessContainer';

const props = defineProps<{
  config: AppConfig;
  width: number;
  height: number;
}>();

// 当前选中的分类索引
const activeCategory = ref(0);

// 获取应用列表
const apps = computed<AppItem[]>(() => {
  if (props.config?.source === 'custom') {
    return props.config.customApps || [];
  }
  return [];
});

// 获取分类列表（带数量）
const categoryList = computed(() => {
  const catMap = new Map<string, number>();
  apps.value.forEach(app => {
    const cat = app.category || '未分类';
    catMap.set(cat, (catMap.get(cat) || 0) + 1);
  });
  return Array.from(catMap.entries()).map(([name, count]) => ({ name, count }));
});

// 筛选后的应用列表
const filteredApps = computed(() => {
  if (categoryList.value.length === 0) return apps.value;
  const currentCat = categoryList.value[activeCategory.value]?.name;
  if (!currentCat) return apps.value;
  return apps.value.filter(app => (app.category || '未分类') === currentCat);
});

// 样式1网格
const gridStyle1 = computed(() => {
  const itemsPerRow = props.config?.itemsPerRow || 5;
  return `display: grid; grid-template-columns: repeat(${itemsPerRow}, 1fr); gap: 16px 12px;`;
});

// 样式2网格
const gridStyle2 = computed(() => {
  const itemsPerRow = props.config?.itemsPerRow || 4;
  return `display: grid; grid-template-columns: repeat(${itemsPerRow}, 1fr); gap: 14px 12px; padding: 4px;`;
});

// 点击应用
const handleAppClick = (app: AppItem) => {
  if (!app.link) return;

  let url = app.link;
  if (!/^https?:\/\//i.test(url)) {
    url = `https://${url}`;
  }

  if (app.openMode === 'new') {
    window.open(url, '_blank');
  } else {
    window.location.href = url;
  }
};
</script>

<template>
  <div class="app-viewer" :style="{ width: '100%', height: '100%' }">
    <!-- 分类 Tab -->
    <div v-if="categoryList.length > 0" class="folder-header">
      <div class="folder-tabs">
        <div
          v-for="(cat, idx) in categoryList"
          :key="cat.name"
          class="folder-tab"
          :class="{ active: activeCategory === idx }"
          role="button"
          tabindex="0"
          @click="activeCategory = idx"
          @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
          @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
        >
          {{ cat.name }}({{ cat.count }})
        </div>
      </div>
    </div>

    <!-- 内容区域 -->
    <div class="app-content">
      <!-- 样式1：图标在上，名称在下 -->
      <div v-if="!config.styleId || config.styleId === 'style1'" :style="gridStyle1">
        <div
          v-for="app in filteredApps"
          :key="app.id"
          class="app-item-style1"
          role="button"
          tabindex="0"
          @click="handleAppClick(app)"
          @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
          @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
        >
          <div class="app-icon-wrapper">
            <img v-if="app.icon" :src="app.icon" class="app-icon" />
            <span v-else class="app-icon-placeholder">应用图标</span>
          </div>
          <div class="app-name">{{ app.name || '应用名称' }}</div>
        </div>
      </div>

      <!-- 样式2：图标在左，名称和介绍在右 -->
      <div v-else-if="config.styleId === 'style2'" :style="gridStyle2">
        <div
          v-for="app in filteredApps"
          :key="app.id"
          class="app-item-style2"
          role="button"
          tabindex="0"
          @click="handleAppClick(app)"
          @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
          @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
        >
          <div class="app-icon-wrapper-small">
            <img v-if="app.icon" :src="app.icon" class="app-icon" />
            <span v-else class="app-icon-placeholder-small">应用图标</span>
          </div>
          <div class="app-info">
            <div class="app-name-row">{{ app.name || '应用名称' }}</div>
            <div class="app-desc">{{ app.description || '应用介绍' }}</div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<style lang="scss" scoped>
.app-viewer {
  display: flex;
  flex-direction: column;
  background: rgb(var(--container-bg-color, 255 255 255));
  overflow: hidden;
}

/* 复用 FolderViewer 的 Tab 样式 */
.folder-header {
  display: flex;
  align-items: stretch;
  justify-content: space-between;
  background: rgb(var(--container-bg-color, 255 255 255));
  padding: 0 12px;
  border-bottom: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));
  flex-shrink: 0;
  min-height: 44px;
}

.folder-tabs {
  display: flex;
  flex-wrap: wrap;
}

.folder-tab {
  padding: 0 16px;
  font-size: 14px;
  color: var(--text-2, rgb(102, 102, 102));
  cursor: pointer;
  position: relative;
  transition: all 0.2s;
  white-space: nowrap;
  display: flex;
  align-items: center;

  &:hover {
    color: #409eff;
  }

  &.active {
    color: #409eff;
    font-weight: 500;

    &::after {
      content: '';
      position: absolute;
      bottom: -1px;
      left: 16px;
      right: 16px;
      height: 2px;
      background-color: #409eff;
      z-index: 1;
    }
  }
}

.app-content {
  flex: 1;
  overflow-y: auto;
  padding: 12px;
}

/* 样式1 */
.app-item-style1 {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  padding: 12px 8px;
  cursor: pointer;
  border-radius: 6px;
  transition: background 0.2s;

  &:hover {
    background: var(--fill-2, rgb(247, 248, 250));
  }
}

.app-icon-wrapper {
  width: 56px;
  height: 56px;
  border-radius: 50%;
  background: rgb(var(--container-bg-color, 255 255 255));
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
}

.app-icon {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.app-icon-placeholder {
  font-size: 10px;
  color: #999;
  text-align: center;
}

.app-name {
  font-size: 14px;
  color: var(--text-1, rgb(26, 26, 26));
  text-align: center;
  width: 100%;
  line-height: 1.4;
  height: 2.8em; /* 2行的高度 */
  overflow: hidden; /* 强制截断，不显示省略号 */
  word-break: break-all;
}

/* 样式2 */
.app-item-style2 {
  display: flex;
  flex-direction: row;
  align-items: center;
  gap: 12px;
  background: rgb(var(--container-bg-color, 255 255 255));
  padding: 12px;
  border-radius: 8px;
  box-shadow: 0 0 8px rgba(0, 0, 0, 0.12);
  cursor: pointer;
  box-sizing: border-box;
  transition:
    transform 0.2s,
    box-shadow 0.2s;

  &:hover {
    transform: translateY(-2px);
    box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
  }
}

.app-icon-wrapper-small {
  width: 44px;
  height: 44px;
  min-width: 44px;
  border-radius: 50%;
  background: #f5f5f5;
  border: 1px solid #e0e0e0;
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
}

.app-icon-placeholder-small {
  font-size: 9px;
  color: #999;
  text-align: center;
}

.app-info {
  flex: 1;
  min-width: 0;
}

.app-name-row {
  font-size: 14px;
  color: var(--text-1, rgb(26, 26, 26));
  font-weight: 500;
  margin-bottom: 4px;
  line-height: 1.4;
  overflow: hidden;
  display: -webkit-box;
  -webkit-line-clamp: 1;
  line-clamp: 1;
  -webkit-box-orient: vertical;
  word-break: break-all;
}

.app-desc {
  font-size: 11px;
  color: #999;
  line-height: 1.4;
  overflow: hidden;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  line-clamp: 2;
  -webkit-box-orient: vertical;
  word-break: break-all;
}
</style>
