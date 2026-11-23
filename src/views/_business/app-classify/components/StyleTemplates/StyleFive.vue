<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { NAvatar, NBadge, NCard, NEmpty, NGi, NGrid, NSpin, useMessage } from 'naive-ui';

const props = withDefaults(defineProps<Props>(), {
  data: null
});

defineOptions({
  name: 'StyleFive'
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
  return { background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)' };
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
  <div class="style-five" :style="backgroundStyle">
    <div class="container">
      <!-- 顶部标题 -->
      <div class="header">
        <h1 class="title">{{ data?.titleName || data?.title || '应用分类' }}</h1>
        <p class="intro">{{ data?.briefIntroduction }}</p>
      </div>

      <!-- 分类导航 -->
      <div class="nav-bar">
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
          {{ category.title }}
        </div>
      </div>

      <!-- 应用网格 -->
      <div class="app-grid">
        <NSpin :show="loading">
          <div v-if="appList.length === 0" class="py-48px">
            <NEmpty description="该分类下暂无应用" />
          </div>
          <div v-else class="grid-content">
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
                <div class="app-icon">
                  <NBadge :value="app.num || 0" :max="99">
                    <NAvatar
                      :size="80"
                      :src="app.webIcon"
                      :class="{ 'has-badge': app.num }"
                      shape="square"
                      fallback-src="https://placeholder.com/80"
                    />
                  </NBadge>
                </div>
                <div class="app-name">{{ app.appName }}</div>
                <div class="app-desc">{{ app.appNoun }}</div>
              </NCard>
            </div>
          </div>
        </NSpin>
      </div>
    </div>
  </div>
</template>

<style scoped>
.style-five {
  min-height: calc(100vh - 100px);
  border-radius: 12px;
  padding: 24px;
}

.container {
  max-width: 1200px;
  margin: 0 auto;
}

.header {
  text-align: center;
  margin-bottom: 32px;
  color: #fff;
}

.title {
  font-size: 42px;
  font-weight: 700;
  margin-bottom: 12px;
  text-shadow: 0 2px 8px rgba(0, 0, 0, 0.2);
}

.intro {
  font-size: 18px;
  opacity: 0.9;
}

.nav-bar {
  display: flex;
  justify-content: center;
  gap: 16px;
  margin-bottom: 32px;
  flex-wrap: wrap;
}

.nav-item {
  padding: 12px 32px;
  border-radius: 30px;
  background: rgba(255, 255, 255, 0.2);
  color: #fff;
  cursor: pointer;
  transition:
    transform 0.3s,
    opacity 0.3s,
    background-color 0.3s,
    border-color 0.3s,
    color 0.3s,
    box-shadow 0.3s;
  font-size: 16px;
  font-weight: 500;
}

.nav-item:hover {
  background: rgba(255, 255, 255, 0.3);
  transform: translateY(-2px);
}

.nav-item.active {
  background: rgb(var(--container-bg-color));
  color: #667eea;
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.15);
}

.app-grid {
  margin-top: 24px;
}

.grid-content {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(200px, 1fr));
  gap: 24px;
}

.app-item {
  cursor: pointer;
}

.app-card {
  border-radius: 16px;
  text-align: center;
  transition:
    transform 0.3s,
    opacity 0.3s,
    background-color 0.3s,
    border-color 0.3s,
    color 0.3s,
    box-shadow 0.3s;
  overflow: hidden;
}

.app-card:hover {
  transform: translateY(-8px);
  box-shadow: 0 12px 32px rgba(0, 0, 0, 0.2);
}

.app-icon {
  padding: 24px;
  background: linear-gradient(135deg, #f5f7fa 0%, #e4e8ec 100%);
  margin: -12px -12px 12px -12px;
}

.app-name {
  font-size: 18px;
  font-weight: 600;
  color: var(--text-1);
  margin-bottom: 8px;
}

.app-desc {
  font-size: 13px;
  color: var(--text-2);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
</style>
