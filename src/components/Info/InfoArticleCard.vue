<script setup lang="ts">
/**
 * InfoArticleCard - 信息平台文章卡片
 * 对齐旧系统 DiszArticleBox.vue 的4种布局模式（右图/三图/大图/无图）
 * 按 coverType 字段自动选择布局；卡片内点赞（stop propagation）
 */
import { computed, ref } from 'vue';
import { useRouter } from 'vue-router';
import type { InfoArticle } from '@/service/api/info/types';
import { saveInfoLike } from '@/service/api/info/interaction';
import { safeOpenUrl } from '@/utils/safeUrl';
import { formatTime, resolveMediaUrl, stripHtml } from '@/utils/info';

const props = defineProps<Props>();

defineOptions({ name: 'InfoArticleCard' });

/** 组件入参 */
interface Props {
  /** 文章数据 */
  article: InfoArticle;
  /** 是否视频模式（来自视频 tab 时补充标记） */
  isVideo?: boolean;
}

const router = useRouter();

/** 本地点赞状态（兼容列表不返回 likeFlag 的情况） */
const liked = ref(props.article.likeFlag === '1');
const likeCount = ref(props.article.likeCount ?? 0);

/** 从富文本中提取图片地址（三图布局用） */
function extractImages(html?: string, max = 3): string[] {
  if (!html) return [];
  const div = document.createElement('div');
  div.innerHTML = html;
  const imgs = div.querySelectorAll('img');
  return Array.from(imgs)
    .slice(0, max)
    .map(img => resolveMediaUrl(img.getAttribute('src') || ''))
    .filter(Boolean);
}

/** 封面图（优先 article.image，兜底取正文首图） */
const coverImage = computed(() => {
  if (props.article.image) return resolveMediaUrl(props.article.image);
  const imgs = extractImages(props.article.articleContent, 1);
  return imgs[0] || '';
});

/** 三图模式图片列表 */
const threeImages = computed(() => {
  const imgs = extractImages(props.article.articleContent, 3);
  // 不足3张时用封面图补齐
  while (imgs.length < 3 && coverImage.value && !imgs.includes(coverImage.value)) {
    imgs.push(coverImage.value);
  }
  return imgs.slice(0, 3);
});

/** 布局模式：attach右图 / three三图 / big大图 / none无图 */
const layout = computed(() => {
  const ct = props.article.coverType || '';
  if (ct === 'attach') return 'right';
  if (ct === 'three') return 'three';
  if (ct === 'big' || ct === 'cover_big') return 'big';
  return 'none';
});

/** 标题颜色（对齐旧系统 color 字段） */
const titleStyle = computed(() => {
  const c = props.article.color;
  if (!c) return {};
  // 预设颜色名映射
  const colorMap: Record<string, string> = {
    red: '#e64340',
    green: '#52c41a',
    blue: '#2b5de9',
    yellow: '#faad14',
    orange: '#fa8c16'
  };
  return { color: colorMap[c] || c };
});

/** 跳转文章详情 */
function goDetail() {
  // 外链文章直接跳转
  if (props.article.link) {
    safeOpenUrl(resolveMediaUrl(props.article.link), '_blank');
    return;
  }
  router.push(`/info/news/detail/${props.article.id}`);
}

/** 卡片内点赞（阻止冒泡） */
async function handleLike(e: Event) {
  e.stopPropagation();
  try {
    const { data: result } = await saveInfoLike(String(props.article.id));
    liked.value = result === 1;
    likeCount.value += result === 1 ? 1 : -1;
    if (likeCount.value < 0) likeCount.value = 0;
  } catch {
    window.$message?.error('操作失败');
  }
}
</script>

<template>
  <div
    class="info-article-card"
    role="button"
    tabindex="0"
    @click="goDetail"
    @keydown.enter.prevent="$event.currentTarget?.click()"
    @keydown.space.prevent="$event.currentTarget?.click()"
  >
    <!-- 右图布局：左文右图 -->
    <div v-if="layout === 'right' && coverImage" class="layout-right">
      <div class="card-text">
        <div class="card-header">
          <span v-if="article.topFlag === '1'" class="tag tag-top">置顶</span>
          <span v-if="article.eliteFlag === '1'" class="tag tag-elite">精华</span>
          <span v-if="isVideo || article.videoType" class="tag tag-video">视频</span>
          <span class="article-title" :style="titleStyle" :title="article.articleTitle">
            {{ article.articleTitle }}
          </span>
        </div>
        <p class="article-summary">{{ stripHtml(article.articleContent, 120) }}</p>
        <div class="card-footer">
          <span class="author">{{ article.createByName || article.userName || '匿名' }}</span>
          <span class="meta">{{ formatTime(article.createTime) }}</span>
          <span v-if="article.columnName" class="meta">{{ article.columnName }}</span>
          <span class="stats">
            <span class="stat">
              <i class="i-ant-design-eye-outlined" />
              {{ article.readCount ?? 0 }}
            </span>
            <span
              class="stat"
              :class="{ 'stat-liked': liked }"
              role="button"
              tabindex="0"
              @click="handleLike"
              @keydown.enter.prevent="$event.currentTarget?.click()"
              @keydown.space.prevent="$event.currentTarget?.click()"
            >
              <i :class="liked ? 'i-ant-design-heart-fill' : 'i-ant-design-heart-outlined'" />
              {{ likeCount }}
            </span>
            <span class="stat">
              <i class="i-ant-design-message-outlined" />
              {{ article.commentCount ?? 0 }}
            </span>
          </span>
        </div>
      </div>
      <div class="card-cover">
        <img :src="coverImage" alt="" loading="lazy" />
      </div>
    </div>

    <!-- 三图布局：文上图下 -->
    <div v-else-if="layout === 'three' && threeImages.length" class="layout-three">
      <div class="card-header">
        <span v-if="article.topFlag === '1'" class="tag tag-top">置顶</span>
        <span v-if="article.eliteFlag === '1'" class="tag tag-elite">精华</span>
        <span class="article-title" :style="titleStyle" :title="article.articleTitle">{{ article.articleTitle }}</span>
      </div>
      <p class="article-summary">{{ stripHtml(article.articleContent, 100) }}</p>
      <div class="three-images">
        <div v-for="(img, i) in threeImages" :key="i" class="three-img-item">
          <img :src="img" alt="" loading="lazy" />
        </div>
      </div>
      <div class="card-footer">
        <span class="author">{{ article.createByName || article.userName || '匿名' }}</span>
        <span class="meta">{{ formatTime(article.createTime) }}</span>
        <span v-if="article.columnName" class="meta">{{ article.columnName }}</span>
        <span class="stats">
          <span class="stat">
            <i class="i-ant-design-eye-outlined" />
            {{ article.readCount ?? 0 }}
          </span>
          <span
            class="stat"
            :class="{ 'stat-liked': liked }"
            role="button"
            tabindex="0"
            @click="handleLike"
            @keydown.enter.prevent="$event.currentTarget?.click()"
            @keydown.space.prevent="$event.currentTarget?.click()"
          >
            <i :class="liked ? 'i-ant-design-heart-fill' : 'i-ant-design-heart-outlined'" />
            {{ likeCount }}
          </span>
          <span class="stat">
            <i class="i-ant-design-message-outlined" />
            {{ article.commentCount ?? 0 }}
          </span>
        </span>
      </div>
    </div>

    <!-- 大图布局：文上图下大图 -->
    <div v-else-if="layout === 'big' && coverImage" class="layout-big">
      <div class="card-header">
        <span v-if="article.topFlag === '1'" class="tag tag-top">置顶</span>
        <span v-if="article.eliteFlag === '1'" class="tag tag-elite">精华</span>
        <span class="article-title" :style="titleStyle" :title="article.articleTitle">{{ article.articleTitle }}</span>
      </div>
      <p class="article-summary">{{ stripHtml(article.articleContent, 100) }}</p>
      <div class="big-image">
        <img :src="coverImage" alt="" loading="lazy" />
      </div>
      <div class="card-footer">
        <span class="author">{{ article.createByName || article.userName || '匿名' }}</span>
        <span class="meta">{{ formatTime(article.createTime) }}</span>
        <span v-if="article.columnName" class="meta">{{ article.columnName }}</span>
        <span class="stats">
          <span class="stat">
            <i class="i-ant-design-eye-outlined" />
            {{ article.readCount ?? 0 }}
          </span>
          <span
            class="stat"
            :class="{ 'stat-liked': liked }"
            role="button"
            tabindex="0"
            @click="handleLike"
            @keydown.enter.prevent="$event.currentTarget?.click()"
            @keydown.space.prevent="$event.currentTarget?.click()"
          >
            <i :class="liked ? 'i-ant-design-heart-fill' : 'i-ant-design-heart-outlined'" />
            {{ likeCount }}
          </span>
          <span class="stat">
            <i class="i-ant-design-message-outlined" />
            {{ article.commentCount ?? 0 }}
          </span>
        </span>
      </div>
    </div>

    <!-- 无图布局：纯文字 -->
    <div v-else class="layout-none">
      <div class="card-header">
        <span v-if="article.topFlag === '1'" class="tag tag-top">置顶</span>
        <span v-if="article.eliteFlag === '1'" class="tag tag-elite">精华</span>
        <span v-if="isVideo || article.videoType" class="tag tag-video">视频</span>
        <span class="article-title" :style="titleStyle" :title="article.articleTitle">{{ article.articleTitle }}</span>
      </div>
      <p class="article-summary">{{ stripHtml(article.articleContent, 120) }}</p>
      <div class="card-footer">
        <span class="author">{{ article.createByName || article.userName || '匿名' }}</span>
        <span class="meta">{{ formatTime(article.createTime) }}</span>
        <span v-if="article.columnName" class="meta">{{ article.columnName }}</span>
        <span class="stats">
          <span class="stat">
            <i class="i-ant-design-eye-outlined" />
            {{ article.readCount ?? 0 }}
          </span>
          <span
            class="stat"
            :class="{ 'stat-liked': liked }"
            role="button"
            tabindex="0"
            @click="handleLike"
            @keydown.enter.prevent="$event.currentTarget?.click()"
            @keydown.space.prevent="$event.currentTarget?.click()"
          >
            <i :class="liked ? 'i-ant-design-heart-fill' : 'i-ant-design-heart-outlined'" />
            {{ likeCount }}
          </span>
          <span class="stat">
            <i class="i-ant-design-message-outlined" />
            {{ article.commentCount ?? 0 }}
          </span>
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
  transition:
    box-shadow 0.2s,
    border-color 0.2s;
}

.info-article-card:hover {
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.08);
  border-color: #e0e0e0;
}

/* ===== 公共部分 ===== */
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
  flex: 1;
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
.meta {
  color: #999;
}

.stats {
  margin-left: auto;
  display: inline-flex;
  align-items: center;
  gap: 12px;
}

.stat {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  cursor: default;
}

.stat-liked {
  color: #e64340;
}

/* ===== 右图布局 ===== */
.layout-right {
  display: flex;
  gap: 16px;
}

.layout-right .card-text {
  flex: 1;
  min-width: 0;
}

.card-cover {
  flex-shrink: 0;
  width: 160px;
  height: 100px;
  border-radius: 6px;
  overflow: hidden;
}

.card-cover img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

/* ===== 三图布局 ===== */
.three-images {
  display: flex;
  gap: 8px;
  margin: 8px 0 10px;
}

.three-img-item {
  flex: 1;
  height: 120px;
  border-radius: 6px;
  overflow: hidden;
}

.three-img-item img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

/* ===== 大图布局 ===== */
.big-image {
  width: 100%;
  height: 200px;
  border-radius: 6px;
  overflow: hidden;
  margin: 8px 0 10px;
}

.big-image img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}
</style>
