<!--
  2026-10-06 chenweihua
  SearchConfigBlock — 搜索组件设置块
  对齐 design/editor SearchConfig.vue 全量配置项：
    样式（4款 SVG 预览）/ 背景色 / 占位符 / 按钮文本 / 搜索类型 / 推荐关键词（最多10个）
  用 studio 原生控件极简实现，字段平铺写入 config；图片上传复用统一附件 uploadDesignAsset
-->
<script setup lang="ts">
import { ref, watch } from 'vue';
import type { BusinessComponentConfig } from '../../../types/business';

const props = defineProps<{
  config: BusinessComponentConfig;
}>();

const emit = defineEmits<{
  (e: 'commit', patch: Record<string, unknown>): void;
}>();

/** 搜索类型选项 */
const SEARCH_TYPES = [
  { value: 'precise', label: '精确' },
  { value: 'fuzzy', label: '模糊' }
] as const;

/** 样式模板（4 款，纯内联 SVG 缩略图，渲染零依赖） */
const STYLE_LIST = [
  {
    id: '1',
    name: '直角经典',
    svg: `<svg viewBox="0 0 120 40" width="100%" height="100%"><rect x="10" y="10" width="70" height="20" fill="#fff" stroke="#e5e7eb"/><rect x="82" y="10" width="28" height="20" fill="#2563eb"/></svg>`
  },
  {
    id: '2',
    name: '圆角搜索',
    svg: `<svg viewBox="0 0 120 40" width="100%" height="100%"><rect x="10" y="12" width="66" height="16" fill="#fff" stroke="#e5e7eb" rx="8"/><circle cx="70" cy="20" r="3" stroke="#9ca3af" stroke-width="1.5" fill="none"/><rect x="82" y="10" width="28" height="20" fill="#2563eb" rx="4"/></svg>`
  },
  {
    id: '3',
    name: '通栏圆角',
    svg: `<svg viewBox="0 0 120 40" width="100%" height="100%"><rect x="6" y="10" width="108" height="18" fill="#f3f4f6" stroke="#e5e7eb" rx="9"/><circle cx="18" cy="19" r="3" stroke="#9ca3af" stroke-width="1.5" fill="none"/><rect x="88" y="13" width="20" height="12" fill="#2563eb" rx="6"/></svg>`
  },
  {
    id: '4',
    name: '分段胶囊',
    svg: `<svg viewBox="0 0 120 40" width="100%" height="100%"><rect x="8" y="13" width="104" height="14" fill="#fff" stroke="#2563eb" rx="7"/><circle cx="20" cy="20" r="4" fill="#ffd43b"/><rect x="92" y="15" width="14" height="10" fill="#2563eb" rx="5"/></svg>`
  }
] as const;

type SearchLike = {
  styleId?: string;
  backgroundColor?: string;
  placeholder?: string;
  buttonText?: string;
  searchType?: string;
  recommendKeywords?: string[];
  style?: string;
  hotKeywords?: string[];
  searchUrl?: string;
};

const cfg = () => props.config as unknown as SearchLike;

const styleId = ref(cfg().styleId ?? '1');
const backgroundColor = ref(cfg().backgroundColor ?? '#d0021b');
const placeholder = ref(cfg().placeholder ?? '');
const buttonText = ref(cfg().buttonText ?? '');
const searchType = ref(cfg().searchType ?? 'precise');
const keywords = ref<string[]>(Array.from({ length: 10 }, (_, i) => cfg().recommendKeywords?.[i] ?? ''));

watch(cfg, val => {
  styleId.value = val.styleId ?? '1';
  backgroundColor.value = val.backgroundColor ?? '#d0021b';
  placeholder.value = val.placeholder ?? '';
  buttonText.value = val.buttonText ?? '';
  searchType.value = val.searchType ?? 'precise';
  keywords.value = Array.from({ length: 10 }, (_, i) => val.recommendKeywords?.[i] ?? '');
});

function commit(patch: Record<string, unknown>) {
  emit('commit', patch);
}

function onStyle(val: string) {
  styleId.value = val;
  commit({ styleId: val, style: val });
}

function onBgColor(e: Event) {
  backgroundColor.value = (e.target as HTMLInputElement).value;
  commit({ backgroundColor: backgroundColor.value });
}

function onPlaceholder(val: string) {
  placeholder.value = val;
  commit({ placeholder: val });
}

function onButtonText(val: string) {
  buttonText.value = val;
  commit({ buttonText: val });
}

function onSearchType(val: string) {
  searchType.value = val;
  commit({ searchType: val });
}

function onKeyword(i: number, val: string) {
  keywords.value[i] = val;
  commit({ recommendKeywords: keywords.value.filter(k => k) });
}
</script>

<template>
  <div class="search-config-block">
    <!-- 样式选择（SVG 预览） -->
    <div class="bcfg-field">
      <label class="bcfg-label">选择样式</label>
      <div class="bcfg-radio-group search-config-block__styles">
        <button
          v-for="s in STYLE_LIST"
          :key="s.id"
          type="button"
          class="search-config-block__style"
          :class="{ 'is-active': styleId === s.id }"
          @click="onStyle(s.id)"
        >
          <!-- eslint-disable-next-line vue/no-v-html -- s.svg 为本地静态 SVG 预览图标，非用户输入 -->
          <span class="search-config-block__style-svg" v-html="s.svg" />
          <span class="search-config-block__style-name">{{ s.name }}</span>
        </button>
      </div>
    </div>

    <!-- 背景色 -->
    <div class="bcfg-field">
      <label class="bcfg-label">搜索背景色</label>
      <div class="bcfg-color">
        <input type="color" :value="backgroundColor" @input="onBgColor($event)" />
        <span class="bcfg-color-value">{{ backgroundColor }}</span>
      </div>
    </div>

    <!-- 占位符 -->
    <div class="bcfg-field">
      <label class="bcfg-label">输入框占位符</label>
      <input
        type="text"
        class="bcfg-input"
        :value="placeholder"
        placeholder="请输入搜索提示文字"
        @input="onPlaceholder(($event.target as HTMLInputElement).value)"
      />
    </div>

    <!-- 按钮文本 -->
    <div class="bcfg-field">
      <label class="bcfg-label">搜索按钮文字</label>
      <input
        type="text"
        class="bcfg-input"
        :value="buttonText"
        placeholder="搜索"
        @input="onButtonText(($event.target as HTMLInputElement).value)"
      />
    </div>

    <!-- 搜索类型 -->
    <div class="bcfg-field">
      <label class="bcfg-label">搜索类型</label>
      <div class="bcfg-radio-group">
        <label
          v-for="t in SEARCH_TYPES"
          :key="t.value"
          class="bcfg-radio"
          :class="{ 'is-active': searchType === t.value }"
        >
          <input type="radio" :value="t.value" :checked="searchType === t.value" @change="onSearchType(t.value)" />
          <span>{{ t.label }}</span>
        </label>
      </div>
    </div>

    <!-- 推荐关键词（最多10个） -->
    <div class="bcfg-field">
      <label class="bcfg-label">推荐关键词（最多 10 个）</label>
      <div class="bcfg-list">
        <div v-for="(kw, i) in keywords" :key="i" class="bcfg-list-item">
          <input
            type="text"
            class="bcfg-input"
            :value="kw"
            :placeholder="`关键词 ${i + 1}`"
            @input="onKeyword(i, ($event.target as HTMLInputElement).value)"
          />
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.search-config-block__styles {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 8px;
}
.search-config-block__style {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  padding: 8px;
  background: #f9fafb;
  border: 1px solid #e5e7eb;
  border-radius: 6px;
  cursor: pointer;
}
.search-config-block__style.is-active {
  border-color: #3b82f6;
  background: #eff6ff;
}
.search-config-block__style-svg {
  display: block;
  width: 100%;
  height: 40px;
}
.search-config-block__style-name {
  font-size: 12px;
  color: #374151;
}
</style>
