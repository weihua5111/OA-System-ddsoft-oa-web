<script setup lang="ts">
/**
 * 信息平台 - 门户首页
 * 功能：顶部搜索/发布入口 + 轮播(InfoBanner) + 左侧栏目树(InfoColumnTree)
 *       + 中央文章流(InfoArticleCard, PullRefresh 下拉刷新 + 触底加载) + 右侧热门(InfoHotSidebar)
 * 数据：fetchInfoHomeIndex 一次拉齐轮播/热门/栏目/未读数，fetchInfoPortalArticles 拉文章列表
 */
import { reactive, ref } from 'vue';
import { useRouter } from 'vue-router';
import { NIcon, useMessage } from 'naive-ui';
import { fetchInfoHomeIndex, fetchInfoPortalArticles } from '@/service/api/info/home';
import type { InfoArticle, InfoColumn } from '@/service/api/info/types';
import { settleRequest } from '@/utils/info';
import PullRefresh from '@/components/common/PullRefresh.vue';
import InfoBanner from '@/components/Info/InfoBanner.vue';
import InfoColumnTree from '@/components/Info/InfoColumnTree.vue';
import InfoArticleCard from '@/components/Info/InfoArticleCard.vue';
import InfoHotSidebar from '@/components/Info/InfoHotSidebar.vue';
import InfoNoticeBar from '@/components/Info/InfoNoticeBar.vue';

defineOptions({ name: 'InfoSystemIndex' });

const router = useRouter();
const message = useMessage();

/** 首屏聚合数据（轮播/热门/栏目树/未读公告数） */
const bannerList = ref<InfoArticle[]>([]);
const hotList = ref<InfoArticle[]>([]);
const columnList = ref<InfoColumn[]>([]);
const unreadNotice = ref(0);

/** 文章列表分页状态 */
const loading = ref(false);
const refreshing = ref(false);
const articleList = ref<InfoArticle[]>([]);
const total = ref(0);
const pageNo = ref(1);
const pageSize = 20;

/** 筛选条件：关键字 + 栏目 + 分类（与 InfoColumnTree 联动） */
const query = reactive({
  keyword: '',
  columnId: '',
  classId: ''
});

/** 拉取文章列表（分页追加或刷新） */
async function loadArticles() {
  loading.value = true;
  try {
    const result = await settleRequest(() =>
      fetchInfoPortalArticles({
        keyword: query.keyword || undefined,
        columnId: query.columnId || undefined,
        classId: query.classId || undefined,
        pageNo: pageNo.value,
        pageSize
      })
    );
    if (!result.ok) return;
    // 第一页替换，翻页追加（配合触底加载）
    const rows = result.data?.list ?? [];
    articleList.value = pageNo.value === 1 ? rows : [...articleList.value, ...rows];
    total.value = Number(result.data?.total) || 0;
  } finally {
    loading.value = false;
    refreshing.value = false;
  }
}

/** 首屏加载：聚合数据 + 文章列表第一页 */
async function loadHome() {
  try {
    const { data } = await fetchInfoHomeIndex();
    bannerList.value = data?.bannerList || [];
    hotList.value = data?.hotList || [];
    columnList.value = data?.columnList || [];
    // 后端全局 Jackson 开了 write-numbers-as-strings，未读数以字符串下发；
    // 不 Number() 的话 '0' 也会被 !! 判成「有未读」，徽标会挂着一个 0
    unreadNotice.value = Number(data?.unreadNotice) || 0;
  } catch (error) {
    console.error('门户数据加载失败', error);
    message.error('门户数据加载失败');
  }
  pageNo.value = 1;
  await loadArticles();
}

/** 下拉刷新：重置页码并重拉 */
function handleRefresh() {
  refreshing.value = true;
  pageNo.value = 1;
  loadArticles();
  // 轮播/热门/未读也顺带刷新
  void loadHomeRest();
}

/** 仅刷新聚合区块（不重置文章列表） */
async function loadHomeRest() {
  try {
    const { data } = await fetchInfoHomeIndex();
    bannerList.value = data?.bannerList || [];
    hotList.value = data?.hotList || [];
    columnList.value = data?.columnList || [];
    // 后端全局 Jackson 开了 write-numbers-as-strings，未读数以字符串下发；
    // 不 Number() 的话 '0' 也会被 !! 判成「有未读」，徽标会挂着一个 0
    unreadNotice.value = Number(data?.unreadNotice) || 0;
  } catch {
    /* 聚合刷新失败不阻塞列表 */
  }
}

/** 铃铛里标记已读成功：未读数减一，避免红点停在旧值上（不重复请求聚合接口） */
function handleNoticeRead() {
  unreadNotice.value = Math.max(unreadNotice.value - 1, 0);
}

/** 触底加载更多 */
function handleLoadMore() {
  if (loading.value || articleList.value.length >= total.value) return;
  pageNo.value += 1;
  loadArticles();
}

/** 关键字搜索：重置到第一页 */
function handleSearch() {
  pageNo.value = 1;
  articleList.value = [];
  loadArticles();
}

/** 栏目/分类变更：重置到第一页并重拉 */
function handleColumnChange(columnId: string) {
  query.columnId = columnId;
  pageNo.value = 1;
  articleList.value = [];
  loadArticles();
}

function handleClassChange(classId: string) {
  query.classId = classId;
  pageNo.value = 1;
  articleList.value = [];
  loadArticles();
}

/** 跳转发布页 */
function goPublish() {
  router.push('/info/news/publish');
}

/** 跳转我的页面 */
function goMy() {
  router.push('/info/my');
}

/** 跳转视频页 */
function goVideo() {
  router.push('/info/video');
}

loadHome();
</script>

<template>
  <div class="info-system">
    <!-- 顶部操作条：搜索 + 导航入口 + 公告铃铛 -->
    <div class="top-bar">
      <div class="top-left">
        <NInput
          v-model:value="query.keyword"
          placeholder="搜索文章标题..."
          clearable
          style="width: 300px"
          @keyup.enter="handleSearch"
        >
          <template #prefix>
            <NIcon aria-hidden="true"><i class="i-ant-design-search-outlined" /></NIcon>
          </template>
        </NInput>
        <NButton type="primary" @click="handleSearch">搜索</NButton>
      </div>
      <div class="top-right">
        <NButton quaternary @click="goVideo">
          <template #icon>
            <NIcon aria-hidden="true"><i class="i-ant-design-play-circle-outlined" /></NIcon>
          </template>
          视频
        </NButton>
        <InfoNoticeBar :unread="unreadNotice" @read="handleNoticeRead" />
        <NButton @click="goMy">我的</NButton>
        <NButton type="primary" @click="goPublish">
          <template #icon>
            <NIcon aria-hidden="true"><i class="i-ant-design-edit-outlined" /></NIcon>
          </template>
          发布文章
        </NButton>
      </div>
    </div>

    <!-- 轮播区 -->
    <InfoBanner :list="bannerList" />

    <!-- 主体三栏：左栏目树 / 中文章流 / 右热门 -->
    <div class="main-layout">
      <div class="left-panel">
        <NCard :bordered="false" class="panel-card">
          <InfoColumnTree
            :columns="columnList"
            :column-id="query.columnId"
            :class-id="query.classId"
            @update:column-id="handleColumnChange"
            @update:class-id="handleClassChange"
          />
        </NCard>
      </div>

      <div class="center-panel">
        <PullRefresh v-model:refreshing="refreshing" @refresh="handleRefresh">
          <NSpin :show="loading && articleList.length === 0">
            <div v-if="articleList.length === 0 && !loading" class="empty">
              <NIcon class="empty-icon" aria-hidden="true"><i class="i-ant-design-file-text-outlined" /></NIcon>
              <p>暂无文章</p>
            </div>
            <div v-else class="article-list">
              <InfoArticleCard v-for="item in articleList" :key="item.id" :article="item" />
            </div>
            <div v-if="articleList.length < total" class="load-more">
              <NButton :loading="loading" :disabled="loading" @click="handleLoadMore">加载更多</NButton>
            </div>
          </NSpin>
        </PullRefresh>
      </div>

      <div class="right-panel">
        <NCard :bordered="false" class="panel-card">
          <InfoHotSidebar :list="hotList" />
        </NCard>
      </div>
    </div>
  </div>
</template>

<style scoped>
.info-system {
  max-width: 1200px;
  margin: 0 auto;
  /* 20261119-chenweihua：外层容器已有内边距，这里再留 16px 会双层留白，故去掉自身四周内边距 */
  padding: 0;
}

.top-bar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 16px;
  gap: 12px;
  flex-wrap: wrap;
}

.top-left,
.top-right {
  display: flex;
  align-items: center;
  gap: 8px;
}

.main-layout {
  display: grid;
  /* 20261123-chenweihua：中列用 minmax(0,1fr)。1fr 的 auto 最小值会被文章标题
     （单行 nowrap）的 min-content 撑大，导致三栏总宽超出上方轮播；最小值设 0 后
     三栏总宽恒等于容器宽，与轮播左右对齐。 */
  grid-template-columns: 220px minmax(0, 1fr) 280px;
  gap: 16px;
  margin-top: 16px;
  align-items: start;
}

@media (max-width: 1000px) {
  .main-layout {
    /* 20261123-chenweihua：单列同理，防止窄屏下被 nowrap 标题撑出横向滚动 */
    grid-template-columns: minmax(0, 1fr);
  }
}

.panel-card {
  background: rgb(var(--container-bg-color));
  border-radius: 8px;
}

/* 20261123-chenweihua：左栏栏目树卡片与中间文章列表同高。
   grid 行高由最高列（文章列表）决定，左栏 align-self:stretch 撑满整行、
   卡片 height:100% 填满左栏；右栏热门卡不受影响，仍按 align-items:start 取内容高。 */
.left-panel {
  align-self: stretch;
}

.left-panel .panel-card {
  height: 100%;
}

.empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 60px 20px;
  color: var(--n-text-color-3);
}

.empty-icon {
  font-size: 56px;
  margin-bottom: 12px;
}

.load-more {
  display: flex;
  justify-content: center;
  padding: 16px 0;
}
</style>
