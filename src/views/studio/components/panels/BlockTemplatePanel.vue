<script setup lang="ts">
/**
 * 20261227（STUDIO-AI-05-WP1）
 * Block 模板库面板：按分类展示 ≥30 个 Block 级模板，点击“插入”抛给父级（TemplatePanel）落到画布。
 * 缩略图为确定性预览结构（thumbnail.regions + lucide 图标），不依赖外部图片 URL。
 */

import { computed, ref } from 'vue';
import {
  BLOCK_LIBRARY_CATEGORY_LABELS,
  type BlockLibraryCategory,
  type BlockLibraryItem,
  type BlockThumbnailRegion,
  listBlockLibraryByCategory
} from '../../templates/blockLibrary';

const emit = defineEmits<{
  (e: 'insert', item: BlockLibraryItem): void;
}>();

defineOptions({ name: 'StudioBlockTemplatePanel' });

type CategoryFilter = 'all' | BlockLibraryCategory;

const groups = listBlockLibraryByCategory();
const activeCategory = ref<CategoryFilter>('all');
const categoryTabs = computed(() => [
  { id: 'all' as CategoryFilter, label: '全部', count: groups.reduce((sum, group) => sum + group.items.length, 0) },
  ...groups.map(group => ({
    id: group.category as CategoryFilter,
    label: BLOCK_LIBRARY_CATEGORY_LABELS[group.category],
    count: group.items.length
  }))
]);
const visibleGroups = computed(() =>
  activeCategory.value === 'all' ? groups : groups.filter(group => group.category === activeCategory.value)
);

function regionStyle(region: BlockThumbnailRegion) {
  return {
    left: `${region.x}%`,
    top: `${region.y}%`,
    width: `${region.w}%`,
    height: `${region.h}%`
  };
}

function insert(item: BlockLibraryItem) {
  emit('insert', item);
}
</script>

<template>
  <div class="studio-blocks" data-panel="block-templates">
    <div class="studio-blocks__cats" role="tablist" aria-label="Block 分类">
      <button
        v-for="tab in categoryTabs"
        :key="tab.id"
        type="button"
        class="studio-blocks__cat"
        :class="{ 'is-active': activeCategory === tab.id }"
        :data-category="tab.id"
        @click="activeCategory = tab.id"
      >
        {{ tab.label }}
        <span class="studio-blocks__cat-count">{{ tab.count }}</span>
      </button>
    </div>

    <section
      v-for="group in visibleGroups"
      :key="group.category"
      class="studio-blocks__group"
      :data-block-group="group.category"
    >
      <div class="studio-blocks__group-title">{{ group.label }}</div>
      <article v-for="item in group.items" :key="item.id" class="studio-block-card" :data-block-id="item.id">
        <div class="studio-block-card__thumb" aria-hidden="true">
          <span
            v-for="(region, index) in item.thumbnail.regions"
            :key="index"
            class="studio-block-card__region"
            :style="regionStyle(region)"
          />
          <span :class="item.thumbnail.icon" class="studio-block-card__icon" />
        </div>
        <div class="studio-block-card__body">
          <h4 class="studio-block-card__title">{{ item.name }}</h4>
          <p class="studio-block-card__desc">{{ item.description }}</p>
        </div>
        <button
          type="button"
          class="studio-chip studio-block-card__insert"
          :data-block-insert="item.id"
          @click.stop="insert(item)"
        >
          插入
        </button>
      </article>
    </section>
  </div>
</template>

<style scoped>
.studio-blocks {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.studio-blocks__cats {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
}

.studio-blocks__cat {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 2px 8px;
  font-size: var(--st-font-size-xs);
  color: var(--st-text-2);
  cursor: pointer;
  background: transparent;
  border: 1px solid var(--st-border);
  border-radius: 999px;
}

.studio-blocks__cat.is-active {
  color: #ffffff;
  background: #2563eb;
  border-color: #2563eb;
}

.studio-blocks__cat-count {
  opacity: 0.75;
}

.studio-blocks__group {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.studio-blocks__group-title {
  font-size: var(--st-font-size-xs);
  color: var(--st-text-3);
}

.studio-block-card {
  display: flex;
  gap: 8px;
  align-items: center;
  padding: 8px;
  background: var(--st-bg);
  border: 1px solid var(--st-border);
  border-radius: 8px;
}

.studio-block-card__thumb {
  position: relative;
  flex: 0 0 64px;
  width: 64px;
  height: 44px;
  overflow: hidden;
  background: #ffffff;
  border: 1px solid #e5e7eb;
  border-radius: 4px;
}

.studio-block-card__region {
  position: absolute;
  min-width: 1px;
  min-height: 1px;
  background: #cbd5e1;
  border-radius: 1px;
  opacity: 0.8;
}

.studio-block-card__region:first-child {
  background: #f1f5f9;
  opacity: 1;
}

.studio-block-card__icon {
  position: absolute;
  right: 2px;
  bottom: 2px;
  font-size: 10px;
  color: #64748b;
}

.studio-block-card__body {
  flex: 1 1 auto;
  min-width: 0;
}

.studio-block-card__title {
  margin: 0 0 2px;
  font-size: var(--st-font-size-sm);
  font-weight: 600;
  color: var(--st-text);
}

.studio-block-card__desc {
  margin: 0;
  overflow: hidden;
  font-size: var(--st-font-size-xs);
  line-height: 1.4;
  color: var(--st-text-3);
  text-overflow: ellipsis;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
}

.studio-block-card__insert {
  flex: 0 0 auto;
  cursor: pointer;
}
</style>
