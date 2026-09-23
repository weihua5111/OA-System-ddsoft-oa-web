<script setup lang="ts">
/**
 * 资产面板：组件 / 变量 / 样式统一入口（文档 11 §7.59–7.60 / P2-T32-02）。
 * 样式库属 P3，此处占位说明；组件缩略图走离屏 canvas。
 * 20260923-chenweihua
 */

import { nextTick, onMounted, ref, watch } from 'vue';
import { useUiStore } from '../../stores';
import ComponentLibraryPanel from './ComponentLibraryPanel.vue';
import TokenLibraryPanel from './TokenLibraryPanel.vue';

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

defineExpose({ focusSearch: focusSearchInput });
</script>

<template>
  <label class="studio-search">
    <span class="studio-search__icon i-lucide-search" />
    <input
      ref="searchRef"
      v-model="keyword"
      class="studio-search__input"
      type="search"
      placeholder="搜索组件 / 变量"
      data-assets-search
    />
  </label>

  <div class="studio-seg studio-assets__seg">
    <button
      type="button"
      class="studio-chip"
      :class="{ 'is-active': section === 'components' }"
      @click="section = 'components'"
    >
      组件
    </button>
    <button
      type="button"
      class="studio-chip"
      :class="{ 'is-active': section === 'variables' }"
      @click="section = 'variables'"
    >
      变量
    </button>
    <button
      type="button"
      class="studio-chip"
      :class="{ 'is-active': section === 'styles' }"
      @click="section = 'styles'"
    >
      样式
    </button>
  </div>

  <ComponentLibraryPanel
    v-show="section === 'components'"
    :keyword="keyword"
    hide-search
  />
  <div v-show="section === 'variables'" class="studio-assets__section">
    <TokenLibraryPanel :keyword="keyword" />
  </div>
  <p v-show="section === 'styles'" class="studio-panel__empty">
    样式库（颜色 / 文本 / 效果）属 P3，将在后续里程碑接入。当前请用右栏外观与变量绑定。
  </p>
</template>

<style scoped>
.studio-assets__seg {
  margin-bottom: 10px;
}

.studio-assets__section {
  min-height: 0;
}
</style>
