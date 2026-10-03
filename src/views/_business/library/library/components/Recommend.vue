<script setup lang="ts">
interface RecommendItem {
  id: string;
  title: string;
  cover?: string;
  thumbnailPath?: string;
  author?: string;
  authorName?: string;
  viewCount?: number;
  [key: string]: any;
}

defineProps<{
  recommendList?: RecommendItem[];
}>();

const getImageUrl = (path: string) => {
  if (!path) return '/placeholder.png';
  if (path.startsWith('http')) return path;
  return `/api${path}`;
};

const goDetail = (id: string) => {
  window.open(`/library/detail/${id}`, '_blank');
};
</script>

<template>
  <div class="recommend">
    <div class="recommend-box">
      <div class="box-left">
        <div class="recommend-title">
          <span class="icon-tuijian"></span>
          <span class="title-text">为你推荐</span>
        </div>
        <div class="recommend-list">
          <div
            v-for="(item, i) in recommendList"
            :key="i"
            class="recommend-item"
            role="button"
            tabindex="0"
            @click="goDetail(item.id)"
            @keydown.enter.prevent="$event.currentTarget?.click()"
            @keydown.space.prevent="$event.currentTarget?.click()"
          >
            <div class="item-img">
              <img :src="getImageUrl(item.cover || item.thumbnailPath)" :alt="item.title" />
            </div>
            <div class="item-info">
              <div class="item-title">{{ item.title }}</div>
              <div class="item-meta">
                <span class="author">{{ item.authorName || item.author || '匿名' }}</span>
                <span class="dot">·</span>
                <span class="views">{{ item.viewCount || 0 }}阅读</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.recommend {
  margin-top: 30px;
}

.recommend-box {
  background: rgb(var(--container-bg-color));
  border-radius: 10px;
  padding: 24px;
}

.box-left {
  width: 100%;
}

.recommend-title {
  display: flex;
  align-items: center;
  margin-bottom: 20px;
}

.icon-tuijian {
  width: 18px;
  height: 18px;
  background: #4e80fd;
  border-radius: 4px;
}

.title-text {
  font-size: 18px;
  font-weight: 600;
  color: #222222;
  margin-left: 10px;
}

.recommend-list {
  display: flex;
  flex-wrap: wrap;
  gap: 20px;
}

.recommend-item {
  display: flex;
  cursor: pointer;
  width: calc(50% - 10px);
}

.item-img {
  width: 100px;
  height: 68px;
  border-radius: 8px;
  overflow: hidden;
  background: #f0f0f0;
  flex-shrink: 0;
}

.item-img img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.item-info {
  flex: 1;
  margin-left: 12px;
  display: flex;
  flex-direction: column;
  justify-content: center;
}

.item-title {
  font-size: 14px;
  color: #333333;
  line-height: 1.4;
  overflow: hidden;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  line-clamp: 2;
  -webkit-box-orient: vertical;
  margin-bottom: 8px;
}

.item-meta {
  font-size: 12px;
  color: #999999;
  display: flex;
  align-items: center;
}

.dot {
  margin: 0 4px;
}
</style>
