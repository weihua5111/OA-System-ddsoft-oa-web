<script setup lang="ts">
/**
 * 图标库选择器：分类 + 搜索 + 网格预览（文档 11 P1-T26-14）。
 * 列表过滤 O(n) 扫预计算索引；网格 content-visibility 跳过屏外绘制。20260922-chenweihua
 */

import { computed, ref } from 'vue';
import {
  ICON_CATEGORY_LABEL,
  ICON_CATEGORY_ORDER,
  type IconCategory,
  type IconItem,
  findIcon,
  searchIcons
} from '../../core/specific/icons';

const props = withDefaults(
  defineProps<{
    modelValue?: string;
    /** 是否允许「无图标」（按钮场景） */
    allowNone?: boolean;
    mixed?: boolean;
  }>(),
  {
    modelValue: '',
    allowNone: false,
    mixed: false
  }
);

const emit = defineEmits<{
  (e: 'update:modelValue', value: string): void;
  (e: 'pick', item: IconItem | null): void;
}>();

defineOptions({ name: 'StudioIconPicker' });

const query = ref('');
const category = ref<IconCategory | null>(null);
const open = ref(false);

const current = computed(() => findIcon(props.modelValue));

const filtered = computed(() => searchIcons(query.value, category.value));

const previewClass = computed(() => current.value?.className ?? 'i-lucide-circle-question-mark');
const previewLabel = computed(() => {
  if (props.mixed) return '混合';
  if (!props.modelValue || props.modelValue === 'none') return props.allowNone ? '无' : '选择图标';
  return current.value?.label ?? props.modelValue;
});

function toggle() {
  open.value = !open.value;
  if (open.value) {
    query.value = '';
    category.value = null;
  }
}

function pickCategory(cat: IconCategory | null) {
  category.value = cat;
}

function pick(item: IconItem) {
  emit('update:modelValue', item.id);
  emit('pick', item);
  open.value = false;
}

function pickNone() {
  emit('update:modelValue', 'none');
  emit('pick', null);
  open.value = false;
}
</script>

<template>
  <div class="studio-icon-picker">
    <button
      type="button"
      class="studio-icon-picker__trigger"
      :aria-expanded="open"
      aria-haspopup="listbox"
      @click="toggle"
    >
      <span :class="previewClass" class="studio-icon-picker__preview" />
      <span class="studio-icon-picker__name">{{ previewLabel }}</span>
      <span class="studio-icon-picker__caret i-lucide-chevron-down" :class="{ 'is-open': open }" />
    </button>

    <div v-if="open" class="studio-icon-picker__panel" role="listbox" aria-label="图标库">
      <label class="studio-search studio-icon-picker__search">
        <span class="studio-search__icon i-lucide-search" />
        <input
          v-model="query"
          class="studio-search__input"
          type="search"
          placeholder="搜索图标名称…"
          aria-label="搜索图标"
        />
      </label>

      <div class="studio-icon-picker__cats" role="tablist" aria-label="图标分类">
        <button
          type="button"
          class="studio-chip"
          :class="{ 'is-active': category === null }"
          role="tab"
          @click="pickCategory(null)"
        >
          全部
        </button>
        <button
          v-for="cat in ICON_CATEGORY_ORDER"
          :key="cat"
          type="button"
          class="studio-chip"
          :class="{ 'is-active': category === cat }"
          role="tab"
          @click="pickCategory(cat)"
        >
          {{ ICON_CATEGORY_LABEL[cat] }}
        </button>
      </div>

      <div v-if="allowNone" class="studio-icon-picker__none-row">
        <button type="button" class="studio-chip" @click="pickNone">无图标</button>
        <span class="studio-panel__hint">{{ filtered.length }} 个</span>
      </div>
      <p v-else class="studio-icon-picker__count">{{ filtered.length }} 个图标</p>

      <div class="studio-icon-picker__grid">
        <button
          v-for="item in filtered"
          :key="item.id"
          type="button"
          class="studio-icon-picker__cell"
          :class="{ 'is-active': item.id === modelValue }"
          :title="item.label"
          role="option"
          :aria-selected="item.id === modelValue"
          @click="pick(item)"
        >
          <span :class="item.className" class="studio-icon-picker__glyph" />
        </button>
      </div>

      <p v-if="filtered.length === 0" class="studio-panel__empty">无匹配图标</p>
    </div>
  </div>
</template>
