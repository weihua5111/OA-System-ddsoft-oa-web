<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import { NButton, NCarousel, NIcon, NRate, useMessage } from 'naive-ui';
import { fetchLibraryBookList } from '@/service/api/market';
import { getLocale } from '@/utils/format';

interface Book {
  id: string | number;
  bookName: string;
  author?: string;
  coverImage?: string;
  rating?: number;
  createTime?: string;
}

defineEmits(['more']);

const router = useRouter();
const message = useMessage();

const carouselRef = ref();
const newBooks = ref<Book[]>([]);
const loading = ref(false);

const prevSlide = () => {
  carouselRef.value?.prev();
};

const nextSlide = () => {
  carouselRef.value?.next();
};

const formatDate = (dateStr?: string) => {
  if (!dateStr) return '刚刚入库';
  const date = new Date(dateStr);
  const now = new Date();
  const diff = now.getTime() - date.getTime();
  const days = Math.floor(diff / (1000 * 60 * 60 * 24));

  if (days === 0) return '今日入库';
  if (days === 1) return '昨日入库';
  if (days < 7) return `${days}天前入库`;
  if (days < 30) return `${Math.floor(days / 7)}周前入库`;
  return `${date.toLocaleDateString(getLocale(), { month: 'short', day: 'numeric' })}入库`;
};

const loadNewBooks = async () => {
  loading.value = true;
  try {
    const res = await fetchLibraryBookList({ sortBy: 'createTime', pageSize: 8 });
    if (res && res.list && res.list.length > 0) {
      newBooks.value = res.list;
    } else {
      newBooks.value = generateMockBooks();
    }
  } catch (error) {
    newBooks.value = generateMockBooks();
  } finally {
    loading.value = false;
  }
};

const generateMockBooks = (): Book[] => {
  const bookData = [
    { name: '深入理解Java虚拟机', author: '周志明' },
    { name: 'Rust编程之道', author: '张汉东' },
    { name: 'Go语言设计与实现', author: '雨痕' },
    { name: 'TypeScript进阶之路', author: '刘海苹' },
    { name: 'Kotlin核心编程', author: '宋锐' },
    { name: 'Flutter实战', author: '刘亚勤' },
    { name: 'React进阶之路', author: '徐超' },
    { name: 'Node.js全栈开发', author: '吴恩娇' }
  ];

  return bookData.map((data, i) => ({
    id: `new-book-${i + 1}`,
    bookName: data.name,
    author: data.author,
    coverImage: '',
    rating: 4 + Math.random() * 0.5,
    createTime: new Date(Date.now() - Math.random() * 7 * 24 * 60 * 60 * 1000).toISOString()
  }));
};

const handleClick = (book: Book) => {
  router.push(`/market/library/detail/${book.id}`);
};

const formatRating = (rating?: number) => {
  return (rating || 0).toFixed(1);
};

onMounted(() => {
  loadNewBooks();
});
</script>

<template>
  <div class="new-book">
    <div class="new-header">
      <div class="section-title">
        <span class="icon">✨</span>
        <span>新书上架</span>
      </div>
      <div class="carousel-controls">
        <NButton quaternary circle size="small" @click="prevSlide">
          <template #icon>
            <NIcon aria-hidden="true"><ChevronBackIcon /></NIcon>
          </template>
        </NButton>
        <NButton quaternary circle size="small" @click="nextSlide">
          <template #icon>
            <NIcon aria-hidden="true"><ChevronForwardIcon /></NIcon>
          </template>
        </NButton>
      </div>
    </div>

    <div class="carousel-wrapper">
      <NCarousel
        ref="carouselRef"
        :slides-per-view="4"
        :space-between="16"
        :loop="true"
        :show-arrow="false"
        :show-dots="false"
      >
        <div
          v-for="book in newBooks"
          :key="book.id"
          class="book-slide"
          role="button"
          tabindex="0"
          @click="handleClick(book)"
          @keydown.enter.prevent="$event.currentTarget?.click()"
          @keydown.space.prevent="$event.currentTarget?.click()"
        >
          <div class="book-cover">
            <img :src="book.coverImage || '/placeholder-book.png'" :alt="book.bookName" />
            <div class="new-badge">
              <span class="badge-text">新书</span>
            </div>
          </div>
          <div class="book-info">
            <h4 class="book-title">{{ book.bookName }}</h4>
            <p class="book-author">{{ book.author }}</p>
            <div class="book-meta">
              <NRate :value="book.rating || 0" readonly size="tiny" />
              <span class="rating">{{ formatRating(book.rating) }}</span>
            </div>
            <div class="book-date">
              <NIcon aria-hidden="true"><CalendarIcon /></NIcon>
              {{ formatDate(book.createTime) }}
            </div>
          </div>
        </div>
      </NCarousel>
    </div>
  </div>
</template>

<style scoped>
.new-book {
  background: rgb(var(--container-bg-color));
  border-radius: 12px;
  padding: 20px;
}

.new-header {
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

.carousel-controls {
  display: flex;
  gap: 8px;
}

.carousel-wrapper {
  margin: 0 -10px;
}

.book-slide {
  padding: 0 10px;
  cursor: pointer;
}

.book-cover {
  position: relative;
  aspect-ratio: 3/4;
  border-radius: 12px;
  overflow: hidden;
  background: #e6e6e6;
  margin-bottom: 12px;
  transition:
    transform 0.3s,
    box-shadow 0.3s;
}

.book-slide:hover .book-cover {
  transform: translateY(-4px);
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.15);
}

.book-cover img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.new-badge {
  position: absolute;
  top: 8px;
  left: 8px;
  padding: 4px 10px;
  background: linear-gradient(135deg, #667eea, #764ba2);
  border-radius: 4px;
}

.badge-text {
  color: #fff;
  font-size: 11px;
  font-weight: 600;
}

.book-info {
  text-align: left;
}

.book-title {
  font-size: 14px;
  font-weight: 500;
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

.book-meta {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-bottom: 8px;
}

.rating {
  font-size: 12px;
  color: #ff9800;
}

.book-date {
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 11px;
  color: #999;
}

/* 响应式 */
@media (max-width: 768px) {
  .carousel-wrapper :deep(.n-carousel) {
    padding: 0;
  }

  .carousel-wrapper :deep(.n-carousel__slides) {
    padding: 0 40px;
  }
}
</style>
