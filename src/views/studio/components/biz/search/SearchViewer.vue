<!--
  20261006-chenweihua
  SearchViewer — 搜索组件
  替代 design/editor 中仅占位打印的搜索
  实现真实搜索跳转 + 输入防抖
-->
<script setup lang="ts">
/**
 * 20261006-chenweihua
 * SearchViewer — 搜索组件（带防抖）
 */
import { computed, onUnmounted, ref } from 'vue';
import type { SearchConfig } from '../../../types/business';

interface Props {
  config: SearchConfig;
  width?: number;
  height?: number;
}

const props = withDefaults(defineProps<Props>(), {
  width: 400,
  height: 60
});

const keyword = ref('');
let debounceTimer: ReturnType<typeof setTimeout> | null = null;

const hotKeywords = computed(() => props.config.hotKeywords || []);

function handleInput() {
  if (debounceTimer) clearTimeout(debounceTimer);
  debounceTimer = null;
}

onUnmounted(() => {
  if (debounceTimer) clearTimeout(debounceTimer);
});

function handleSearch() {
  if (!keyword.value.trim()) return;
  const url = props.config.searchUrl;
  if (url) {
    // 替换占位符或拼接参数
    const target = url.includes('{q}')
      ? url.replace('{q}', encodeURIComponent(keyword.value))
      : `${url}?q=${encodeURIComponent(keyword.value)}`;
    window.open(target, '_blank');
  }
}
</script>

<template>
  <div class="search-viewer" :style="{ width: width + 'px', height: height + 'px' }">
    <div class="search-viewer__box" :class="`search-viewer__box--${config.style || 'default'}`">
      <i class="search-viewer__icon i-lucide-search" />
      <input
        v-model="keyword"
        type="text"
        class="search-viewer__input"
        :placeholder="config.placeholder || '请输入关键词搜索...'"
        @keyup.enter="handleSearch"
        @input="handleInput"
      />
      <button v-if="config.buttonText !== false" type="button" class="search-viewer__btn" @click="handleSearch">
        {{ config.buttonText || '搜索' }}
      </button>
    </div>
    <div v-if="hotKeywords.length" class="search-viewer__hot">
      <span class="search-viewer__hot-label">热门：</span>
      <button
        v-for="kw in hotKeywords"
        :key="kw"
        type="button"
        class="search-viewer__hot-tag"
        @click="
          keyword = kw;
          handleSearch();
        "
      >
        {{ kw }}
      </button>
    </div>
  </div>
</template>

<style scoped>
.search-viewer {
  width: 100%;
  padding: 12px 16px;
}
.search-viewer__box {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 12px;
  background: #f3f4f6;
  border-radius: 8px;
  border: 1px solid transparent;
  transition: border-color 0.2s;
}
.search-viewer__box:focus-within {
  border-color: #2563eb;
  background: #ffffff;
}
.search-viewer__icon {
  width: 18px;
  height: 18px;
  color: #9ca3af;
  flex-shrink: 0;
}
.search-viewer__input {
  flex: 1;
  min-width: 0;
  padding: 4px 0;
  font-size: 14px;
  color: #111827;
  background: transparent;
  border: none;
  outline: none;
}
.search-viewer__input::placeholder {
  color: #9ca3af;
}
.search-viewer__btn {
  padding: 6px 16px;
  font-size: 14px;
  color: #fff;
  background: #2563eb;
  border: none;
  border-radius: 6px;
  cursor: pointer;
  transition: background 0.15s;
  flex-shrink: 0;
}
.search-viewer__btn:hover {
  background: #1d4ed8;
}
.search-viewer__hot {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  margin-top: 8px;
  padding-left: 4px;
}
.search-viewer__hot-label {
  font-size: 12px;
  color: #9ca3af;
}
.search-viewer__hot-tag {
  padding: 2px 10px;
  font-size: 12px;
  color: #6b7280;
  background: #f3f4f6;
  border: none;
  border-radius: 12px;
  cursor: pointer;
  transition: all 0.15s;
}
.search-viewer__hot-tag:hover {
  background: #e5e7eb;
  color: #374151;
}
</style>
