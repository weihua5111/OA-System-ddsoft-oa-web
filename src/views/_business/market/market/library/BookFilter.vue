<script setup lang="ts">
import { reactive, ref, watch } from 'vue';
import { NButton, NCard, NIcon, NInput, NInputNumber, NRate, NSelect } from 'naive-ui';

const emit = defineEmits(['filter', 'reset']);

const collapsedSections = reactive({
  category: false,
  author: false,
  publisher: false,
  price: false,
  rating: false,
  year: false
});

// 筛选值
const selectedCategory = ref('');
const authorKeyword = ref('');
const selectedPublisher = ref(null as string | null);
const minPrice = ref<number | null>(null);
const maxPrice = ref<number | null>(null);
const selectedRating = ref(0);
const selectedYear = ref(null as string | null);

// 选项数据
const categories = [
  { label: '全部分类', value: '' },
  { label: '文学', value: 'literature' },
  { label: '科技', value: 'tech' },
  { label: '历史', value: 'history' },
  { label: '经济', value: 'economy' },
  { label: '教育', value: 'education' },
  { label: '法律', value: 'law' },
  { label: '艺术', value: 'art' }
];

const publisherOptions = [
  { label: '机械工业出版社', value: 'mechanical' },
  { label: '人民邮电出版社', value: 'ptpress' },
  { label: '电子工业出版社', value: 'phei' },
  { label: '清华大学出版社', value: 'tup' },
  { label: '中信出版社', value: 'citic' }
];

const ratingOptions = [
  { label: '及以上', value: 5 },
  { label: '及以上', value: 4 },
  { label: '及以上', value: 3 }
];

const yearOptions = [
  { label: '2024年', value: '2024' },
  { label: '2023年', value: '2023' },
  { label: '2022年', value: '2022' },
  { label: '2021年', value: '2021' },
  { label: '2020年', value: '2020' },
  { label: '更早', value: 'older' }
];

const toggleSection = (section: keyof typeof collapsedSections) => {
  collapsedSections[section] = !collapsedSections[section];
};

const handleCategorySelect = (value: string) => {
  selectedCategory.value = value;
};

const handleRatingSelect = (value: number) => {
  selectedRating.value = selectedRating.value === value ? 0 : value;
};

const handleAuthorSearch = () => {
  // 作者搜索逻辑
};

const handleApply = () => {
  const filters: any = {};
  if (selectedCategory.value) filters.categoryId = selectedCategory.value;
  if (authorKeyword.value) filters.author = authorKeyword.value;
  if (selectedPublisher.value) filters.publisher = selectedPublisher.value;
  if (minPrice.value !== null) filters.minPrice = minPrice.value;
  if (maxPrice.value !== null) filters.maxPrice = maxPrice.value;
  if (selectedRating.value > 0) filters.minRating = selectedRating.value;
  if (selectedYear.value) filters.publishYear = selectedYear.value;

  emit('filter', filters);
};

const handleReset = () => {
  selectedCategory.value = '';
  authorKeyword.value = '';
  selectedPublisher.value = null;
  minPrice.value = null;
  maxPrice.value = null;
  selectedRating.value = 0;
  selectedYear.value = null;
  emit('reset');
};
</script>

<template>
  <NCard class="book-filter" :bordered="false">
    <template #header>
      <div class="filter-title">
        <span class="icon">🔍</span>
        <span>筛选条件</span>
        <NButton text size="small" @click="handleReset">重置</NButton>
      </div>
    </template>

    <div class="filter-content">
      <!-- 分类选择 -->
      <div class="filter-section">
        <div
          class="section-header"
          role="button"
          tabindex="0"
          @click="toggleSection('category')"
          @keydown.enter.prevent="$event.currentTarget?.click()"
          @keydown.space.prevent="$event.currentTarget?.click()"
        >
          <span class="section-label">分类</span>
          <NIcon aria-hidden="true">
            <ChevronDownIcon v-if="!collapsedSections.category" />
            <ChevronUpIcon v-else />
          </NIcon>
        </div>
        <div v-show="!collapsedSections.category" class="section-content">
          <div
            v-for="cat in categories"
            :key="cat.value"
            class="filter-option"
            :class="[{ active: selectedCategory === cat.value }]"
            role="button"
            tabindex="0"
            @click="handleCategorySelect(cat.value)"
            @keydown.enter.prevent="$event.currentTarget?.click()"
            @keydown.space.prevent="$event.currentTarget?.click()"
          >
            {{ cat.label }}
          </div>
        </div>
      </div>

      <!-- 作者搜索 -->
      <div class="filter-section">
        <div
          class="section-header"
          role="button"
          tabindex="0"
          @click="toggleSection('author')"
          @keydown.enter.prevent="$event.currentTarget?.click()"
          @keydown.space.prevent="$event.currentTarget?.click()"
        >
          <span class="section-label">作者</span>
          <NIcon aria-hidden="true">
            <ChevronDownIcon v-if="!collapsedSections.author" />
            <ChevronUpIcon v-else />
          </NIcon>
        </div>
        <div v-show="!collapsedSections.author" class="section-content">
          <NInput
            v-model:value="authorKeyword"
            placeholder="输入作者名"
            size="small"
            clearable
            @keyup.enter="handleAuthorSearch"
          />
          <NButton size="small" type="primary" block style="margin-top: 8px" @click="handleAuthorSearch">搜索</NButton>
        </div>
      </div>

      <!-- 出版社选择 -->
      <div class="filter-section">
        <div
          class="section-header"
          role="button"
          tabindex="0"
          @click="toggleSection('publisher')"
          @keydown.enter.prevent="$event.currentTarget?.click()"
          @keydown.space.prevent="$event.currentTarget?.click()"
        >
          <span class="section-label">出版社</span>
          <NIcon aria-hidden="true">
            <ChevronDownIcon v-if="!collapsedSections.publisher" />
            <ChevronUpIcon v-else />
          </NIcon>
        </div>
        <div v-show="!collapsedSections.publisher" class="section-content">
          <NSelect
            v-model:value="selectedPublisher"
            :options="publisherOptions"
            placeholder="选择出版社"
            size="small"
            clearable
          />
        </div>
      </div>

      <!-- 价格区间 -->
      <div class="filter-section">
        <div
          class="section-header"
          role="button"
          tabindex="0"
          @click="toggleSection('price')"
          @keydown.enter.prevent="$event.currentTarget?.click()"
          @keydown.space.prevent="$event.currentTarget?.click()"
        >
          <span class="section-label">价格区间</span>
          <NIcon aria-hidden="true">
            <ChevronDownIcon v-if="!collapsedSections.price" />
            <ChevronUpIcon v-else />
          </NIcon>
        </div>
        <div v-show="!collapsedSections.price" class="section-content">
          <div class="price-range">
            <NInputNumber v-model:value="minPrice" :min="0" :precision="0" placeholder="最低价" size="small" />
            <span class="range-separator">-</span>
            <NInputNumber v-model:value="maxPrice" :min="0" :precision="0" placeholder="最高价" size="small" />
          </div>
        </div>
      </div>

      <!-- 评分筛选 -->
      <div class="filter-section">
        <div
          class="section-header"
          role="button"
          tabindex="0"
          @click="toggleSection('rating')"
          @keydown.enter.prevent="$event.currentTarget?.click()"
          @keydown.space.prevent="$event.currentTarget?.click()"
        >
          <span class="section-label">评分</span>
          <NIcon aria-hidden="true">
            <ChevronDownIcon v-if="!collapsedSections.rating" />
            <ChevronUpIcon v-else />
          </NIcon>
        </div>
        <div v-show="!collapsedSections.rating" class="section-content">
          <div class="rating-options">
            <div
              v-for="option in ratingOptions"
              :key="option.value"
              class="rating-option"
              :class="[{ active: selectedRating === option.value }]"
              role="button"
              tabindex="0"
              @click="handleRatingSelect(option.value)"
              @keydown.enter.prevent="$event.currentTarget?.click()"
              @keydown.space.prevent="$event.currentTarget?.click()"
            >
              <NRate :value="option.value" readonly size="small" />
              <span class="rating-label">{{ option.label }}</span>
            </div>
          </div>
        </div>
      </div>

      <!-- 出版年份 -->
      <div class="filter-section">
        <div
          class="section-header"
          role="button"
          tabindex="0"
          @click="toggleSection('year')"
          @keydown.enter.prevent="$event.currentTarget?.click()"
          @keydown.space.prevent="$event.currentTarget?.click()"
        >
          <span class="section-label">出版年份</span>
          <NIcon aria-hidden="true">
            <ChevronDownIcon v-if="!collapsedSections.year" />
            <ChevronUpIcon v-else />
          </NIcon>
        </div>
        <div v-show="!collapsedSections.year" class="section-content">
          <NSelect v-model:value="selectedYear" :options="yearOptions" placeholder="选择年份" size="small" clearable />
        </div>
      </div>
    </div>

    <!-- 应用按钮 -->
    <template #footer>
      <NButton type="primary" block @click="handleApply">应用筛选</NButton>
    </template>
  </NCard>
</template>

<style scoped>
.book-filter {
  border-radius: 12px;
}

.filter-title {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 15px;
  font-weight: 600;
}

.icon {
  font-size: 18px;
}

.filter-content {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.filter-section {
  border-bottom: 1px solid #f0f0f0;
  padding-bottom: 16px;
}

.filter-section:last-child {
  border-bottom: none;
  padding-bottom: 0;
}

.section-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  cursor: pointer;
  padding: 8px 0;
  transition: color 0.2s;
}

.section-header:hover {
  color: #667eea;
}

.section-label {
  font-size: 14px;
  font-weight: 500;
  color: #333;
}

.section-content {
  padding-top: 12px;
}

.filter-option {
  padding: 8px 12px;
  margin: 4px 0;
  border-radius: 6px;
  font-size: 13px;
  color: #666;
  cursor: pointer;
  transition:
    transform 0.2s,
    opacity 0.2s,
    background-color 0.2s,
    border-color 0.2s,
    color 0.2s,
    box-shadow 0.2s;
}

.filter-option:hover {
  background: var(--hover-bg-color);
  color: #667eea;
}

.filter-option.active {
  background: #667eea;
  color: #fff;
}

.price-range {
  display: flex;
  align-items: center;
  gap: 8px;
}

.price-range :deep(.n-input-number) {
  flex: 1;
}

.range-separator {
  color: #999;
}

.rating-options {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.rating-option {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 12px;
  border-radius: 6px;
  cursor: pointer;
  transition:
    transform 0.2s,
    opacity 0.2s,
    background-color 0.2s,
    border-color 0.2s,
    color 0.2s,
    box-shadow 0.2s;
}

.rating-option:hover {
  background: var(--hover-bg-color);
}

.rating-option.active {
  background: #e8eaff;
}

.rating-label {
  font-size: 12px;
  color: #666;
}
</style>
