<script setup lang="ts">
/**
 * 资产面板：组件 / 变量 / 样式统一入口（文档 11 §7.59–7.60 / P2-T32-02）。
 * 样式页接文本样式库（P3-T39-02）。
 * 20260923-chenweihua
 */

import { nextTick, onMounted, ref, watch } from 'vue';
import { useUiStore } from '../../stores';
import ComponentLibraryPanel from './ComponentLibraryPanel.vue';
import TokenLibraryPanel from './TokenLibraryPanel.vue';
import TextStyleLibraryPanel from './TextStyleLibraryPanel.vue';

const props = withDefaults(
  defineProps<{
    /** 搜索框是否展开（左栏标题栏的搜索按钮控制）；默认展开，便于单独使用 */
    searchOpen?: boolean;
  }>(),
  { searchOpen: true }
);

defineOptions({ name: 'StudioAssetsPanel' });

type AssetSection = 'components' | 'variables' | 'styles';

const ui = useUiStore();
const section = ref<AssetSection>('components');
const keyword = ref('');
const searchRef = ref<HTMLInputElement | null>(null);

function focusSearchInput() {
  nextTick(() => {
    searchRef.value?.focus();
    searchRef.value?.select();
  });
}

watch(
  () => ui.assetsSearchFocusTick,
  () => {
    focusSearchInput();
  }
);

onMounted(() => {
  if (ui.assetsSearchFocusTick > 0) focusSearchInput();
});

/**
 * 20260930-chenweihua：左栏标题栏的搜索按钮收起搜索框时清空关键词，
 * 避免「看不到搜索框，列表却还在过滤」。
 */
watch(
  () => props.searchOpen,
  open => {
    if (!open) keyword.value = '';
  }
);

defineExpose({ focusSearch: focusSearchInput });
</script>

<template>
  <!-- 20260930-chenweihua：搜索框改由左栏标题栏的搜索按钮控制开合 -->
  <label v-if="searchOpen" class="studio-search">
    <span class="studio-search__icon i-lucide-search" />
    <input
      ref="searchRef"
      v-model="keyword"
      class="studio-search__input"
      type="search"
      placeholder="搜索组件 / 变量 / 样式"
      data-assets-search
    />
  </label>

  <div class="studio-seg studio-assets__seg">
    <button
      type="button"
      class="studio-chip"
      :class="{ 'is-active': section === 'components' }"
      :aria-pressed="section === 'components'"
      @click="section = 'components'"
    >
      组件
    </button>
    <button
      type="button"
      class="studio-chip"
      :class="{ 'is-active': section === 'variables' }"
      :aria-pressed="section === 'variables'"
      @click="section = 'variables'"
    >
      变量
    </button>
    <button
      type="button"
      class="studio-chip"
      :class="{ 'is-active': section === 'styles' }"
      :aria-pressed="section === 'styles'"
      @click="section = 'styles'"
    >
      样式
    </button>
  </div>

  <ComponentLibraryPanel v-show="section === 'components'" :keyword="keyword" hide-search />
  <div v-show="section === 'variables'" class="studio-assets__section">
    <TokenLibraryPanel :keyword="keyword" />
  </div>
  <div v-show="section === 'styles'" class="studio-assets__section">
    <TextStyleLibraryPanel :keyword="keyword" />
  </div>
</template>

<style scoped>
.studio-assets__seg {
  margin-bottom: 10px;
}

.studio-assets__section {
  min-height: 0;
}
</style>
