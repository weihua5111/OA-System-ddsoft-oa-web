<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { NAvatar, NBadge, NCard, NEmpty, NGi, NGrid, NSpin, useMessage } from 'naive-ui';
import { SubMenuComponent } from '../index';

const props = withDefaults(defineProps<Props>(), {
  data: null
});

defineOptions({
  name: 'StyleThree'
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

const selectedKeys = ref<string[]>([]);
const openKeys = ref<string[]>([]);
const appList = ref<AppItem[]>([]);
const loading = ref(false);

// 背景样式
const backgroundStyle = computed(() => {
  const bg = props.data?.backgroundImage;
  if (bg) {
    return {
      backgroundImage: `url(/api${bg})`,
      backgroundSize: 'cover'
    };
  }
  return {
    background: props.data?.backgroundColor || '#3186fb'
  };
});

// Tab数据
const tabData = computed(() => {
  if (!props.data?.children) return [];
  return props.data.children.map((child: any) => ({
    key: child.key,
    title: child.title || child.className
  }));
});

// 标题样式
const titleStyle = computed(() => ({
  color: props.data?.titleColour || '#fff'
}));

// 简介样式
const introStyle = computed(() => ({
  color: props.data?.briefIntroductionColour || 'rgba(255,255,255,0.8)'
}));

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

// Tab切换
function handleTabClick(key: string) {
  selectedKeys.value = [key];
  fetchAppList(key);
}

// 打开应用
function openApp(app: AppItem) {
  message.info(`打开应用: ${app.appName}`);
}

// 初始化
onMounted(() => {
  if (tabData.value.length > 0) {
    const firstTab = tabData.value[0];
    selectedKeys.value = [firstTab.key];
    fetchAppList(firstTab.key);
  }
});
</script>

<template>
  <div class="style-three" :style="backgroundStyle">
    <!-- 顶部区域 -->
    <div class="header-section">
      <div class="title-section">
        <h1 class="main-title" :style="titleStyle">
          {{ data?.titleName || data?.title || '应用分类' }}
        </h1>
        <p class="main-intro" :style="introStyle">
          {{ data?.briefIntroduction }}
        </p>
      </div>

      <!-- Tab菜单 -->
      <div v-if="tabData.length > 0" class="tab-menu">
        <div
          v-for="tab in tabData"
          :key="tab.key"
          class="tab-item"
          :class="{ active: selectedKeys.includes(tab.key) }"
          role="button"
          tabindex="0"
          @click="handleTabClick(tab.key)"
          @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
          @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
        >
          {{ tab.title }}
        </div>
      </div>
    </div>

    <!-- 应用列表 -->
    <div class="content-section">
      <NSpin :show="loading">
        <div v-if="appList.length === 0" class="py-48px">
          <NEmpty description="该分类下暂无应用" />
        </div>
        <div v-else class="app-grid">
          <div
            v-for="app in appList"
            :key="app.id"
            class="app-card"
            role="button"
            tabindex="0"
            @click="openApp(app)"
            @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
            @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
          >
            <NCard hoverable class="inner-card">
              <div class="app-content">
                <NBadge :value="app.num || 0" :max="99">
                  <NAvatar :size="64" :src="app.webIcon" shape="square" fallback-src="https://placeholder.com/64" />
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
</template>

<style scoped>
.style-three {
  min-height: calc(100vh - 100px);
  border-radius: 12px;
  padding: 32px;
}

.header-section {
  margin-bottom: 32px;
}

.title-section {
  margin-bottom: 24px;
}

.main-title {
  font-size: 36px;
  font-weight: 700;
  margin-bottom: 12px;
}

.main-intro {
  font-size: 18px;
  line-height: 1.6;
}

.tab-menu {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
}

.tab-item {
  padding: 10px 24px;
  border-radius: 24px;
  background: rgba(255, 255, 255, 0.2);
  color: #fff;
  cursor: pointer;
  transition:
    transform 0.2s,
    opacity 0.2s,
    background-color 0.2s,
    border-color 0.2s,
    color 0.2s,
    box-shadow 0.2s;
  font-size: 16px;
}

.tab-item:hover {
  background: rgba(255, 255, 255, 0.3);
}

.tab-item.active {
  background: rgb(var(--container-bg-color));
  color: rgb(var(--primary-color));
}

.content-section {
  margin-top: 24px;
}

.app-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
  gap: 20px;
}

.app-card {
  cursor: pointer;
}

.inner-card {
  border-radius: 16px;
  transition:
    transform 0.2s,
    opacity 0.2s,
    background-color 0.2s,
    border-color 0.2s,
    color 0.2s,
    box-shadow 0.2s;
}

.inner-card:hover {
  transform: translateY(-4px);
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.15);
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
  font-size: 18px;
  font-weight: 600;
  color: var(--text-1);
  margin-bottom: 6px;
}

.app-desc {
  font-size: 14px;
  color: var(--text-2);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
</style>
