<script setup lang="ts">
/**
 * 信息平台 - 信息详情页
 * 设计：左侧工具栏（翻译/AI概括/阅读数/点赞/收藏/分享/全屏）+ 大标题 + 大图 + 正文
 * 对接：GET /fe/info-c/article/detail/{id}
 */
import { computed, onMounted, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { NButton, NIcon, NMessageProvider, useMessage } from 'naive-ui';
import { fetchInfoArticleDetail } from '@/service/api/info/article';
import type { InfoArticle } from '@/service/api/info/types';

defineOptions({ name: 'InfoNewsDetail' });

const route = useRoute();
const router = useRouter();
const message = useMessage();

const newsId = computed(() => String(route.params.id || ''));

/** 文章数据 */
const article = ref<InfoArticle>({
  id: '',
  articleTitle: '',
  articleContent: '',
  image: ''
});

/** 互动状态 */
const liked = ref(false);
const collected = ref(false);
const likeCount = ref(0);
const readCount = ref(0);

/** 加载文章详情 */
async function loadDetail() {
  if (!newsId.value) return;
  try {
    const res: any = await fetchInfoArticleDetail(newsId.value);
    // request 函数返回结构是 { data, error, response }
    const data = res?.data || res;
    if (data) {
      article.value = data;
      likeCount.value = data.likeCount || 0;
      readCount.value = data.readCount || 0;
      liked.value = data.likeFlag === '1';
      collected.value = data.collectionFlag === '1';
    }
  } catch {
    message.error('文章加载失败');
  }
}

onMounted(() => {
  loadDetail();
});

/** 工具栏 */
const tools = [
  { key: 'translate', label: '翻译', icon: 'i-ant-read-outlined' },
  { key: 'ai', label: 'AI概括', icon: 'i-ant-robot-outlined' },
  { key: 'read', label: '389', icon: 'i-ant-eye-outlined' },
  { key: 'like', label: '点赞', icon: 'i-ant-like-outlined' },
  { key: 'collect', label: '已收藏', icon: 'i-ant-star-outlined' },
  { key: 'share', label: '分享', icon: 'i-ant-share-alt-outlined' },
  { key: 'fullscreen', label: '全屏', icon: 'i-ant-fullscreen-outlined' }
];

/** 点赞 */
function handleLike() {
  liked.value = !liked.value;
  likeCount.value += liked.value ? 1 : -1;
}

/** 收藏 */
function handleCollect() {
  collected.value = !collected.value;
  message.success(collected.value ? '已收藏' : '已取消收藏');
}

/** 返回 */
function handleClose() {
  router.back();
}
</script>

<template>
  <div class="info-news-detail">
    <!-- 顶部标题栏 -->
    <div class="detail-header">
      <div class="header-left">
        <span class="breadcrumb">{{ article.columnName || '信息' }} / {{ article.className || '' }}</span>
      </div>
      <div class="header-center">
        <h1 class="header-title">{{ article.articleTitle }}</h1>
      </div>
      <div class="header-right">
        <span class="meta-text">发布时间：{{ article.createTime || '-' }}</span>
        <span class="meta-sep">|</span>
        <span class="meta-text">发布人：{{ article.userName || article.createByName || '匿名' }}</span>
        <span v-if="article.deptName" class="meta-sep">|</span>
        <span v-if="article.deptName" class="meta-text">部门：{{ article.deptName }}</span>
        <NButton text class="close-btn" @click="handleClose">
          <NIcon size="20"><i class="i-ant-close-outlined" /></NIcon>
        </NButton>
      </div>
    </div>

    <div class="detail-body">
      <!-- 中间内容 -->
      <div class="content-area">
        <div class="content-inner">
          <div class="article-meta">
            <span>发布人：{{ article.userName || article.createByName || '匿名' }}</span>
            <span class="meta-sep">|</span>
            <span>发布时间：{{ article.createTime }}</span>
            <span v-if="article.deptName" class="meta-sep">|</span>
            <span v-if="article.deptName">部门：{{ article.deptName }}</span>
          </div>

          <div v-if="article.image" class="article-cover">
            <img :src="article.image" alt="cover" />
          </div>

          <div class="article-content" v-html="article.articleContent || ''" />
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.info-news-detail {
  background: #f5f7fa;
  min-height: 100%;
  padding: 0;
}

.detail-header {
  display: grid;
  grid-template-columns: 1fr auto 1fr;
  align-items: center;
  padding: 16px 24px;
  background: #fff;
  border-bottom: 1px solid #e8e8e8;
}

.header-left {
  display: flex;
  align-items: center;
}

.header-center {
  display: flex;
  align-items: center;
  justify-content: center;
}

.header-right {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 8px;
}

.header-title {
  font-size: 18px;
  font-weight: 600;
  margin: 0;
  color: #333;
}

.meta-text {
  font-size: 13px;
  color: #666;
  white-space: nowrap;
}

.breadcrumb {
  font-size: 14px;
  color: #666;
}

.detail-body {
  display: flex;
  gap: 24px;
  padding: 24px;
  max-width: 100%;
  margin: 0 auto;
}

.left-tools {
  display: flex;
  flex-direction: column;
  gap: 20px;
  flex-shrink: 0;
}

.tool-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  cursor: pointer;
}

.tool-icon {
  width: 44px;
  height: 44px;
  border-radius: 50%;
  background: #fff;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #666;
  border: 1px solid #eee;
  transition: all 0.2s;
}

.tool-icon:hover {
  color: #1890ff;
  border-color: #1890ff;
}

.tool-icon.active {
  color: #faad14;
  border-color: #faad14;
  background: #fffbe6;
}

.tool-label {
  font-size: 12px;
  color: #666;
}

.tool-label.active {
  color: #faad14;
}

.content-area {
  flex: 1;
  background: #fff;
  border-radius: 8px;
  padding: 24px;
}

.content-inner {
  max-width: 100%;
  margin: 0 auto;
}

.detail-tag {
  color: #f5222d;
  font-size: 16px;
  font-weight: 500;
  margin-bottom: 16px;
  text-align: center;
}

.article-title {
  font-size: 28px;
  font-weight: 600;
  color: #222;
  text-align: center;
  margin: 0 0 16px;
  line-height: 1.4;
}

.article-meta {
  text-align: center;
  font-size: 13px;
  color: #999;
  margin-bottom: 24px;
}

.meta-sep {
  margin: 0 8px;
  color: #ddd;
}

.article-cover {
  margin: 24px 0;
  border-radius: 8px;
  overflow: hidden;
}

.article-cover img {
  width: 100%;
  display: block;
}

.article-content {
  font-size: 15px;
  line-height: 1.8;
  color: #333;
}

.article-content p {
  text-indent: 2em;
  margin-bottom: 16px;
}
</style>
