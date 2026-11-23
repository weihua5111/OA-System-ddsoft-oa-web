<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { NAvatar, NBadge, NCard, NEmpty, NGi, NGrid, NSpin, useMessage } from 'naive-ui';

const props = withDefaults(defineProps<Props>(), {
  data: null
});

defineOptions({
  name: 'StyleFour'
});

interface AppItem {
  id: string;
  appName: string;
  appNoun?: string;
  webIcon?: string;
  num?: number;
}

interface Props {
  data?: any;
}

const message = useMessage();

const activeCategory = ref<string>('');
const appList = ref<AppItem[]>([]);
const loading = ref(false);

// 分类列表
const categoryList = computed(() => {
  if (!props.data?.children) return [];
  return props.data.children.map((child: any) => ({
    key: child.key,
    title: child.title || child.className
  }));
});

// 背景样式
const backgroundStyle = computed(() => {
  const bg = props.data?.backgroundImage;
  if (bg) {
    return { backgroundImage: `url(/api${bg})`, backgroundSize: 'cover' };
  }
  return { background: '#1a1a2e' };
});

// 加载应用列表
async function fetchAppList(groupId: string) {
  loading.value = true;
  try {
    const res = await fetch(`/api/application/applicationFindList?appGroup=${groupId}`);
    const data = await res.json();
    if (data.code === 0) {
      appList.value = data.data || [];
    }
  } catch (error) {
    console.error('加载应用列表失败:', error);
    appList.value = [];
  } finally {
    loading.value = false;
  }
}

// 分类切换
function handleCategoryChange(key: string) {
  activeCategory.value = key;
  fetchAppList(key);
}

// 打开应用
function openApp(app: AppItem) {
  message.info(`打开应用: ${app.appName}`);
}

// 初始化
onMounted(() => {
  if (categoryList.value.length > 0) {
    const firstCategory = categoryList.value[0];
    activeCategory.value = firstCategory.key;
    fetchAppList(firstCategory.key);
  }
});
</script>

<template>
  <div class="style-four" :style="backgroundStyle">
    <div class="container">
      <!-- 左侧分类导航 -->
      <div class="sidebar">
        <div class="sidebar-title">{{ data?.titleName || '应用分类' }}</div>
        <div class="category-list">
          <div
            v-for="category in categoryList"
            :key="category.key"
            class="category-item"
            :class="{ active: activeCategory === category.key }"
            role="button"
            tabindex="0"
            @click="handleCategoryChange(category.key)"
            @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
            @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
          >
            {{ category.title }}
          </div>
        </div>
      </div>

      <!-- 右侧应用列表 -->
      <div class="main-content">
        <NSpin :show="loading">
          <div v-if="appList.length === 0" class="py-48px">
            <NEmpty description="该分类下暂无应用" />
          </div>
          <div v-else class="app-list">
            <div
              v-for="app in appList"
              :key="app.id"
              class="app-item"
              role="button"
              tabindex="0"
              @click="openApp(app)"
              @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
              @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
            >
              <NCard hoverable class="app-card">
                <div class="app-content">
                  <NBadge :value="app.num || 0" :max="99">
                    <NAvatar :size="72" :src="app.webIcon" shape="square" fallback-src="https://placeholder.com/72" />
                  </NBadge>
                  <div class="app-info">
                    <div class="app-name">{{ app.appName }}</div>
                    <div class="app-desc">{{ app.appNoun }}</div>
                  </div>
                </div>
              </NCard>
            </div>
          </div>
        </NSpin>
      </div>
    </div>
  </div>
</template>

<style scoped>
.style-four {
  min-height: calc(100vh - 100px);
  border-radius: 12px;
  padding: 24px;
}

.container {
  display: flex;
  gap: 24px;
  min-height: 500px;
}

.sidebar {
  width: 200px;
  flex-shrink: 0;
  background: rgba(255, 255, 255, 0.1);
  border-radius: 16px;
  padding: 20px;
}

.sidebar-title {
  font-size: 20px;
  font-weight: 700;
  color: #fff;
  margin-bottom: 20px;
  padding-bottom: 12px;
  border-bottom: 2px solid rgba(255, 255, 255, 0.2);
}

.category-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.category-item {
  padding: 12px 16px;
  border-radius: 8px;
  color: rgba(255, 255, 255, 0.7);
  cursor: pointer;
  transition:
    transform 0.2s,
    opacity 0.2s,
    background-color 0.2s,
    border-color 0.2s,
    color 0.2s,
    box-shadow 0.2s;
}

.category-item:hover {
  background: rgba(255, 255, 255, 0.1);
  color: #fff;
}

.category-item.active {
  background: rgba(255, 255, 255, 0.2);
  color: #fff;
  font-weight: 600;
}

.main-content {
  flex: 1;
  min-width: 0;
}

.app-list {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(240px, 1fr));
  gap: 16px;
}

.app-item {
  cursor: pointer;
}

.app-card {
  border-radius: 12px;
  transition:
    transform 0.2s,
    opacity 0.2s,
    background-color 0.2s,
    border-color 0.2s,
    color 0.2s,
    box-shadow 0.2s;
}

.app-card:hover {
  transform: scale(1.02);
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.2);
}

.app-content {
  display: flex;
  align-items: center;
  gap: 16px;
}

.app-info {
  flex: 1;
  min-width: 0;
}

.app-name {
  font-size: 16px;
  font-weight: 600;
  color: #fff;
  margin-bottom: 4px;
}

.app-desc {
  font-size: 13px;
  color: rgba(255, 255, 255, 0.6);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
</style>
