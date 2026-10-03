<script setup lang="ts">
import { NButton, NIcon, NRate, NTag } from 'naive-ui';

interface Book {
  id: string | number;
  bookName: string;
  author?: string;
  coverImage?: string;
  description?: string;
  categoryName?: string;
  rating?: number;
  readCount?: number;
  favoriteCount?: number;
  isNew?: boolean;
}

withDefaults(
  defineProps<{
    book: Book;
    compact?: boolean;
    rank?: number;
    showActions?: boolean;
  }>(),
  {
    compact: false,
    rank: 0,
    showActions: false
  }
);

defineEmits(['click', 'read', 'favorite']);

const formatCount = (count?: number) => {
  if (!count) return '0';
  if (count >= 10000) return `${(count / 10000).toFixed(1)}w`;
  if (count >= 1000) return `${(count / 1000).toFixed(1)}k`;
  return count.toString();
};

const formatRating = (rating?: number) => {
  return (rating || 0).toFixed(1);
};
</script>

<template>
  <div
    class="book-card"
    :class="[{ compact }]"
    role="button"
    tabindex="0"
    @click="$emit('click')"
    @keydown.enter.prevent="$event.currentTarget?.click()"
    @keydown.space.prevent="$event.currentTarget?.click()"
  >
    <div class="card-cover">
      <img :src="book.coverImage || '/placeholder-book.png'" :alt="book.bookName" />
      <div class="cover-overlay">
        <NButton type="primary" size="small" @click.stop="$emit('read', book)">立即阅读</NButton>
      </div>
      <div v-if="book.isNew" class="cover-badge">新书</div>
      <div v-if="rank" class="cover-rank">{{ rank }}</div>
    </div>
    <div class="card-info">
      <h3 class="book-title">{{ book.bookName }}</h3>
      <p class="book-author">{{ book.author || '未知作者' }}</p>
      <div v-if="!compact" class="book-rating">
        <NRate :value="book.rating || 0" readonly size="small" />
        <span class="rating-value">{{ formatRating(book.rating) }}</span>
      </div>
      <div v-if="!compact" class="book-stats">
        <span class="stat-item">
          <NIcon aria-hidden="true"><EyeIcon /></NIcon>
          {{ formatCount(book.readCount) }}
        </span>
        <span class="stat-item">
          <NIcon aria-hidden="true"><HeartIcon /></NIcon>
          {{ formatCount(book.favoriteCount) }}
        </span>
      </div>
      <div v-if="!compact && book.categoryName" class="book-tags">
        <NTag size="small" type="info">{{ book.categoryName }}</NTag>
      </div>
    </div>
    <div v-if="showActions" class="card-actions">
      <NButton size="small" @click.stop="$emit('read', book)">阅读</NButton>
      <NButton size="small" type="primary" ghost @click.stop="$emit('favorite', book)">
        <template #icon>
          <NIcon aria-hidden="true"><HeartOutlineIcon /></NIcon>
        </template>
      </NButton>
    </div>
  </div>
</template>

<style scoped>
.book-card {
  background: rgb(var(--container-bg-color));
  border-radius: 12px;
  overflow: hidden;
  cursor: pointer;
  transition:
    transform 0.3s,
    opacity 0.3s,
    background-color 0.3s,
    border-color 0.3s,
    color 0.3s,
    box-shadow 0.3s;
}

.book-card:hover {
  transform: translateY(-4px);
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.1);
}

.book-card.compact {
  display: flex;
  flex-direction: row;
  padding: 12px;
  gap: 12px;
}

.book-card.compact:hover {
  transform: translateX(4px);
}

.card-cover {
  position: relative;
  aspect-ratio: 3/4;
  border-radius: 8px;
  overflow: hidden;
  background: #e6e6e6;
}

.book-card.compact .card-cover {
  width: 80px;
  height: 106px;
  aspect-ratio: auto;
  flex-shrink: 0;
}

.card-cover img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  transition: transform 0.3s;
}

.book-card:hover .card-cover img {
  transform: scale(1.05);
}

.cover-overlay {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(0, 0, 0, 0.4);
  opacity: 0;
  transition: opacity 0.3s;
}

.book-card:hover .cover-overlay {
  opacity: 1;
}

.cover-badge {
  position: absolute;
  top: 8px;
  left: 8px;
  padding: 4px 8px;
  background: linear-gradient(135deg, #667eea, #764ba2);
  color: #fff;
  font-size: 11px;
  font-weight: 600;
  border-radius: 4px;
}

.cover-rank {
  position: absolute;
  top: 8px;
  right: 8px;
  width: 24px;
  height: 24px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: linear-gradient(135deg, #ffd700, #ffb800);
  color: #fff;
  font-size: 12px;
  font-weight: 700;
  border-radius: 50%;
}

.card-info {
  padding: 12px;
}

.book-card.compact .card-info {
  flex: 1;
  padding: 0;
  display: flex;
  flex-direction: column;
  justify-content: center;
  min-width: 0;
}

.book-title {
  font-size: 14px;
  font-weight: 600;
  color: #333;
  margin: 0 0 6px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.book-card.compact .book-title {
  font-size: 13px;
  margin-bottom: 4px;
}

.book-author {
  font-size: 12px;
  color: #667eea;
  margin: 0 0 8px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.book-card.compact .book-author {
  font-size: 11px;
  margin-bottom: 6px;
}

.book-rating {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-bottom: 8px;
}

.rating-value {
  font-size: 12px;
  color: #ff9800;
  font-weight: 500;
}

.book-stats {
  display: flex;
  gap: 12px;
  margin-bottom: 8px;
}

.stat-item {
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 11px;
  color: #999;
}

.book-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.card-actions {
  display: flex;
  gap: 8px;
  padding: 0 12px 12px;
}

.card-actions :deep(.n-button) {
  flex: 1;
}
</style>
