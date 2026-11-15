<script setup lang="ts">
import { ref, watch } from 'vue';
import { NIcon, NTag } from 'naive-ui';
import { AppsOutline, FlameOutline, LocationOutline } from '@vicons/ionicons5';
import { fetchCategoryList, fetchRegionList } from '@/service/api/market';

interface NavItem {
  id: string;
  name: string;
  count?: number;
}

interface Props {
  category?: string;
  region?: string;
  tags?: string[];
}

const props = withDefaults(defineProps<Props>(), {
  category: 'all',
  region: 'all',
  tags: () => []
});

const emit = defineEmits<{
  (e: 'update:category', val: string): void;
  (e: 'update:region', val: string): void;
  (e: 'update:tags', val: string[]): void;
  (e: 'change', params: { category?: string; region?: string; tags?: string[] }): void;
}>();

const categoryList = ref<NavItem[]>([
  { id: 'all', name: '全部类别', count: 156 },
  { id: 'it', name: 'IT服务', count: 45 },
  { id: 'engineering', name: '工程建设', count: 38 },
  { id: 'consulting', name: '咨询服务', count: 28 },
  { id: 'goods', name: '货物采购', count: 25 },
  { id: 'other', name: '其他', count: 20 }
]);

const regionList = ref<NavItem[]>([
  { id: 'all', name: '全部地区', count: 156 },
  { id: 'north', name: '华北地区', count: 35 },
  { id: 'east', name: '华东地区', count: 42 },
  { id: 'south', name: '华南地区', count: 38 },
  { id: 'center', name: '华中地区', count: 18 },
  { id: 'southwest', name: '西南地区', count: 12 },
  { id: 'northwest', name: '西北地区', count: 8 },
  { id: 'northeast', name: '东北地区', count: 6 }
]);

const hotTags = ['政府采购', '工程建设', 'IT服务', '咨询服务', '设备采购', '智慧城市'];

const selectedCategory = ref(props.category);
const selectedRegion = ref(props.region);
const selectedTags = ref<string[]>([...props.tags]);

watch(
  () => props.category,
  val => {
    selectedCategory.value = val;
  }
);

watch(
  () => props.region,
  val => {
    selectedRegion.value = val;
  }
);

const handleCategoryClick = (item: NavItem) => {
  selectedCategory.value = item.id;
  emit('update:category', item.id);
  emit('change', { category: item.id });
};

const handleRegionClick = (item: NavItem) => {
  selectedRegion.value = item.id;
  emit('update:region', item.id);
  emit('change', { region: item.id });
};

const handleTagClick = (tag: string) => {
  const index = selectedTags.value.indexOf(tag);
  if (index > -1) {
    selectedTags.value.splice(index, 1);
  } else {
    selectedTags.value.push(tag);
  }
  emit('update:tags', selectedTags.value);
  emit('change', { tags: selectedTags.value });
};

const loadData = async () => {
  try {
    const [categories, regions] = await Promise.all([fetchCategoryList(), fetchRegionList()]);
    if (categories.length > 0) {
      categoryList.value = categories;
    }
    if (regions.length > 0) {
      regionList.value = regions;
    }
  } catch (error) {
    console.error('加载导航数据失败', error);
  }
};

loadData();
</script>

<template>
  <div class="nav-left">
    <!-- 分类导航 -->
    <div class="nav-section">
      <div class="section-title">
        <NIcon size="16" color="#667eea" aria-hidden="true">
          <NIcon aria-hidden="true"><AppsOutline /></NIcon>
        </NIcon>
        <span>分类导航</span>
      </div>
      <div class="nav-list">
        <div
          v-for="item in categoryList"
          :key="item.id"
          class="nav-item"
          :class="[{ active: selectedCategory === item.id }]"
          role="button"
          tabindex="0"
          @click="handleCategoryClick(item)"
          @keydown.enter.prevent="$event.currentTarget?.click()"
          @keydown.space.prevent="$event.currentTarget?.click()"
        >
          <span class="nav-text">{{ item.name }}</span>
          <span v-if="item.count" class="nav-count">{{ item.count }}</span>
        </div>
      </div>
    </div>

    <!-- 地区导航 -->
    <div class="nav-section">
      <div class="section-title">
        <NIcon size="16" color="#667eea" aria-hidden="true">
          <NIcon aria-hidden="true"><LocationOutline /></NIcon>
        </NIcon>
        <span>地区导航</span>
      </div>
      <div class="nav-list">
        <div
          v-for="item in regionList"
          :key="item.id"
          class="nav-item"
          :class="[{ active: selectedRegion === item.id }]"
          role="button"
          tabindex="0"
          @click="handleRegionClick(item)"
          @keydown.enter.prevent="$event.currentTarget?.click()"
          @keydown.space.prevent="$event.currentTarget?.click()"
        >
          <span class="nav-text">{{ item.name }}</span>
          <span v-if="item.count" class="nav-count">{{ item.count }}</span>
        </div>
      </div>
    </div>

    <!-- 热门标签 -->
    <div class="nav-section">
      <div class="section-title">
        <NIcon size="16" color="#667eea" aria-hidden="true">
          <NIcon aria-hidden="true"><FlameOutline /></NIcon>
        </NIcon>
        <span>热门标签</span>
      </div>
      <div class="tag-list">
        <NTag
          v-for="tag in hotTags"
          :key="tag"
          :bordered="false"
          :type="selectedTags.includes(tag) ? 'primary' : 'default'"
          class="hot-tag"
          @click="handleTagClick(tag)"
        >
          {{ tag }}
        </NTag>
      </div>
    </div>
  </div>
</template>

<style scoped>
.nav-left {
  background: rgb(var(--container-bg-color));
  border-radius: 12px;
  padding: 20px;
  min-height: 400px;
}

.nav-section {
  margin-bottom: 24px;
}

.nav-section:last-child {
  margin-bottom: 0;
}

.section-title {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 15px;
  font-weight: 600;
  color: var(--text-1);
  margin-bottom: 12px;
  padding-bottom: 8px;
  border-bottom: 1px solid var(--line-color);
}

.nav-list {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.nav-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 10px 12px;
  border-radius: 8px;
  cursor: pointer;
  transition:
    transform 0.3s,
    opacity 0.3s,
    background-color 0.3s,
    border-color 0.3s,
    color 0.3s,
    box-shadow 0.3s;
  font-size: 14px;
  color: var(--text-2);
}

.nav-item:hover {
  background: var(--surface-bg-color);
  color: #667eea;
}

.nav-item.active {
  background: linear-gradient(135deg, rgba(102, 126, 234, 0.1) 0%, rgba(118, 75, 162, 0.1) 100%);
  color: #667eea;
  font-weight: 500;
}

.nav-count {
  font-size: 12px;
  color: var(--text-3);
  background: var(--hover-bg-color);
  padding: 2px 8px;
  border-radius: 10px;
}

.nav-item.active .nav-count {
  background: rgba(102, 126, 234, 0.15);
  color: #667eea;
}

.tag-list {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.hot-tag {
  cursor: pointer;
  transition:
    transform 0.3s,
    opacity 0.3s,
    background-color 0.3s,
    border-color 0.3s,
    color 0.3s,
    box-shadow 0.3s;
}

.hot-tag:hover {
  transform: translateY(-2px);
}
</style>
