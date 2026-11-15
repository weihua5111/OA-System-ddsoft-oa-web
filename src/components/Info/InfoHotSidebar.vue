<script setup lang="ts">
/**
 * InfoHotSidebar - 信息平台热门文章（右侧）
 * 展示 Top N 热门文章，点击跳详情
 */
import { useRouter } from 'vue-router';
import type { InfoArticle } from '@/service/api/info/types';
import { activateByKeyboard, stripHtml } from '@/utils/info';

const props = defineProps<Props>();

defineOptions({ name: 'InfoHotSidebar' });

/** 组件入参 */
interface Props {
  /** 热门文章列表 */
  list: InfoArticle[];
}

const router = useRouter();

/** 跳转文章详情 */
function goDetail(id: string) {
  router.push(`/info/news/detail/${id}`);
}

/** 前三名高亮样式 */
function rankClass(index: number) {
  return index < 3 ? 'rank-top' : '';
}
</script>

<template>
  <div class="info-hot-sidebar">
    <div class="sidebar-title">
      <span class="title-dot" />
      热门文章
    </div>
    <NSpin :show="false">
      <div
        v-for="(item, index) in props.list"
        :key="item.id"
        class="hot-item"
        role="button"
        tabindex="0"
        @click="goDetail(item.id)"
        @keydown.enter.prevent="activateByKeyboard($event)"
        @keydown.space.prevent="activateByKeyboard($event)"
      >
        <span class="hot-rank" :class="rankClass(index)">{{ index + 1 }}</span>
        <div class="hot-info">
          <div class="hot-title">{{ item.articleTitle }}</div>
          <div class="hot-summary">{{ stripHtml(item.articleContent, 40) }}</div>
        </div>
      </div>
      <NEmpty v-if="props.list.length === 0" description="暂无热门" size="small" />
    </NSpin>
  </div>
</template>

<style scoped>
.sidebar-title {
  display: flex;
  align-items: center;
  font-size: 15px;
  font-weight: 600;
  padding: 12px 16px 10px;
  border-bottom: 1px solid var(--line-color);
}

.title-dot {
  width: 4px;
  height: 14px;
  border-radius: 2px;
  background: #2b5de9;
  margin-right: 8px;
}

.hot-item {
  display: flex;
  align-items: flex-start;
  padding: 10px 16px;
  cursor: pointer;
  border-bottom: 1px solid #f7f7f7;
  transition: background 0.2s;
}

.hot-item:hover {
  background: var(--hover-bg-color);
}

.hot-rank {
  flex-shrink: 0;
  width: 20px;
  height: 20px;
  line-height: 20px;
  text-align: center;
  border-radius: 4px;
  font-size: 12px;
  color: var(--text-3);
  background: var(--fill-3);
  margin-right: 10px;
  margin-top: 2px;
}

.hot-rank.rank-top {
  background: #2b5de9;
  color: #fff;
}

.hot-info {
  min-width: 0;
}

.hot-title {
  font-size: 13px;
  font-weight: 500;
  color: var(--text-1);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.hot-summary {
  font-size: 12px;
  color: var(--text-3);
  margin-top: 2px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
</style>
