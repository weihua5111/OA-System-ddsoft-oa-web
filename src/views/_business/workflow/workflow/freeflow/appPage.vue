<script setup lang="ts">
/**
 * 自由流程应用首页
 * @description 展示应用分类、轮播图、最近使用应用等内容
 * 支持 first 参数切换不同样式:
 * - first=1: 大图标网格布局
 * - first=2: 列表布局
 * - first=3: 紧凑列表布局
 * - first=4: 卡片网格布局
 * - first=5: 标签页带悬停菜单
 * - first=6: 横向滚动分类
 * - first=7: 左侧分类+右侧应用
 */
import { defineOptions } from 'vue';
import { computed, onMounted, onUnmounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import {
  NAvatar,
  NBadge,
  NButton,
  NCard,
  NCarousel,
  NEmpty,
  NGi,
  NGrid,
  NIcon,
  NImage,
  NPopover,
  NScrollbar,
  NSpace,
  NSpin,
  NTabPane,
  NTabs,
  NText,
  useMessage
} from 'naive-ui';
import type { AppGroup, Application, IndexSetting } from '@/service/api/freeflow';
import { fetchAppGroupTree, fetchApplicationList, fetchIndexSetting, fetchRecentApps } from '@/service/api/freeflow';
// 20261004-chenweihua：linkUrl 由后台配置，直开会执行 javascript:/data: 载荷，改走协议白名单
import { safeOpenUrl } from '@/utils/safeUrl';

/** 组件名称 */
defineOptions({ name: 'FreeFlowAppPage' });

const router = useRouter();
const route = useRoute();
const message = useMessage();

/** 获取图片URL */
function getImageUrl(path?: string): string {
  if (!path) return '';
  if (path.startsWith('http')) return path;
  return `/api${path}`;
}

// ==================== 状态 ====================
const loading = ref(false);
const groupLoading = ref(false);

/** 当前样式类型 */
const firstStyle = ref<number>(0);

/** 应用分类列表 */
const groupList = ref<AppGroup[]>([]);

/** 当前选中的分类 */
const activeTab = ref<string>('0');

/** 最近使用应用列表 */
const recentAppList = ref<Application[]>([]);

/** 所有应用列表（按分类分组） */
const appObject = ref<Record<string, Application[]>>({});

/** 轮播图片列表 */
const bannerList = ref<IndexSetting[]>([]);

/** 子分类缓存 */
const childrenApp = ref<Record<string, AppGroup[]>>({});

/** 展开的分组数量 */
const visibleGroupCount = ref(0);

/** 悬停菜单状态 */
const hoveredAppId = ref<string | null>(null);

/** 左侧分类选中（first=7样式） */
const leftActiveTab = ref<string>('0');

/** 窗口尺寸 */
const windowWidth = ref(window.innerWidth);
const appColumns = computed(() => {
  if (windowWidth.value < 768) return 2;
  if (windowWidth.value < 1200) return 3;
  if (windowWidth.value < 1600) return 4;
  return 5;
});

// ==================== 计算属性 ====================

/** 可见的分类列表 */
const visibleGroupList = computed(() => {
  return groupList.value.slice(0, visibleGroupCount.value);
});

/** 是否还有更多分组 */
const hasMoreGroups = computed(() => {
  return visibleGroupCount.value < groupList.value.length;
});

// ==================== 方法 ====================

/** 解析 first 参数 */
function parseFirstParam() {
  const first = route.query.first;
  if (first) {
    firstStyle.value = Number.parseInt(first as string, 10) || 0;
  } else {
    firstStyle.value = 0;
  }
}

/** 加载应用分类树 */
async function loadGroupTree() {
  groupLoading.value = true;
  try {
    const res = await fetchAppGroupTree();
    const data = res.data || [];
    groupList.value = data;
    processGroupData(data);
    visibleGroupCount.value = data.length > 0 ? 1 : 0;
  } catch {
    message.error('加载应用分类失败');
  } finally {
    groupLoading.value = false;
  }
}

/** 预处理分类数据 */
function processGroupData(groups: AppGroup[]) {
  for (const group of groups) {
    childrenApp.value[group.key!] = [];
    group.childIds = buildChildIds(group.key!, group.children || []);
    group.num = group.num || 0;
  }
}

/** 递归构建子分类ID字符串 */
function buildChildIds(key: string, children: AppGroup[]): string {
  let ids = `${key},`;
  for (const child of children) {
    childrenApp.value[key]?.push(child);
    child.type = 'classIfy';
    if (child.children) {
      ids += buildChildIds(child.key!, child.children);
    }
  }
  return ids;
}

/** 加载应用列表 */
async function loadApplicationList() {
  loading.value = true;
  try {
    const res = await fetchApplicationList({ pageNo: 1, pageSize: 999 });
    const apps = res.data || [];
    const object: Record<string, Application[]> = {};
    for (const group of groupList.value) {
      const key = group.key!;
      object[key] = [];
      const childIds = group.childIds?.split(',').filter(Boolean) || [];
      for (const app of apps) {
        const appGroups = (app.appGroup || '').split(',').filter(Boolean);
        for (const appGroup of appGroups) {
          if (childIds.includes(appGroup)) {
            object[key].push(app);
            break;
          }
        }
      }
    }
    appObject.value = object;
  } catch {
    message.error('加载应用列表失败');
  } finally {
    loading.value = false;
  }
}

/** 加载最近使用应用 */
async function loadRecentApps() {
  try {
    const res = await fetchRecentApps();
    recentAppList.value = res.data || [];
  } catch {
    console.error('加载最近使用应用失败');
  }
}

/** 加载首页轮播设置 */
async function loadBannerSettings() {
  try {
    const res = await fetchIndexSetting();
    bannerList.value = (res.data || []).filter((item: IndexSetting) => item.content === 'PC');
  } catch {
    console.error('加载首页设置失败');
  }
}

/** 处理分类切换 */
function handleTabChange(key: string) {
  activeTab.value = key;
}

/** 加载更多分组 */
function loadMoreGroups() {
  visibleGroupCount.value = Math.min(visibleGroupCount.value + 2, groupList.value.length);
}

/** 打开应用 */
function openApp(app: Application) {
  if (!app.id) return;

  switch (app.linkType) {
    case 'url':
      if (app.linkUrl) {
        if (!safeOpenUrl(app.linkUrl, '_blank')) {
          message.error('应用地址不合法，已拦截');
        }
      }
      break;
    case 'bussProcess':
      if (app.busFlowId) {
        router.push(`/workflow/freeflow/apply?procId=${app.busFlowId}`);
      }
      break;
    case 'table':
      if (app.tableFormId) {
        router.push(`/workflow/form?formId=${app.tableFormId}`);
      }
      break;
    default:
      router.push(`/workflow/freeflow/app-detail?id=${app.id}`);
  }
}

/** 获取应用图标URL */
function getAppIconUrl(iconPath?: string): string {
  if (!iconPath) return '';
  return getImageUrl(iconPath);
}

/** 刷新数据 */
async function refresh() {
  await Promise.all([loadGroupTree(), loadRecentApps(), loadBannerSettings()]);
  if (groupList.value.length > 0) {
    await loadApplicationList();
  }
}

/** 处理窗口尺寸变化 */
function handleResize() {
  windowWidth.value = window.innerWidth;
}

/** 执行应用操作 */
function handleAppAction(action: string, app: Application) {
  switch (action) {
    case 'start':
      openApp(app);
      break;
    case 'history':
      router.push(`/workflow/freeflow/app-history?appId=${app.id}`);
      break;
    case 'consult':
      router.push(`/workflow/freeflow/consult?appId=${app.id}`);
      break;
    case 'evaluate':
      router.push(`/workflow/freeflow/evaluate?appId=${app.id}`);
      break;
  }
}

/** 悬停应用 */
function hoverApp(app: Application) {
  hoveredAppId.value = app.id || null;
}

/** 离开应用 */
function leaveApp() {
  hoveredAppId.value = null;
}

// ==================== 生命周期 ====================
onMounted(() => {
  parseFirstParam();
  refresh();
  window.addEventListener('resize', handleResize);
});

onUnmounted(() => {
  window.removeEventListener('resize', handleResize);
});

watch(
  () => route.query.first,
  () => {
    parseFirstParam();
  }
);
</script>

<template>
  <div class="freeflow-app-page">
    <NCard :bordered="false" title="应用中心" class="mb-4">
      <template #header-extra>
        <NText depth="3">样式: {{ firstStyle }}</NText>
      </template>
      <NText>加载状态: {{ loading ? '是' : '否' }}, 分组加载: {{ groupLoading ? '是' : '否' }}</NText>
      <br />
      <NText>分组数量: {{ groupList.length }}, 最近应用: {{ recentAppList.length }}</NText>
    </NCard>

    <NSpin :show="loading || groupLoading">
      <NCard :bordered="false" title="最近使用">
        <template v-if="recentAppList.length === 0">
          <NEmpty description="暂无最近使用的应用">
            <template #extra>
              <NButton @click="refresh">刷新</NButton>
            </template>
          </NEmpty>
        </template>
        <NGrid v-else :cols="appColumns" :x-gap="16" :y-gap="16">
          <NGi v-for="app in recentAppList" :key="app.id">
            <div
              class="app-card"
              role="button"
              tabindex="0"
              @click="openApp(app)"
              @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
              @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
            >
              <NBadge :value="app.num || 0" :max="99" :show="!!app.num">
                <NAvatar :src="getAppIconUrl(app.webIcon)" :size="54" round />
              </NBadge>
              <div class="app-info">
                <div class="app-name">{{ app.appName }}</div>
                <div class="app-desc">{{ app.appNoun || '-' }}</div>
              </div>
            </div>
          </NGi>
        </NGrid>
      </NCard>

      <NCard v-if="groupList.length > 0" :bordered="false" title="应用分类" class="mt-4">
        <NTabs type="line" :value="activeTab" @update:value="handleTabChange">
          <NTabPane
            v-for="group in groupList"
            :key="group.key"
            :name="group.key"
            :tab="`${group.title} (${appObject[group.key!]?.length || 0})`"
          />
        </NTabs>

        <template v-for="group in groupList" :key="group.key">
          <template v-if="activeTab === group.key">
            <NEmpty
              v-if="!appObject[group.key!] || appObject[group.key!].length === 0"
              description="该分类下暂无应用"
            />
            <NGrid v-else :cols="appColumns" :x-gap="16" :y-gap="16" class="mt-4">
              <NGi v-for="app in appObject[group.key!]" :key="app.id">
                <div
                  class="app-card"
                  role="button"
                  tabindex="0"
                  @click="openApp(app)"
                  @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
                  @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
                >
                  <NBadge :value="app.num || 0" :max="99" :show="!!app.num">
                    <NAvatar :src="getAppIconUrl(app.webIcon)" :size="54" round />
                  </NBadge>
                  <div class="app-info">
                    <div class="app-name">{{ app.appName }}</div>
                    <div class="app-desc">{{ app.appNoun || '-' }}</div>
                  </div>
                </div>
              </NGi>
            </NGrid>
          </template>
        </template>
      </NCard>
    </NSpin>
  </div>
</template>

<style scoped>
.freeflow-app-page {
  padding: 16px;
  min-height: 100%;
}

.app-card {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 20px 16px;
  background: rgb(var(--container-bg-color));
  border-radius: 12px;
  cursor: pointer;
  transition:
    transform 0.3s ease,
    opacity 0.3s ease,
    background-color 0.3s ease,
    border-color 0.3s ease,
    color 0.3s ease,
    box-shadow 0.3s ease;
}

.app-card:hover {
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.1);
  transform: translateY(-2px);
}

.app-info {
  margin-top: 12px;
  text-align: center;
  width: 100%;
}

.app-name {
  font-size: 14px;
  font-weight: 500;
  color: var(--text-1);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.app-desc {
  font-size: 12px;
  color: var(--text-3);
  margin-top: 4px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.mt-4 {
  margin-top: 16px;
}

.mb-4 {
  margin-bottom: 16px;
}

/* first=5 悬停菜单样式 */
.style-5-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(120px, 1fr));
  gap: 16px;
  padding: 16px 0;
}

.style-5-card {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 20px 12px;
  background: rgb(var(--container-bg-color));
  border-radius: 12px;
  cursor: pointer;
  transition:
    transform 0.3s ease,
    opacity 0.3s ease,
    background-color 0.3s ease,
    border-color 0.3s ease,
    color 0.3s ease,
    box-shadow 0.3s ease;
}

.style-5-card:hover {
  box-shadow: 0 4px 16px rgba(0, 120, 250, 0.15);
  transform: translateY(-4px);
}

.style-5-icon {
  position: relative;
  z-index: 1;
}

.style-5-name {
  margin-top: 12px;
  font-size: 14px;
  font-weight: 500;
  color: var(--text-1);
  text-align: center;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.style-5-desc {
  margin-top: 4px;
  font-size: 12px;
  color: var(--text-3);
  text-align: center;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.style-5-popover {
  position: absolute;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  background: rgb(var(--container-bg-color));
  border-radius: 8px;
  box-shadow: 0 4px 20px rgba(0, 0, 0, 0.15);
  z-index: 10;
  overflow: hidden;
  min-width: 100px;
}

.popover-item {
  padding: 10px 16px;
  font-size: 13px;
  color: var(--text-1);
  text-align: center;
  cursor: pointer;
  transition: background 0.2s;
}

.popover-item:hover {
  background: var(--hover-bg-color);
  color: #18a058;
}

.popover-item:not(:last-child) {
  border-bottom: 1px solid var(--line-color);
}

/* first=6 横向滚动样式 */
.style-6-category-bar {
  margin-bottom: 16px;
  border-bottom: 1px solid var(--line-color);
}

.style-6-category-list {
  display: flex;
  gap: 8px;
  padding: 8px 0;
}

.style-6-category-item {
  flex-shrink: 0;
  padding: 8px 20px;
  font-size: 14px;
  color: var(--text-2);
  border-radius: 20px;
  cursor: pointer;
  transition:
    transform 0.3s ease,
    opacity 0.3s ease,
    background-color 0.3s ease,
    border-color 0.3s ease,
    color 0.3s ease,
    box-shadow 0.3s ease;
}

.style-6-category-item:hover {
  color: #18a058;
  background: var(--hover-bg-color);
}

.style-6-category-item.active {
  color: #fff;
  background: #18a058;
}

/* first=7 左侧分类样式 */
.style-7-layout {
  display: flex;
  gap: 16px;
  min-height: 500px;
}

.style-7-sidebar {
  flex-shrink: 0;
  width: 220px;
}

.style-7-sidebar-card {
  position: sticky;
  top: 16px;
  height: fit-content;
}

.style-7-sidebar-item {
  display: flex;
  align-items: center;
  padding: 12px 16px;
  font-size: 14px;
  color: var(--text-2);
  border-radius: 8px;
  cursor: pointer;
  transition:
    transform 0.2s,
    opacity 0.2s,
    background-color 0.2s,
    border-color 0.2s,
    color 0.2s,
    box-shadow 0.2s;
  margin-bottom: 4px;
}

.style-7-sidebar-item:hover {
  background: var(--hover-bg-color);
  color: var(--text-1);
}

.style-7-sidebar-item.active {
  background: #e6f7ed;
  color: #18a058;
}

.sidebar-icon {
  margin-right: 10px;
  font-size: 16px;
}

.sidebar-text {
  flex: 1;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.sidebar-badge {
  flex-shrink: 0;
  min-width: 20px;
  height: 20px;
  padding: 0 6px;
  font-size: 12px;
  line-height: 20px;
  color: #fff;
  text-align: center;
  background: #ed6f6f;
  border-radius: 10px;
}

.style-7-main {
  flex: 1;
  min-width: 0;
}
</style>
