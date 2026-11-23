<script lang="ts" setup>
import { computed, reactive, ref, watch } from 'vue';
import type { BusinessContainer } from '@/views/design/extension/object/BusinessContainer';
import type {
  AppConfig as AppConfigType,
  ArticleListConfig as ArticleListConfigType,
  BusinessContentType,
  CarouselConfig as CarouselConfigType,
  FolderConfig as FolderConfigType,
  MenuConfig as MenuConfigType,
  PageConfig as PageConfigType,
  SearchConfig as SearchConfigType,
  TitleConfig as TitleConfigType
} from '@/views/design/types/businessContainer';
import {
  defaultAppConfig,
  defaultArticleListConfig,
  defaultCarouselConfig,
  defaultFolderConfig,
  defaultMenuConfig,
  defaultPageConfig,
  defaultSearchConfig,
  defaultTitleConfig
} from '@/views/design/types/businessContainer';
import PageConfig from './configs/PageConfig.vue';
import MenuConfig from './configs/MenuConfig.vue';
import CarouselConfig from './configs/CarouselConfig.vue';
import AppConfig from './configs/AppConfig.vue';
import FolderConfig from './configs/FolderConfig.vue';
import ArticleListConfig from './configs/ArticleListConfig.vue';
import SearchConfig from './configs/SearchConfig.vue';
import TitleConfig from './configs/TitleConfig.vue';

const props = defineProps<{
  container: BusinessContainer | null;
  visible: boolean;
  initialTab?: 'settings' | 'title';
}>();

const emit = defineEmits<{
  (e: 'update:visible', value: boolean): void;
  (e: 'save'): void;
  (e: 'loadPage', pageId: string): void;
  (e: 'openUrl', url: string): void;
}>();

// 20260318-陈伟华-是否为一个独立业务组件（只显示该类型自己的配置，无类型列表和tab）
const isStandalone = computed(() => Boolean(props.container?.businessContainerData?.isStandalone));

// 标题栏
const tabs = [
  { key: 'settings', label: '设置' },
  { key: 'title', label: '标题' },
  { key: 'copy', label: '复制' },
  { key: 'delete', label: '删除' }
];

const activeTab = ref<string>(props.initialTab || 'settings');

// 内容类型列表
const contentTypes = [
  { value: 'page', label: '页面' },
  { value: 'menu', label: '菜单' },
  { value: 'carousel', label: '轮播图' },
  { value: 'app', label: '应用' },
  { value: 'folder', label: '文件夹' },
  { value: 'articleList', label: '文章列表' },
  { value: 'search', label: '搜索' }
];

// 当前选中的内容类型
const currentType = ref<BusinessContentType>('page');

// 各类配置
const pageConfig = reactive<PageConfigType>({ ...defaultPageConfig });
const menuConfig = reactive<MenuConfigType>({ ...defaultMenuConfig });
const carouselConfig = reactive<CarouselConfigType>({ ...defaultCarouselConfig });
const appConfig = reactive<AppConfigType>({ ...defaultAppConfig });
const folderConfig = reactive<FolderConfigType>({ ...defaultFolderConfig });
const articleListConfig = reactive<ArticleListConfigType>({ ...defaultArticleListConfig });
const searchConfig = reactive<SearchConfigType>({ ...defaultSearchConfig });
const titleConfig = reactive<TitleConfigType>({ ...defaultTitleConfig });

// 从容器加载配置
const loadFromContainer = () => {
  if (!props.container) return;

  const data = props.container.businessContainerData;
  currentType.value = data.businessConfig.contentType;

  Object.assign(pageConfig, data.businessConfig.pageConfig);
  Object.assign(menuConfig, data.businessConfig.menuConfig);
  Object.assign(carouselConfig, data.businessConfig.carouselConfig);
  Object.assign(appConfig, data.businessConfig.appConfig);
  Object.assign(folderConfig, data.businessConfig.folderConfig);
  Object.assign(articleListConfig, data.businessConfig.articleListConfig);
  Object.assign(searchConfig, data.businessConfig.searchConfig);
  Object.assign(titleConfig, data.titleConfig);
};

// 2026-09-16 chenweihua：reactive 用 const，勿 v-model 整对象赋值；Object.assign 合并后由下方 deep watch 落库
const onCarouselConfigChange = (val: CarouselConfigType) => {
  Object.assign(carouselConfig, val);
};
const onAppConfigChange = (val: AppConfigType) => {
  Object.assign(appConfig, val);
};
const onFolderConfigChange = (val: FolderConfigType) => {
  Object.assign(folderConfig, val);
};

// 保存配置到容器
const saveToContainer = () => {
  if (!props.container) return;

  const data = props.container.businessContainerData;
  data.businessConfig.contentType = currentType.value;
  data.businessConfig.pageConfig = { ...pageConfig };
  data.businessConfig.menuConfig = { ...menuConfig };
  data.businessConfig.carouselConfig = { ...carouselConfig };
  data.businessConfig.appConfig = { ...appConfig };
  data.businessConfig.folderConfig = { ...folderConfig };
  data.businessConfig.articleListConfig = { ...articleListConfig };
  data.businessConfig.searchConfig = { ...searchConfig };
  data.titleConfig = { ...titleConfig };

  props.container.dirty = true;
  props.container.canvas?.requestRenderAll();
  emit('save');
};

// 在业务容器中加载页面
const handleLoadPage = (pageId: string) => {
  // 触发事件，让父组件处理页面加载
  emit('loadPage', pageId);
};

// 在业务容器中打开URL
const handleOpenUrl = (url: string) => {
  // 触发事件，让父组件处理URL打开
  emit('openUrl', url);
};

// 监听容器变化
watch(() => props.container, loadFromContainer, { immediate: true });

// 监听配置变化，自动保存
watch(
  [
    currentType,
    pageConfig,
    menuConfig,
    carouselConfig,
    appConfig,
    folderConfig,
    articleListConfig,
    searchConfig,
    titleConfig
  ],
  saveToContainer,
  { deep: true }
);

// 监听初始标题栏
watch(
  () => props.initialTab,
  tab => {
    if (tab) activeTab.value = tab;
  }
);
</script>

<template>
  <div v-if="visible" class="bc-settings-panel">
    <!-- 20260318-陈伟华-非独立组件才显示tab（设置、标题等） -->
    <div v-if="!isStandalone" class="bc-settings-header">
      <div
        v-for="tab in tabs"
        :key="tab.key"
        class="bc-settings-tab"
        :class="{ active: activeTab === tab.key }"
        role="button"
        tabindex="0"
        @click="activeTab = tab.key"
        @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
        @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
      >
        {{ tab.label }}
      </div>
    </div>

    <div class="bc-settings-body">
      <!-- 20260318-陈伟华-独立组件：只显示该类型自己的配置，无类型列表和tab -->
      <div v-if="isStandalone" class="bc-settings-content bc-standalone-content">
        <div class="bc-config-area bc-config-area-full">
          <template v-if="currentType === 'page'">
            <PageConfig v-model="pageConfig" @loadPage="handleLoadPage" @openUrl="handleOpenUrl" />
          </template>
          <template v-else-if="currentType === 'menu'">
            <MenuConfig v-model="menuConfig" />
          </template>
          <template v-else-if="currentType === 'carousel'">
            <CarouselConfig :model-value="carouselConfig" @update:modelValue="onCarouselConfigChange" />
          </template>
          <template v-else-if="currentType === 'app'">
            <AppConfig :model-value="appConfig" @update:modelValue="onAppConfigChange" />
          </template>
          <template v-else-if="currentType === 'folder'">
            <FolderConfig :model-value="folderConfig" @update:modelValue="onFolderConfigChange" />
          </template>
          <template v-else-if="currentType === 'articleList'">
            <ArticleListConfig v-model="articleListConfig" />
          </template>
          <template v-else-if="currentType === 'search'">
            <SearchConfig v-model="searchConfig" />
          </template>
        </div>
      </div>

      <!-- 非独立组件：原有布局（左侧类型列表 + 右侧配置 + 标题tab） -->
      <template v-if="!isStandalone">
        <div v-show="activeTab === 'settings'" class="bc-settings-content">
          <div class="bc-settings-layout">
            <div class="bc-type-list">
              <div
                v-for="type in contentTypes"
                :key="type.value"
                class="bc-type-item"
                :class="{ active: currentType === type.value }"
                role="button"
                tabindex="0"
                @click="currentType = type.value"
                @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
                @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
              >
                <ElCheckbox :model-value="currentType === type.value" disabled />
                <span>{{ type.label }}</span>
              </div>
            </div>
            <div class="bc-config-area">
              <template v-if="currentType === 'page'">
                <PageConfig v-model="pageConfig" @loadPage="handleLoadPage" @openUrl="handleOpenUrl" />
              </template>
              <template v-else-if="currentType === 'menu'">
                <MenuConfig v-model="menuConfig" />
              </template>
              <template v-else-if="currentType === 'carousel'">
                <CarouselConfig :model-value="carouselConfig" @update:modelValue="onCarouselConfigChange" />
              </template>
              <template v-else-if="currentType === 'app'">
                <AppConfig :model-value="appConfig" @update:modelValue="onAppConfigChange" />
              </template>
              <template v-else-if="currentType === 'folder'">
                <FolderConfig :model-value="folderConfig" @update:modelValue="onFolderConfigChange" />
              </template>
              <template v-else-if="currentType === 'articleList'">
                <ArticleListConfig v-model="articleListConfig" />
              </template>
              <template v-else-if="currentType === 'search'">
                <SearchConfig v-model="searchConfig" />
              </template>
            </div>
          </div>
        </div>
        <div v-show="activeTab === 'title'" class="bc-settings-content">
          <TitleConfig v-model="titleConfig" />
        </div>
      </template>
    </div>
  </div>
</template>

<style lang="scss" scoped>
.bc-settings-panel {
  background: rgb(var(--container-bg-color, 255 255 255));
  border: 1px solid #e0e0e0;
  border-radius: 4px;
  box-shadow: 0 2px 12px rgba(0, 0, 0, 0.1);
  min-width: 600px;
  max-height: 500px;
  overflow: hidden;
}

.bc-settings-header {
  display: flex;
  border-bottom: 1px solid #e0e0e0;
}

.bc-settings-tab {
  padding: 12px 24px;
  font-size: 14px;
  color: var(--text-1, rgb(26, 26, 26));
  cursor: pointer;
  border-bottom: 2px solid transparent;
  transition: all 0.2s;

  &:hover {
    color: #409eff;
  }

  &.active {
    color: #409eff;
    border-bottom-color: #409eff;
  }
}

.bc-settings-body {
  padding: 16px;
  max-height: 400px;
  overflow-y: auto;
}

.bc-settings-content {
  min-height: 300px;
}

.bc-settings-layout {
  display: flex;
  gap: 16px;
}

.bc-type-list {
  width: 120px;
  flex-shrink: 0;
  border-right: 1px solid #e0e0e0;
  padding-right: 16px;
}

.bc-type-item {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 10px 12px;
  cursor: pointer;
  border-radius: 4px;
  transition: background-color 0.2s;

  &:hover {
    background-color: var(--fill-2, rgb(247, 248, 250));
  }

  &.active {
    background-color: #ecf5ff;
    color: #409eff;
  }

  span {
    font-size: 14px;
  }
}

.bc-config-area {
  flex: 1;
  min-width: 0;
}

/* 20260318-陈伟华-独立组件时配置区占满宽度 */
.bc-standalone-content .bc-config-area-full {
  width: 100%;
}
</style>
