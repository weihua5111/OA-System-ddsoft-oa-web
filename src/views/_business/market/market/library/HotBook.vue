<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import { NButton, NIcon, NRate, useMessage } from 'naive-ui';
import { fetchLibraryBookRanking } from '@/service/api/market';

interface Book {
  id: string | number;
  bookName: string;
  author?: string;
  coverImage?: string;
  rating?: number;
  readCount?: number;
  favoriteCount?: number;
}

defineEmits(['more']);

const router = useRouter();
const message = useMessage();

const books = ref<Book[]>([]);
const loading = ref(false);

const topThreeBooks = computed(() => books.value.slice(0, 3));
const restBooks = computed(() => books.value.slice(3, 10));

const formatCount = (count?: number) => {
  if (!count) return '0';
  if (count >= 10000) return `${(count / 10000).toFixed(1)}w`;
  if (count >= 1000) return `${(count / 1000).toFixed(1)}k`;
  return count.toString();
};

const loadHotBooks = async () => {
  loading.value = true;
  try {
    const res = await fetchLibraryBookRanking('hot');
    if (res && res.length > 0) {
      books.value = res;
    } else {
      books.value = generateMockBooks();
    }
  } catch (error) {
    books.value = generateMockBooks();
  } finally {
    loading.value = false;
  }
};

const generateMockBooks = (): Book[] => {
  const bookData = [
    { name: '深入理解Java虚拟机', author: '周志明', rating: 4.8 },
    { name: 'Spring实战第5版', author: 'Craig Walls', rating: 4.7 },
    { name: 'Vue.js设计与实现', author: '霍春阳', rating: 4.9 },
    { name: 'Python编程：从入门到实践', author: 'Eric Matthes', rating: 4.6 },
    { name: '算法导论', author: 'Thomas H. Cormen', rating: 4.5 },
    { name: '重构改善既有代码', author: 'Martin Fowler', rating: 4.7 },
    { name: '代码整洁之道', author: 'Robert C. Martin', rating: 4.6 },
    { name: '设计模式', author: 'Gang of Four', rating: 4.8 },
    { name: 'Redis设计与实现', author: '黄健宏', rating: 4.7 },
    { name: 'MySQL必知必会', author: 'Baron Schwartz', rating: 4.5 }
  ];

  return bookData.map((data, i) => ({
    id: `book-${i + 1}`,
    bookName: data.name,
    author: data.author,
    coverImage: '',
    rating: data.rating,
    readCount: 10000 - i * 800 + Math.floor(Math.random() * 500),
    favoriteCount: 2000 - i * 150 + Math.floor(Math.random() * 100)
  }));
};

const handleClick = (book: Book) => {
  router.push(`/market/library/detail/${book.id}`);
};

onMounted(() => {
  loadHotBooks();
});

const formatRating = (rating?: number) => {
  return (rating || 0).toFixed(1);
};
</script>

<template>
  <div class="hot-book">
    <div class="hot-header">
      <div class="section-title">
        <span class="icon">🔥</span>
        <span>热门图书</span>
      </div>
      <NButton text type="primary" @click="$emit('more')">
        查看更多
        <template #icon>
          <NIcon aria-hidden="true"><ArrowForwardIcon /></NIcon>
        </template>
      </NButton>
    </div>

    <!-- 前三名大卡片 -->
    <div class="top-books">
      <div
        v-for="(book, index) in topThreeBooks"
        :key="book.id"
        class="top-card"
        :class="[`rank-${index + 1}`]"
        role="button"
        tabindex="0"
        @click="handleClick(book)"
        @keydown.enter.prevent="$event.currentTarget?.click()"
        @keydown.space.prevent="$event.currentTarget?.click()"
      >
        <div class="rank-badge">
          <span class="rank-number">{{ index + 1 }}</span>
          <span class="rank-label">{{ ['冠', '亚', '季'][index] }}</span>
        </div>
        <div class="book-cover">
          <img :src="book.coverImage || '/placeholder-book.png'" :alt="book.bookName" />
        </div>
        <div class="book-info">
          <h3 class="book-title">{{ book.bookName }}</h3>
          <p class="book-author">{{ book.author }}</p>
          <div class="book-rating">
            <NRate :value="book.rating || 0" readonly size="small" />
            <span class="rating-value">{{ formatRating(book.rating) }}</span>
          </div>
          <div class="book-stats">
            <span>
              <NIcon aria-hidden="true"><EyeIcon /></NIcon>
              {{ formatCount(book.readCount) }}
            </span>
          </div>
        </div>
      </div>
    </div>

    <!-- 其他排名 -->
    <div class="rank-list">
      <div
        v-for="(book, index) in restBooks"
        :key="book.id"
        class="rank-item"
        role="button"
        tabindex="0"
        @click="handleClick(book)"
        @keydown.enter.prevent="$event.currentTarget?.click()"
        @keydown.space.prevent="$event.currentTarget?.click()"
      >
        <div class="rank-num">{{ index + 4 }}</div>
        <div class="item-cover">
          <img :src="book.coverImage || '/placeholder-book.png'" :alt="book.bookName" />
        </div>
        <div class="item-info">
          <h4 class="item-title">{{ book.bookName }}</h4>
          <p class="item-author">{{ book.author }}</p>
          <div class="item-stats">
            <span>
              <NIcon aria-hidden="true"><EyeIcon /></NIcon>
              {{ formatCount(book.readCount) }}
            </span>
            <span>
              <NIcon aria-hidden="true"><HeartIcon /></NIcon>
              {{ formatCount(book.favoriteCount) }}
            </span>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.hot-book {
  background: rgb(var(--container-bg-color));
  border-radius: 12px;
  padding: 20px;
}

.hot-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 20px;
}

.section-title {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 18px;
  font-weight: 600;
  color: #333;
}

.icon {
  font-size: 22px;
}

/* 前三名 */
.top-books {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 16px;
  margin-bottom: 20px;
}

.top-card {
  position: relative;
  padding: 16px;
  background: var(--hover-bg-color);
  border-radius: 12px;
  cursor: pointer;
  transition:
    transform 0.3s,
    opacity 0.3s,
    background-color 0.3s,
    border-color 0.3s,
    color 0.3s,
    box-shadow 0.3s;
}

.top-card:hover {
  transform: translateY(-4px);
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.1);
}

.top-card.rank-1 {
  background: linear-gradient(135deg, #fff9e6, #fff3cc);
  border: 2px solid #ffd700;
}

.top-card.rank-2 {
  background: linear-gradient(135deg, #f5f5f5, #e8e8e8);
  border: 2px solid #c0c0c0;
}

.top-card.rank-3 {
  background: linear-gradient(135deg, #fff5f0, #ffe8dc);
  border: 2px solid #cd7f32;
}

.rank-badge {
  position: absolute;
  top: -8px;
  left: 16px;
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 4px 12px;
  border-radius: 8px 8px 0 0;
}

.rank-1 .rank-badge {
  background: linear-gradient(135deg, #ffd700, #ffb800);
}

.rank-2 .rank-badge {
  background: linear-gradient(135deg, #c0c0c0, #a8a8a8);
}

.rank-3 .rank-badge {
  background: linear-gradient(135deg, #cd7f32, #b87333);
}

.rank-number {
  font-size: 20px;
  font-weight: 700;
  color: #fff;
  line-height: 1;
}

.rank-label {
  font-size: 10px;
  color: #fff;
}

.book-cover {
  width: 100%;
  aspect-ratio: 3/4;
  border-radius: 8px;
  overflow: hidden;
  background: #e6e6e6;
  margin-bottom: 12px;
}

.book-cover img {
  width: 100%;
  height: 100%;
  object-fit: cover;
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

.book-author {
  font-size: 12px;
  color: #667eea;
  margin: 0 0 8px;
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
  font-size: 11px;
  color: #999;
}

.book-stats span {
  display: flex;
  align-items: center;
  gap: 4px;
}

/* 其他排名 */
.rank-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.rank-item {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px;
  background: var(--hover-bg-color);
  border-radius: 10px;
  cursor: pointer;
  transition:
    transform 0.2s,
    opacity 0.2s,
    background-color 0.2s,
    border-color 0.2s,
    color 0.2s,
    box-shadow 0.2s;
}

.rank-item:hover {
  background: #f0f0f0;
  transform: translateX(4px);
}

.rank-num {
  width: 28px;
  height: 28px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: #e6e6e6;
  border-radius: 6px;
  font-size: 14px;
  font-weight: 600;
  color: #666;
  flex-shrink: 0;
}

.item-cover {
  width: 50px;
  height: 66px;
  border-radius: 6px;
  overflow: hidden;
  background: #e6e6e6;
  flex-shrink: 0;
}

.item-cover img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.item-info {
  flex: 1;
  min-width: 0;
}

.item-title {
  font-size: 13px;
  font-weight: 500;
  color: #333;
  margin: 0 0 4px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.item-author {
  font-size: 11px;
  color: #999;
  margin: 0 0 6px;
}

.item-stats {
  display: flex;
  gap: 12px;
  font-size: 11px;
  color: #999;
}

.item-stats span {
  display: flex;
  align-items: center;
  gap: 4px;
}

/* 响应式 */
@media (max-width: 768px) {
  .top-books {
    grid-template-columns: 1fr;
  }

  .top-card {
    display: flex;
    gap: 16px;
  }

  .top-card .book-cover {
    width: 100px;
    height: 133px;
    margin-bottom: 0;
  }
}
</style>
