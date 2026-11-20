<!--
  20261006-chenweihua
  ArticleListViewer — 文章列表
  支持分页、封面、来源、浏览量
-->
<script setup lang="ts">
/**
 * 20261006-chenweihua
 * ArticleListViewer — 文章列表
 */
import { computed, ref } from 'vue';
import PanelHeader from '../shared/PanelHeader.vue';
import { formatViews } from '../../../utils/biz/statusMap';
import type { ArticleListConfig } from '../../../types/business';
import { resolveBizList, resolveBizValue } from '../../../core/data/bizData';

interface Props {
  config: ArticleListConfig;
  width?: number;
  height?: number;
}

const props = withDefaults(defineProps<Props>(), {
  width: 400,
  height: 400
});

defineEmits<{
  (e: 'more', action: unknown): void;
}>();

const currentPage = ref(1);
const pageSize = computed(() => resolveBizValue(props.config, 'pageSize', { mock: 5 }) ?? 5);
// 20261013-chenweihua：见 AppViewer 同类改动，`|| []` 换成带类型守卫的取值。
type ArticleItem = NonNullable<ArticleListConfig['articles']>[number];
const articles = computed(() => resolveBizList<ArticleItem>(props.config, 'articles'));

const totalPages = computed(() => Math.ceil(articles.value.length / pageSize.value));

const displayList = computed(() => {
  const start = (currentPage.value - 1) * pageSize.value;
  return articles.value.slice(start, start + pageSize.value);
});

function handleClick(article: { url?: string }) {
  if (article.url) window.open(article.url, '_blank');
}

function handleImgError(e: Event) {
  (e.target as HTMLImageElement).style.display = 'none';
}
</script>

<template>
  <div class="article-list-viewer" :style="{ width: width + 'px', height: height + 'px' }">
    <PanelHeader
      :title="config.title"
      :show-title="config.showBuiltinTitle"
      :more="config.builtinMore"
      @more="$emit('more', $event)"
    />
    <div class="article-list-viewer__list">
      <a
        v-for="article in displayList"
        :key="article.id"
        class="article-list-viewer__item"
        :href="article.url || '#'"
        @click.prevent="handleClick(article)"
      >
        <div v-if="article.cover" class="article-list-viewer__cover">
          <img :src="article.cover" loading="lazy" @error="handleImgError" />
        </div>
        <div class="article-list-viewer__body">
          <h5 class="article-list-viewer__title">{{ article.title }}</h5>
          <div class="article-list-viewer__meta">
            <span v-if="article.source">{{ article.source }}</span>
            <span v-if="article.date">{{ article.date }}</span>
            <span v-if="article.views" class="article-list-viewer__views">
              <i class="i-lucide-eye" />
              {{ formatViews(article.views) }}
            </span>
          </div>
        </div>
      </a>
    </div>
    <!-- 20261009-chenweihua：空状态提示 -->
    <div v-if="displayList.length === 0" class="article-list-viewer__empty">
      <i class="i-lucide-inbox" />
      <span>暂无文章</span>
    </div>
    <div v-if="totalPages > 1" class="article-list-viewer__pager">
      <button
        v-for="p in totalPages"
        :key="p"
        type="button"
        :class="{ 'is-active': currentPage === p }"
        @click="currentPage = p"
      >
        {{ p }}
      </button>
    </div>
  </div>
</template>

<style scoped>
.article-list-viewer {
  width: 100%;
  height: 100%;
  background: rgb(var(--container-bg-color, 255 255 255));
  border-radius: 8px;
  overflow: hidden;
  display: flex;
  flex-direction: column;
}
.article-list-viewer__list {
  flex: 1;
  overflow-y: auto;
  padding: 0 16px 16px;
}
.article-list-viewer__item {
  display: flex;
  gap: 12px;
  padding: 12px 0;
  border-bottom: 1px solid #f3f4f6;
  text-decoration: none;
  cursor: pointer;
}
.article-list-viewer__item:last-child {
  border-bottom: none;
}
.article-list-viewer__cover {
  flex-shrink: 0;
  width: 80px;
  height: 60px;
  border-radius: 6px;
  overflow: hidden;
  background: #f3f4f6;
}
.article-list-viewer__cover img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}
.article-list-viewer__body {
  flex: 1;
  min-width: 0;
}
.article-list-viewer__title {
  margin: 0 0 6px;
  font-size: 14px;
  font-weight: 500;
  color: #111827;
  line-height: 1.4;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.article-list-viewer__meta {
  display: flex;
  gap: 12px;
  font-size: 12px;
  color: #9ca3af;
}
.article-list-viewer__views {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  margin-left: auto;
}
.article-list-viewer__views i {
  width: 14px;
  height: 14px;
}
.article-list-viewer__pager {
  display: flex;
  justify-content: center;
  gap: 6px;
  padding: 12px;
  border-top: 1px solid #f3f4f6;
}
.article-list-viewer__pager button {
  min-width: 28px;
  height: 28px;
  padding: 0 8px;
  font-size: 13px;
  color: #6b7280;
  background: #f9fafb;
  border: 1px solid #e5e7eb;
  border-radius: 6px;
  cursor: pointer;
  transition: all 0.15s;
}
.article-list-viewer__pager button.is-active {
  background: #2563eb;
  color: #fff;
  border-color: #2563eb;
}
</style>
