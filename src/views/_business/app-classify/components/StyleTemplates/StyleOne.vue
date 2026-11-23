<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { NAvatar, NBadge, NCard, NEmpty, NGi, NGrid, NSpin, NTabPane, NTabs, useMessage } from 'naive-ui';
import { AppCarousel } from '@/views/_business/app-admin/components';
import { NewsPanel, SubMenuComponent } from './index';

const props = withDefaults(defineProps<Props>(), {
  data: null
});

defineOptions({
  name: 'StyleOne'
});

interface MenuInfo {
  key: string;
  title: string;
  children?: MenuInfo[];
}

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

// 菜单列表
const menuList = computed<MenuInfo[]>(() => {
  if (!props.data?.children) return [];
  return props.data.children.map((child: any) => ({
    key: child.key,
    title: child.title,
    children: child.children?.map((sub: any) => ({
      key: sub.key,
      title: sub.title
    }))
  }));
});

// 标题样式
const titleStyle = computed(() => ({
  color: props.data?.titleColour || '#fff'
}));

// 简介样式
const introStyle = computed(() => ({
  color: props.data?.briefIntroductionColour || '#fff'
}));

// 背景样式
const backgroundStyle = computed(() => {
  const bg = props.data?.backgroundImage;
  if (bg) {
    return {
      backgroundImage: `url(/api${bg})`,
      backgroundSize: 'cover'
    };
  }
  return {};
});

// Tab列表
const tabList = computed(() => {
  if (!props.data?.children?.[0]?.columnTypeList) return [];
  return props.data.children[0].columnTypeList;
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

// 菜单选择
function handleMenuSelect(option: any) {
  selectedKeys.value = [option.key];
  fetchAppList(option.key);
}

// 打开应用
function openApp(app: AppItem) {
  message.info(`打开应用: ${app.appName}`);
  // TODO: 根据应用配置打开
}

// 初始化
onMounted(() => {
  if (props.data?.children?.[0]) {
    const firstChild = props.data.children[0];
    selectedKeys.value = [firstChild.key];
    fetchAppList(firstChild.key);
  }
});
</script>

<template>
  <div class="style-one" :style="backgroundStyle">
    <!-- 顶部菜单 -->
    <div v-if="menuList.length > 0" class="top-menu">
      <div class="menu-wrapper">
        <SubMenuComponent
          v-model:selected-keys="selectedKeys"
          v-model:open-keys="openKeys"
          :menu-list="menuList"
          mode="horizontal"
          :fixed-left="false"
          :parent-p-l-num="21"
          :show-down-icon="true"
          @select="handleMenuSelect"
        />
      </div>
    </div>

    <!-- 主内容区 -->
    <div class="main-content">
      <NGrid :cols="24" :x-gap="24">
        <!-- 左侧应用列表 -->
        <NGi :span="18">
          <NCard :bordered="false" class="app-section">
            <div class="section-title" :style="titleStyle">
              {{ data?.titleName || data?.title || '应用分类' }}
            </div>
            <div class="section-intro" :style="introStyle">
              {{ data?.briefIntroduction }}
            </div>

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
                        <NAvatar
                          :size="54"
                          :src="app.webIcon"
                          shape="square"
                          fallback-src="https://placeholder.com/54"
                        />
                      </NBadge>
                      <div class="app-info">
                        <div class="app-name omit">{{ app.appName }}</div>
                        <div class="app-noun omit">{{ app.appNoun }}</div>
                      </div>
                    </div>
                  </NCard>
                </div>
              </div>
            </NSpin>
          </NCard>
        </NGi>

        <!-- 右侧新闻面板 -->
        <NGi :span="6">
          <NewsPanel v-if="tabList.length > 0" :tab-list="tabList" />
        </NGi>
      </NGrid>
    </div>
  </div>
</template>

<style scoped>
.style-one {
  min-height: calc(100vh - 100px);
  border-radius: 12px;
  padding: 16px;
}

.top-menu {
  padding: 16px 0;
}

.menu-wrapper {
  background: rgba(255, 255, 255, 0.12);
  border-radius: 33px;
  padding: 8px 24px;
}

.main-content {
  margin-top: 16px;
}

.app-section {
  border-radius: 12px;
}

.section-title {
  font-size: 30px;
  font-weight: 700;
  margin-bottom: 16px;
}

.section-intro {
  font-size: 16px;
  margin-bottom: 24px;
  line-height: 1.6;
}

.app-list {
  display: flex;
  flex-wrap: wrap;
  gap: 16px;
}

.app-item {
  cursor: pointer;
  width: calc(20% - 16px);
  min-width: 200px;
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
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
}

.app-content {
  display: flex;
  align-items: center;
  gap: 16px;
  padding: 8px;
}

.app-info {
  flex: 1;
  min-width: 0;
}

.app-name {
  font-size: 16px;
  color: var(--text-1);
  font-weight: 500;
  margin-bottom: 4px;
}

.app-noun {
  font-size: 12px;
  color: var(--text-3);
}

.omit {
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
</style>
