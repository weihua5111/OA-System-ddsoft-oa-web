<template>
  <div class="category-nav">
    <!-- 分类 -->
    <div v-if="categoryList.length > 1" class="filter-row">
      <span class="filter-label">分类：</span>
      <NSpace>
        <NTag
          v-for="item in categoryList"
          :key="item.value"
          :type="activeCategory === item.value ? 'primary' : 'default'"
          checkable
          :checked="activeCategory === item.value"
          @click="handleCategoryClick(item.value)"
        >
          {{ item.label }}
        </NTag>
      </NSpace>
    </div>

    <!-- 标签 -->
    <div v-if="tagList.length > 1" class="filter-row">
      <span class="filter-label">标签：</span>
      <NSpace>
        <NTag
          v-for="item in tagList"
          :key="item.value"
          :type="activeTag === item.value ? 'primary' : 'default'"
          checkable
          :checked="activeTag === item.value"
          @click="handleTagClick(item.value)"
        >
          {{ item.label }}
        </NTag>
      </NSpace>
    </div>

    <!-- 行业 -->
    <div v-if="industryList.length > 1" class="filter-row">
      <span class="filter-label">行业：</span>
      <NSpace>
        <NTag
          v-for="item in industryList"
          :key="item.value"
          :type="activeIndustry === item.value ? 'primary' : 'default'"
          checkable
          :checked="activeIndustry === item.value"
          @click="handleIndustryClick(item.value)"
        >
          {{ item.label }}
        </NTag>
      </NSpace>
    </div>

    <!-- 付费 -->
    <div class="filter-row">
      <span class="filter-label">付费：</span>
      <NSpace>
        <NTag
          v-for="item in payOptions"
          :key="item.value"
          :type="activePay === item.value ? 'primary' : 'default'"
          checkable
          :checked="activePay === item.value"
          @click="handlePayClick(item.value)"
        >
          {{ item.label }}
        </NTag>
      </NSpace>
    </div>

    <!-- 重置按钮 -->
    <div v-if="hasActiveFilter" class="filter-actions">
      <NButton text type="primary" @click="handleReset">
        <template #icon>
          <n-icon aria-hidden="true"><i class="i-material-symbols:refresh" /></n-icon>
        </template>
        重置筛选
      </NButton>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { NButton, NSpace, NTag } from 'naive-ui';


defineOptions({ name: 'CategoryNav' });

interface Props {
  /** 分类列表 */
  categoryList?: CategoryItem[];
  /** 标签列表 */
  tagList?: CategoryItem[];
  /** 行业列表 */
  industryList?: CategoryItem[];
  /** 付费选项 */
  payOptions?: CategoryItem[];
  /** 当前选中的分类 */
  activeCategory?: string;
  /** 当前选中的标签 */
  activeTag?: string;
  /** 当前选中的行业 */
  activeIndustry?: string;
  /** 当前选中的付费选项 */
  activePay?: string;
}

const props = withDefaults(defineProps<Props>(), {
  categoryList: () => [{ value: 'all', label: '全部' }],
  tagList: () => [{ value: 'all', label: '全部' }],
  industryList: () => [{ value: 'all', label: '全部' }],
  payOptions: () => [
    { value: 'all', label: '全部' },
    { value: '0', label: '免费' },
    { value: '1', label: '付费' }
  ],
  activeCategory: 'all',
  activeTag: 'all',
  activeIndustry: 'all',
  activePay: 'all'
});

interface Emits {
  (e: 'update:activeCategory', value: string): void;
  (e: 'update:activeTag', value: string): void;
  (e: 'update:activeIndustry', value: string): void;
  (e: 'update:activePay', value: string): void;
  (e: 'change', payload: CategoryChangePayload): void;
}

const emit = defineEmits<Emits>();

interface CategoryItem {
  value: string;
  label: string;
}

interface CategoryChangePayload {
  category?: string;
  tag?: string;
  industry?: string;
  pay?: string;
}

function handleCategoryClick(value: string) {
  emit('update:activeCategory', value);
  emit('change', { category: value, tag: props.activeTag, industry: props.activeIndustry, pay: props.activePay });
}

function handleTagClick(value: string) {
  emit('update:activeTag', value);
  emit('change', { category: props.activeCategory, tag: value, industry: props.activeIndustry, pay: props.activePay });
}

function handleIndustryClick(value: string) {
  emit('update:activeIndustry', value);
  emit('change', { category: props.activeCategory, tag: props.activeTag, industry: value, pay: props.activePay });
}

function handlePayClick(value: string) {
  emit('update:activePay', value);
  emit('change', { category: props.activeCategory, tag: props.activeTag, industry: props.activeIndustry, pay: value });
}

function handleReset() {
  emit('update:activeCategory', 'all');
  emit('update:activeTag', 'all');
  emit('update:activeIndustry', 'all');
  emit('update:activePay', 'all');
  emit('change', { category: 'all', tag: 'all', industry: 'all', pay: 'all' });
}

const hasActiveFilter = computed(() => {
  return (
    props.activeCategory !== 'all' ||
    props.activeTag !== 'all' ||
    props.activeIndustry !== 'all' ||
    props.activePay !== 'all'
  );
});
</script>

<style scoped lang="scss">
.category-nav {
  .filter-row {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 8px;
    padding: 8px 0;
  }

  .filter-label {
    font-weight: 600;
    color: #333;
    min-width: 50px;
  }

  .filter-actions {
    display: flex;
    justify-content: flex-end;
    padding-top: 8px;
    border-top: 1px dashed #f0f0f0;
    margin-top: 8px;
  }
}
</style>
