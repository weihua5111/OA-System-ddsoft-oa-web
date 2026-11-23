<script lang="ts" setup>
import { computed, ref, watch } from 'vue';
import type { ArticleListConfig } from '@/views/design/types/businessContainer';
import { defaultArticleListConfig } from '@/views/design/types/businessContainer';

const props = defineProps<{
  config: ArticleListConfig;
  width: number;
  height: number;
}>();

// 模拟 30 条数据
const mockArticles = Array.from({ length: 30 }).map((_, index) => {
  const id = index + 1;
  return {
    id: `art_${id}`,
    title:
      index % 5 === 0
        ? '关于举办第8期证券公司党建引领文化建设交流会的通知'
        : index % 5 === 1
          ? '中国互联网金融协会 中国银行业协会 中国证券业协会 中国证券投资基金...'
          : index % 5 === 2
            ? '中国证券业协会信息系统运维管理办法（2026-2027）项目竞争性磋商公告'
            : index % 5 === 3
              ? '关于举办嘉兴地区证券经营机构合规管理与反洗钱业务培训班的通知'
              : '关于举办第8期服务业新生代人才发展路做好金融"五篇大文章"的通知',
    date: `2025-12-${String(30 - (index % 20)).padStart(2, '0')}`
  };
});

// 分页状态
const currentPage = ref(1);

// 每页条数
const pageSize = computed(() => {
  return props.config?.pageSize || defaultArticleListConfig.pageSize || 10;
});

// 总页数
const totalPages = computed(() => {
  return Math.ceil(mockArticles.length / pageSize.value);
});

// 当前展示的文章
const displayArticles = computed(() => {
  const start = (currentPage.value - 1) * pageSize.value;
  const end = start + pageSize.value;
  return mockArticles.slice(start, end);
});

// 间隔线样式
const itemStyle = computed(() => {
  const showDivider = props.config.showDivider ?? defaultArticleListConfig.showDivider;

  if (!showDivider) {
    return { borderBottom: 'none' };
  }

  return {
    borderBottomWidth: `${props.config.dividerWidth || 1}px`,
    borderBottomStyle: props.config.dividerStyle || 'dashed',
    borderBottomColor: props.config.dividerColor || '#f0f0f0'
  };
});

// 切换分页
const changePage = (page: number) => {
  if (page >= 1 && page <= totalPages.value) {
    currentPage.value = page;
  }
};

// 监听 pageSize 变化，重新置页
watch(pageSize, () => {
  currentPage.value = 1;
});

const handleArticleClick = (article: any) => {
  // 20261019-chenweihua-原 console.log 已随控制台降噪移除，保留空实现
};
</script>

<template>
  <div class="article-viewer">
    <div class="article-list">
      <div
        v-for="article in displayArticles"
        :key="article.id"
        class="article-item"
        :style="itemStyle"
        role="button"
        tabindex="0"
        @click="handleArticleClick(article)"
        @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
        @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
      >
        <div class="article-title" :title="article.title">{{ article.title }}</div>
        <div class="article-date">{{ article.date }}</div>
      </div>
    </div>

    <!-- 分页器 -->
    <div v-if="totalPages > 1" class="article-pagination">
      <div
        class="page-btn"
        :class="{ disabled: currentPage === 1 }"
        role="button"
        tabindex="0"
        @click="changePage(currentPage - 1)"
        @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
        @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
      >
        <svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor">
          <path d="M15.41 7.41L14 6l-6 6 6 6 1.41-1.41L10.83 12z" />
        </svg>
      </div>
      <div class="page-info">{{ currentPage }} / {{ totalPages }}</div>
      <div
        class="page-btn"
        :class="{ disabled: currentPage === totalPages }"
        role="button"
        tabindex="0"
        @click="changePage(currentPage + 1)"
        @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
        @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
      >
        <svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor">
          <path d="M10 6L8.59 7.41 13.17 12l-4.58 4.59L10 18l6-6z" />
        </svg>
      </div>
    </div>
  </div>
</template>

<style lang="scss" scoped>
.article-viewer {
  width: 100%;
  height: 100%;
  background: rgb(var(--container-bg-color, 255 255 255));
  overflow: hidden;
  display: flex;
  flex-direction: column;
}

.article-list {
  flex: 1;
  overflow-y: auto;
  padding: 12px 20px;
}

.article-item {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 14px 0;
  cursor: pointer;
  transition: all 0.2s;

  &:hover {
    background-color: #f9f9f9;

    .article-title {
      color: #409eff;
    }
  }

  &:last-child {
    border-bottom: none !important;
  }
}

.article-title {
  flex: 1;
  width: 0;
  font-size: 14px;
  color: var(--text-1, rgb(26, 26, 26));
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  margin-right: 20px;
  line-height: 1.5;
}

.article-date {
  font-size: 14px;
  color: #666;
  flex-shrink: 0;
  width: 100px;
  text-align: right;
  font-family: Arial, sans-serif;
}

.article-pagination {
  display: flex;
  justify-content: center;
  align-items: center;
  padding: 8px 0 12px;
  gap: 12px;
  border-top: 1px solid #f5f7fa;

  .page-btn {
    width: 28px;
    height: 28px;
    display: flex;
    align-items: center;
    justify-content: center;
    background: var(--fill-2, rgb(247, 248, 250));
    color: var(--text-2, rgb(102, 102, 102));
    cursor: pointer;
    transition: all 0.2s;

    &:hover:not(.disabled) {
      background: #ecf5ff;
      color: #409eff;
    }

    &.disabled {
      opacity: 0.5;
      cursor: not-allowed;
    }
  }

  .page-info {
    font-size: 13px;
    color: var(--text-2, rgb(102, 102, 102));
    min-width: 40px;
    text-align: center;
  }
}
</style>
