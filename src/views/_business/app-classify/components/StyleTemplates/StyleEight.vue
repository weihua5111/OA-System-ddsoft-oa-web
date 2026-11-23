<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { NAvatar, NBadge, NCard, NEmpty, NGi, NGrid, NSpin, useMessage } from 'naive-ui';

const props = withDefaults(defineProps<Props>(), {
  data: null
});

defineOptions({
  name: 'StyleEight'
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
  return { background: 'linear-gradient(180deg, #f5f7fa 0%, #c3cfe2 100%)' };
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
  <div class="style-eight" :style="backgroundStyle">
    <div class="container">
      <!-- 顶部标题 -->
      <div class="header">
        <h1 class="title">{{ data?.titleName || data?.title || '应用分类' }}</h1>
        <p class="intro">{{ data?.briefIntroduction }}</p>
      </div>

      <!-- 分类标签 -->
      <div class="category-tags">
        <span
          v-for="category in categoryList"
          :key="category.key"
          class="tag"
          :class="{ active: activeCategory === category.key }"
          role="button"
          tabindex="0"
          @click="handleCategoryChange(category.key)"
          @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
          @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
        >
          {{ category.title }}
        </span>
      </div>

      <!-- 应用展示区 -->
      <div class="app-showcase">
        <NSpin :show="loading">
          <div v-if="appList.length === 0" class="py-48px">
            <NEmpty description="该分类下暂无应用" />
          </div>
          <div v-else class="showcase-grid">
            <div
              v-for="(app, index) in appList"
              :key="app.id"
              class="showcase-item"
              :class="{ large: index === 0 || index % 5 === 0 }"
              role="button"
              tabindex="0"
              @click="openApp(app)"
              @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
              @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
            >
              <NCard hoverable class="showcase-card">
                <div class="card-inner">
                  <div class="card-icon">
                    <NBadge :value="app.num || 0" :max="99" :offset="[-5, 5]">
                      <NAvatar
                        :size="index === 0 || index % 5 === 0 ? 72 : 56"
                        :src="app.webIcon"
                        shape="square"
                        fallback-src="https://placeholder.com/72"
                      />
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
.style-eight {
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
  margin-bottom: 24px;
}

.title {
  font-size: 36px;
  font-weight: 700;
  color: var(--text-1);
  margin-bottom: 8px;
}

.intro {
  font-size: 16px;
  color: var(--text-2);
}

.category-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  justify-content: center;
  margin-bottom: 32px;
}

.tag {
  padding: 10px 28px;
  border-radius: 20px;
  background: rgb(var(--container-bg-color));
  color: var(--text-2);
  font-size: 14px;
  cursor: pointer;
  transition:
    transform 0.2s,
    opacity 0.2s,
    background-color 0.2s,
    border-color 0.2s,
    color 0.2s,
    box-shadow 0.2s;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.06);
}

.tag:hover {
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.1);
  color: var(--text-1);
}

.tag.active {
  background: rgb(var(--primary-color));
  color: #fff;
  box-shadow: 0 4px 12px rgba(49, 134, 251, 0.3);
}

.showcase-grid {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 16px;
}

.showcase-item.large {
  grid-column: span 2;
}

.showcase-card {
  height: 100%;
  border-radius: 12px;
  transition:
    transform 0.2s,
    opacity 0.2s,
    background-color 0.2s,
    border-color 0.2s,
    color 0.2s,
    box-shadow 0.2s;
}

.showcase-card:hover {
  transform: scale(1.02);
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.12);
}

.card-inner {
  display: flex;
  align-items: center;
  gap: 16px;
}

.showcase-item.large .card-inner {
  gap: 20px;
}

.card-info {
  flex: 1;
  min-width: 0;
}

.app-name {
  font-size: 16px;
  font-weight: 600;
  color: var(--text-1);
  margin-bottom: 6px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.showcase-item.large .app-name {
  font-size: 18px;
}

.app-desc {
  font-size: 13px;
  color: var(--text-3);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

@media (max-width: 1024px) {
  .showcase-grid {
    grid-template-columns: repeat(3, 1fr);
  }
}

@media (max-width: 768px) {
  .showcase-grid {
    grid-template-columns: repeat(2, 1fr);
  }

  .showcase-item.large {
    grid-column: span 2;
  }
}
</style>
