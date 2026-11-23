<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useDebounceFn } from '@vueuse/core';
import { Close, Search } from '@element-plus/icons-vue';
import { escapeHtml, sanitizeRichTextHtml } from '@/utils/sanitizeHtml';
import { getSearchSuggestions } from '@/views/design/api/globalSearch';

interface Props {
  modelValue: string;
  loading?: boolean;
}

interface Emits {
  (e: 'update:modelValue', value: string): void;
  (e: 'search'): void;
  (e: 'input', value: string): void;
}

const props = withDefaults(defineProps<Props>(), {
  loading: false
});

const emit = defineEmits<Emits>();

// 状态
const inputRef = ref<HTMLInputElement>();
const localKeyword = ref(props.modelValue);
const isFocused = ref(false);
const showSuggestions = ref(false);
const suggestions = ref<string[]>([]);
const selectedIndex = ref(-1);

// 监听外部值变化
watch(
  () => props.modelValue,
  val => {
    localKeyword.value = val;
  }
);

// 监听本地值变化
watch(localKeyword, val => {
  emit('update:modelValue', val);
  emit('input', val);
});

// 聚焦处理
const handleFocus = () => {
  isFocused.value = true;
  if (localKeyword.value) {
    loadSuggestions();
  }
};

// 失焦处理
const handleBlur = () => {
  isFocused.value = false;
  // 延迟隐藏，以允许点击建议项
  setTimeout(() => {
    showSuggestions.value = false;
  }, 200);
};

// 输入处理（防抖）
const handleInput = useDebounceFn(() => {
  if (localKeyword.value.trim()) {
    loadSuggestions();
  } else {
    suggestions.value = [];
    showSuggestions.value = false;
  }
}, 300);

// 加载搜索建议
const loadSuggestions = async () => {
  try {
    const result = await getSearchSuggestions(localKeyword.value);
    suggestions.value = result || [];
    showSuggestions.value = suggestions.value.length > 0;
    selectedIndex.value = -1;
  } catch (error) {
    console.error('获取搜索建议失败:', error);
  }
};

// 搜索处理
const handleSearch = () => {
  if (!localKeyword.value.trim()) return;
  showSuggestions.value = false;
  emit('search');
};

// 清空输入
const handleClear = () => {
  localKeyword.value = '';
  suggestions.value = [];
  showSuggestions.value = false;
  inputRef.value?.focus();
};

// 选择建议
const handleSelectSuggestion = (item: string) => {
  localKeyword.value = item;
  showSuggestions.value = false;
  emit('search');
};

// 键盘导航 - 向下
const handleArrowDown = () => {
  if (!showSuggestions.value) return;
  selectedIndex.value = Math.min(selectedIndex.value + 1, suggestions.value.length - 1);
};

// 键盘导航 - 向上
const handleArrowUp = () => {
  if (!showSuggestions.value) return;
  selectedIndex.value = Math.max(selectedIndex.value - 1, -1);
};

// 高亮关键词
// 建议项来自后端检索，原文可能携带 HTML；先转义再插 <mark>，避免 v-html 直接执行
const highlightKeyword = (text: string) => {
  const escaped = escapeHtml(text);
  if (!localKeyword.value) return escaped;
  // 关键词由用户输入，需转义正则元字符后再拼进 RegExp
  const regex = new RegExp(`(${escapeHtml(localKeyword.value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})`, 'gi');
  return escaped.replace(regex, '<mark>$1</mark>');
};
</script>

<template>
  <div class="search-bar-wrapper">
    <div class="search-bar" :class="{ focused: isFocused, loading: loading }">
      <ElIcon class="search-icon"><Search /></ElIcon>

      <input
        ref="inputRef"
        v-model="localKeyword"
        type="text"
        class="search-input"
        placeholder="搜索文档、流程、用户、部门..."
        @focus="handleFocus"
        @blur="handleBlur"
        @input="handleInput"
        @keyup.enter="handleSearch"
        @keydown.down="handleArrowDown"
        @keydown.up="handleArrowUp"
      />

      <ElButton v-if="localKeyword" text circle class="clear-btn" @click="handleClear">
        <ElIcon><Close /></ElIcon>
      </ElButton>

      <ElButton type="primary" class="search-btn" :loading="loading" @click="handleSearch">
        <ElIcon v-if="!loading"><Search /></ElIcon>
        <span>搜索</span>
      </ElButton>
    </div>

    <!-- 搜索建议下拉 -->
    <Transition name="slide-fade">
      <div v-if="showSuggestions && suggestions.length > 0" class="suggestions-dropdown">
        <div
          v-for="(item, index) in suggestions"
          :key="index"
          class="suggestion-item"
          :class="{ active: selectedIndex === index }"
          role="button"
          tabindex="0"
          @click="handleSelectSuggestion(item)"
          @mouseenter="selectedIndex = index"
          @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
          @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
        >
          <ElIcon><Search /></ElIcon>
          <span v-html="sanitizeRichTextHtml(highlightKeyword(item))"></span>
        </div>
      </div>
    </Transition>
  </div>
</template>

<style scoped lang="scss">
.search-bar-wrapper {
  position: relative;
}

.search-bar {
  display: flex;
  align-items: center;
  background: white;
  border: 2px solid #dcdfe6;
  border-radius: 24px;
  padding: 6px 6px 6px 20px;
  transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
  box-shadow: 0 2px 12px rgba(0, 0, 0, 0.08);

  &:hover {
    border-color: #409eff;
    box-shadow: 0 4px 16px rgba(64, 158, 255, 0.25);
    transform: translateY(-1px);
  }

  &.focused {
    border-color: #409eff;
    box-shadow: 0 4px 20px rgba(64, 158, 255, 0.35);
    transform: translateY(-2px);
  }

  &.loading {
    pointer-events: none;
    opacity: 0.8;
  }

  .search-icon {
    color: #409eff;
    flex-shrink: 0;
    font-size: 20px;
  }

  .search-input {
    flex: 1;
    border: none;
    outline: none;
    font-size: 16px;
    padding: 0 16px;
    background: transparent;
    color: #303133;
    height: 44px;
    line-height: 44px;

    &::placeholder {
      color: #c0c4cc;
    }
  }

  .clear-btn {
    flex-shrink: 0;
    color: #909399;
    width: 32px;
    height: 32px;

    &:hover {
      color: #606266;
      background: #f5f7fa;
    }
  }

  .search-btn {
    flex-shrink: 0;
    height: 44px;
    padding: 0 28px;
    border-radius: 20px;
    font-size: 15px;
    font-weight: 500;
    background: #409eff;
    border: none;
    box-shadow: 0 2px 8px rgba(64, 158, 255, 0.3);
    transition: all 0.3s;

    &:hover {
      background: #66b1ff;
      box-shadow: 0 4px 12px rgba(64, 158, 255, 0.4);
      transform: translateY(-2px);
    }

    &:active {
      transform: translateY(0);
    }

    span {
      margin-left: 6px;
    }
  }
}

.suggestions-dropdown {
  position: absolute;
  top: calc(100% + 8px);
  left: 0;
  right: 0;
  background: white;
  border-radius: 12px;
  box-shadow: 0 4px 20px rgba(0, 0, 0, 0.15);
  overflow: hidden;
  z-index: 1000;

  .suggestion-item {
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 12px 20px;
    cursor: pointer;
    transition: all 0.2s;

    &:hover,
    &.active {
      background: #f5f7fa;
    }

    .el-icon {
      color: #909399;
      flex-shrink: 0;
    }

    span {
      flex: 1;
      font-size: 14px;
      color: #606266;

      ::v-deep(mark) {
        background: #fff3cd;
        color: #856404;
        padding: 2px 6px;
        border-radius: 4px;
        font-weight: 500;
      }
    }
  }
}

// 动画
.slide-fade-enter-active {
  transition: all 0.3s ease;
}

.slide-fade-leave-active {
  transition: all 0.2s ease;
}

.slide-fade-enter-from {
  transform: translateY(-10px);
  opacity: 0;
}

.slide-fade-leave-to {
  transform: translateY(-5px);
  opacity: 0;
}
</style>
