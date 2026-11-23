<script setup lang="ts">
/**
 * 专业应用页面
 * @description 展示专业应用的详情，支持多种样式展示
 */
import { defineOptions } from 'vue';
import { computed, onMounted, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { NAvatar, NBadge, NCard, NCarousel, NEmpty, NGi, NGrid, NSpin, useMessage } from 'naive-ui';
import {
  type Application,
  type ApplicationGroup,
  type ProfessionalApp,
  fetchProfessionalAppDetail
} from '@/service/api/freeflow';
// 20261004-chenweihua：linkUrl 由后台配置，直开会执行 javascript:/data: 载荷，改走协议白名单
import { safeOpenUrl } from '@/utils/safeUrl';
import { $t } from '@/locales';

defineOptions({ name: 'FreeFlowProfessionalApp' });

const route = useRoute();
const router = useRouter();
const message = useMessage();

// ==================== 类型定义 ====================
/** 专业应用详情响应 */
interface ProfessionalAppResponse {
  ProfessionalApplications: ProfessionalApp;
  FormApplicationGroup: ApplicationGroup[];
  imgList: string;
}

// ==================== 状态 ====================
const loading = ref(false);

/** 专业应用基本信息 */
const appInfo = ref<ProfessionalApp>({});

/** 轮播图片列表 */
const imageList = ref<string[]>([]);

/** 应用分组列表 */
const groupList = ref<ApplicationGroup[]>([]);

/** 当前选中的分组 */
const selectedGroup = ref<string>('');

// ==================== 计算属性 ====================

/** 当前选中的应用列表 */
const currentAppList = computed(() => {
  if (!selectedGroup.value) return [];
  const group = groupList.value.find(g => g.id === selectedGroup.value);
  return group?.formApplicationList || [];
});

/** 样式1的应用列表（平铺展示） */
const style1Apps = computed(() => {
  if (appInfo.value.style !== 1) return [];
  return extractAppsFromGroupList();
});

/** 样式2的应用列表 */
const style2Apps = computed(() => {
  if (appInfo.value.style !== 2) return [];
  return extractAppsFromGroupList();
});

/** 样式3的应用列表 */
const style3Apps = computed(() => {
  if (appInfo.value.style !== 3) return [];
  return extractAppsFromGroupsAndChildren();
});

// ==================== 方法 ====================

/**
 * 从分组中提取应用列表
 */
function extractAppsFromGroupList(): Application[] {
  const apps: Application[] = [];
  for (const group of groupList.value) {
    if (group.formApplicationList) {
      apps.push(...group.formApplicationList);
    }
  }
  return apps;
}

/**
 * 从分组及子分组中提取应用
 */
function extractAppsFromGroupsAndChildren(): Application[] {
  const apps: Application[] = [];
  const visited = new Set<string>();

  function traverse(group: ApplicationGroup) {
    if (group.formApplicationList) {
      for (const app of group.formApplicationList) {
        if (!visited.has(app.id!)) {
          visited.add(app.id!);
          apps.push(app);
        }
      }
    }
  }

  for (const group of groupList.value) {
    traverse(group);
  }

  return apps;
}

/**
 * 加载专业应用详情
 */
async function loadData() {
  const id = route.query.id as string;
  if (!id) {
    message.warning('缺少应用ID参数');
    router.back();
    return;
  }

  loading.value = true;
  try {
    const res = await fetchProfessionalAppDetail(id);
    const data = res.data as ProfessionalAppResponse;

    appInfo.value = data.ProfessionalApplications || {};
    groupList.value = data.FormApplicationGroup || [];

    // 处理轮播图片
    const imgListStr = data.ProfessionalApplications?.imgList;
    if (imgListStr) {
      imageList.value = imgListStr.split(',').filter(Boolean);
    }

    // 设置默认选中的分组
    if (groupList.value.length > 0) {
      selectedGroup.value = groupList.value[0].id!;
    }
  } catch {
    message.error('加载专业应用详情失败');
  } finally {
    loading.value = false;
  }
}

/**
 * 打开应用
 */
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
    default:
      router.push(`/workflow/freeflow/app-detail?id=${app.id}`);
  }
}

/**
 * 获取应用图标URL
 */
function getAppIconUrl(iconPath?: string): string {
  if (!iconPath) return '/placeholder.png';
  if (iconPath.startsWith('http')) return iconPath;
  return `/api${iconPath}`;
}

/**
 * 选中分组
 */
function selectGroup(groupId: string) {
  selectedGroup.value = groupId;
}

// ==================== 生命周期 ====================
onMounted(() => {
  loadData();
});
</script>

<template>
  <div class="freeflow-professional-app h-full overflow-auto p-4">
    <NSpin :show="loading">
      <!-- 轮播图区域 -->
      <div v-if="imageList.length > 0" class="relative mb-4">
        <NCarousel autoplay>
          <div v-for="(img, index) in imageList" :key="index" class="carousel-item">
            <img :src="getAppIconUrl(img)" alt="" class="carousel-image" />
          </div>
        </NCarousel>

        <!-- 标题覆盖层 -->
        <div
          v-if="appInfo.title"
          class="absolute left-8 top-8 text-white"
          :style="{
            fontSize: `${appInfo.fontSize || 24}px`,
            color: appInfo.color || '#fff'
          }"
        >
          <div class="font-bold">{{ appInfo.title }}</div>
          <div v-if="appInfo.blurb" class="mt-2 text-sm opacity-80" :style="{ color: appInfo.blurbColor || '#fff' }">
            {{ appInfo.blurb }}
          </div>
        </div>
      </div>

      <NCard :bordered="false">
        <!-- 样式1：宫格卡片样式 -->
        <template v-if="appInfo.style === 1">
          <NGrid :cols="4" :x-gap="16" :y-gap="16">
            <NGi v-for="app in style1Apps" :key="app.id">
              <div
                class="style1-card"
                role="button"
                tabindex="0"
                @click="openApp(app)"
                @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
                @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
              >
                <NBadge :value="app.num || 0" :max="99" :show="!!app.num">
                  <NAvatar :src="getAppIconUrl(app.webIcon)" :size="50" round fallback-src="/placeholder.png" />
                </NBadge>
                <div class="style1-info">
                  <div class="style1-name">{{ app.appName }}</div>
                  <div class="style1-desc">{{ app.appNoun || '-' }}</div>
                </div>
              </div>
            </NGi>
          </NGrid>
        </template>

        <!-- 样式2：列表样式 -->
        <template v-else-if="appInfo.style === 2">
          <div class="style2-list">
            <div
              v-for="app in style2Apps"
              :key="app.id"
              class="style2-item"
              role="button"
              tabindex="0"
              @click="openApp(app)"
              @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
              @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
            >
              <img v-if="app.webIcon" :src="getAppIconUrl(app.webIcon)" class="style2-icon" alt="" />
              <span class="style2-name">{{ app.appName }}</span>
              <span v-if="app.num" class="style2-badge">({{ app.num }})</span>
            </div>
          </div>
        </template>

        <!-- 样式3：紧凑网格样式 -->
        <template v-else-if="appInfo.style === 3">
          <NGrid :cols="6" :x-gap="12" :y-gap="12">
            <NGi v-for="app in style3Apps" :key="app.id">
              <div
                class="style3-card"
                role="button"
                tabindex="0"
                @click="openApp(app)"
                @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
                @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
              >
                <NBadge :value="app.num || 0" :max="99" :show="!!app.num">
                  <NAvatar :src="getAppIconUrl(app.webIcon)" :size="50" round fallback-src="/placeholder.png" />
                </NBadge>
                <div class="style3-name">{{ app.appName }}</div>
              </div>
            </NGi>
          </NGrid>
        </template>

        <!-- 默认/未分类样式 -->
        <template v-else>
          <div v-for="group in groupList" :key="group.id" class="mb-6">
            <div class="group-header">
              <span class="group-title">{{ group.groupName }}</span>
              <span v-if="group.briefIntroduction" class="group-desc">
                {{ group.briefIntroduction }}
              </span>
            </div>

            <NGrid :cols="4" :x-gap="16" :y-gap="16" class="mt-4">
              <NGi v-for="app in group.formApplicationList" :key="app.id">
                <div
                  class="style1-card"
                  role="button"
                  tabindex="0"
                  @click="openApp(app)"
                  @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
                  @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
                >
                  <NBadge :value="app.num || 0" :max="99" :show="!!app.num">
                    <NAvatar :src="getAppIconUrl(app.webIcon)" :size="50" round fallback-src="/placeholder.png" />
                  </NBadge>
                  <div class="style1-info">
                    <div class="style1-name">{{ app.appName }}</div>
                    <div class="style1-desc">{{ app.appNoun || '-' }}</div>
                  </div>
                </div>
              </NGi>
            </NGrid>
          </div>
        </template>

        <NEmpty
          v-if="style1Apps.length === 0 && style2Apps.length === 0 && style3Apps.length === 0 && groupList.length === 0"
          description="暂无应用数据"
        />
      </NCard>
    </NSpin>
  </div>
</template>

<style scoped>
.carousel-item {
  height: 150px;
  border-radius: 12px;
  overflow: hidden;
}

.carousel-image {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.style1-card {
  display: flex;
  align-items: center;
  padding: 16px;
  background: rgb(var(--container-bg-color));
  border-radius: 12px;
  box-shadow: 0 2px 9px rgba(0, 122, 255, 0.1);
  cursor: pointer;
  transition:
    transform 0.3s ease,
    opacity 0.3s ease,
    background-color 0.3s ease,
    border-color 0.3s ease,
    color 0.3s ease,
    box-shadow 0.3s ease;
}

.style1-card:hover {
  box-shadow: 0 4px 12px rgba(0, 122, 255, 0.2);
  transform: translateY(-2px);
}

.style1-info {
  margin-left: 16px;
  flex: 1;
  overflow: hidden;
}

.style1-name {
  font-weight: 500;
  color: #34365f;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.style1-desc {
  font-size: 12px;
  color: var(--text-3);
  margin-top: 4px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.style2-list {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
}

.style2-item {
  display: inline-flex;
  align-items: center;
  padding: 8px 16px;
  background: #f7f7f7;
  border-radius: 4px;
  cursor: pointer;
  transition:
    transform 0.2s ease,
    opacity 0.2s ease,
    background-color 0.2s ease,
    border-color 0.2s ease,
    color 0.2s ease,
    box-shadow 0.2s ease;
}

.style2-item:hover {
  background: rgb(var(--primary-color) / 0.06);
}

.style2-icon {
  width: 18px;
  height: 18px;
  margin-right: 8px;
}

.style2-name {
  font-size: 14px;
  color: #101010;
}

.style2-badge {
  color: #f5222d;
  margin-left: 4px;
}

.style3-card {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 16px 8px;
  background: rgb(var(--container-bg-color));
  border-radius: 8px;
  cursor: pointer;
  transition:
    transform 0.3s ease,
    opacity 0.3s ease,
    background-color 0.3s ease,
    border-color 0.3s ease,
    color 0.3s ease,
    box-shadow 0.3s ease;
}

.style3-card:hover {
  background: var(--hover-bg-color);
}

.style3-name {
  margin-top: 8px;
  font-size: 14px;
  color: var(--text-1);
  text-align: center;
  width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.group-header {
  padding-bottom: 12px;
  border-bottom: 1px solid var(--line-color);
}

.group-title {
  font-size: 18px;
  font-weight: 700;
  color: var(--text-1);
}

.group-desc {
  margin-left: 12px;
  font-size: 14px;
  color: var(--text-3);
}
</style>
