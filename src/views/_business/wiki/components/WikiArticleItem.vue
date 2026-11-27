<script setup lang="ts">
/**
 * 百科文档列表行（首页 / 空间页 / 我的 / 治理页共用）。
 *
 * 20261127-chenweihua：展示与操作解耦——操作按钮由父级通过 #actions 插槽注入，
 * 本组件只负责点击打开（emit open）与样式，避免各页重复排版、又各自实现权限判断。
 * 排序/过滤全部由后端完成，这里不做任何数据加工。
 */
import type { WikiArticleVO } from '@/types/api/wiki';
import { WIKI_STATUS_TEXT, relativeTime } from '../shared';

interface Props {
  article: WikiArticleVO;
  /** 跨空间列表（首页/治理页）显示空间名 */
  showSpace?: boolean;
}

withDefaults(defineProps<Props>(), { showSpace: false });

const emit = defineEmits<{ open: [id: string] }>();
</script>

<template>
  <div
    class="wiki-item"
    role="button"
    tabindex="0"
    @click="emit('open', article.id)"
    @keydown.enter="emit('open', article.id)"
  >
    <div class="wiki-item-main">
      <div class="wiki-item-title">
        <span v-if="article.topFlag === '1'" class="wiki-flag top">置顶</span>
        <span v-if="article.essenceFlag === '1'" class="wiki-flag essence">精华</span>
        <span v-if="article.status !== 'published'" class="wiki-flag" :class="article.status">
          {{ WIKI_STATUS_TEXT[article.status] }}
        </span>
        <span class="wiki-item-title-text">{{ article.title }}</span>
      </div>

      <div v-if="article.summary" class="wiki-item-summary">{{ article.summary }}</div>

      <div class="wiki-item-meta">
        <span v-if="showSpace && article.spaceName" class="wiki-item-space">{{ article.spaceName }}</span>
        <span v-if="article.categoryName">{{ article.categoryName }}</span>
        <span>{{ article.authorName || '未知作者' }}</span>
        <span>{{ relativeTime(article.publishTime || article.createTime) }}</span>
        <span>阅读 {{ article.readCount }}</span>
        <span>赞 {{ article.likeCount }}</span>
        <span v-if="article.tags.length" class="wiki-item-tags">
          <em v-for="tag in article.tags.slice(0, 3)" :key="tag">#{{ tag }}</em>
        </span>
      </div>
    </div>

    <div class="wiki-item-actions" @click.stop>
      <slot name="actions" />
    </div>
  </div>
</template>

<style scoped>
.wiki-item {
  display: flex;
  gap: 12px;
  padding: 14px 16px;
  border-bottom: 1px solid var(--line-color);
  cursor: pointer;
  transition: background 0.15s;
}

.wiki-item:hover {
  background: var(--fill-2);
}

.wiki-item-main {
  flex: 1;
  min-width: 0;
}

.wiki-item-title {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 15px;
  font-weight: 600;
  color: var(--text-1);
  line-height: 1.4;
}

.wiki-item-title-text {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.wiki-flag {
  flex: none;
  padding: 0 6px;
  border-radius: 4px;
  font-size: 11px;
  font-weight: 500;
  line-height: 18px;
  color: var(--text-2);
  background: var(--fill-3);
}

.wiki-flag.top {
  color: #d03050;
  background: var(--danger-soft);
}

.wiki-flag.essence {
  color: #d48806;
  background: var(--warn-soft);
}

.wiki-flag.draft {
  color: #d48806;
  background: var(--warn-soft);
}

.wiki-flag.archived {
  color: var(--text-3);
  background: var(--fill-3);
}

.wiki-item-summary {
  margin-top: 4px;
  font-size: 13px;
  color: var(--text-2);
  line-height: 1.6;
  display: -webkit-box;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
  overflow: hidden;
}

.wiki-item-meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
  margin-top: 6px;
  font-size: 12px;
  color: var(--text-3);
}

.wiki-item-space {
  color: rgb(var(--primary-color));
}

.wiki-item-tags em {
  margin-right: 6px;
  font-style: normal;
  color: var(--text-3);
}

.wiki-item-actions {
  flex: none;
  display: flex;
  align-items: center;
  gap: 6px;
}
</style>
