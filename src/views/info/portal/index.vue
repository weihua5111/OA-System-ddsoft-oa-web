<script setup lang="ts">
/**
 * 信息平台 - 信息首页（门户）
 * 设计：顶部大图 banner + 右侧新闻摘要；下方按后台配置的栏目展示各栏目的最新文章
 * 对接：GET /fe/info-c/home/index（轮播/热门/栏目树）
 *      GET /fe/info-c/system/config（首页栏目配置）
 *      GET /fe/info-c/home/articles（门户口径文章列表）
 */
import { computed, onActivated, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import { NButton, NCard, NCarousel, NCarouselItem, NIcon, NSkeleton } from 'naive-ui';
import { fetchInfoHomeIndex, fetchInfoPortalArticles } from '@/service/api/info/home';
import { fetchInfoSystemConfig, readInfoConfigMap } from '@/service/api/info/system';
import type { InfoArticle, InfoColumn } from '@/service/api/info/types';

// 组件名与路由名保持一致：KeepAlive 的 include 按路由名收集，名字对不上就缓存不到，
// 每次切回这个标签页都要重新拉一遍接口（表现为「点开很慢」）
// eslint-disable-next-line vue/component-definition-name-casing -- 刻意用路由名（info_portal），不能用 PascalCase
defineOptions({ name: 'info_portal' });

const router = useRouter();

/** 首页栏目配置（从后台读取） */
interface HomeColumnConfig {
  columnId: string | number;
  columnName: string;
  subIds: (string | number)[];
}
const homeColumns = ref<HomeColumnConfig[]>([]);

/** 首屏加载中（请求未回来时展示骨架，避免整页白屏） */
const loading = ref(true);

/** 顶部 banner 占位图（SVG data URI，避免外部 URL 被 CSP 阻止） */
const bannerImg =
  'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="500"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="%235b9bff"/><stop offset="100%" stop-color="%2336cfc9"/></linearGradient></defs><rect fill="url(%23g)" width="1200" height="500"/></svg>';

/** 顶部 banner 轮播：只放发布时「是否轮播」选了「是」的文章（后端 bannerFlag=1 口径），不再用最新文章兜底 */
const bannerList = ref<InfoArticle[]>([]);

/** 栏目树（后端返回，首页暂不展示，保留给后续栏目导航用） */
const columnList = ref<InfoColumn[]>([]);

/**
 * 栏目名 → 该栏目最新文章。
 * 首页配置里存的是后台分类树（app_classify）的 id，与文章表 column_id 不是同一套 ID，
 * 因此按文章自带的栏目名归组，再与配置的栏目名对上。
 */
const articlesByColumn = ref<Record<string, InfoArticle[]>>({});

/** 门户口径下的全部文章（用于整页空态判断与「最新发布」兜底） */
const allArticles = ref<InfoArticle[]>([]);

/**
 * 整页无内容：门户口径一条文章都没查到。
 * 门户 SQL 口径是「已审核通过 或 不需要审核」，所以库里全是待审文章时首页必然空白，
 * 这时摆一排「暂无数据」只会让人以为坏了，得把原因和出口一起给出来。
 */
const isPortalEmpty = computed(() => !loading.value && allArticles.value.length === 0);

/**
 * 右上角「最新发布」：门户可见文章里最新的 5 条（列表 SQL 已按置顶优先、创建时间倒序）
 * 5 条正好铺满与左侧 banner 同高的行（单行条目 43px × 5 + 卡片头与内边距 = 285px）
 */
const latestArticles = computed(() => allArticles.value.slice(0, 5));

/**
 * 加载门户聚合数据 + 首页栏目配置 + 门户口径文章列表
 * @param silent 静默刷新（KeepAlive 重新激活时用）：不翻转 loading，
 *                免得缓存内容被骨架屏替换掉、每次切回都闪一下
 */
async function loadHomeData(silent = false) {
  if (!silent) {
    loading.value = true;
  }
  try {
    // 三个请求并行发起：原先串行 await，首屏耗时是三者之和
    const [homeRes, configRes, articleRes] = await Promise.all([
      fetchInfoHomeIndex(),
      fetchInfoSystemConfig(),
      fetchInfoPortalArticles({ pageNo: 1, pageSize: 50 })
    ]);

    const home = homeRes.data;
    bannerList.value = home?.bannerList ?? [];
    columnList.value = home?.columnList ?? [];

    const articles: InfoArticle[] = articleRes.data?.list ?? [];
    allArticles.value = articles;
    const grouped: Record<string, InfoArticle[]> = {};
    articles.forEach(item => {
      // 文章同时带栏目名与分类名：首页配置里配的既可能是栏目也可能是分类，
      // 两个键都登记一份，任一命中都能取到该栏目下的文章
      const names = [item.className?.trim(), item.columnName?.trim()].filter(Boolean) as string[];
      names.forEach(name => {
        (grouped[name] ||= []).push(item);
      });
    });
    articlesByColumn.value = grouped;

    // 首页栏目配置
    const configMap = readInfoConfigMap(configRes);
    if (configMap.home_config) {
      try {
        homeColumns.value = JSON.parse(configMap.home_config);
      } catch {
        homeColumns.value = [];
      }
    }
  } catch (error) {
    // 接口失败时保留空态，不阻塞页面
    console.error('[信息首页] 数据加载失败', error);
  } finally {
    if (!silent) {
      loading.value = false;
    }
  }
}

onMounted(loadHomeData);

// KeepAlive 缓存实例被切回时静默刷新一次：门户内容会随审核/发布变化，
// 只在首次挂载加载的话，切回这个标签页会一直看到旧数据。
// 用激活计数跳过首次（首次由 onMounted 负责），避免同一轮挂载发两次请求。
let activateCount = 0;
onActivated(() => {
  activateCount += 1;
  if (activateCount > 1) {
    loadHomeData(true);
  }
});

/** 某栏目下的文章 */
function columnArticles(name: string): InfoArticle[] {
  return articlesByColumn.value[name] ?? [];
}

/** 20261123-chenweihua：文章标题颜色，与 InfoArticleCard 同口径：
    预设颜色名映射成色值，其余原样当 CSS 颜色；未配色返回 undefined，
    模板 :style 不覆盖默认标题色。 */
function titleColor(item: InfoArticle): string | undefined {
  const c = item.color;
  if (!c) return undefined;
  const colorMap: Record<string, string> = {
    red: '#e64340',
    green: '#52c41a',
    blue: '#2b5de9',
    yellow: '#faad14',
    orange: '#fa8c16'
  };
  return colorMap[c] || c;
}

/** 轮播背景图：文章没配封面时用占位图 */
function bannerBg(item: InfoArticle): string {
  return item.image ? `url(${item.image})` : `url(${bannerImg})`;
}

/** 跳转栏目文章页 */
function goList() {
  router.push('/info/portal/column');
}

/** 20261123-跳转详情：改为新浏览器标签页打开，并带 _full=1 全屏标记——
    base-layout 检测到该参数后隐藏系统导航（与菜单「新浏览器窗口」同一套机制），
    新标签页里只显示文章内容。用 router.resolve 生成 href，兼容 history/hash 路由模式。 */
function goDetail(id: string | number) {
  const { href } = router.resolve({ path: `/info/news/detail/${id}`, query: { _full: '1' } });
  window.open(href, '_blank', 'noopener,noreferrer');
}

/** 去信息配置页（首页没配栏目时引导过去） */
function goConfig() {
  router.push('/info/system/config');
}

/** 去发布文章（首页空态时给出「先发一篇」的最短路径） */
function goPublish() {
  router.push('/info/news/publish');
}

/** 去信息列表（管理员可在列表页审核待审文章） */
function goNewsList() {
  router.push('/info/news/list');
}
</script>

<template>
  <div class="info-portal">
    <!-- 首屏骨架：请求未回来时给占位，避免白屏 -->
    <div v-if="loading" class="portal-skeleton">
      <NSkeleton type="rect" height="280px" />
      <div class="portal-skeleton__side">
        <NSkeleton type="text" height="18px" />
        <NSkeleton type="text" height="18px" />
        <NSkeleton type="text" height="18px" />
      </div>
    </div>

    <template v-else>
      <!-- 门户口径一条文章都没有：不摆空框，直接说明原因 + 给出口 -->
      <NCard v-if="isPortalEmpty" :bordered="false" class="news-card">
        <div class="portal-empty">
          <div class="portal-empty__title">暂无已发布内容</div>
          <div class="portal-empty__desc">
            门户只展示已审核通过的文章。新发布的文章若处于「待审核」状态，需要审核通过后才会出现在这里。
          </div>
          <div class="portal-empty__actions">
            <NButton size="small" type="primary" @click="goPublish">去发布文章</NButton>
            <NButton size="small" @click="goNewsList">去信息列表</NButton>
            <NButton size="small" @click="goConfig">去配置首页栏目</NButton>
          </div>
        </div>
      </NCard>

      <template v-else>
        <!-- 顶部：banner + 右侧摘要 -->
        <div class="top-section">
          <div class="banner-area">
            <NCarousel v-if="bannerList.length" autoplay :interval="5000" class="banner-carousel">
              <NCarouselItem v-for="item in bannerList" :key="item.id">
                <div class="banner-img" :style="{ backgroundImage: bannerBg(item) }" @click="goDetail(item.id)">
                  <div class="banner-title">{{ item.articleTitle }}</div>
                </div>
              </NCarouselItem>
            </NCarousel>
            <div v-else class="banner-empty">
              <div>暂无轮播内容</div>
              <div class="banner-empty__hint">发布文章时把「是否轮播」选为「是」，文章才会出现在这里</div>
            </div>
          </div>
          <!-- 右上角「最新发布」：原先这里放的是热门摘要，按需求换成最新发布 -->
          <NCard :bordered="false" class="news-card latest-card">
            <div class="card-header">
              <span class="card-title">最新发布</span>
              <span class="card-more" @click="goList">
                更多
                <NIcon size="12"><i class="i-ant-design-right-outlined" /></NIcon>
              </span>
            </div>
            <div class="news-list">
              <div v-for="item in latestArticles" :key="item.id" class="news-item" @click="goDetail(item.id)">
                <span v-if="!item.readFlag" class="unread-new-tag">new</span>
                <div class="news-item-title" :style="{ color: titleColor(item) }">{{ item.articleTitle }}</div>
                <div class="news-item-time">{{ item.createTime || '' }}</div>
              </div>
            </div>
          </NCard>
        </div>

        <!-- 下方栏目卡片网格（根据后台配置显示，每个栏目列出该栏目的最新文章） -->
        <div class="grid-section">
          <NCard v-for="column in homeColumns" :key="column.columnId" :bordered="false" class="news-card">
            <div class="card-header">
              <span class="card-title">{{ column.columnName }}</span>
              <span class="card-more" @click="goList">
                更多
                <NIcon size="12"><i class="i-ant-design-right-outlined" /></NIcon>
              </span>
            </div>
            <div v-if="columnArticles(column.columnName).length" class="news-list">
              <div
                v-for="item in columnArticles(column.columnName).slice(0, 4)"
                :key="item.id"
                class="news-item"
                @click="goDetail(item.id)"
              >
                <span v-if="!item.readFlag" class="unread-new-tag">new</span>
                <div class="news-item-title" :style="{ color: titleColor(item) }">{{ item.articleTitle }}</div>
                <div class="news-item-time">{{ item.createTime || '' }}</div>
              </div>
            </div>
            <div v-else class="news-empty">暂无数据</div>
          </NCard>

          <NCard v-if="!homeColumns.length" :bordered="false" class="news-card">
            <div class="news-empty">
              尚未配置首页栏目
              <NButton text type="primary" @click="goConfig">去配置</NButton>
            </div>
          </NCard>
        </div>
      </template>
    </template>
  </div>
</template>

<style scoped>
/* 页面底色用系统统一的浅灰（由布局容器 bg-layout 提供），本页不再自定义 */
.info-portal {
  /* 20261105-去掉自身 padding：外层 page-host 已统一注入 p-16px，
     页面再叠一层会出现双倍边距。 */
  min-height: 100%;
}

/* 首屏骨架：占住顶部两栏的布局位置，避免数据回来时页面跳动 */
.portal-skeleton {
  display: grid;
  /* 20261123-chenweihua：与 top-section 同口径，骨架切真实内容时不跳动 */
  grid-template-columns: 1fr 1fr;
  gap: 16px;
  margin-bottom: 16px;
}

.portal-skeleton__side {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.top-section {
  display: grid;
  /* 20261123-chenweihua：「最新发布」与下方栏目卡（如内部新闻）同宽：
     与 grid-section 同口径 1fr 1fr、gap 16px，单卡宽 = (100% - 16px) / 2，随容器自适应。 */
  grid-template-columns: 1fr 1fr;
  gap: 16px;
  margin-bottom: 16px;
}

/* 高度由 min-height 撑住，与右侧「最新发布」卡片同高两栏顶对齐（卡片 5 条正好也是 285px） */
.banner-area {
  border-radius: 8px;
  overflow: hidden;
  min-height: 285px;
}

.banner-carousel {
  height: 100%;
}

.banner-img {
  width: 100%;
  height: 100%;
  background-size: cover;
  background-position: center;
  position: relative;
  cursor: pointer;
}

.banner-empty {
  height: 100%;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 6px;
  background: var(--surface-bg-color);
  border-radius: 8px;
  color: var(--text-3);
  font-size: 14px;
}

.banner-empty__hint {
  font-size: 12px;
  color: var(--text-4);
}

.banner-title {
  position: absolute;
  bottom: 0;
  left: 0;
  right: 0;
  padding: 40px 20px 16px;
  background: linear-gradient(transparent, rgba(0, 0, 0, 0.5));
  color: #fff;
  font-size: 18px;
  font-weight: 500;
}

/* 右上角最新发布：与左侧 banner 同高，条目超出直接裁掉（只取 5 条，正常不会溢出） */
.latest-card {
  overflow: hidden;
}

.grid-section {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 16px;
}

/*
 * 栏目卡片正文区固定高度，没数据也不塌成一小块。
 * 172px = 4 条单行条目（43px × 4，含 1px 分隔线），卡片整高 242px。
 */
.grid-section .news-list,
.grid-section .news-empty {
  height: 172px;
}

.grid-section .news-empty {
  display: flex;
  align-items: center;
  justify-content: center;
}

.news-card {
  border-radius: 8px;
}

.card-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 12px;
}

.card-title {
  font-size: 16px;
  font-weight: 600;
  color: var(--text-1);
}

.card-more {
  font-size: 13px;
  color: rgb(var(--primary-color));
  cursor: pointer;
  display: flex;
  align-items: center;
  gap: 2px;
}

.news-list {
  display: flex;
  flex-direction: column;
}

.news-item {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 10px 0;
  border-bottom: 1px solid #f5f5f5;
  cursor: pointer;
}

.news-item:last-child {
  border-bottom: none;
}

.news-item-title {
  flex: 1;
  min-width: 0;
  font-size: 14px;
  color: var(--text-1);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

/* 发布时间与标题同行、靠最右（不再展示阅读数） */
.news-item-time {
  flex-shrink: 0;
  font-size: 12px;
  color: var(--text-3);
  line-height: 1;
}

.news-empty {
  padding: 24px 0;
  text-align: center;
  color: var(--text-3);
  font-size: 13px;
}

/* 整页空态：把「为什么没有内容」和「下一步做什么」一起给出来，
   避免用户只看到一句「暂无数据」无从判断是坏了还是本来就没有 */
.portal-empty {
  padding: 32px 0 28px;
  text-align: center;
}

.portal-empty__title {
  font-size: 15px;
  font-weight: 600;
  color: var(--text-1);
  margin-bottom: 8px;
}

.portal-empty__desc {
  font-size: 13px;
  color: var(--text-3);
  line-height: 1.7;
  max-width: 520px;
  margin: 0 auto 16px;
}

.portal-empty__actions {
  display: flex;
  justify-content: center;
  gap: 8px;
  flex-wrap: wrap;
}

.hr-news-body {
  display: grid;
  grid-template-columns: 140px 1fr;
  gap: 12px;
}

.hr-carousel {
  border-radius: 6px;
  overflow: hidden;
  height: 200px;
}

.hr-carousel img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.hr-news-list {
  display: flex;
  flex-direction: column;
}

.hr-news-item {
  padding: 8px 0;
  border-bottom: 1px solid #f5f5f5;
  cursor: pointer;
}

.hr-news-item:last-child {
  border-bottom: none;
}

.hr-news-title {
  font-size: 13px;
  color: var(--text-1);
  margin-bottom: 4px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.hr-news-date {
  font-size: 12px;
  color: var(--text-3);
  display: flex;
  align-items: center;
  gap: 4px;
}

.activity-grid {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 8px;
}

.activity-img {
  aspect-ratio: 4/3;
  border-radius: 4px;
  background-size: cover;
  background-position: center;
  cursor: pointer;
  transition: transform 0.2s;
}

.activity-img:hover {
  transform: scale(1.05);
}
</style>

<!-- 20261106：未读文章标题前的「new」标记，与工作台、信息中心列表共用同一份规则 -->
<style scoped src="../../../styles/css/info-unread-new.css"></style>
