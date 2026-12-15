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
import { resolveBizList } from '../../../core/data/bizData';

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

// 20261013-chenweihua：原 `a || b || []` 的链式兜底里，推荐词配了空数组
// 会被当成「没配」而回落到旧键 hotKeywords ⇒ 用户清空推荐词却还显示旧数据。
const hotKeywords = computed(() => {
  const byNewKey = resolveBizList<string>(props.config, 'recommendKeywords');
  return byNewKey.length ? byNewKey : resolveBizList<string>(props.config, 'hotKeywords');
});

/** 当前样式变体（兼容旧数据无 style 的 default 兜底） */
const styleVariant = computed(() => props.config.style || 'default');

/** 文字按钮仅样式 1/2 使用（design 一致）；3/4/5/6 为放大镜图标按钮 */
const showTextBtn = computed(
  () => styleVariant.value === '1' || styleVariant.value === '2' || styleVariant.value === 'default'
);

/** 图标按钮（放大镜）用于样式 3/4/5/6 */
const showIconBtn = computed(() => ['3', '4', '5', '6'].includes(styleVariant.value));

/** 按钮主色：取配置搜索颜色，缺省回退主题蓝 */
const btnStyle = computed(() => ({ background: props.config.backgroundColor || '#2563eb' }));

/** 输入防抖：300ms 延迟后自动搜索 */
function handleInput() {
  if (debounceTimer) clearTimeout(debounceTimer);
  debounceTimer = setTimeout(() => {
    debounceTimer = null;
    handleSearch();
  }, 300);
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
    <div
      class="search-viewer__box"
      :class="`search-viewer__box--${styleVariant}`"
      :style="{ '--sw-border': config.backgroundColor || '#d0021b' }"
    >
      <i class="search-viewer__icon i-lucide-search" />
      <input
        v-model="keyword"
        type="text"
        class="search-viewer__input"
        :placeholder="config.placeholder || '请输入关键词搜索...'"
        @keyup.enter="handleSearch"
        @input="handleInput"
      />
      <button
        v-if="showTextBtn && config.buttonText !== false"
        type="button"
        class="search-viewer__btn"
        @click="handleSearch"
      >
        {{ config.buttonText || '搜索' }}
      </button>
      <button v-if="showIconBtn" type="button" class="search-viewer__icon-btn" :style="btnStyle" @click="handleSearch">
        <i class="i-lucide-search" />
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
  /*
    20261215-chenweihua：让组件高度严格等于画布节点高度（物料默认只有 300×48）。
    根元素的宽高由上层按节点盒像素值行内传入，原先缺 box-sizing —— 默认 content-box 会把
    上下 24px 内边距算在 height 之外，实际占位 = 节点高 + 24；而父级 .studio-node__body /
    .business-container-viewer 都是 overflow:hidden 并垂直居中，于是节点一矮，搜索框就
    上下各被裁掉一截（表现即「搜索只显示一半」）。
    border-box 之外再把布局改成纵向弹性：搜索框吃满可用高度（夹在 32~52px 之间），
    热门词排在它下面，空间不够时被 overflow:hidden 裁掉，优先保证输入框完整可点。
  */
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  gap: 8px;
  min-height: 0;
  overflow: hidden;
  width: 100%;
  padding: 6px 16px;
}
.search-viewer__box {
  display: flex;
  align-items: center;
  gap: 8px;
  /* 纵向内边距去掉：高度由弹性分配决定，控件本身（按钮 34 / 放大镜 32）已撑起视觉高度 */
  padding: 0 12px;
  box-sizing: border-box;
  flex: 1 1 auto;
  min-height: 32px;
  max-height: 52px;
  background: #f3f4f6;
  border-radius: 8px;
  border: 1px solid transparent;
  transition: border-color 0.2s;
}
.search-viewer__box:focus-within {
  border-color: #2563eb;
  background: rgb(var(--container-bg-color, 255 255 255));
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
/* 放大镜图标按钮（样式 3/4/5/6） */
.search-viewer__icon-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  padding: 0;
  color: #fff;
  background: #2563eb;
  border: none;
  border-radius: 6px;
  cursor: pointer;
  transition: background 0.15s;
  flex-shrink: 0;
}
.search-viewer__icon-btn:hover {
  background: #1d4ed8;
}
/* 六款样式变体（对齐 design SearchConfig SVG 语义） */
/* 1 直角经典：白底直角框 + 文字按钮 */
.search-viewer__box--1 {
  background: rgb(var(--container-bg-color, 255 255 255));
  border-color: #d1d5db;
  border-radius: 0;
}
/* 2 圆角搜索：白底圆角框 + 文字按钮 */
.search-viewer__box--2 {
  background: rgb(var(--container-bg-color, 255 255 255));
  border-color: #d1d5db;
  border-radius: 6px;
}
/* 3 通栏圆角：整条通栏圆角背景，右侧实色按钮 */
.search-viewer__box--3 {
  background: rgb(var(--container-bg-color, 255 255 255));
  border-color: #bfdbfe;
  border-radius: 6px;
}
.search-viewer__box--3 .search-viewer__btn {
  border-radius: 6px;
}
/* 4 分段胶囊：无底色，仅描边胶囊框 + 右侧放大镜 */
.search-viewer__box--4 {
  background: transparent;
  border-color: var(--sw-border, #d0021b);
  border-radius: 999px;
}
.search-viewer__box--4 .search-viewer__input {
  text-align: center;
}
.search-viewer__box--4 .search-viewer__icon-btn {
  border-radius: 999px;
}
/* 5 描边搜索：大圆角白底描边 + 右侧放大镜 */
.search-viewer__box--5 {
  background: rgb(var(--container-bg-color, 255 255 255));
  border-color: #d1d5db;
  border-radius: 30px;
}
.search-viewer__box--5 .search-viewer__icon-btn {
  border-radius: 999px;
}
/* 6 圆角放大镜：直角白框 + 右侧放大镜图标 */
.search-viewer__box--6 {
  background: rgb(var(--container-bg-color, 255 255 255));
  border-color: #d1d5db;
  border-radius: 4px;
}
.search-viewer__hot {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  /* 20261215-chenweihua：行距交给根容器的 gap（margin 在弹性压缩时照样占位）；不参与伸缩，节点太矮时整行被裁掉，先保住输入框 */
  flex: 0 0 auto;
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
