<script setup lang="ts">
import { onMounted, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import { NButton, NEmpty, NIcon, NRate, NSpin } from 'naive-ui';
import { fetchLibraryBookRanking } from '@/service/api/market';

interface Book {
  id: string | number;
  bookName: string;
  author?: string;
  coverImage?: string;
  rating?: number;
  readCount?: number;
  favoriteCount?: number;
  weekReadCount?: number;
  monthReadCount?: number;
}

const router = useRouter();

const rankTabs = [
  { label: '总榜', value: 'hot' },
  { label: '周榜', value: 'week' },
  { label: '月榜', value: 'month' }
];

const activeRankType = ref('hot');
const rankList = ref<Book[]>([]);
const loading = ref(false);

const formatCount = (count?: number) => {
  if (!count) return '0';
  if (count >= 10000) return `${(count / 10000).toFixed(1)}w`;
  if (count >= 1000) return `${(count / 1000).toFixed(1)}k`;
  return count.toString();
};

const getTrendText = (book: Book) => {
  const counts = [book.weekReadCount || book.readCount, book.monthReadCount || book.readCount];
  const avg = counts.reduce((a, b) => a + b, 0) / counts.length;
  if (book.readCount > avg * 1.5) return '飙升';
  return '热门';
};

const loadRankList = async () => {
  loading.value = true;
  try {
    const res = await fetchLibraryBookRanking(activeRankType.value as 'hot' | 'new' | 'favorite');
    if (res && res.length > 0) {
      rankList.value = res.slice(0, 10);
    } else {
      rankList.value = generateMockBooks();
    }
  } catch (error) {
    rankList.value = generateMockBooks();
  } finally {
    loading.value = false;
  }
};

const generateMockBooks = (): Book[] => {
  const bookData = [
    { name: '深入理解Java虚拟机', author: '周志明' },
    { name: 'Spring实战第5版', author: 'Craig Walls' },
    { name: 'Vue.js设计与实现', author: '霍春阳' },
    { name: 'Python编程', author: 'Eric Matthes' },
    { name: '算法导论', author: 'Thomas H. Cormen' },
    { name: '重构改善既有代码', author: 'Martin Fowler' },
    { name: '代码整洁之道', author: 'Robert C. Martin' },
    { name: '设计模式', author: 'Gang of Four' },
    { name: 'Redis设计与实现', author: '黄健宏' },
    { name: 'MySQL必知必会', author: 'Baron Schwartz' }
  ];

  return bookData.map((data, i) => ({
    id: `rank-book-${i + 1}`,
    bookName: data.name,
    author: data.author,
    coverImage: '',
    rating: 4 + Math.random() * 0.8,
    readCount: 15000 - i * 1200 + Math.floor(Math.random() * 500),
    favoriteCount: 3000 - i * 250 + Math.floor(Math.random() * 100),
    weekReadCount: 800 - i * 60,
    monthReadCount: 2500 - i * 200
  }));
};

const handleTabChange = (value: string) => {
  activeRankType.value = value;
  loadRankList();
};

const handleClick = (book: Book) => {
  router.push(`/market/library/detail/${book.id}`);
};

watch(activeRankType, () => {
  loadRankList();
});

onMounted(() => {
  loadRankList();
});

const formatRating = (rating?: number) => {
  return (rating || 0).toFixed(1);
};
</script>

<template>
  <div class="rank-book">
    <div class="rank-header">
      <div class="section-title">
        <span class="icon">🏆</span>
        <span>排行榜</span>
      </div>
    </div>

    <!-- 榜单类型切换 -->
    <div class="rank-tabs">
      <span
        v-for="tab in rankTabs"
        :key="tab.value"
        class="rank-tab"
        :class="[{ active: activeRankType === tab.value }]"
        role="button"
        tabindex="0"
        @click="handleTabChange(tab.value)"
        @keydown.enter.prevent="$event.currentTarget?.click()"
        @keydown.space.prevent="$event.currentTarget?.click()"
      >
        {{ tab.label }}
      </span>
    </div>

    <!-- 排行榜内容 -->
    <div class="rank-content">
      <div
        v-for="(book, index) in rankList"
        :key="book.id"
        class="rank-item"
        :class="[{ top: index < 3 }]"
        role="button"
        tabindex="0"
        @click="handleClick(book)"
        @keydown.enter.prevent="$event.currentTarget?.click()"
        @keydown.space.prevent="$event.currentTarget?.click()"
      >
        <div class="rank-num" :class="[`rank-${index + 1}`]">{{ index + 1 }}</div>
        <div class="item-cover">
          <img :src="book.coverImage || '/placeholder-book.png'" :alt="book.bookName" />
        </div>
        <div class="item-info">
          <h4 class="item-title">{{ book.bookName }}</h4>
          <p class="item-author">{{ book.author }}</p>
          <div class="item-meta">
            <div class="meta-rating">
              <NRate :value="book.rating || 0" readonly size="tiny" />
              <span>{{ formatRating(book.rating) }}</span>
            </div>
            <div class="meta-stat">
              <NIcon aria-hidden="true"><EyeIcon /></NIcon>
              {{ formatCount(book.readCount) }}
            </div>
          </div>
        </div>
        <div v-if="index < 3" class="item-trend">
          <div class="trend-badge" :class="[`trend-${index + 1}`]">
            <span>{{ getTrendText(book) }}</span>
          </div>
        </div>
      </div>

      <NEmpty v-if="rankList.length === 0 && !loading" description="暂无数据" />

      <div v-if="loading" class="loading-wrapper">
        <NSpin size="large" />
      </div>
    </div>

    <!-- 查看更多 -->
    <div v-if="rankList.length > 0" class="rank-footer">
      <NButton text type="primary" @click="$emit('more')">
        查看完整榜单
        <template #icon>
          <NIcon aria-hidden="true"><ArrowDownIcon /></NIcon>
        </template>
      </NButton>
    </div>
  </div>
</template>

<style scoped>
.rank-book {
  background: rgb(var(--container-bg-color));
  border-radius: 12px;
  padding: 20px;
}

.rank-header {
  margin-bottom: 16px;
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

.rank-tabs {
  display: flex;
  gap: 8px;
  margin-bottom: 20px;
  padding: 4px;
  background: var(--hover-bg-color);
  border-radius: 8px;
}

.rank-tab {
  flex: 1;
  text-align: center;
  padding: 8px 16px;
  border-radius: 6px;
  font-size: 13px;
  color: #666;
  cursor: pointer;
  transition:
    transform 0.2s,
    opacity 0.2s,
    background-color 0.2s,
    border-color 0.2s,
    color 0.2s,
    box-shadow 0.2s;
}

.rank-tab:hover {
  color: #667eea;
}

.rank-tab.active {
  background: #667eea;
  color: #fff;
}

.rank-content {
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

.rank-item.top {
  background: rgb(var(--container-bg-color));
  border: 1px solid #f0f0f0;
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

.rank-num.rank-1 {
  background: linear-gradient(135deg, #ffd700, #ffb800);
  color: #fff;
}

.rank-num.rank-2 {
  background: linear-gradient(135deg, #c0c0c0, #a8a8a8);
  color: #fff;
}

.rank-num.rank-3 {
  background: linear-gradient(135deg, #cd7f32, #b87333);
  color: #fff;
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
  color: #667eea;
  margin: 0 0 6px;
}

.item-meta {
  display: flex;
  align-items: center;
  gap: 12px;
}

.meta-rating {
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 11px;
  color: #ff9800;
}

.meta-stat {
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 11px;
  color: #999;
}

.item-trend {
  flex-shrink: 0;
}

.trend-badge {
  padding: 4px 8px;
  border-radius: 4px;
  font-size: 11px;
  font-weight: 500;
}

.trend-1 {
  background: linear-gradient(135deg, #ffd700, #ffb800);
  color: #fff;
}

.trend-2 {
  background: linear-gradient(135deg, #c0c0c0, #a8a8a8);
  color: #fff;
}

.trend-3 {
  background: linear-gradient(135deg, #cd7f32, #b87333);
  color: #fff;
}

.loading-wrapper {
  display: flex;
  justify-content: center;
  padding: 40px 0;
}

.rank-footer {
  display: flex;
  justify-content: center;
  margin-top: 20px;
  padding-top: 16px;
  border-top: 1px solid #f0f0f0;
}

/* 响应式 */
@media (max-width: 480px) {
  .item-meta {
    flex-direction: column;
    align-items: flex-start;
    gap: 4px;
  }
}
</style>
