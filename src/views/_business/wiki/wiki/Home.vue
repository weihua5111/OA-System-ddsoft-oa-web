<script setup lang="ts">
import { computed, h, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import {
  NAvatar,
  NButton,
  NCard,
  NEmpty,
  NGi,
  NGrid,
  NIcon,
  NInput,
  NInputGroup,
  NPagination,
  NTag,
  useMessage
} from 'naive-ui';
import {
  BusinessOutline,
  ChevronForwardOutline,
  ConstructOutline,
  CreateOutline,
  EyeOutline,
  FastFoodOutline,
  GlobeOutline,
  HardwareChipOutline,
  LeafOutline,
  LibraryOutline,
  SearchOutline
} from '@vicons/ionicons5';
import { fetchWikiCategoryList, fetchWikiEntryList } from '@/service/api/market';

const router = useRouter();
const message = useMessage();

// 搜索与筛选
const searchKeyword = ref('');
const activeCategory = ref('all');
const pageNo = ref(1);
const pageSize = ref(12);
const totalCount = ref(0);
const loading = ref(false);

// 数据列表
const entryList = ref<any[]>([]);
const categoryList = ref<any[]>([
  { id: 'all', name: '全部', count: 0, icon: 'globe' },
  { id: 'tech', name: 'IT技术', count: 0, icon: 'chip' },
  { id: 'biz', name: '企业管理', count: 0, icon: 'business' },
  { id: 'industry', name: '行业知识', count: 0, icon: 'library' },
  { id: 'life', name: '生活百科', count: 0, icon: 'food' },
  { id: 'other', name: '其他', count: 0, icon: 'construct' }
]);

// 热搜标签
const hotTags = ref(['JavaScript', 'Vue3', 'TypeScript', '微服务', 'Docker', 'Kubernetes']);

// 排行榜
const rankingList = ref<any[]>([]);

// 最新词条
const latestList = ref<any[]>([]);

// 分页
const totalPages = computed(() => Math.ceil(totalCount.value / pageSize.value));
const currentCategoryName = computed(() => {
  const cat = categoryList.value.find(c => c.id === activeCategory.value);
  return cat ? cat.name : '全部词条';
});

// 初始化
onMounted(() => {
  loadCategoryList();
  loadEntryList();
  loadRankingList();
  loadLatestList();
});

// 加载分类列表
const loadCategoryList = async () => {
  try {
    const res = await fetchWikiCategoryList();
    if (res && res.length > 0) {
      categoryList.value = res.map((item: any) => ({
        id: item.id,
        name: item.categoryName,
        count: item.entryCount || 0,
        icon: 'globe'
      }));
      categoryList.value.unshift({ id: 'all', name: '全部', count: 0, icon: 'globe' });
    }
  } catch (error) {
    console.error('加载分类失败', error);
  }
};

// 加载词条列表
const loadEntryList = async () => {
  loading.value = true;
  try {
    const res = await fetchWikiEntryList({
      keyword: searchKeyword.value || undefined,
      categoryId: activeCategory.value === 'all' ? undefined : activeCategory.value,
      pageNo: pageNo.value,
      pageSize: pageSize.value
    });
    if (res) {
      entryList.value = res.list || res.records || [];
      totalCount.value = res.total || 0;
    }
  } catch (error) {
    message.error('加载词条列表失败');
  } finally {
    loading.value = false;
  }
};

// 加载排行榜
const loadRankingList = async () => {
  try {
    const res = await fetchWikiEntryList({ pageNo: 1, pageSize: 10 });
    if (res) {
      rankingList.value = (res.list || res.records || []).slice(0, 10);
    }
  } catch (error) {
    console.error('加载排行榜失败', error);
  }
};

// 加载最新词条
const loadLatestList = async () => {
  try {
    const res = await fetchWikiEntryList({ pageNo: 1, pageSize: 8 });
    if (res) {
      latestList.value = res.list || res.records || [];
    }
  } catch (error) {
    console.error('加载最新词条失败', error);
  }
};

// 搜索
const handleSearch = () => {
  pageNo.value = 1;
  loadEntryList();
};

// 标签点击
const handleTagClick = (tag: string) => {
  searchKeyword.value = tag;
  handleSearch();
};

// 分类切换
const handleCategoryChange = (categoryId: string) => {
  activeCategory.value = categoryId;
  pageNo.value = 1;
  loadEntryList();
};

// 分页切换
const handlePageChange = (page: number) => {
  pageNo.value = page;
  loadEntryList();
  window.scrollTo({ top: 0, behavior: 'smooth' });
};

// 跳转详情
const goToDetail = (id: string | number) => {
  router.push(`/wiki/detail/${id}`);
};

// 跳转创建
const goToCreate = () => {
  router.push('/wiki/add');
};

// 获取分类图标
const getCategoryIcon = (iconName: string) => {
  const iconMap: Record<string, any> = {
    chip: HardwareChipOutline,
    business: BusinessOutline,
    library: LibraryOutline,
    food: FastFoodOutline,
    construct: ConstructOutline,
    leaf: LeafOutline,
    globe: GlobeOutline
  };
  return iconMap[iconName] || GlobeOutline;
};

// 获取排行样式
const getRankClass = (index: number) => {
  if (index === 0) return 'rank-gold';
  if (index === 1) return 'rank-silver';
  if (index === 2) return 'rank-bronze';
  return '';
};

// 去除HTML标签
const stripHtml = (html: string) => {
  if (!html) return '';
  return `${html.replace(/<[^>]+>/g, '').substring(0, 100)}...`;
};

// 格式化日期
const formatDate = (date: string) => {
  if (!date) return '';
  return date.split(' ')[0];
};

// 相对时间
const formatRelativeTime = (date: string) => {
  if (!date) return '';
  const now = new Date();
  const target = new Date(date);
  const diff = now.getTime() - target.getTime();
  const days = Math.floor(diff / (1000 * 60 * 60 * 24));
  if (days === 0) return '今天';
  if (days === 1) return '昨天';
  if (days < 7) return `${days}天前`;
  if (days < 30) return `${Math.floor(days / 7)}周前`;
  return `${Math.floor(days / 30)}月前`;
};

// 头像文字
const getAvatarText = (name: string) => {
  if (!name) return '?';
  return name.substring(0, 1).toUpperCase();
};
</script>

<template>
  <div class="wiki-home-container">
    <!-- 搜索区域 -->
    <div class="search-section">
      <div class="search-header">
        <h1 class="search-title">知识百科</h1>
        <p class="search-subtitle">探索知识，分享智慧</p>
      </div>
      <div class="search-box">
        <NInput
          v-model:value="searchKeyword"
          size="large"
          placeholder="搜索词条标题、内容..."
          clearable
          @keyup.enter="handleSearch"
        >
          <template #prefix>
            <NIcon aria-hidden="true">
              <NIcon aria-hidden="true"><SearchOutline /></NIcon>
            </NIcon>
          </template>
        </NInput>
        <NButton type="primary" size="large" @click="handleSearch">搜索</NButton>
      </div>
      <div class="hot-tags">
        <span class="hot-label">热搜词：</span>
        <NTag v-for="tag in hotTags" :key="tag" size="small" round class="hot-tag" @click="handleTagClick(tag)">
          {{ tag }}
        </NTag>
      </div>
    </div>

    <!-- 主内容区 -->
    <NGrid :cols="4" :x-gap="24" :y-gap="24" class="main-content">
      <!-- 左侧边栏 -->
      <NGi :span="1">
        <!-- 分类导航 -->
        <NCard class="sidebar-card" title="百科分类" :bordered="false">
          <div class="category-list">
            <div
              v-for="item in categoryList"
              :key="item.id"
              class="category-item"
              :class="[{ active: activeCategory === item.id }]"
              role="button"
              tabindex="0"
              @click="handleCategoryChange(item.id)"
              @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
              @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
            >
              <NIcon size="18" :color="activeCategory === item.id ? '#667eea' : '#666'" aria-hidden="true">
                <component :is="getCategoryIcon(item.icon)" />
              </NIcon>
              <span class="category-name">{{ item.name }}</span>
              <span class="category-count">{{ item.count }}</span>
            </div>
          </div>
        </NCard>

        <!-- 贡献入口 -->
        <NCard class="sidebar-card contribute-card" :bordered="false">
          <div class="contribute-content">
            <NIcon size="48" color="#667eea" aria-hidden="true">
              <NIcon aria-hidden="true"><CreateOutline /></NIcon>
            </NIcon>
            <h4>编辑词条</h4>
            <p>完善内容，共享知识</p>
            <NButton type="primary" block @click="goToCreate">开始编辑</NButton>
          </div>
        </NCard>
      </NGi>

      <!-- 中间内容 -->
      <NGi :span="2">
        <!-- 词条列表 -->
        <NCard class="content-card" :bordered="false">
          <template #header>
            <div class="list-header">
              <span class="list-title">{{ currentCategoryName }}</span>
              <NButton text type="primary" @click="handleCategoryChange('all')">
                查看全部
                <template #icon>
                  <NIcon aria-hidden="true">
                    <NIcon aria-hidden="true"><ChevronForwardOutline /></NIcon>
                  </NIcon>
                </template>
              </NButton>
            </div>
          </template>

          <div v-loading="loading" class="entry-list">
            <NEmpty v-if="!loading && entryList.length === 0" description="暂无词条" />
            <div v-else class="entry-grid">
              <div
                v-for="item in entryList"
                :key="item.id"
                class="entry-card"
                role="button"
                tabindex="0"
                @click="goToDetail(item.id)"
                @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
                @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
              >
                <div class="entry-header">
                  <NTag size="small" :bordered="false" type="info">{{ item.categoryName || '未分类' }}</NTag>
                  <span class="entry-version">v{{ item.version || 1 }}</span>
                </div>
                <h3 class="entry-title">{{ item.entryTitle }}</h3>
                <p class="entry-summary">{{ stripHtml(item.entryContent) }}</p>
                <div class="entry-footer">
                  <div class="entry-author">
                    <NAvatar size="small" :src="item.userPhoto" round>
                      {{ getAvatarText(item.userName) }}
                    </NAvatar>
                    <span>{{ item.userName || '匿名' }}</span>
                  </div>
                  <span class="entry-time">{{ formatDate(item.updateTime) }}</span>
                </div>
              </div>
            </div>
          </div>

          <!-- 分页 -->
          <div v-if="totalCount > 0" class="pagination">
            <NPagination
              v-model:page="pageNo"
              :page-count="totalPages"
              :page-slot="5"
              show-quick-jumper
              @update:page="handlePageChange"
            />
          </div>
        </NCard>
      </NGi>

      <!-- 右侧边栏 -->
      <NGi :span="1">
        <!-- 热搜排行榜 -->
        <NCard class="sidebar-card ranking-card" title="热搜排行" :bordered="false">
          <div class="ranking-list">
            <div
              v-for="(item, index) in rankingList"
              :key="item.id"
              class="ranking-item"
              role="button"
              tabindex="0"
              @click="goToDetail(item.id)"
              @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
              @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
            >
              <span class="rank-number" :class="[getRankClass(index)]">{{ index + 1 }}</span>
              <div class="rank-content">
                <span class="rank-title">{{ item.entryTitle }}</span>
                <span class="rank-count">
                  <NIcon size="12" aria-hidden="true">
                    <NIcon aria-hidden="true"><EyeOutline /></NIcon>
                  </NIcon>
                  {{ item.readCount || 0 }}
                </span>
              </div>
            </div>
          </div>
        </NCard>

        <!-- 最新词条 -->
        <NCard class="sidebar-card latest-card" title="最新词条" :bordered="false">
          <div class="latest-list">
            <div
              v-for="item in latestList"
              :key="item.id"
              class="latest-item"
              role="button"
              tabindex="0"
              @click="goToDetail(item.id)"
              @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
              @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
            >
              <span class="latest-title">{{ item.entryTitle }}</span>
              <span class="latest-time">{{ formatRelativeTime(item.updateTime) }}</span>
            </div>
          </div>
        </NCard>
      </NGi>
    </NGrid>
  </div>
</template>

<style scoped>
.wiki-home-container {
  min-height: calc(100vh - 120px);
  padding: 24px;
}

.search-section {
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  border-radius: 12px;
  padding: 40px;
  text-align: center;
  margin-bottom: 24px;
  box-shadow: 0 8px 24px rgba(102, 126, 234, 0.3);
}

.search-header {
  margin-bottom: 24px;
}

.search-title {
  font-size: 36px;
  font-weight: 700;
  color: #fff;
  margin: 0 0 8px 0;
}

.search-subtitle {
  font-size: 16px;
  color: rgba(255, 255, 255, 0.8);
  margin: 0;
}

.search-box {
  display: flex;
  gap: 12px;
  max-width: 600px;
  margin: 0 auto 20px;
}

.search-box :deep(.n-input) {
  flex: 1;
}

.hot-tags {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  flex-wrap: wrap;
}

.hot-label {
  color: rgba(255, 255, 255, 0.9);
  font-size: 14px;
}

.hot-tag {
  cursor: pointer;
  transition:
    transform 0.3s,
    opacity 0.3s,
    background-color 0.3s,
    border-color 0.3s,
    color 0.3s,
    box-shadow 0.3s;
}

.hot-tag:hover {
  transform: scale(1.05);
}

.main-content {
  align-items: start;
}

.sidebar-card {
  border-radius: 12px;
  background: rgb(var(--container-bg-color));
  position: sticky;
  top: 24px;
}

.contribute-card {
  margin-top: 16px;
}

.contribute-content {
  text-align: center;
  padding: 16px 0;
}

.contribute-content h4 {
  margin: 12px 0 8px;
  font-size: 16px;
  color: var(--text-1);
}

.contribute-content p {
  margin: 0 0 16px;
  font-size: 13px;
  color: var(--text-3);
}

.category-list {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.category-item {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 10px 12px;
  border-radius: 8px;
  cursor: pointer;
  transition:
    transform 0.3s,
    opacity 0.3s,
    background-color 0.3s,
    border-color 0.3s,
    color 0.3s,
    box-shadow 0.3s;
  color: var(--text-2);
}

.category-item:hover {
  background: var(--surface-bg-color);
}

.category-item.active {
  background: linear-gradient(135deg, rgba(102, 126, 234, 0.1) 0%, rgba(118, 75, 162, 0.1) 100%);
  color: #667eea;
}

.category-name {
  flex: 1;
  font-size: 14px;
}

.category-count {
  font-size: 12px;
  color: var(--text-3);
  background: var(--surface-bg-color);
  padding: 2px 8px;
  border-radius: 10px;
}

.content-card {
  border-radius: 12px;
  background: rgb(var(--container-bg-color));
  min-height: 500px;
}

.list-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.list-title {
  font-size: 18px;
  font-weight: 600;
  color: var(--text-1);
}

.entry-list {
  min-height: 400px;
}

.entry-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 16px;
}

.entry-card {
  background: var(--fill-2);
  border-radius: 12px;
  padding: 16px;
  cursor: pointer;
  transition:
    transform 0.3s,
    opacity 0.3s,
    background-color 0.3s,
    border-color 0.3s,
    color 0.3s,
    box-shadow 0.3s;
  border: 1px solid transparent;
}

.entry-card:hover {
  transform: translateY(-4px);
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.08);
  border-color: #667eea;
}

.entry-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 12px;
}

.entry-version {
  font-size: 12px;
  color: var(--text-3);
}

.entry-title {
  font-size: 16px;
  font-weight: 600;
  color: var(--text-1);
  margin: 0 0 8px;
  line-height: 1.4;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.entry-summary {
  font-size: 13px;
  color: var(--text-2);
  line-height: 1.6;
  margin: 0 0 12px;
  overflow: hidden;
  text-overflow: ellipsis;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  min-height: 42px;
}

.entry-footer {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding-top: 12px;
  border-top: 1px solid var(--line-color);
}

.entry-author {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 12px;
  color: var(--text-2);
}

.entry-time {
  font-size: 12px;
  color: var(--text-3);
}

.pagination {
  display: flex;
  justify-content: center;
  margin-top: 24px;
  padding-top: 16px;
  border-top: 1px solid var(--line-color);
}

.ranking-card,
.latest-card {
  margin-bottom: 16px;
}

.ranking-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.ranking-item {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 8px;
  border-radius: 8px;
  cursor: pointer;
  transition:
    transform 0.3s,
    opacity 0.3s,
    background-color 0.3s,
    border-color 0.3s,
    color 0.3s,
    box-shadow 0.3s;
}

.ranking-item:hover {
  background: var(--surface-bg-color);
}

.rank-number {
  width: 24px;
  height: 24px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 4px;
  font-size: 14px;
  font-weight: 700;
  color: #fff;
  background: #ddd;
}

.rank-gold {
  background: linear-gradient(135deg, #ffd700 0%, #ffb347 100%);
}

.rank-silver {
  background: linear-gradient(135deg, #c0c0c0 0%, #a9a9a9 100%);
}

.rank-bronze {
  background: linear-gradient(135deg, #cd7f32 0%, #b8860b 100%);
}

.rank-content {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.rank-title {
  font-size: 13px;
  color: var(--text-1);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.rank-count {
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 11px;
  color: var(--text-3);
}

.latest-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.latest-item {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 8px;
  border-radius: 8px;
  cursor: pointer;
  transition:
    transform 0.3s,
    opacity 0.3s,
    background-color 0.3s,
    border-color 0.3s,
    color 0.3s,
    box-shadow 0.3s;
}

.latest-item:hover {
  background: var(--surface-bg-color);
}

.latest-title {
  font-size: 13px;
  color: var(--text-1);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.latest-time {
  font-size: 11px;
  color: var(--text-3);
}
</style>
