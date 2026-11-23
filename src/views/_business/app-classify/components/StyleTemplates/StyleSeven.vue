<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { NAvatar, NBadge, NCard, NEmpty, NGi, NGrid, NSpin, useMessage } from 'naive-ui';

const props = withDefaults(defineProps<Props>(), {
  data: null
});

defineOptions({
  name: 'StyleSeven'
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
  return { background: '#2c3e50' };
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
  <div class="style-seven" :style="backgroundStyle">
    <!-- 顶部标题栏 -->
    <div class="header-bar">
      <div class="title-area">
        <h1 class="title">{{ data?.titleName || data?.title || '应用分类' }}</h1>
        <p class="intro">{{ data?.briefIntroduction }}</p>
      </div>
    </div>

    <div class="content-area">
      <!-- 左侧分类导航 -->
      <div class="left-nav">
        <div class="nav-title">应用分类</div>
        <div class="nav-list">
          <div
            v-for="category in categoryList"
            :key="category.key"
            class="nav-item"
            :class="{ active: activeCategory === category.key }"
            role="button"
            tabindex="0"
            @click="handleCategoryChange(category.key)"
            @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
            @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
          >
            <span class="nav-dot"></span>
            {{ category.title }}
          </div>
        </div>
      </div>

      <!-- 右侧应用展示 -->
      <div class="right-content">
        <NSpin :show="loading">
          <div v-if="appList.length === 0" class="py-48px">
            <NEmpty description="该分类下暂无应用" />
          </div>
          <div v-else class="app-grid">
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
                <div class="card-content">
                  <div class="card-icon">
                    <NBadge :value="app.num || 0" :max="99">
                      <NAvatar :size="64" :src="app.webIcon" shape="square" fallback-src="https://placeholder.com/64" />
                    </NBadge>
                  </div>
                  <div class="card-info">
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
.style-seven {
  min-height: calc(100vh - 100px);
  border-radius: 12px;
  padding: 24px;
}

.header-bar {
  padding: 20px 24px;
  background: rgba(255, 255, 255, 0.05);
  border-radius: 12px;
  margin-bottom: 24px;
}

.title-area {
  text-align: center;
  color: #fff;
}

.title {
  font-size: 28px;
  font-weight: 700;
  margin-bottom: 8px;
}

.intro {
  font-size: 14px;
  opacity: 0.7;
}

.content-area {
  display: flex;
  gap: 24px;
}

.left-nav {
  width: 220px;
  flex-shrink: 0;
  background: rgba(255, 255, 255, 0.05);
  border-radius: 12px;
  padding: 20px;
}

.nav-title {
  font-size: 16px;
  font-weight: 600;
  color: #fff;
  margin-bottom: 16px;
  padding-bottom: 12px;
  border-bottom: 1px solid rgba(255, 255, 255, 0.1);
}

.nav-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.nav-item {
  display: flex;
  align-items: center;
  gap: 10px;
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

.nav-item:hover {
  background: rgba(255, 255, 255, 0.1);
  color: #fff;
}

.nav-item.active {
  background: rgba(255, 255, 255, 0.15);
  color: #fff;
}

.nav-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: currentColor;
  opacity: 0.5;
}

.nav-item.active .nav-dot {
  opacity: 1;
  background: rgb(var(--primary-color));
}

.right-content {
  flex: 1;
  min-width: 0;
}

.app-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
  gap: 16px;
}

.app-item {
  cursor: pointer;
}

.app-card {
  border-radius: 12px;
  background: rgba(255, 255, 255, 0.95);
  transition:
    transform 0.2s,
    opacity 0.2s,
    background-color 0.2s,
    border-color 0.2s,
    color 0.2s,
    box-shadow 0.2s;
}

.app-card:hover {
  transform: translateY(-4px);
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.2);
}

.card-content {
  display: flex;
  align-items: center;
  gap: 12px;
}

.card-info {
  flex: 1;
  min-width: 0;
}

.app-name {
  font-size: 15px;
  font-weight: 600;
  color: var(--text-1);
  margin-bottom: 4px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.app-desc {
  font-size: 12px;
  color: var(--text-3);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
</style>
