<script setup lang="ts">
/**
 * 文档详情页。
 *
 * 20261127-chenweihua：
 * 1. 正文是后端按白名单清洗过的 HTML，v-html 渲染（清洗在写侧完成，展示侧不再处理）；
 * 2. 点赞/收藏/阅读数均为服务端权威值，本地只做 +1/-1 的即时反馈，不重复请求详情；
 * 3. 删除/归档/回滚均二次确认——文档是知识资产，误操作不可逆（软删除外）。
 */
import { computed, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { NButton, NEmpty, NSpin, NTag, useDialog, useMessage } from 'naive-ui';
import {
  fetchArchiveWikiArticle,
  fetchDeleteWikiArticle,
  fetchEssenceWikiArticle,
  fetchFavoriteWikiArticle,
  fetchLikeWikiArticle,
  fetchPublishWikiArticle,
  fetchTopWikiArticle,
  fetchUnfavoriteWikiArticle,
  fetchUnlikeWikiArticle,
  fetchWikiArticleDetail
} from '@/service/api/wiki';
import { useAuth } from '@/hooks/business/auth';
import { sanitizeRichTextHtml } from '@/utils/sanitizeHtml';
import type { WikiArticleDetailVO } from '@/types/api/wiki';
import WikiVersionModal from './components/WikiVersionModal.vue';
import { WIKI_ADMIN_EDIT, WIKI_STATUS_TEXT, WIKI_STATUS_TYPE, relativeTime } from './shared';

defineOptions({ name: 'WikiArticle' });

const route = useRoute();
const router = useRouter();
const message = useMessage();
const dialog = useDialog();
const { hasAuth } = useAuth();

const articleId = computed(() => String(route.params.id ?? ''));
const canGovern = computed(() => hasAuth(WIKI_ADMIN_EDIT));

const article = ref<WikiArticleDetailVO | null>(null);
const loading = ref(true);
const acting = ref(false);
const versionShow = ref(false);

watch(
  articleId,
  () => {
    loadArticle();
  },
  { immediate: true }
);

async function loadArticle() {
  if (!articleId.value) return;
  loading.value = true;
  const { data, error } = await fetchWikiArticleDetail(articleId.value);
  loading.value = false;
  if (error) {
    article.value = null;
    return;
  }
  article.value = data;
}

/** 统一处理「写操作 → 刷新」：失败只提示，不吞错误 */
async function runAction(action: () => Promise<{ error: Error | null }>, successText: string, after?: () => void) {
  acting.value = true;
  const { error } = await action();
  acting.value = false;
  if (error) {
    message.error(error.message || '操作失败');
    return;
  }
  message.success(successText);
  if (after) {
    after();
  } else {
    loadArticle();
  }
}

function editArticle() {
  if (!article.value) return;
  router.push({ path: '/wiki/edit', query: { id: article.value.id } });
}

function backToSpace() {
  if (!article.value) {
    router.push('/wiki');
    return;
  }
  router.push({
    path: `/wiki/space/${article.value.spaceId}`,
    query: { categoryId: article.value.categoryId }
  });
}

function confirmDelete() {
  if (!article.value) return;
  dialog.warning({
    title: '删除文档',
    content: `确定删除《${article.value.title}》？删除后可在数据库层面找回，但页面不可见。`,
    positiveText: '删除',
    negativeText: '取消',
    onPositiveClick: () => {
      runAction(() => fetchDeleteWikiArticle(article.value!.id), '已删除', backToSpace);
    }
  });
}

function confirmArchive() {
  if (!article.value) return;
  dialog.warning({
    title: '归档文档',
    content: '归档后文档不再出现在空间列表，且不可编辑。确定归档？',
    positiveText: '归档',
    negativeText: '取消',
    onPositiveClick: () => {
      runAction(() => fetchArchiveWikiArticle(article.value!.id), '已归档');
    }
  });
}

function toggleLike() {
  if (!article.value) return;
  const target = article.value;
  const liked = target.isLiked;
  runAction(
    () => (liked ? fetchUnlikeWikiArticle(target.id) : fetchLikeWikiArticle(target.id)),
    liked ? '已取消点赞' : '已点赞',
    () => {
      target.isLiked = !liked;
      target.likeCount = Math.max(0, target.likeCount + (liked ? -1 : 1));
    }
  );
}

function toggleFavorite() {
  if (!article.value) return;
  const target = article.value;
  const favorited = target.isFavorited;
  runAction(
    () => (favorited ? fetchUnfavoriteWikiArticle(target.id) : fetchFavoriteWikiArticle(target.id)),
    favorited ? '已取消收藏' : '已收藏',
    () => {
      target.isFavorited = !favorited;
      target.favoriteCount = Math.max(0, target.favoriteCount + (favorited ? -1 : 1));
    }
  );
}

function publish() {
  if (!article.value) return;
  runAction(() => fetchPublishWikiArticle(article.value!.id), '已发布');
}

function toggleTop() {
  if (!article.value) return;
  const next = article.value.topFlag !== '1';
  runAction(() => fetchTopWikiArticle(article.value!.id, next), next ? '已置顶' : '已取消置顶');
}

function toggleEssence() {
  if (!article.value) return;
  const next = article.value.essenceFlag !== '1';
  runAction(() => fetchEssenceWikiArticle(article.value!.id, next), next ? '已设为精华' : '已取消精华');
}
</script>

<template>
  <div class="wiki-page">
    <NSpin :show="loading">
      <NEmpty v-if="!loading && !article" description="文档不存在、已删除或未发布" style="padding: 60px 0" />
      <template v-else-if="article">
        <div class="wiki-crumb">
          <span class="wiki-crumb-link" @click="router.push('/wiki')">百科首页</span>
          <span>/</span>
          <span class="wiki-crumb-link" @click="router.push(`/wiki/space/${article.spaceId}`)">
            {{ article.spaceName || '知识空间' }}
          </span>
          <template v-if="article.categoryName">
            <span>/</span>
            <span>{{ article.categoryName }}</span>
          </template>
        </div>

        <header class="wiki-detail-head">
          <div class="wiki-detail-tags">
            <NTag v-if="article.topFlag === '1'" size="small" type="error">置顶</NTag>
            <NTag v-if="article.essenceFlag === '1'" size="small" type="warning">精华</NTag>
            <NTag size="small" :type="WIKI_STATUS_TYPE[article.status]">{{ WIKI_STATUS_TEXT[article.status] }}</NTag>
            <NTag size="small" type="info">v{{ article.version }}</NTag>
          </div>
          <h1 class="wiki-detail-title">{{ article.title }}</h1>
          <div class="wiki-detail-meta">
            <span>{{ article.authorName || '未知作者' }}</span>
            <span>{{ relativeTime(article.publishTime || article.createTime) }}</span>
            <span>{{ article.publishTime || article.createTime }}</span>
            <span>阅读 {{ article.readCount }}</span>
            <span>赞 {{ article.likeCount }}</span>
            <span>收藏 {{ article.favoriteCount }}</span>
          </div>
          <div class="wiki-detail-actions">
            <NButton
              size="small"
              :type="article.isLiked ? 'primary' : 'default'"
              :secondary="article.isLiked"
              :disabled="acting"
              @click="toggleLike"
            >
              {{ article.isLiked ? '已赞' : '点赞' }}
            </NButton>
            <NButton
              size="small"
              :type="article.isFavorited ? 'primary' : 'default'"
              :secondary="article.isFavorited"
              :disabled="acting"
              @click="toggleFavorite"
            >
              {{ article.isFavorited ? '已收藏' : '收藏' }}
            </NButton>
            <NButton size="small" secondary :disabled="acting" @click="versionShow = true">版本历史</NButton>
            <NButton
              v-if="article.canEdit && article.status !== 'archived'"
              size="small"
              type="primary"
              @click="editArticle"
            >
              编辑
            </NButton>
            <NButton
              v-if="article.canEdit && article.status !== 'published'"
              size="small"
              type="success"
              :disabled="acting"
              @click="publish"
            >
              {{ article.status === 'archived' ? '恢复发布' : '发布' }}
            </NButton>
            <NButton v-if="canGovern" size="small" quaternary @click="toggleTop">
              {{ article.topFlag === '1' ? '取消置顶' : '置顶' }}
            </NButton>
            <NButton v-if="canGovern" size="small" quaternary @click="toggleEssence">
              {{ article.essenceFlag === '1' ? '取消精华' : '设为精华' }}
            </NButton>
            <NButton
              v-if="canGovern && article.status === 'published'"
              size="small"
              quaternary
              :disabled="acting"
              @click="confirmArchive"
            >
              归档
            </NButton>
            <NButton
              v-if="article.canEdit"
              size="small"
              quaternary
              type="error"
              :disabled="acting"
              @click="confirmDelete"
            >
              删除
            </NButton>
          </div>
          <div v-if="article.tags.length" class="wiki-detail-tag-list">
            <span v-for="tag in article.tags" :key="tag" class="wiki-detail-tag">#{{ tag }}</span>
          </div>
        </header>

        <!-- XSS 红线：后端写侧已白名单清洗，前端仍按规范再过一次 DOMPurify（纵深防御），禁止裸 v-html -->
        <article class="wiki-detail-content" v-html="sanitizeRichTextHtml(article.content)" />
      </template>
    </NSpin>

    <WikiVersionModal
      v-if="article"
      v-model:show="versionShow"
      :article-id="article.id"
      :can-rollback="article.canEdit && article.status !== 'archived'"
      @rollbacked="loadArticle"
    />
  </div>
</template>

<style scoped>
.wiki-page {
  padding: 16px 20px 40px;
  max-width: 960px;
}

.wiki-crumb {
  display: flex;
  gap: 6px;
  align-items: center;
  font-size: 12px;
  color: var(--text-3);
  margin-bottom: 12px;
}

.wiki-crumb-link {
  color: rgb(var(--primary-color));
  cursor: pointer;
}

.wiki-detail-head {
  padding-bottom: 16px;
  border-bottom: 1px solid var(--line-color);
}

.wiki-detail-tags {
  display: flex;
  gap: 6px;
  flex-wrap: wrap;
}

.wiki-detail-title {
  margin: 10px 0 0;
  font-size: 24px;
  line-height: 1.4;
  font-weight: 600;
  color: var(--text-1);
}

.wiki-detail-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 14px;
  margin-top: 8px;
  font-size: 12px;
  color: var(--text-3);
}

.wiki-detail-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 14px;
}

.wiki-detail-tag-list {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 12px;
}

.wiki-detail-tag {
  font-size: 12px;
  color: var(--text-3);
}

/* 正文排版：限制图片与表格溢出，保留编辑器输出的行高与段落间距 */
.wiki-detail-content {
  margin-top: 20px;
  font-size: 14px;
  line-height: 1.8;
  color: var(--text-1);
  word-break: break-word;
}

.wiki-detail-content :deep(img) {
  max-width: 100%;
  height: auto;
}

.wiki-detail-content :deep(table) {
  border-collapse: collapse;
  width: 100%;
  margin: 12px 0;
}

.wiki-detail-content :deep(th),
.wiki-detail-content :deep(td) {
  border: 1px solid var(--rich-table-border);
  padding: 6px 10px;
}

.wiki-detail-content :deep(th) {
  background: var(--rich-table-header-bg);
}

.wiki-detail-content :deep(blockquote) {
  margin: 12px 0;
  padding: 8px 12px;
  border-left: 3px solid var(--line-color);
  color: var(--text-2);
}

.wiki-detail-content :deep(pre) {
  padding: 12px;
  border-radius: 6px;
  background: var(--fill-2);
  overflow: auto;
}
</style>
