<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { NAvatar, NBadge, NCard, NEmpty, NGi, NGrid, NSpin, NTabPane, NTabs, useMessage } from 'naive-ui';

const props = withDefaults(defineProps<Props>(), {
  data: null
});

defineOptions({
  name: 'StyleSix'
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
    title: child.title || child.className,
    columnTypeList: child.columnTypeList
  }));
});

// 背景样式
const backgroundStyle = computed(() => {
  const bg = props.data?.backgroundImage;
  if (bg) {
    return { backgroundImage: `url(/api${bg})`, backgroundSize: 'cover' };
  }
  return { background: '#f0f2f5' };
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
  <div class="style-six" :style="backgroundStyle">
    <div class="container">
      <!-- 顶部标题 -->
      <div class="header">
        <h1 class="title">{{ data?.titleName || data?.title || '应用分类' }}</h1>
        <p class="intro">{{ data?.briefIntroduction }}</p>
      </div>

      <!-- 分类切换 -->
      <div class="category-tabs">
        <div
          v-for="category in categoryList"
          :key="category.key"
          class="tab-item"
          :class="{ active: activeCategory === category.key }"
          role="button"
          tabindex="0"
          @click="handleCategoryChange(category.key)"
          @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
          @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
        >
          <span class="tab-icon">
            <svg viewBox="0 0 24 24" width="20" height="20">
              <rect x="3" y="3" width="7" height="7" rx="1" fill="currentColor" opacity="0.8" />
              <rect x="14" y="3" width="7" height="7" rx="1" fill="currentColor" opacity="0.6" />
              <rect x="3" y="14" width="7" height="7" rx="1" fill="currentColor" opacity="0.4" />
              <rect x="14" y="14" width="7" height="7" rx="1" fill="currentColor" opacity="0.2" />
            </svg>
          </span>
          <span class="tab-title">{{ category.title }}</span>
        </div>
      </div>

      <!-- 应用列表 -->
      <div class="app-section">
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
                  <div class="app-left">
                    <NBadge :value="app.num || 0" :max="99">
                      <NAvatar :size="56" :src="app.webIcon" shape="square" fallback-src="https://placeholder.com/56" />
                    </NBadge>
                  </div>
                  <div class="app-right">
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
.style-six {
  min-height: calc(100vh - 100px);
  border-radius: 12px;
  padding: 24px;
}

.container {
  max-width: 1000px;
  margin: 0 auto;
}

.header {
  text-align: center;
  margin-bottom: 32px;
}

.title {
  font-size: 32px;
  font-weight: 700;
  color: var(--text-1);
  margin-bottom: 12px;
}

.intro {
  font-size: 16px;
  color: var(--text-2);
}

.category-tabs {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  margin-bottom: 24px;
  justify-content: center;
}

.tab-item {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 12px 24px;
  background: rgb(var(--container-bg-color));
  border-radius: 8px;
  cursor: pointer;
  transition:
    transform 0.2s,
    opacity 0.2s,
    background-color 0.2s,
    border-color 0.2s,
    color 0.2s,
    box-shadow 0.2s;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.05);
}

.tab-item:hover {
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.1);
  transform: translateY(-2px);
}

.tab-item.active {
  background: rgb(var(--primary-color));
  color: #fff;
}

.tab-icon {
  display: flex;
  align-items: center;
  justify-content: center;
}

.tab-title {
  font-size: 14px;
  font-weight: 500;
}

.app-section {
  margin-top: 24px;
}

.app-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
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
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.1);
}

.app-content {
  display: flex;
  align-items: center;
  gap: 16px;
}

.app-left {
  flex-shrink: 0;
}

.app-right {
  flex: 1;
  min-width: 0;
}

.app-name {
  font-size: 16px;
  font-weight: 600;
  color: var(--text-1);
  margin-bottom: 4px;
}

.app-desc {
  font-size: 13px;
  color: var(--text-3);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
</style>
