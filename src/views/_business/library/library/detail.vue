<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import {
  NBreadcrumb,
  NBreadcrumbItem,
  NButton,
  NCard,
  NEmpty,
  NIcon,
  NModal,
  NRate,
  NTag,
  useDialog,
  useMessage
} from 'naive-ui';
import {
  type BookItem,
  type Chapter,
  favoriteBook,
  fetchBookChapters,
  fetchBookDetail,
  fetchBookList,
  unfavoriteBook
} from './api';

const router = useRouter();
const route = useRoute();
const message = useMessage();
const dialog = useDialog();

// 获取图书ID
const bookId = computed(() => route.params.id as string);

// 图书信息
const bookInfo = ref<BookItem>({
  id: '',
  bookName: '加载中...',
  author: '',
  description: ''
});

// 章节列表
const chapterList = ref<Chapter[]>([]);

// 相关推荐
const relatedBooks = ref<BookItem[]>([]);

// 热门书籍
const hotBooks = ref<BookItem[]>([]);

// 状态
const isFavorite = ref(false);
const showFullIntro = ref(false);
const allChaptersExpanded = ref(false);
const showAd = ref(true);

// 阅读弹窗
const showReaderModal = ref(false);
const currentChapterIndex = ref(0);
const currentChapterUrl = ref('');

// 分享弹窗
const showShareModal = ref(false);

// 计算属性
const hasPrevChapter = computed(() => currentChapterIndex.value > 0);
const hasNextChapter = computed(() => currentChapterIndex.value < chapterList.value.length - 1);

// 格式化数量
const formatCount = (count?: number) => {
  if (!count) return '0';
  if (count >= 10000) return `${(count / 10000).toFixed(1)}w`;
  if (count >= 1000) return `${(count / 1000).toFixed(1)}k`;
  return count.toString();
};

// 加载数据
onMounted(() => {
  loadBookDetail();
  loadChapters();
  loadRelatedBooks();
  loadHotBooks();
});

const loadBookDetail = async () => {
  try {
    const res = await fetchBookDetail(bookId.value);
    if (res) {
      bookInfo.value = {
        ...res,
        id: res.id || bookId.value
      };
    }
  } catch (error) {
    // 使用模拟数据
    bookInfo.value = generateMockBookInfo();
  }
};

const loadChapters = async () => {
  try {
    const res = await fetchBookChapters(bookId.value);
    if (res) {
      chapterList.value = res;
    }
  } catch (error) {
    // 使用模拟数据
    chapterList.value = generateMockChapters();
  }
};

const loadRelatedBooks = async () => {
  try {
    const res = await fetchBookList({ pageSize: 4 });
    if (res && res.list) {
      relatedBooks.value = res.list;
    }
  } catch (error) {
    relatedBooks.value = generateMockBooks(4);
  }
};

const loadHotBooks = async () => {
  try {
    const res = await fetchBookList({ sortBy: 'hot', pageSize: 5 });
    if (res && res.list) {
      hotBooks.value = res.list;
    }
  } catch (error) {
    hotBooks.value = generateMockBooks(5);
  }
};

// 生成模拟数据
const generateMockBookInfo = (): BookInfo => ({
  id: bookId.value,
  bookName: '深入理解Java虚拟机',
  author: '周志明',
  authorAvatar: '',
  authorTitle: '资深Java技术专家',
  authorBio: '周志明，资深Java技术专家，对Java虚拟机有深入研究，著有多本技术畅销书。',
  publisher: '机械工业出版社',
  publishDate: '2024-01',
  description: `本书第3版在第2版的基础上做了重大修订，内容更贴近实际，同时结合阿里巴巴与Oracle公司在Java虚拟机方面的一些实践，对Java虚拟机很多知识点做了深层次的讲解，并给出了大量案例。

全书共分为五大部分，围绕内存管理、执行子系统、程序编译与优化、高效并发等核心模块对JVM进行了全面而深入的分析，深刻揭示了JVM的工作原理。

第一部分（第1～6章）走近计算机底层，系统地介绍了计算机的硬件结构、Java虚拟机的发展历史、剖析了JVM的内部结构与执行引擎；
第二部分（第7～11章）讲解了class文件结构 class文件是Java技术体系的基础，也是深入学习JVM的基础，读者需要重点掌握class文件的结构，为后续的学习打下基础；
第三部分（第12～15章）讲解了类的加载、连接、初始化，以及字节码的执行；
第四部分（第16～20章）讲解了程序的编译与优化；
第五部分（第21～22章）讲解了高效并发相关的知识。

本书适合所有Java程序员、系统架构师、系统分析师以及希望理解JVM核心技术的读者阅读。`,
  coverUrl: '',
  rating: 4.8,
  readCount: 15860,
  favoriteCount: 2368,
  downloadCount: 896,
  tags: ['Java', 'JVM', '虚拟机', '后端开发'],
  isNew: false
});

const generateMockChapters = (): Chapter[] => {
  const chapterNames = [
    '第一章：走近Java',
    '第二章：Java内存区域与内存溢出异常',
    '第三章：垃圾收集器与内存分配策略',
    '第四章：虚拟机性能监控与故障处理工具',
    '第五章：调优案例分析与实战',
    '第六章：类文件结构',
    '第七章：虚拟机类加载机制',
    '第八章：虚拟机字节码执行引擎',
    '第九章：类加载及执行子系统的案例与实战',
    '第十章：前端编译与优化',
    '第十一章：后端编译与优化',
    '第十二章：Java内存模型',
    '第十三章：线程安全与锁优化'
  ];

  return chapterNames.map((name, index) => ({
    id: `chapter-${index + 1}`,
    title: name,
    pageCount: 15 + Math.floor(Math.random() * 20),
    duration: `${5 + Math.floor(Math.random() * 10)}分钟`,
    contentUrl: `/reader/${bookId.value}/chapter-${index + 1}`
  }));
};

const generateMockBooks = (count: number): BookInfo[] => {
  const books = [
    { name: 'Spring实战第5版', author: 'Craig Walls' },
    { name: 'Vue.js设计与实现', author: '霍春阳' },
    { name: 'Python编程：从入门到实践', author: 'Eric Matthes' },
    { name: '算法导论', author: 'Thomas H. Cormen' },
    { name: '重构改善既有代码', author: 'Martin Fowler' }
  ];

  return Array.from({ length: count }, (_, i) => ({
    id: `book-${i + 1}`,
    bookName: books[i % books.length].name,
    author: books[i % books.length].author,
    coverUrl: '',
    rating: 4 + Math.random()
  }));
};

// 导航
const goHome = () => router.push('/library');
const goList = () => router.push('/library/list');
const goToDetail = (id: string | number) => router.push(`/library/detail/${id}`);

// 操作
const toggleIntro = () => {
  showFullIntro.value = !showFullIntro.value;
};

const expandAllChapters = () => {
  allChaptersExpanded.value = !allChaptersExpanded.value;
  // 这里可以实现展开/收起逻辑
};

const handleRead = () => {
  if (chapterList.value.length > 0) {
    currentChapterIndex.value = 0;
    currentChapterUrl.value = chapterList.value[0].contentUrl || '';
    showReaderModal.value = true;
  } else {
    message.warning('暂无章节内容');
  }
};

const handleChapterClick = (chapter: Chapter) => {
  const index = chapterList.value.findIndex(c => c.id === chapter.id);
  if (index !== -1) {
    currentChapterIndex.value = index;
    currentChapterUrl.value = chapter.contentUrl || '';
    showReaderModal.value = true;
  }
};

const prevChapter = () => {
  if (hasPrevChapter.value) {
    currentChapterIndex.value--;
    currentChapterUrl.value = chapterList.value[currentChapterIndex.value].contentUrl || '';
  }
};

const nextChapter = () => {
  if (hasNextChapter.value) {
    currentChapterIndex.value++;
    currentChapterUrl.value = chapterList.value[currentChapterIndex.value].contentUrl || '';
  }
};

const handleFavorite = async () => {
  try {
    if (isFavorite.value) {
      await unfavoriteBook(bookId.value);
      isFavorite.value = false;
      message.success('已取消收藏');
    } else {
      await favoriteBook(bookId.value);
      isFavorite.value = true;
      message.success('收藏成功');
    }
  } catch (error) {
    // 模拟操作
    isFavorite.value = !isFavorite.value;
    message.success(isFavorite.value ? '收藏成功' : '已取消收藏');
  }
};

const handleDownload = () => {
  dialog.info({
    title: '下载提示',
    content: '确定要下载这本书吗？',
    positiveText: '确定',
    negativeText: '取消',
    onPositiveClick: () => {
      message.success('下载任务已添加到队列');
    }
  });
};

const handleShare = () => {
  showShareModal.value = true;
};

const shareToWechat = () => {
  message.info('请使用微信扫一扫');
  showShareModal.value = false;
};

const shareToWeibo = () => {
  message.info('分享到微博');
  showShareModal.value = false;
};

const shareToQQ = () => {
  message.info('分享到QQ');
  showShareModal.value = false;
};

const copyLink = () => {
  const url = window.location.href;
  navigator.clipboard.writeText(url).then(() => {
    message.success('链接已复制到剪贴板');
    showShareModal.value = false;
  });
};

const viewAuthorBooks = () => {
  router.push(`/library/search?author=${encodeURIComponent(bookInfo.value.author)}`);
};

const formatRating = (rating?: number) => {
  return rating?.toFixed(1) || '0.0';
};
</script>

<template>
  <div class="library-detail">
    <!-- 面包屑导航 -->
    <div class="breadcrumb">
      <NBreadcrumb>
        <NBreadcrumbItem @click="goHome">图书馆</NBreadcrumbItem>
        <NBreadcrumbItem @click="goList">图书列表</NBreadcrumbItem>
        <NBreadcrumbItem>{{ bookInfo.bookName }}</NBreadcrumbItem>
      </NBreadcrumb>
    </div>

    <div class="detail-container">
      <!-- 左侧内容区 -->
      <div class="detail-main">
        <!-- 图书信息头部 -->
        <NCard class="book-header-card" :bordered="false">
          <div class="book-header">
            <div class="book-cover">
              <img :src="bookInfo.coverUrl || '/placeholder-book.png'" :alt="bookInfo.bookName" class="cover-img" />
              <div v-if="bookInfo.isNew" class="cover-badge">新书上架</div>
            </div>
            <div class="book-info">
              <div v-if="bookInfo.tags && bookInfo.tags.length" class="book-tags">
                <NTag v-for="tag in bookInfo.tags" :key="tag" size="small" round>
                  {{ tag }}
                </NTag>
              </div>
              <h1 class="book-title">{{ bookInfo.bookName }}</h1>
              <div class="book-meta">
                <span class="author">
                  <NIcon aria-hidden="true"><PersonIcon /></NIcon>
                  {{ bookInfo.author }}
                </span>
                <span class="publisher">
                  <NIcon aria-hidden="true"><BusinessIcon /></NIcon>
                  {{ bookInfo.publisher || '未知出版社' }}
                </span>
                <span class="publish-date">
                  <NIcon aria-hidden="true"><CalendarIcon /></NIcon>
                  {{ bookInfo.publishDate || '2024-01' }}
                </span>
              </div>
              <div class="book-stats">
                <div class="stat-item">
                  <div class="stat-value">{{ formatRating(bookInfo.rating) }}</div>
                  <div class="stat-label">评分</div>
                  <NRate :value="bookInfo.rating || 0" readonly size="small" />
                </div>
                <div class="stat-item">
                  <div class="stat-value">{{ formatCount(bookInfo.readCount) }}</div>
                  <div class="stat-label">阅读</div>
                </div>
                <div class="stat-item">
                  <div class="stat-value">{{ formatCount(bookInfo.favoriteCount) }}</div>
                  <div class="stat-label">收藏</div>
                </div>
                <div class="stat-item">
                  <div class="stat-value">{{ formatCount(bookInfo.downloadCount) }}</div>
                  <div class="stat-label">下载</div>
                </div>
              </div>
              <div class="book-actions">
                <NButton type="primary" size="large" @click="handleRead">
                  <template #icon>
                    <NIcon aria-hidden="true"><BookIcon /></NIcon>
                  </template>
                  开始阅读
                </NButton>
                <NButton size="large" @click="handleFavorite">
                  <template #icon>
                    <NIcon aria-hidden="true">
                      <HeartOutlineIcon v-if="!isFavorite" />
                      <HeartIcon v-else />
                    </NIcon>
                  </template>
                  {{ isFavorite ? '已收藏' : '收藏' }}
                </NButton>
                <NButton size="large" @click="handleDownload">
                  <template #icon>
                    <NIcon aria-hidden="true"><DownloadIcon /></NIcon>
                  </template>
                  下载
                </NButton>
                <NButton size="large" @click="handleShare">
                  <template #icon>
                    <NIcon aria-hidden="true"><ShareIcon /></NIcon>
                  </template>
                  分享
                </NButton>
              </div>
            </div>
          </div>
        </NCard>

        <!-- 简介 -->
        <NCard class="intro-card" :bordered="false" title="图书简介">
          <template #header-extra>
            <NButton text type="primary" @click="toggleIntro">
              {{ showFullIntro ? '收起' : '展开' }}
              <template #icon>
                <NIcon aria-hidden="true">
                  <ChevronUpIcon v-if="showFullIntro" />
                  <ChevronDownIcon v-else />
                </NIcon>
              </template>
            </NButton>
          </template>
          <div class="intro-content" :class="[{ expanded: showFullIntro }]">
            <p>{{ bookInfo.description || '暂无简介' }}</p>
          </div>
        </NCard>

        <!-- 目录 -->
        <NCard class="chapter-card" :bordered="false" :title="`目录 (${chapterList.length})`">
          <template #header-extra>
            <NButton text type="primary" @click="expandAllChapters">
              {{ allChaptersExpanded ? '收起全部' : '展开全部' }}
            </NButton>
          </template>
          <div class="chapter-list">
            <div
              v-for="(chapter, index) in chapterList"
              :key="chapter.id"
              class="chapter-item"
              role="button"
              tabindex="0"
              @click="handleChapterClick(chapter)"
              @keydown.enter.prevent="$event.currentTarget?.click()"
              @keydown.space.prevent="$event.currentTarget?.click()"
            >
              <div class="chapter-number">{{ String(index + 1).padStart(2, '0') }}</div>
              <div class="chapter-content">
                <div class="chapter-title">{{ chapter.title }}</div>
                <div class="chapter-meta">
                  <span v-if="chapter.pageCount">{{ chapter.pageCount }}页</span>
                  <span v-if="chapter.duration">{{ chapter.duration }}</span>
                </div>
              </div>
              <div class="chapter-action">
                <NButton size="small" type="primary" ghost>阅读</NButton>
              </div>
            </div>
            <NEmpty v-if="chapterList.length === 0" description="暂无目录信息" />
          </div>
        </NCard>

        <!-- 相关推荐 -->
        <NCard class="related-card" :bordered="false" title="相关推荐">
          <div class="related-grid">
            <div
              v-for="book in relatedBooks"
              :key="book.id"
              class="related-item"
              role="button"
              tabindex="0"
              @click="goToDetail(book.id)"
              @keydown.enter.prevent="$event.currentTarget?.click()"
              @keydown.space.prevent="$event.currentTarget?.click()"
            >
              <div class="related-cover">
                <img :src="book.coverUrl || '/placeholder-book.png'" :alt="book.bookName" />
              </div>
              <div class="related-info">
                <h4 class="related-title">{{ book.bookName }}</h4>
                <p class="related-author">{{ book.author }}</p>
                <div class="related-rating">
                  <NRate :value="book.rating || 0" readonly size="tiny" />
                  <span>{{ formatRating(book.rating) }}</span>
                </div>
              </div>
            </div>
            <NEmpty v-if="relatedBooks.length === 0" description="暂无相关推荐" />
          </div>
        </NCard>
      </div>

      <!-- 右侧边栏 -->
      <div class="detail-sidebar">
        <!-- 作者信息 -->
        <NCard class="author-card" :bordered="false" title="作者简介">
          <div class="author-info">
            <div class="author-avatar">
              <img :src="bookInfo.authorAvatar || '/avatar-default.png'" :alt="bookInfo.author" />
            </div>
            <div class="author-detail">
              <h4 class="author-name">{{ bookInfo.author }}</h4>
              <p class="author-title">{{ bookInfo.authorTitle || '资深技术作者' }}</p>
            </div>
          </div>
          <div class="author-bio">
            {{ bookInfo.authorBio || '该作者暂无简介' }}
          </div>
          <template #footer>
            <NButton block @click="viewAuthorBooks">查看作者全部作品</NButton>
          </template>
        </NCard>

        <!-- 热门书籍 -->
        <NCard class="hot-card" :bordered="false" title="同类热门">
          <div class="hot-list">
            <div
              v-for="(book, index) in hotBooks"
              :key="book.id"
              class="hot-item"
              role="button"
              tabindex="0"
              @click="goToDetail(book.id)"
              @keydown.enter.prevent="$event.currentTarget?.click()"
              @keydown.space.prevent="$event.currentTarget?.click()"
            >
              <div class="hot-rank" :class="[`rank-${index + 1}`]">{{ index + 1 }}</div>
              <div class="hot-info">
                <h5 class="hot-title">{{ book.bookName }}</h5>
                <p class="hot-author">{{ book.author }}</p>
              </div>
            </div>
          </div>
        </NCard>

        <!-- 广告位 -->
        <NCard v-if="showAd" class="ad-card" :bordered="false">
          <div class="ad-content">
            <span class="ad-icon">📚</span>
            <p class="ad-text">海量图书，尽在图书馆</p>
            <NButton type="primary" block size="small">进入图书馆</NButton>
          </div>
        </NCard>
      </div>
    </div>

    <!-- 阅读弹窗 -->
    <NModal
      v-model:show="showReaderModal"
      preset="card"
      title="阅读"
      :style="{ width: '90%', maxWidth: '1200px', height: '90vh' }"
      :mask-closable="false"
    >
      <div class="reader-container">
        <iframe v-if="currentChapterUrl" :src="currentChapterUrl" frameborder="0" class="reader-frame"></iframe>
        <NEmpty v-else description="正在加载..." />
      </div>
      <template #footer>
        <div class="reader-footer">
          <NButton :disabled="!hasPrevChapter" @click="prevChapter">上一章</NButton>
          <span class="chapter-indicator">{{ currentChapterIndex + 1 }} / {{ chapterList.length }}</span>
          <NButton :disabled="!hasNextChapter" type="primary" @click="nextChapter">下一章</NButton>
        </div>
      </template>
    </NModal>

    <!-- 分享弹窗 -->
    <NModal v-model:show="showShareModal" preset="card" title="分享到" style="width: 400px">
      <div class="share-options">
        <div
          class="share-item"
          role="button"
          tabindex="0"
          @click="shareToWechat"
          @keydown.enter.prevent="$event.currentTarget?.click()"
          @keydown.space.prevent="$event.currentTarget?.click()"
        >
          <span class="share-icon">💬</span>
          <span>微信</span>
        </div>
        <div
          class="share-item"
          role="button"
          tabindex="0"
          @click="shareToWeibo"
          @keydown.enter.prevent="$event.currentTarget?.click()"
          @keydown.space.prevent="$event.currentTarget?.click()"
        >
          <span class="share-icon">📱</span>
          <span>微博</span>
        </div>
        <div
          class="share-item"
          role="button"
          tabindex="0"
          @click="shareToQQ"
          @keydown.enter.prevent="$event.currentTarget?.click()"
          @keydown.space.prevent="$event.currentTarget?.click()"
        >
          <span class="share-icon">💬</span>
          <span>QQ</span>
        </div>
        <div
          class="share-item"
          role="button"
          tabindex="0"
          @click="copyLink"
          @keydown.enter.prevent="$event.currentTarget?.click()"
          @keydown.space.prevent="$event.currentTarget?.click()"
        >
          <span class="share-icon">🔗</span>
          <span>复制链接</span>
        </div>
      </div>
    </NModal>
  </div>
</template>

<style scoped>
.library-detail {
  min-height: 100vh;
  background: var(--surface-bg-color);
  padding: 0 0 40px;
}

.breadcrumb {
  max-width: 1200px;
  margin: 0 auto;
  padding: 16px 0;
}

.detail-container {
  max-width: 1200px;
  margin: 0 auto;
  display: flex;
  gap: 24px;
  padding: 0 0 20px;
}

.detail-main {
  flex: 1;
  min-width: 0;
}

.detail-sidebar {
  width: 300px;
  flex-shrink: 0;
}

/* 图书头部卡片 */
.book-header-card {
  border-radius: 12px;
  margin-bottom: 20px;
}

.book-header {
  display: flex;
  gap: 24px;
}

.book-cover {
  position: relative;
  width: 200px;
  height: 280px;
  border-radius: 12px;
  overflow: hidden;
  background: #e6e6e6;
  flex-shrink: 0;
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.15);
}

.cover-img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.cover-badge {
  position: absolute;
  top: 12px;
  right: -24px;
  padding: 6px 24px;
  background: linear-gradient(135deg, #ff6b6b, #ee5a5a);
  color: #fff;
  font-size: 12px;
  transform: rotate(45deg);
}

.book-info {
  flex: 1;
  display: flex;
  flex-direction: column;
}

.book-tags {
  display: flex;
  gap: 8px;
  margin-bottom: 12px;
}

.book-title {
  font-size: 24px;
  font-weight: 600;
  color: #333;
  margin: 0 0 16px;
  line-height: 1.4;
}

.book-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 20px;
  margin-bottom: 20px;
  color: #666;
  font-size: 14px;
}

.book-meta span {
  display: flex;
  align-items: center;
  gap: 6px;
}

.book-stats {
  display: flex;
  gap: 32px;
  margin-bottom: 24px;
  padding: 20px;
  background: var(--hover-bg-color);
  border-radius: 12px;
}

.stat-item {
  text-align: center;
}

.stat-value {
  font-size: 20px;
  font-weight: 600;
  color: #333;
}

.stat-label {
  font-size: 12px;
  color: #999;
  margin: 4px 0;
}

.book-actions {
  display: flex;
  gap: 12px;
  margin-top: auto;
}

/* 简介卡片 */
.intro-card {
  border-radius: 12px;
  margin-bottom: 20px;
}

.intro-content {
  max-height: 120px;
  overflow: hidden;
  transition: max-height 0.3s;
}

.intro-content.expanded {
  max-height: 500px;
}

.intro-content p {
  margin: 0;
  line-height: 1.8;
  color: #666;
  font-size: 14px;
}

/* 章节卡片 */
.chapter-card {
  border-radius: 12px;
  margin-bottom: 20px;
}

.chapter-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.chapter-item {
  display: flex;
  align-items: center;
  padding: 12px 16px;
  background: var(--hover-bg-color);
  border-radius: 10px;
  cursor: pointer;
  transition:
    transform 0.3s,
    opacity 0.3s,
    background-color 0.3s,
    border-color 0.3s,
    color 0.3s,
    box-shadow 0.3s;
}

.chapter-item:hover {
  background: #f0f0f0;
  transform: translateX(4px);
}

.chapter-number {
  width: 36px;
  height: 36px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: #4e80fd;
  color: #fff;
  border-radius: 8px;
  font-weight: 600;
  font-size: 14px;
  margin-right: 16px;
}

.chapter-content {
  flex: 1;
  min-width: 0;
}

.chapter-title {
  font-size: 14px;
  font-weight: 500;
  color: #333;
  margin-bottom: 4px;
}

.chapter-meta {
  display: flex;
  gap: 16px;
  font-size: 12px;
  color: #999;
}

.chapter-action {
  margin-left: 16px;
}

/* 相关推荐 */
.related-card {
  border-radius: 12px;
}

.related-grid {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 16px;
}

.related-item {
  cursor: pointer;
  transition:
    transform 0.3s,
    opacity 0.3s,
    background-color 0.3s,
    border-color 0.3s,
    color 0.3s,
    box-shadow 0.3s;
}

.related-item:hover {
  transform: translateY(-4px);
}

.related-cover {
  aspect-ratio: 3/4;
  border-radius: 10px;
  overflow: hidden;
  background: #e6e6e6;
  margin-bottom: 10px;
}

.related-cover img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.related-title {
  font-size: 13px;
  font-weight: 500;
  color: #333;
  margin: 0 0 4px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.related-author {
  font-size: 11px;
  color: #999;
  margin: 0 0 6px;
}

.related-rating {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  color: #ff9800;
}

/* 侧边栏卡片 */
.detail-sidebar > .n-card {
  border-radius: 12px;
  margin-bottom: 20px;
}

/* 作者卡片 */
.author-card :deep(.n-card-header) {
  padding-bottom: 12px;
}

.author-info {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 16px;
}

.author-avatar {
  width: 56px;
  height: 56px;
  border-radius: 50%;
  overflow: hidden;
  background: #e6e6e6;
}

.author-avatar img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.author-name {
  font-size: 16px;
  font-weight: 600;
  color: #333;
  margin: 0 0 4px;
}

.author-title {
  font-size: 12px;
  color: #999;
  margin: 0;
}

.author-bio {
  font-size: 13px;
  color: #666;
  line-height: 1.6;
}

/* 热门卡片 */
.hot-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.hot-item {
  display: flex;
  align-items: center;
  gap: 12px;
  cursor: pointer;
  transition:
    transform 0.3s,
    opacity 0.3s,
    background-color 0.3s,
    border-color 0.3s,
    color 0.3s,
    box-shadow 0.3s;
}

.hot-item:hover {
  transform: translateX(4px);
}

.hot-rank {
  width: 24px;
  height: 24px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: #e6e6e6;
  border-radius: 6px;
  font-size: 12px;
  font-weight: 600;
  color: #666;
}

.hot-rank.rank-1 {
  background: linear-gradient(135deg, #ffd700, #ffb800);
  color: #fff;
}

.hot-rank.rank-2 {
  background: linear-gradient(135deg, #c0c0c0, #a8a8a8);
  color: #fff;
}

.hot-rank.rank-3 {
  background: linear-gradient(135deg, #cd7f32, #b87333);
  color: #fff;
}

.hot-info {
  flex: 1;
  min-width: 0;
}

.hot-title {
  font-size: 13px;
  font-weight: 500;
  color: #333;
  margin: 0 0 2px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.hot-author {
  font-size: 11px;
  color: #999;
  margin: 0;
}

/* 广告卡片 */
.ad-card :deep(.n-card__content) {
  padding: 24px;
  text-align: center;
}

.ad-content {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
}

.ad-icon {
  font-size: 40px;
}

.ad-text {
  margin: 0;
  font-size: 14px;
  color: #666;
}

/* 阅读器 */
.reader-container {
  height: calc(90vh - 120px);
  border-radius: 8px;
  overflow: hidden;
}

.reader-frame {
  width: 100%;
  height: 100%;
  border: none;
}

.reader-footer {
  display: flex;
  justify-content: center;
  align-items: center;
  gap: 24px;
}

.chapter-indicator {
  font-size: 14px;
  color: #666;
}

/* 分享 */
.share-options {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 16px;
}

.share-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  padding: 16px;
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

.share-item:hover {
  background: var(--surface-bg-color);
}

.share-icon {
  font-size: 28px;
}

.share-item span:last-child {
  font-size: 12px;
  color: #666;
}

/* 响应式 */
@media (max-width: 1024px) {
  .detail-container {
    flex-direction: column;
  }

  .detail-sidebar {
    width: 100%;
    display: grid;
    grid-template-columns: repeat(2, 1fr);
    gap: 20px;
  }

  .related-grid {
    grid-template-columns: repeat(2, 1fr);
  }
}

@media (max-width: 768px) {
  .book-header {
    flex-direction: column;
    align-items: center;
    text-align: center;
  }

  .book-meta {
    justify-content: center;
  }

  .book-stats {
    justify-content: center;
  }

  .book-actions {
    flex-wrap: wrap;
    justify-content: center;
  }

  .detail-sidebar {
    grid-template-columns: 1fr;
  }

  .related-grid {
    grid-template-columns: repeat(2, 1fr);
  }
}
</style>
