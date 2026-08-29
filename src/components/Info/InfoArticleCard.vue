<script setup lang="ts">
/**
 * InfoArticleCard - 信息平台文章卡片
 * 展示单篇文章摘要信息：标题、标签（置顶/精华/视频）、摘要、作者、栏目、时间、阅读/点赞/评论统计
 */
import { useRouter } from 'vue-router';
import type { InfoArticle } from '@/service/api/info/types';
import { stripHtml, formatTime } from '@/utils/info';

defineOptions({ name: 'InfoArticleCard' });

/** 组件入参 */
interface Props {
  /** 文章数据 */
  article: InfoArticle;
  /** 是否显示视频封面标记（列表来自视频 tab 时） */
  isVideo?: boolean;
}

const props = defineProps<Props>();
const router = useRouter();

/** 跳转文章详情 */
function goDetail() {
  router.push(`/info/article/detail/${props.article.id}`);
}
</script>

<template>
  <div class="info-article-card" @click="goDetail">
    <div class="card-body">
      <div class="card-header">
        <span v-if="article.topFlag === '1'" class="tag tag-top">置顶</span>
        <span v-if="article.eliteFlag === '1'" class="tag tag-elite">精华</span>
        <span v-if="props.isVideo || article.videoFlag === '1'" class="tag tag-video">视频</span>
        <span class="article-title" :title="article.articleTitle">{{ article.articleTitle }}</span>
      </div>
      <p class="article-summary">{{ stripHtml(article.articleContent, 120) }}</p>
      <div class="card-footer">
        <span class="author">{{ article.createByName || '匿名' }}</span>
        <span class="column">{{ article.columnName || '' }}</span>
        <span class="time">{{ formatTime(article.createTime) }}</span>
        <span class="stats">
          <n-icon class="stat-icon" size="15"><i class="i-ant-design-eye-outlined" /></n-icon>
          {{ article.readCount ?? 0 }}
          <n-icon class="stat-icon" size="15"><i class="i-ant-design-like-outlined" /></n-icon>
          {{ article.likeCount ?? 0 }}
          <n-icon class="stat-icon" size="15"><i class="i-ant-design-message-outlined" /></n-icon>
          {{ article.replyCount ?? 0 }}
        </span>
      </div>
    </div>
  </div>
</template>

<style scoped>
.info-article-card {
  background: rgb(var(--container-bg-color));
  border-radius: 8px;
  padding: 16px 20px;
  margin-bottom: 12px;
  cursor: pointer;
  border: 1px solid #f0f0f0;
  transition: box-shadow 0.2s, border-color 0.2s;
}

.info-article-card:hover {
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.08);
  border-color: #e0e0e0;
}

.card-header {
  display: flex;
  align-items: center;
  gap: 6px;
}

.tag {
  flex-shrink: 0;
  font-size: 12px;
  line-height: 1;
  padding: 2px 6px;
  border-radius: 4px;
  color: #fff;
}

.tag-top {
  background: #e64340;
}

.tag-elite {
  background: #f5a623;
}

.tag-video {
  background: #2b5de9;
}

.article-title {
  font-size: 16px;
  font-weight: 600;
  color: #333;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.article-summary {
  margin: 8px 0 0;
  font-size: 13px;
  color: #666;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.card-footer {
  display: flex;
  align-items: center;
  gap: 14px;
  margin-top: 10px;
  font-size: 12px;
  color: #999;
}

.author {
  color: #2b5de9;
}

.stats {
  margin-left: auto;
  display: inline-flex;
  align-items: center;
  gap: 4px;
}

.stat-icon {
  margin-left: 6px;
}
</style>