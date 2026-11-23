/** * 资源库组件 * 提供模板、图片、图标等资源的分类浏览 */
<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import {
  NAvatar,
  NButton,
  NCard,
  NEmpty,
  NGrid,
  NGridItem,
  NImage,
  NInput,
  NScrollbar,
  NSpace,
  NSpin,
  NTabPane,
  NTabs,
  NTag,
  useMessage
} from 'naive-ui';
import { getLocale } from '@/utils/format';

const props = withDefaults(defineProps<Props>(), {
  type: 'template',
  showSidebar: true,
  multiple: false
});

const emit = defineEmits<{
  (e: 'select', items: ResourceItem | ResourceItem[]): void;
  (e: 'preview', item: ResourceItem): void;
}>();

defineOptions({ name: 'ResourceLibrary' });

const message = useMessage();

interface Props {
  /** 资源类型: template-模板, image-图片, icon-图标 */
  type?: 'template' | 'image' | 'icon';
  /** 是否显示分类侧边栏 */
  showSidebar?: boolean;
  /** 是否支持多选 */
  multiple?: boolean;
}

// 状态
const loading = ref(false);
const selectedCategory = ref<string>('all');
const searchValue = ref('');
const selectedItems = ref<ResourceItem[]>([]);

// 分类数据
const categoryList = ref<CategoryItem[]>([
  { id: 'all', name: '全部', icon: 'material-symbols:apps' },
  { id: 'business', name: '商务', icon: 'material-symbols:business' },
  { id: 'education', name: '教育', icon: 'material-symbols:school-outline' },
  { id: 'medical', name: '医疗', icon: 'material-symbols:medical-services-outline' },
  { id: 'finance', name: '金融', icon: 'material-symbols:account-balance-outline' },
  { id: 'ecommerce', name: '电商', icon: 'material-symbols:shopping-cart-outline' }
]);

// 资源数据
const resourceList = ref<ResourceItem[]>([]);

// 接口类型
interface CategoryItem {
  id: string;
  name: string;
  icon?: string;
}

interface ResourceItem {
  id: string | number;
  name: string;
  thumbnail: string;
  category?: string;
  tags?: string[];
  author?: string;
  date?: string;
}

// 计算属性
const filteredList = computed(() => {
  let result = resourceList.value;

  if (selectedCategory.value !== 'all') {
    result = result.filter(item => item.category === selectedCategory.value);
  }

  if (searchValue.value) {
    const keyword = searchValue.value.toLowerCase();
    result = result.filter(
      item => item.name.toLowerCase().includes(keyword) || item.tags?.some(tag => tag.toLowerCase().includes(keyword))
    );
  }

  return result;
});

// 方法
function handleCategoryChange(categoryId: string) {
  selectedCategory.value = categoryId;
}

function handleSearch() {
  // 搜索已通过计算属性实现
}

function handleItemClick(item: ResourceItem) {
  if (props.multiple) {
    const index = selectedItems.value.findIndex(s => s.id === item.id);
    if (index > -1) {
      selectedItems.value.splice(index, 1);
    } else {
      selectedItems.value.push(item);
    }
    emit('select', selectedItems.value);
  } else {
    selectedItems.value = [item];
    emit('select', item);
  }
}

function handleItemDoubleClick(item: ResourceItem) {
  emit('preview', item);
}

function isSelected(item: ResourceItem): boolean {
  return selectedItems.value.some(s => s.id === item.id);
}

function handleUse() {
  if (selectedItems.value.length === 0) {
    message.warning('请先选择资源');
    return;
  }
  emit('select', props.multiple ? selectedItems.value : selectedItems.value[0]);
}

function handleClear() {
  selectedItems.value = [];
}

async function loadResources() {
  loading.value = true;
  try {
    // 模拟数据加载
    const mockData: ResourceItem[] = Array.from({ length: 20 }, (_, i) => ({
      id: `item-${i + 1}`,
      name: `${props.type === 'template' ? '模板' : props.type === 'image' ? '图片' : '图标'} ${i + 1}`,
      thumbnail: `/api/images/resource-${(i % 10) + 1}.png`,
      category: categoryList.value[Math.floor(Math.random() * 5) + 1]?.id || 'business',
      tags: ['热门', '推荐'].slice(0, Math.floor(Math.random() * 2) + 1),
      author: '系统',
      date: new Date().toLocaleDateString(getLocale())
    }));
    resourceList.value = mockData;
  } catch {
    message.error('加载资源失败');
  } finally {
    loading.value = false;
  }
}

// 生命周期
onMounted(() => {
  loadResources();
});
</script>

<template>
  <div class="resource-library">
    <!-- 分类侧边栏 -->
    <div v-if="showSidebar" class="sidebar">
      <div class="sidebar-header">
        <span class="sidebar-title">资源分类</span>
      </div>
      <NScrollbar>
        <div class="category-list">
          <div
            v-for="category in categoryList"
            :key="category.id"
            class="category-item"
            :class="{ active: selectedCategory === category.id }"
            role="button"
            tabindex="0"
            @click="handleCategoryChange(category.id)"
            @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
            @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
          >
            <icon-material-symbols:apps v-if="category.icon === 'material-symbols:apps'" class="category-icon" />
            <icon-material-symbols:business
              v-else-if="category.icon === 'material-symbols:business'"
              class="category-icon"
            />
            <icon-material-symbols:school-outline
              v-else-if="category.icon === 'material-symbols:school-outline'"
              class="category-icon"
            />
            <icon-material-symbols:medical-services-outline
              v-else-if="category.icon === 'material-symbols:medical-services-outline'"
              class="category-icon"
            />
            <icon-material-symbols:account-balance-outline
              v-else-if="category.icon === 'material-symbols:account-balance-outline'"
              class="category-icon"
            />
            <icon-material-symbols:shopping-cart-outline
              v-else-if="category.icon === 'material-symbols:shopping-cart-outline'"
              class="category-icon"
            />
            <icon-material-symbols:folder-outline v-else class="category-icon" />
            <span class="category-name">{{ category.name }}</span>
          </div>
        </div>
      </NScrollbar>
    </div>

    <!-- 主内容区 -->
    <div class="main-content">
      <!-- 工具栏 -->
      <div class="toolbar">
        <NInput
          v-model:value="searchValue"
          placeholder="搜索资源..."
          clearable
          style="width: 300px"
          @keyup.enter="handleSearch"
        >
          <template #prefix>
            <icon-material-symbols:search class="text-icon" />
          </template>
        </NInput>
        <NSpace>
          <NTag v-if="selectedItems.length > 0" type="info">已选择 {{ selectedItems.length }} 项</NTag>
          <NButton size="small" :disabled="selectedItems.length === 0" @click="handleClear">清空选择</NButton>
        </NSpace>
      </div>

      <!-- 资源列表 -->
      <NScrollbar class="resource-scroll">
        <NSpin :show="loading">
          <NGrid v-if="filteredList.length > 0" :cols="4" :x-gap="16" :y-gap="16">
            <NGridItem v-for="item in filteredList" :key="item.id">
              <NCard
                class="resource-card"
                :class="{ selected: isSelected(item) }"
                hoverable
                @click="handleItemClick(item)"
                @dblclick="handleItemDoubleClick(item)"
              >
                <div class="resource-thumbnail">
                  <NImage :src="item.thumbnail" object-fit="cover" preview-disabled class="thumbnail-image" />
                  <div v-if="isSelected(item)" class="selected-badge">
                    <icon-material-symbols:check-circle class="text-2xl text-white" />
                  </div>
                </div>
                <div class="resource-info">
                  <div class="resource-name" :title="item.name">{{ item.name }}</div>
                  <div class="resource-meta">
                    <NTag v-if="item.tags?.length" size="small" type="warning">{{ item.tags[0] }}</NTag>
                  </div>
                </div>
              </NCard>
            </NGridItem>
          </NGrid>
          <NEmpty v-else description="暂无资源" />
        </NSpin>
      </NScrollbar>

      <!-- 底部操作栏 -->
      <div class="action-bar">
        <NSpace justify="end">
          <NButton @click="handleClear">取消</NButton>
          <NButton type="primary" @click="handleUse">使用选中资源</NButton>
        </NSpace>
      </div>
    </div>
  </div>
</template>

<style scoped lang="scss">
.resource-library {
  display: flex;
  height: 100%;
  background: rgb(var(--container-bg-color));
  border-radius: 8px;
  overflow: hidden;
}

.sidebar {
  width: 200px;
  background: var(--hover-bg-color);
  border-right: 1px solid var(--line-color);
  flex-shrink: 0;

  .sidebar-header {
    padding: 16px;
    border-bottom: 1px solid var(--line-color);

    .sidebar-title {
      font-weight: 600;
      color: var(--text-1);
    }
  }

  .category-list {
    padding: 8px;
  }

  .category-item {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 10px 12px;
    border-radius: 8px;
    cursor: pointer;
    transition:
      transform 0.2s,
      opacity 0.2s,
      background-color 0.2s,
      border-color 0.2s,
      color 0.2s,
      box-shadow 0.2s;

    &:hover {
      background: var(--fill-3);
    }

    &.active {
      background: rgb(var(--primary-color) / 0.06);
      color: rgb(var(--primary-color));
    }

    .category-icon {
      font-size: 18px;
    }

    .category-name {
      font-size: 14px;
    }
  }
}

.main-content {
  flex: 1;
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 16px;
  border-bottom: 1px solid var(--line-color);
}

.resource-scroll {
  flex: 1;
  padding: 16px;
  overflow: hidden;
}

.resource-card {
  cursor: pointer;
  border-radius: 8px;
  transition:
    transform 0.3s,
    opacity 0.3s,
    background-color 0.3s,
    border-color 0.3s,
    color 0.3s,
    box-shadow 0.3s;

  &:hover {
    box-shadow: 0 4px 12px rgba(0, 0, 0, 0.1);
  }

  &.selected {
    border-color: rgb(var(--primary-color));
    box-shadow: 0 0 0 2px rgba(24, 144, 255, 0.2);
  }

  :deep(.n-card__content) {
    padding: 12px;
  }
}

.resource-thumbnail {
  position: relative;
  height: 120px;
  margin-bottom: 12px;
  border-radius: 4px;
  overflow: hidden;
  background: var(--hover-bg-color);

  .thumbnail-image {
    width: 100%;
    height: 100%;
  }

  .selected-badge {
    position: absolute;
    top: 8px;
    right: 8px;
    width: 24px;
    height: 24px;
    background: rgb(var(--primary-color));
    border-radius: 50%;
    display: flex;
    align-items: center;
    justify-content: center;
  }
}

.resource-info {
  .resource-name {
    font-size: 14px;
    font-weight: 500;
    color: var(--text-1);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    margin-bottom: 4px;
  }

  .resource-meta {
    display: flex;
    align-items: center;
    gap: 8px;
  }
}

.action-bar {
  padding: 16px;
  border-top: 1px solid var(--line-color);
  background: var(--hover-bg-color);
}
</style>
