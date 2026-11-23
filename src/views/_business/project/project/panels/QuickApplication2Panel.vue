<script setup lang="ts">
/**
 * 快捷应用面板组件 - QuickApplication2
 * j前端参考: 旧tr/src/views/project/quickApplications.vue
 *
 * 功能说明：
 * 1. 支持应用分类Tab展示
 * 2. 支持搜索功能
 * 3. 支持轮播分页展示
 * 4. 支持横幅图片展示
 * 5. 点击打开应用
 * 6. 动态计算每页显示数量
 */
import { computed, nextTick, onMounted, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import {
  NBadge,
  NCard,
  NCarousel,
  NCol,
  NEmpty,
  NIcon,
  NInput,
  NRow,
  NSpin,
  NTabPane,
  NTabs,
  useMessage
} from 'naive-ui';
import { SearchOutline } from '@vicons/ionicons5';
import { getQuicklyDetail } from '@/service/api/application';

/** 外部传入的参数 */
const props = defineProps<{
  quicklyId?: string | number;
  gridWidth?: number;
  panelObj?: QuickConfig;
}>();
const router = useRouter();
const message = useMessage();

const loading = ref(false);
const quickObj = ref<QuickConfig>({});
const appList = ref<AppItem[]>([]);
const filterList = ref<AppItem[]>([]);
const imageList = ref<string[]>([]);
const imageUrl = '/api';
const searchValue = ref('');
const panelkey = ref(Date.now());
const appPanelBoxRef = ref<HTMLElement | null>(null);

/** 应用数量 */
const appSpan = ref(6);

/** 面板配置 */
interface QuickConfig {
  id?: string | number;
  name?: string;
  type?: number; // 0: 图片列表, 1: 轮播
  searchFor?: number; // 是否显示搜索
  img?: string;
  appList?: string;
}

/** 应用项 */
interface AppItem {
  id: string | number;
  name: string;
  appName?: string;
  webIcon?: string;
  appIcon?: string;
  num?: number;
  url?: string;
  appUrl?: string;
  quicklyId?: string | number;
}

/**
 * 计算每页显示数量，动态调整
 */
const pages = computed(() => {
  const appDiv = document.getElementsByClassName(`quickAppList${panelkey.value}`);
  let num = 16;

  if (appDiv && appDiv.length > 0) {
    const width = appDiv[0].clientWidth - 20;
    const count = Math.floor(width / 140);
    num = count * 2;
  }

  const pageList: AppItem[][] = [];
  filterList.value.forEach((item, index) => {
    const pageIndex = Math.floor(index / num);
    if (!pageList[pageIndex]) {
      pageList[pageIndex] = [];
    }
    pageList[pageIndex].push(item);
  });

  return pageList;
});

/**
 * 获取快捷应用详情
 */
async function loadQuicklyDetail() {
  if (!props.quicklyId) {
    return;
  }

  loading.value = true;
  try {
    const res = await getQuicklyDetail({ id: props.quicklyId });
    if (res.code === 0 && res.data) {
      quickObj.value = res.data;
      const appData = res.data.appList;
      if (typeof appData === 'string') {
        appList.value = JSON.parse(appData);
      } else {
        appList.value = appData || [];
      }
      filterList.value = [...appList.value];

      // 处理图片列表
      if (res.data.img) {
        res.data.img = res.data.img.replace(/\\/g, '');
        imageList.value = res.data.img.split(',').filter(Boolean);
      }
    }
  } catch (error) {
    message.error('加载应用失败');
  } finally {
    loading.value = false;
  }
}

/**
 * 搜索应用
 */
function search() {
  if (!searchValue.value) {
    filterList.value = [...appList.value];
  } else {
    filterList.value = appList.value.filter(item => {
      const name = item.name || item.appName || '';
      return name.toUpperCase().includes(searchValue.value.toUpperCase());
    });
  }
}

/**
 * 获取应用详情并打开
 */
async function getAppDetails(id: string | number) {
  message.info('正在打开应用...');
  // TODO: 调用实际API获取应用详情并打开
}

/**
 * 打开应用
 */
function openApp(item: AppItem) {
  const url = item.url || item.appUrl;
  if (url) {
    window.open(url, '_blank');
  } else {
    message.info(`打开应用: ${item.name || item.appName}`);
  }
}

/**
 * 图片加载失败处理
 */
function onAvatarError(e: Event) {
  const img = e.target as HTMLImageElement;
  img.style.display = 'none';
}

/**
 * 获取应用图标
 */
function getAppIcon(item: AppItem) {
  const icon = item.webIcon || item.appIcon;
  if (icon?.startsWith('http') || icon?.startsWith('/')) {
    return imageUrl + icon;
  }
  return icon;
}

/**
 * 计算应用图标尺寸
 */
function getAppSize() {
  const size = props.panelObj?.appSize;
  return size ? `${size}px` : '53px';
}

watch(searchValue, () => {
  search();
});

watch(
  () => props.gridWidth,
  () => {
    nextTick(() => {
      if (appPanelBoxRef.value) {
        const width = appPanelBoxRef.value.offsetWidth;
        if (width < 706) {
          appSpan.value = 6;
        } else if (width < 1200) {
          appSpan.value = 4;
        } else if (width > 1400) {
          appSpan.value = 3;
        }
      }
    });
  }
);

onMounted(() => {
  loadQuicklyDetail();
});
</script>

<template>
  <div class="quick-application2-panel">
    <NCard :bordered="false" :body-style="{ padding: 0, minHeight: '381px' }" style="border-radius: 8px">
      <template #header>
        <NTabs type="line" animated>
          <NTabPane :name="1">
            <template #tab>
              <span>{{ quickObj.name || '快捷应用' }}</span>
            </template>
          </NTabPane>
        </NTabs>
      </template>

      <template #header-extra>
        <NInput
          v-if="quickObj.searchFor === 1"
          v-model:value="searchValue"
          placeholder="搜索"
          clearable
          style="border-radius: 24px; height: 30px; width: 160px"
        >
          <template #prefix>
            <NIcon :component="SearchOutline" :size="16" aria-hidden="true" />
          </template>
        </NInput>
      </template>

      <NSpin :show="loading">
        <!-- 图片列表展示 -->
        <NRow
          v-if="quickObj.type === 0 && imageList.length > 0"
          :gutter="[32, 0]"
          style="margin: 16px 0 0 0; padding: 0 16px"
        >
          <NCol v-for="(item, index) in imageList.slice(0, 2)" :key="index" :span="imageList.length > 1 ? 12 : 24">
            <img :src="item" alt="" class="banner-img" />
          </NCol>
        </NRow>

        <!-- 轮播展示 -->
        <NCarousel v-else-if="quickObj.type === 1" autoplay :show-arrow="true" class="banner-carousel">
          <div v-for="(item, index) in imageList" :key="index" class="banner-slide">
            <img :src="item" alt="" class="banner-img" />
          </div>
        </NCarousel>

        <!-- 应用列表 -->
        <div ref="appPanelBoxRef" :class="'quickAppList' + panelkey" class="app-list-container">
          <NCarousel :show-arrow="true" dots-mode="dot" class="app-carousel">
            <div v-for="(page, pageIndex) in pages" :key="pageIndex" class="carousel-page">
              <div class="app-grid">
                <div
                  v-for="item in page"
                  :key="item.id"
                  class="app-item"
                  role="button"
                  tabindex="0"
                  @click="openApp(item)"
                  @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
                  @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
                >
                  <div class="app-col">
                    <NBadge :value="item.num" :max="99" :show="!!item.num && item.num > 0">
                      <div class="app-icon-wrapper">
                        <img
                          v-if="getAppIcon(item)"
                          :src="getAppIcon(item)"
                          class="app-icon"
                          :style="{ width: getAppSize(), height: getAppSize() }"
                          alt=""
                          @error="onAvatarError"
                        />
                        <div
                          v-else
                          class="app-icon default-icon"
                          :style="{ width: getAppSize(), height: getAppSize() }"
                        >
                          <NIcon :component="SearchOutline" :size="24" aria-hidden="true" />
                        </div>
                      </div>
                    </NBadge>
                    <span class="app-name">{{ item.name || item.appName }}</span>
                  </div>
                </div>
              </div>
            </div>
          </NCarousel>
        </div>

        <!-- 无应用时显示空状态 -->
        <div v-if="!loading && appList.length === 0" class="empty-container">
          <NEmpty description="暂无应用" />
        </div>
      </NSpin>
    </NCard>
  </div>
</template>

<style scoped>
.quick-application2-panel {
  width: 100%;
}

/* Tab样式 */
:deep(.n-tabs-nav) {
  padding-left: 16px;
}

:deep(.n-tab) {
  margin: 0;
  padding: 0;
}

/* 横幅样式 */
.banner-carousel {
  margin: 16px;
  margin-bottom: 0;
}

.banner-slide {
  height: 150px;
}

.banner-img {
  height: 150px;
  width: 100%;
  border-radius: 12px;
  object-fit: cover;
  cursor: pointer;
}

/* 应用列表容器 */
.app-list-container {
  width: 100%;
  margin-top: 16px;
}

/* 轮播样式 */
.app-carousel {
  text-align: center;
}

:deep(.n-carousel .n-carousel-arrow) {
  background: rgba(241, 241, 241, 0.67);
  border-radius: 18px;
  width: 36px;
  height: 36px;
  font-size: 15px;
}

:deep(.n-carousel .n-carousel-arrow:hover) {
  background: rgb(var(--primary-color));
  color: #fff;
  opacity: 1;
}

/* 应用网格 */
.app-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(120px, 1fr));
  gap: 0;
  padding: 0 10px;
}

.app-item {
  text-align: center;
  display: inline-block;
  padding: 15px;
  min-width: 96px;
  max-width: 140px;
  cursor: pointer;
  transition: background-color 0.2s;
  border-radius: 12px;
}

.app-item:hover {
  background-color: var(--hover-bg-color);
}

.app-col {
  padding: 13px;
  overflow: hidden;
  border-radius: 12px;
}

.app-icon-wrapper {
  display: flex;
  justify-content: center;
  align-items: center;
}

.app-icon {
  border-radius: 8px;
  object-fit: cover;
}

.default-icon {
  background: var(--fill-3);
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--text-3);
}

.app-name {
  display: block;
  text-align: center;
  padding-top: 10px;
  font-size: 13px;
  color: var(--text-1);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

/* 空状态 */
.empty-container {
  padding: 40px 0;
}

/* 响应式 */
@media (max-width: 768px) {
  .app-grid {
    grid-template-columns: repeat(3, 1fr);
  }
}
</style>
