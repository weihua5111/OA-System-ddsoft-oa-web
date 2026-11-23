<!--
  2026-10-08 chenweihua
  SearchConfigBlock — 搜索组件设置块
  对齐 design/editor SearchConfig.vue 布局（config-row 行式 + label 70px 右对齐），
  控件全部替换为 naive-ui（NColorPicker/NRadioGroup/NRadio/NInput）。
  保留 script 逻辑、emit commit 契约与 SVG 颜色替换功能。
-->
<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { NColorPicker, NInput, NRadio, NRadioGroup } from 'naive-ui';
import { sanitizeRichTextHtml } from '@/utils/sanitizeHtml';
import type { BusinessComponentConfig } from '../../../types/business';

const props = defineProps<{
  config: BusinessComponentConfig;
}>();

const emit = defineEmits<{
  (e: 'commit', patch: Record<string, unknown>): void;
}>();

/** 搜索类型选项 */
const SEARCH_TYPES = [
  { value: 'precise', label: '精确搜索' },
  { value: 'fuzzy', label: '模糊搜索' }
] as const;

/** 样式模板（design 原版 6 款，SVG 内 #d0021b 由搜索颜色动态替换） */
const STYLE_LIST = [
  {
    id: '1',
    name: '直角经典',
    svg: `<svg viewBox="0 0 160 80" width="100%" height="100%">
      <rect x="20" y="25" width="80" height="30" fill="#fff" stroke="#dcdfe6" />
      <rect x="100" y="25" width="40" height="30" fill="#d0021b" />
    </svg>`
  },
  {
    id: '2',
    name: '圆角搜索',
    svg: `<svg viewBox="0 0 160 80" width="100%" height="100%">
      <rect x="20" y="25" width="80" height="30" fill="#fff" stroke="#dcdfe6" rx="2" />
      <rect x="105" y="25" width="35" height="30" fill="#d0021b" rx="2" />
    </svg>`
  },
  {
    id: '3',
    name: '通栏圆角',
    svg: `<svg viewBox="0 0 160 80" width="100%" height="100%">
      <rect x="20" y="25" width="120" height="30" fill="#fff" stroke="#a0cfff" stroke-width="1" />
      <rect x="110" y="25" width="30" height="30" fill="#d0021b" />
      <circle cx="125" cy="40" r="5" stroke="#fff" fill="none" stroke-width="2"/>
      <line x1="128" y1="43" x2="132" y2="47" stroke="#fff" stroke-width="2"/>
    </svg>`
  },
  {
    id: '4',
    name: '分段胶囊',
    svg: `<svg viewBox="0 0 160 80" width="100%" height="100%">
      <rect x="20" y="25" width="120" height="30" fill="none" stroke="#d0021b" />
      <circle cx="130" cy="40" r="5" stroke="#d0021b" fill="none" stroke-width="1.5"/>
      <line x1="133" y1="43" x2="137" y2="47" stroke="#d0021b" stroke-width="1.5"/>
    </svg>`
  },
  {
    id: '5',
    name: '描边搜索',
    svg: `<svg viewBox="0 0 160 80" width="100%" height="100%">
      <rect x="20" y="25" width="120" height="30" rx="15" fill="#fff" stroke="#dcdfe6" />
      <circle cx="130" cy="40" r="5" stroke="#d0021b" fill="none" stroke-width="1.5"/>
      <line x1="133" y1="43" x2="137" y2="47" stroke="#d0021b" stroke-width="1.5"/>
    </svg>`
  },
  {
    id: '6',
    name: '圆角放大镜',
    svg: `<svg viewBox="0 0 160 80" width="100%" height="100%">
      <rect x="20" y="25" width="120" height="30" fill="#fff" stroke="#dcdfe6" rx="2" />
      <circle cx="130" cy="40" r="5" stroke="#d0021b" fill="none" stroke-width="1.5"/>
      <line x1="133" y1="43" x2="137" y2="47" stroke="#d0021b" stroke-width="1.5"/>
    </svg>`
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

/** 缩略图 SVG：搜索颜色实时替换 #d0021b */
const styledSvgs = computed(() =>
  STYLE_LIST.map(s => sanitizeRichTextHtml(s.svg.replace(/#d0021b/g, backgroundColor.value)))
);

function commit(patch: Record<string, unknown>) {
  emit('commit', patch);
}

function onStyle(val: string) {
  styleId.value = val;
  commit({ styleId: val, style: val });
}

function onBgColor(val: string) {
  backgroundColor.value = val;
  commit({ backgroundColor: val });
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
  <div class="search-config-block config-stack">
    <!-- 样式选择 + 搜索颜色 -->
    <div class="config-row">
      <span class="config-label">选择样式：</span>
      <div class="flex-1">
        <div class="style-list">
          <div
            v-for="(s, idx) in STYLE_LIST"
            :key="s.id"
            class="style-item"
            :class="{ active: styleId === s.id }"
            role="button"
            tabindex="0"
            @click="onStyle(s.id)"
            @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
            @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
          >
            <div class="style-preview" v-html="sanitizeRichTextHtml(styledSvgs[idx])"></div>
            <div v-if="styleId === s.id" class="selected-icon">✓</div>
          </div>
        </div>
      </div>
    </div>

    <!-- 搜索颜色 -->
    <div class="config-row">
      <span class="config-label">搜索颜色：</span>
      <NColorPicker :value="backgroundColor" size="small" @update:value="onBgColor" />
    </div>

    <!-- 搜索提示 -->
    <div class="config-row">
      <span class="config-label">搜索提示：</span>
      <NInput
        :value="placeholder"
        size="small"
        placeholder="请输入搜索提示文字"
        class="flex-1"
        @update:value="onPlaceholder"
      />
    </div>

    <!-- 按钮文字（仅样式 1/2 显示，与 design 一致） -->
    <div v-if="styleId === '1' || styleId === '2'" class="config-row">
      <span class="config-label">按钮文字：</span>
      <NInput
        :value="buttonText"
        size="small"
        placeholder="请输入按钮文字"
        class="flex-1"
        @update:value="onButtonText"
      />
    </div>

    <!-- 搜索类型 -->
    <div class="config-row">
      <span class="config-label">搜索类型：</span>
      <NRadioGroup :value="searchType" size="small" @update:value="onSearchType">
        <NRadio v-for="t in SEARCH_TYPES" :key="t.value" :value="t.value">
          {{ t.label }}
        </NRadio>
      </NRadioGroup>
    </div>

    <!-- 推荐关键字（10 个，5 列网格，与 design 一致） -->
    <div class="config-row">
      <span class="config-label">推荐关键字：</span>
    </div>
    <div class="config-row">
      <span class="config-label"></span>
      <div class="keyword-grid flex-1">
        <NInput
          v-for="(kw, i) in keywords"
          :key="i"
          :value="kw"
          size="small"
          :placeholder="`关键词 ${i + 1}`"
          @update:value="val => onKeyword(i, val)"
        />
      </div>
    </div>
  </div>
</template>

<style scoped>
.style-list {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 12px;
}
.style-item {
  position: relative;
  cursor: pointer;
  border: 1px solid #dcdfe6;
  border-radius: 4px;
  padding: 4px;
  height: 80px;
  transition: all 0.2s;
}
.style-item:hover {
  border-color: #409eff;
}
.style-item.active {
  border-color: #409eff;
  box-shadow: 0 0 0 1px #409eff;
}
.style-preview {
  width: 100%;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
}
.selected-icon {
  position: absolute;
  right: 0;
  bottom: 0;
  background: #409eff;
  color: #fff;
  border-radius: 4px 0 4px 0;
  width: 20px;
  height: 16px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 12px;
}
.keyword-grid {
  display: grid;
  grid-template-columns: repeat(5, 1fr);
  gap: 8px;
}
</style>
