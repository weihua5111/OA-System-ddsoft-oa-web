<script setup lang="ts">
import { ref, reactive, computed, onMounted, h } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import {
  NCard,
  NTabs,
  NTabPane,
  NGrid,
  NGi,
  NButton,
  NAvatar,
  NBadge,
  NImage,
  NImageGroup,
  NEmpty,
  NSpin,
  useMessage
} from 'naive-ui';

defineOptions({
  name: 'SpecialDetail'
});

const route = useRoute();
const router = useRouter();
const message = useMessage();

const loading = ref(false);

// 专题数据
const specialData = ref<any>({
  id: '',
  name: '',
  title: '',
  content: '',
  coverImage: '',
  backgroundType: '0',
  image: '',
  gradient: '',
  serviceId: '',
  tJdesp: '',
  classificationName: '[]',
  applicationId: '[]',
  columnId: '',
  type: '',
  columnName: '',
  typeName: ''
});

// 主题应用
const themeApp = ref<any>({
  appName: '',
  appNoun: '',
  webIcon: '',
  num: 0,
  computerIcon: ''
});

// 截图列表
const screenshotList = ref<string[]>([]);

// 专题分类列表
const classList = ref<any[]>([]);

// 推荐专题列表
const recommendList = ref<any[]>([]);

// 背景样式
const backgroundStyle = computed(() => {
  if (specialData.value.backgroundType === '0') {
    try {
      const gradient = JSON.parse(specialData.value.gradient || '{}');
      return gradient.style || '';
    } catch {
      return '';
    }
  } else {
    return `url('${specialData.value.image}')`;
  }
});

// 路由URL
const routerUrl = computed(() => {
  return `${window.location.host}/appSpecialDetail?id=${specialData.value.id}`;
});

// 计算分页（每页5个专题）
const recommendPages = computed(() => {
  const pages: any[][] = [];
  recommendList.value.forEach((item, index) => {
    const page = Math.floor(index / 5);
    if (!pages[page]) {
      pages[page] = [];
    }
    pages[page].push(item);
  });
  return pages;
});

// 加载专题详情
async function fetchSpecialDetail() {
  const id = route.query.id;
  if (!id) {
    message.warning('缺少专题ID参数');
    return;
  }

  loading.value = true;
  try {
    const res = await fetch(`/api/appSpecial/allList?id=${id}`);
    const data = await res.json();

    if (data.code === 0 && data.data && data.data.length > 0) {
      specialData.value = data.data[0];

      // 解析服务ID
      try {
        const serviceIdObj = JSON.parse(specialData.value.serviceId || '{}');
        if (serviceIdObj.id) {
          await fetchAppDetails(serviceIdObj.id);
        }
      } catch (e) {
        console.error('解析服务ID失败:', e);
      }

      // 解析分类
      try {
        const classListData = JSON.parse(specialData.value.classificationName || '[]');
        classList.value = classListData;
        // 加载每个分类的应用
        for (let i = 0; i < classListData.length; i++) {
          if (classListData[i].idList) {
            await fetchAppsByIds(classListData[i].idList, i);
          }
        }
      } catch (e) {
        console.error('解析分类失败:', e);
      }

      // 加载推荐专题
      await fetchRecommendSpecials();
    } else {
      message.error(data.message || '加载专题详情失败');
    }
  } catch (error) {
    console.error('加载专题详情失败:', error);
    message.error('加载专题详情失败');
  } finally {
    loading.value = false;
  }
}

// 加载应用详情
async function fetchAppDetails(appId: string) {
  try {
    const res = await fetch(`/api/bazaar/appFindOne?id=${appId}`);
    const data = await res.json();

    if (data.code === 0) {
      themeApp.value = data.data;

      // 解析截图
      if (themeApp.value.computerIcon) {
        screenshotList.value = themeApp.value.computerIcon.split(',').filter(Boolean);
      }

      // 获取待办数量
      if (themeApp.value.busFlowId) {
        await fetchAppCount([{
          procId: themeApp.value.busFlowId,
          stepId: themeApp.value.busFlowStepId
        }]);
      }
    }
  } catch (error) {
    console.error('加载应用详情失败:', error);
  }
}

// 根据ID列表获取应用
async function fetchAppsByIds(ids: string[], index: number) {
  if (!ids || ids.length === 0) return;

  try {
    const res = await fetch(`/api/bazaar/appFindByIds?ids=${ids.join(',')}`);
    const data = await res.json();

    if (data.code === 0) {
      classList.value[index].appList = data.data || [];
      // 计算总数
      classList.value[index].num = classList.value[index].appList.reduce(
        (total: number, item: any) => total + (item.num || 0),
        0
      );
    }
  } catch (error) {
    console.error('加载应用列表失败:', error);
  }
}

// 获取应用待办数量
async function fetchAppCount(appList: { procId: string; stepId?: string }[]) {
  try {
    const res = await fetch('/api/application/getCountApp', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(appList)
    });
    const data = await res.json();

    if (data.code === 0 && data.data && data.data.length > 0) {
      themeApp.value.num = data.data[0].value || 0;
    }
  } catch (error) {
    console.error('获取待办数量失败:', error);
  }
}

// 加载推荐专题
async function fetchRecommendSpecials() {
  try {
    const res = await fetch('/api/appSpecial/allList');
    const data = await res.json();

    if (data.code === 0) {
      const selectedIds = JSON.parse(specialData.value.applicationId || '[]');

      recommendList.value = data.data.filter((item: any) =>
        selectedIds.includes(item.id)
      );
    }
  } catch (error) {
    console.error('加载推荐专题失败:', error);
  }
}

// 打开应用
function openApp(item: any) {
  // 根据应用配置打开应用
  const { href } = router.resolve({
    path: '/flow/business/start',
    query: {
      appId: item.id,
      busFlowId: item.busFlowId,
      busFlowStepId: item.busFlowStepId
    }
  });
  window.open(href, '_blank');
}

// 打开单个应用详情
function openAppDetail(appId: string) {
  fetch(`/api/bazaar/appFindOne?id=${appId}`)
    .then(res => res.json())
    .then(data => {
      if (data.code === 0) {
        openApp(data.data);
      }
    });
}

// 跳转专题详情
function goToSpecialDetail(special: any) {
  router.push({ name: 'appSpecialDetail', query: { id: special.id } });
}

// 复制路由URL
function copyRouterUrl() {
  navigator.clipboard.writeText(routerUrl.value);
  message.success('链接已复制到剪贴板');
}

// 格式化日期
function formatDate(dateStr: string): string {
  if (!dateStr) return '';
  return dateStr.substring(0, 10);
}

// 点击推荐专题
function handleRecommendClick(item: any) {
  const url = router.resolve({
    name: 'appSpecialDetail',
    query: { id: item.id }
  });
  window.open(url.href, '_blank');
}

onMounted(() => {
  fetchSpecialDetail();
});
</script>

<template>
  <div class="special-detail">
    <NSpin :show="loading">
      <!-- 顶部Banner -->
      <NCard
        :bordered="false"
        class="special-banner mb-16px"
        :style="{ background: backgroundStyle, backgroundSize: 'cover' }"
        :content-style="{ padding: '32px', borderRadius: '8px' }"
      >
        <div class="banner-content">
          <h1 class="banner-title">{{ specialData.title }}</h1>
          <div class="banner-desc" v-html="specialData.content"></div>
        </div>
      </NCard>

      <!-- 主题应用 -->
      <NCard
        v-if="themeApp.appName"
        :bordered="false"
        class="theme-app-card mb-16px"
        :content-style="{ padding: '20px 60px' }"
      >
        <NTabs default-value="theme">
          <NTabPane name="theme" tab="主题应用">
            <NGrid :cols="2" :x-gap="50">
              <NGi>
                <div class="theme-main">
                  <div class="theme-left">
                    <NBadge :value="themeApp.num" :max="99">
                      <NAvatar
                        :size="100"
                        :src="themeApp.webIcon"
                        shape="square"
                        fallback-src="https://placeholder.com/100"
                      />
                    </NBadge>
                    <NButton type="primary" class="open-btn" @click="openApp(themeApp)">
                      打开
                    </NButton>
                  </div>
                  <div class="theme-info">
                    <h3 class="app-name">{{ themeApp.appName }}</h3>
                    <p class="app-desc">{{ themeApp.appNoun }}</p>
                    <p class="app-meta">
                      <span>类型：</span>
                      <span class="value">{{ specialData.typeName }}</span>
                    </p>
                    <p class="app-meta">
                      <span>栏目：</span>
                      <span class="value">{{ specialData.columnName }}</span>
                    </p>
                    <p class="app-reason">
                      <span>推荐理由：</span>
                      <span>{{ specialData.tJdesp }}</span>
                    </p>
                  </div>
                </div>
              </NGi>
              <NGi>
                <NImageGroup v-if="screenshotList.length > 0">
                  <NSpace>
                    <NImage
                      v-for="(img, index) in screenshotList"
                      :key="index"
                      :src="img"
                      width="120"
                      height="90"
                      object-fit="cover"
                      style="border-radius: 8px"
                      preview-disabled
                    />
                  </NSpace>
                </NImageGroup>
                <NEmpty v-else description="暂无截图" />
              </NGi>
            </NGrid>
          </NTabPane>
        </NTabs>
      </NCard>

      <!-- 专题分类应用 -->
      <template v-for="(item, index) in classList" :key="index">
        <NCard :bordered="false" class="class-card mb-16px">
          <template #header>
            <div class="class-header">
              <span class="class-name">{{ item.className }}</span>
            </div>
          </template>
          <div class="class-apps">
            <div
              v-for="app in item.appList"
              :key="app.id"
              class="app-card"
              @click="openAppDetail(app.id)"
             role="button" tabindex="0" @keydown.enter.prevent="$event.currentTarget?.click()" @keydown.space.prevent="$event.currentTarget?.click()">
              <NBadge :value="app.num" :max="99">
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
          </div>
        </NCard>
      </template>

      <!-- 推荐专题 -->
      <NCard
        v-if="recommendList.length > 0"
        :bordered="false"
        class="recommend-card"
        :content-style="{ padding: '20px 35px' }"
      >
        <NTabs default-value="recommend">
          <NTabPane name="recommend" tab="推荐专题">
            <template v-if="recommendList.length < 5">
              <NGrid :cols="5" :x-gap="28" :y-gap="16">
                <NGi
                  v-for="item in recommendList"
                  :key="item.id"
                  class="recommend-item"
                  @click="handleRecommendClick(item)"
                >
                  <img :src="item.coverImage" class="recommend-cover" alt="" />
                  <div class="recommend-content">{{ item.title }}</div>
                  <div class="recommend-meta">
                    <span class="date">{{ formatDate(item.createDate) }}</span>
                    <span class="tags">
                      <NTag v-if="item.columnName" size="small" type="info">
                        {{ item.columnName }}
                      </NTag>
                      <NTag v-if="item.typeName" size="small" type="success">
                        {{ item.typeName }}
                      </NTag>
                    </span>
                  </div>
                </NGi>
              </NGrid>
            </template>
            <template v-else>
              <!-- 轮播展示 -->
              <div class="recommend-carousel">
                <div
                  v-for="(page, pageIndex) in recommendPages"
                  :key="pageIndex"
                  class="carousel-page"
                >
                  <NGrid :cols="5" :x-gap="28" :y-gap="16">
                    <NGi
                      v-for="item in page"
                      :key="item.id"
                      class="recommend-item"
                      @click="handleRecommendClick(item)"
                    >
                      <img :src="item.coverImage" class="recommend-cover" alt="" />
                      <div class="recommend-content">{{ item.title }}</div>
                      <div class="recommend-meta">
                        <span class="date">{{ formatDate(item.createDate) }}</span>
                        <span class="tags">
                          <NTag v-if="item.columnName" size="small" type="info">
                            {{ item.columnName }}
                          </NTag>
                        </span>
                      </div>
                    </NGi>
                  </NGrid>
                </div>
              </div>
            </template>
          </NTabPane>
        </NTabs>
      </NCard>
    </NSpin>
  </div>
</template>

<style scoped>
.special-detail {
  padding: 16px;
}

.special-banner {
  border-radius: 8px 8px 0 0;
  min-height: 160px;
}

.banner-content {
  color: #fff;
}

.banner-title {
  font-size: 24px;
  font-weight: 500;
  margin-bottom: 16px;
}

.banner-desc {
  font-size: 16px;
  line-height: 1.6;
  overflow: hidden;
  text-overkflow: ellipsis;
  display: -webkit-box;
  -webkit-line-clamp: 3;
  -webkit-box-orient: vertical;
}

.theme-app-card {
  border-radius: 8px;
  min-height: 230px;
}

.theme-main {
  display: flex;
  gap: 24px;
}

.theme-left {
  flex-shrink: 0;
}

.open-btn {
  margin-top: 40px;
  border-radius: 10px;
  height: 38px;
  width: 102px;
}

.theme-info {
  flex: 1;
}

.app-name {
  font-size: 24px;
  color: #333;
  margin-bottom: 18px;
  font-weight: 600;
}

.app-desc {
  font-size: 16px;
  color: #333;
  margin-bottom: 18px;
}

.app-meta {
  font-size: 14px;
  color: #7e8289;
  margin-bottom: 18px;
}

.app-meta .value {
  color: #333;
  margin-left: 8px;
}

.app-reason {
  font-size: 16px;
  color: #333;
  overflow: hidden;
  text-overflow: ellipsis;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
}

.class-card {
  border-radius: 8px;
}

.class-header {
  font-size: 16px;
  color: #515358;
  font-weight: 500;
}

.class-apps {
  display: flex;
  flex-wrap: wrap;
  gap: 16px;
}

.app-card {
  display: inline-flex;
  align-items: center;
  gap: 24px;
  padding: 15px 25px;
  background: rgb(var(--container-bg-color));
  border: 1px solid #f0f0f0;
  border-radius: 6px;
  cursor: pointer;
  transition: box-shadow 0.2s;
  min-width: 288px;
  height: 98px;
}

.app-card:hover {
  box-shadow: 0 2px 10px rgba(0, 0, 0, 0.1);
}

.app-info {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.app-info .app-name {
  font-size: 18px;
  color: #545869;
  cursor: pointer;
}

.app-info .app-noun {
  font-size: 14px;
  color: #9a9a9a;
}

.omit {
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  max-width: 155px;
}

.recommend-card {
  border-radius: 8px;
  min-height: 300px;
}

.recommend-item {
  cursor: pointer;
  padding: 14px;
  border: 1px solid #f6f6f6;
  border-radius: 8px;
  transition: transform 0.2s, opacity 0.2s, background-color 0.2s, border-color 0.2s, color 0.2s, box-shadow 0.2s;
}

.recommend-item:hover {
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
}

.recommend-cover {
  width: 100%;
  height: 140px;
  object-fit: cover;
  border-radius: 4px;
}

.recommend-content {
  margin-top: 18px;
  margin-bottom: 12px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.recommend-meta {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 14px;
  color: #96999e;
}

.recommend-meta .tags {
  display: flex;
  gap: 8px;
}

:deep(.n-card-header) {
  border-bottom: none;
  padding-bottom: 0;
}
</style>
