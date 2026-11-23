<script setup lang="ts">
/**
 * 专题系统首页
 * FlowEngine 社区学习模块
 * 功能：专题列表展示、分类筛选、轮播图、相关专题推荐
 */
import { defineOptions } from 'vue';
import { computed, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import {
  NButton,
  NCard,
  NCarousel,
  NCarouselItem,
  NEmpty,
  NGi,
  NGrid,
  NIcon,
  NImage,
  NSpin,
  NTabPane,
  NTabs,
  NTag,
  useMessage
} from 'naive-ui';
import {
  filterSpecialsByPermission,
  getEnabledClassifyList,
  getIndexBanners,
  getServiceSpecialList
} from '@/service/api/specialSystem';
import type { Special, SpecialBanner, SpecialClassify } from '@/service/api/specialSystem';

defineOptions({ name: 'SpecialSystemIndex' });

const router = useRouter();
const message = useMessage();

// ==================== 状态 ====================
const loading = ref(false);
const specialLoading = ref(false);
const activeTab = ref('all');
const specialData = ref<Special[]>([]);
const relatedSpecials = ref<Special[]>([]);

// 分类标签
const tabList = ref<{ label: string; value: string }[]>([
  { label: '推荐专题', value: 'recommend' },
  { label: '最新专题', value: 'latest' },
  { label: '热门专题', value: 'hot' }
]);

// 轮播图列表
const bannerList = ref<SpecialBanner[]>([]);

// ==================== 计算属性 ====================

// 全部专题（权限过滤后）
const allSpecials = computed(() => {
  return filterSpecialsByPermission(specialData.value);
});

// 筛选专题（按分类编码）
function filterByType(type: string) {
  if (type === 'all') {
    return allSpecials.value;
  }
  return allSpecials.value.filter(item => item.classifyCode === type);
}

// ==================== 方法 ====================

/** 加载专题数据 */
async function loadSpecialData() {
  specialLoading.value = true;
  try {
    const res = await getServiceSpecialList();
    const data = Array.isArray(res) ? res : [];
    specialData.value = data;

    // 加载相关专题（取前4个推荐专题）
    const recommended = data.filter((item: Special) => item.classifyCode === 'recommend').slice(0, 4);
    relatedSpecials.value = filterSpecialsByPermission(recommended);
  } catch (error) {
    console.error('加载专题列表失败:', error);
    message.error('加载专题列表失败');
  } finally {
    specialLoading.value = false;
  }
}

/** 加载分类 */
async function loadClassifications() {
  try {
    const res = await getEnabledClassifyList();
    if (res && Array.isArray(res) && res.length > 0) {
      tabList.value = res.map((item: SpecialClassify) => ({
        label: item.name,
        value: item.code
      }));
    }
  } catch (error) {
    console.warn('加载分类失败，使用默认分类:', error);
  }
}

/** 加载轮播图 */
async function loadBanners() {
  try {
    const res = await getIndexBanners();
    if (res && Array.isArray(res) && res.length > 0) {
      bannerList.value = res;
    } else {
      // 使用默认轮播图
      bannerList.value = [
        { id: '1', title: '专题推荐', imageUrl: '/images/banner-special-1.png' },
        { id: '2', title: '热门专题', imageUrl: '/images/banner-special-2.png' },
        { id: '3', title: '最新专题', imageUrl: '/images/banner-special-3.png' }
      ];
    }
  } catch (error) {
    console.warn('加载轮播图失败，使用默认轮播图:', error);
    bannerList.value = [
      { id: '1', title: '专题推荐', imageUrl: '/images/banner-special-1.png' },
      { id: '2', title: '热门专题', imageUrl: '/images/banner-special-2.png' },
      { id: '3', title: '最新专题', imageUrl: '/images/banner-special-3.png' }
    ];
  }
}

/** 跳转专题详情 */
function goToDetail(item: Special) {
  router.push({
    path: '/specialSystem/topicDetails',
    query: { id: item.id, type: item.type || 'service' }
  });
}

/** 跳转到专题创建 */
function goToCreate() {
  router.push('/specialSystem/create');
}

/** 获取专题类型标签 */
function getTypeTag(type?: string) {
  if (!type) return null;
  const typeMap: Record<string, { label: string; type: 'success' | 'warning' | 'error' | 'info' }> = {
    recommend: { label: '推荐', type: 'success' },
    latest: { label: '最新', type: 'info' },
    hot: { label: '热门', type: 'warning' }
  };
  return typeMap[type] || null;
}

/** 获取标签列表 */
function getLabels(item: Special): string[] {
  const labels: string[] = [];
  if (item.labelOne) labels.push(item.labelOne);
  if (item.labelTwo) labels.push(item.labelTwo);
  if (item.labelTree) labels.push(item.labelTree);
  return labels;
}

onMounted(() => {
  loadSpecialData();
  loadClassifications();
  loadBanners();
});
</script>

<template>
  <div class="special-system-container">
    <!-- 轮播图区域 -->
    <NCard :bordered="false" class="banner-card">
      <NCarousel class="banner-carousel" effect="card" :interval="5000" autoplay :show-arrow="true">
        <NCarouselItem v-for="banner in bannerList" :key="banner.id">
          <div
            class="banner-item"
            role="button"
            tabindex="0"
            @click="goToDetail({ id: banner.specialId || banner.id, type: banner.specialType || 'service' } as Special)"
            @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
            @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
          >
            <NImage
              :src="banner.imageUrl || banner.coverImage"
              :alt="banner.title"
              object-fit="cover"
              class="banner-image"
              preview-disabled
            />
            <div class="banner-overlay">
              <span class="banner-title">{{ banner.title }}</span>
            </div>
          </div>
        </NCarouselItem>
      </NCarousel>
    </NCard>

    <!-- 专题内容区域 -->
    <NCard :bordered="false" class="content-card">
      <template #header>
        <div class="card-header">
          <span class="header-title">专题中心</span>
          <NButton type="primary" size="small" @click="goToCreate">
            <template #icon>
              <Icon icon="material-symbols:add" aria-hidden="true" />
            </template>
            创建专题
          </NButton>
        </div>
      </template>

      <NSpin :show="specialLoading">
        <NTabs v-model:value="activeTab" type="line" class="special-tabs">
          <!-- 全部 -->
          <NTabPane name="all" tab="全部">
            <NGrid v-if="allSpecials.length > 0" :cols="4" :x-gap="16" :y-gap="16">
              <NGi v-for="item in allSpecials" :key="item.id">
                <div
                  class="special-card"
                  role="button"
                  tabindex="0"
                  @click="goToDetail(item)"
                  @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
                  @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
                >
                  <div class="cover-wrapper">
                    <NImage
                      v-if="item.coverImage || item.cover"
                      :src="item.coverImage || item.cover"
                      :alt="item.name"
                      object-fit="cover"
                      class="cover-image"
                      preview-disabled
                    />
                    <div v-else class="cover-placeholder">
                      <NIcon size="48" aria-hidden="true">
                        <i class="i-ant-design-picture-outlined" />
                      </NIcon>
                    </div>
                    <template v-if="getTypeTag(item.type)">
                      <NTag class="type-tag" :type="getTypeTag(item.type)!.type" size="small" round>
                        {{ getTypeTag(item.type)!.label }}
                      </NTag>
                    </template>
                  </div>
                  <div class="special-info">
                    <div class="special-name" :title="item.name">{{ item.name }}</div>
                    <div v-if="getLabels(item).length > 0" class="special-labels">
                      <NTag
                        v-for="(label, idx) in getLabels(item).slice(0, 2)"
                        :key="idx"
                        size="tiny"
                        :type="['primary', 'info', 'success'][idx % 3]"
                      >
                        {{ label }}
                      </NTag>
                    </div>
                    <div class="special-meta">
                      <span class="study-count">
                        <NIcon size="14" aria-hidden="true">
                          <i class="i-ant-design-team-outlined" />
                        </NIcon>
                        {{ item.studyCount || 0 }} 人学习
                      </span>
                    </div>
                  </div>
                </div>
              </NGi>
            </NGrid>
            <NEmpty v-else description="暂无专题" />
          </NTabPane>

          <!-- 分类Tab -->
          <NTabPane v-for="tab in tabList" :key="tab.value" :name="tab.value" :tab="tab.label">
            <NGrid v-if="filterByType(tab.value).length > 0" :cols="4" :x-gap="16" :y-gap="16">
              <NGi v-for="item in filterByType(tab.value)" :key="item.id">
                <div
                  class="special-card"
                  role="button"
                  tabindex="0"
                  @click="goToDetail(item)"
                  @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
                  @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
                >
                  <div class="cover-wrapper">
                    <NImage
                      v-if="item.coverImage || item.cover"
                      :src="item.coverImage || item.cover"
                      :alt="item.name"
                      object-fit="cover"
                      class="cover-image"
                      preview-disabled
                    />
                    <div v-else class="cover-placeholder">
                      <NIcon size="48" aria-hidden="true">
                        <i class="i-ant-design-picture-outlined" />
                      </NIcon>
                    </div>
                    <template v-if="getTypeTag(item.classifyCode)">
                      <NTag class="type-tag" :type="getTypeTag(item.classifyCode)!.type" size="small" round>
                        {{ getTypeTag(item.classifyCode)!.label }}
                      </NTag>
                    </template>
                  </div>
                  <div class="special-info">
                    <div class="special-name" :title="item.name">{{ item.name }}</div>
                    <div v-if="getLabels(item).length > 0" class="special-labels">
                      <NTag
                        v-for="(label, idx) in getLabels(item).slice(0, 2)"
                        :key="idx"
                        size="tiny"
                        :type="['primary', 'info', 'success'][idx % 3]"
                      >
                        {{ label }}
                      </NTag>
                    </div>
                    <div class="special-meta">
                      <span class="study-count">
                        <NIcon size="14" aria-hidden="true">
                          <i class="i-ant-design-team-outlined" />
                        </NIcon>
                        {{ item.studyCount || 0 }} 人学习
                      </span>
                    </div>
                  </div>
                </div>
              </NGi>
            </NGrid>
            <NEmpty v-else description="暂无该类专题" />
          </NTabPane>
        </NTabs>
      </NSpin>
    </NCard>
  </div>
</template>

<style scoped>
.special-system-container {
  padding: 16px;
  min-height: calc(100vh - 120px);
}

.banner-card {
  margin-bottom: 16px;
  border-radius: 8px;
  overflow: hidden;
}

.banner-carousel {
  width: 100%;
  height: 280px;
}

.banner-item {
  display: flex;
  justify-content: center;
  align-items: center;
  height: 100%;
  padding: 0 20px;
  cursor: pointer;
}

.banner-image {
  width: 100%;
  height: 100%;
  border-radius: 8px;
}

.banner-overlay {
  position: absolute;
  bottom: 0;
  left: 0;
  right: 0;
  padding: 16px;
  background: linear-gradient(transparent, rgba(0, 0, 0, 0.6));
  border-radius: 0 0 8px 8px;
}

.banner-title {
  color: #fff;
  font-size: 16px;
  font-weight: 500;
}

.content-card {
  border-radius: 8px;
}

.card-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.header-title {
  font-size: 16px;
  font-weight: 600;
}

.special-tabs {
  margin-top: 16px;
}

.special-card {
  background: rgb(var(--container-bg-color));
  border-radius: 8px;
  overflow: hidden;
  cursor: pointer;
  transition:
    transform 0.3s,
    box-shadow 0.3s;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.04);
  height: 100%;
}

.special-card:hover {
  transform: translateY(-4px);
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.12);
}

.cover-wrapper {
  width: 100%;
  height: 140px;
  overflow: hidden;
  background: var(--fill-3);
  position: relative;
}

.cover-image {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.cover-placeholder {
  width: 100%;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #c0c0c0;
  background: var(--hover-bg-color);
}

.type-tag {
  position: absolute;
  top: 8px;
  right: 8px;
}

.special-info {
  padding: 12px;
}

.special-name {
  font-size: 14px;
  font-weight: 500;
  color: var(--text-1);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  margin-bottom: 6px;
}

.special-labels {
  display: flex;
  gap: 4px;
  flex-wrap: wrap;
  margin-bottom: 6px;
}

.special-meta {
  display: flex;
  align-items: center;
  gap: 12px;
}

.study-count {
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 12px;
  color: var(--text-3);
}
</style>
