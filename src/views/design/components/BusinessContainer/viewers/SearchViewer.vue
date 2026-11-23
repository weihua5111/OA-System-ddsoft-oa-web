<script lang="ts" setup>
import { computed, ref } from 'vue';
import { Search } from '@element-plus/icons-vue';
import type { SearchConfig } from '@/views/design/types/businessContainer';

const props = defineProps<{
  config: SearchConfig;
  width: number;
  height: number;
}>();

// 搜索框输入值
const searchValue = ref('');
const searchInput = ref<HTMLInputElement | null>(null);

const validKeywords = computed(() => {
  return (props.config.recommendKeywords || []).filter(k => k && k.trim());
});

const handleSearch = () => {
  // 20261019-chenweihua-原 console.log 已随控制台降噪移除，保留空实现
};

// 20260109-关键字标签内联样式，确保预览和编辑一致
const keywordStyle = {
  fontSize: '14px',
  color: '#333',
  backgroundColor: '#fff',
  padding: '6px 12px',
  borderRadius: '4px',
  cursor: 'pointer',
  border: '1px solid #e0e0e0',
  outline: 'none',
  display: 'inline-block',
  boxShadow: 'none',
  lineHeight: '1.2',
  height: 'auto'
};

// 点击关键字填入搜索框
const handleKeywordClick = (kw: string) => {
  searchValue.value = kw;
  // 聚焦到输入框
  if (searchInput.value) {
    searchInput.value.focus();
  }
};
</script>

<template>
  <div class="search-viewer">
    <div class="search-container">
      <!-- 搜索框主容器 -->
      <div class="search-box" :class="`style-${config.styleId}`">
        <!-- 样式 1 & 2: 带文字按钮 -->
        <template v-if="config.styleId === '1' || config.styleId === '2'">
          <div class="input-part">
            <input ref="searchInput" v-model="searchValue" type="text" :placeholder="config.placeholder" />
          </div>
          <div
            class="btn-part"
            :style="{ backgroundColor: config.backgroundColor || '#d0021b' }"
            role="button"
            tabindex="0"
            @click="handleSearch"
            @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
            @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
          >
            <span>{{ config.buttonText }}</span>
            <ElIcon><Search /></ElIcon>
          </div>
        </template>

        <!-- 样式 3: 白框白底，红按钮在内 -->
        <template v-else-if="config.styleId === '3'">
          <div class="input-full style-3-border">
            <input ref="searchInput" v-model="searchValue" type="text" :placeholder="config.placeholder" />
            <div
              class="inner-btn"
              :style="{ backgroundColor: config.backgroundColor || '#d0021b', color: '#fff' }"
              role="button"
              tabindex="0"
              @click="handleSearch"
              @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
              @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
            >
              <ElIcon><Search /></ElIcon>
            </div>
          </div>
        </template>

        <!-- 样式 4: 红框白底，红图标 -->
        <template v-else-if="config.styleId === '4'">
          <div class="input-full" :style="{ border: `1px solid ${config.backgroundColor || '#d0021b'}` }">
            <input ref="searchInput" v-model="searchValue" type="text" :placeholder="config.placeholder" />
            <div
              class="inner-btn"
              :style="{ color: config.backgroundColor || '#d0021b' }"
              role="button"
              tabindex="0"
              @click="handleSearch"
              @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
              @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
            >
              <ElIcon><Search /></ElIcon>
            </div>
          </div>
        </template>

        <!-- 样式 5: 圆角白底，红图标 -->
        <template v-else-if="config.styleId === '5'">
          <div class="input-full round-border">
            <input ref="searchInput" v-model="searchValue" type="text" :placeholder="config.placeholder" />
            <div
              class="inner-btn"
              :style="{ color: config.backgroundColor || '#d0021b' }"
              role="button"
              tabindex="0"
              @click="handleSearch"
              @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
              @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
            >
              <ElIcon><Search /></ElIcon>
            </div>
          </div>
        </template>

        <!-- 样式 6: 椭圆白底，红图标 -->
        <template v-else-if="config.styleId === '6'">
          <div class="input-full simple-border">
            <input ref="searchInput" v-model="searchValue" type="text" :placeholder="config.placeholder" />
            <div
              class="inner-btn"
              :style="{ color: config.backgroundColor || '#d0021b' }"
              role="button"
              tabindex="0"
              @click="handleSearch"
              @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
              @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
            >
              <ElIcon><Search /></ElIcon>
            </div>
          </div>
        </template>
      </div>

      <!-- 推荐关键词 -->
      <div v-if="validKeywords.length > 0" class="recommend-area">
        <div class="keywords-list">
          <span
            v-for="(kw, idx) in validKeywords"
            :key="idx"
            class="keyword-tag"
            :style="keywordStyle"
            role="button"
            tabindex="0"
            @click="handleKeywordClick(kw)"
            @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
            @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
          >
            {{ kw }}
          </span>
        </div>
      </div>
    </div>
  </div>
</template>

<style lang="scss" scoped>
.search-viewer {
  width: 100%;
  height: 100%;
  display: flex;
  align-items: flex-start;
  justify-content: flex-start;
  padding: 10px 16px;
  box-sizing: border-box;
  background: transparent;
}

.search-container {
  width: 100%;
  max-width: 800px; /* 限制最大宽度 */
  display: flex;
  flex-direction: column;
  gap: 16px;
}

/* 通用输入框样式重置 */
input {
  border: none;
  outline: none;
  background: transparent;
  width: 100%;
  height: 100%;
  padding: 0 16px;
  font-size: 14px;
  color: var(--text-1, rgb(26, 26, 26));

  &::placeholder {
    color: #999;
  }
}

/* 样式 1 & 2 */
.style-1,
.style-2 {
  display: flex;
  height: 44px;

  .input-part {
    flex: 1;
    background: rgb(var(--container-bg-color, 255 255 255));
    border: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));
    border-right: none;
    display: flex;
    align-items: center;

    input {
      height: 100%;
    }
  }

  .btn-part {
    width: 100px; /* 固定按钮宽度 */
    /* 背景色由 inline style 控制 */
    color: #fff;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 4px;
    cursor: pointer;
    font-size: 16px;
    transition: opacity 0.2s;

    &:hover {
      opacity: 0.9;
    }
  }
}

.style-2 {
  .input-part {
    border-top-left-radius: 4px;
    border-bottom-left-radius: 4px;
  }
  .btn-part {
    border-top-right-radius: 4px;
    border-bottom-right-radius: 4px;
  }
}

/* 通用全包样式 */
.input-full {
  width: 100%;
  height: 44px;
  background: rgb(var(--container-bg-color, 255 255 255));
  display: flex;
  align-items: center;
  position: relative;

  .inner-btn {
    width: 44px;
    height: 100%;
    display: flex;
    align-items: center;
    justify-content: center;
    cursor: pointer;
    font-size: 18px;
  }
}

/* 样式 3 */
.style-3 {
  .style-3-border {
    border: 2px solid var(--line-color, rgba(0, 0, 0, 0.08));
  }
}

/* 样式 4: 边框颜色由 inline style 控制 */

/* 样式 5 */
.style-5 {
  .round-border {
    border: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));
    border-radius: 22px;
  }
}

/* 样式 6 */
.style-6 {
  .simple-border {
    border: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));
    border-radius: 4px;
  }
}

/* 推荐关键词 */
.recommend-area {
  padding: 0 4px;
}

.keywords-list {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
}

.keyword-tag {
  font-size: 14px;
  color: var(--text-1, rgb(26, 26, 26));
  background-color: rgb(var(--container-bg-color, 255 255 255)) !important;
  padding: 4px 10px;
  border-radius: 4px;
  cursor: pointer;
  transition: all 0.2s;
  border: none !important;
  outline: none !important;
  display: inline-block;
  box-shadow: none !important;

  &:hover {
    color: #d0021b;
  }

  &:focus {
    outline: none !important;
    border: none !important;
  }
}
</style>
