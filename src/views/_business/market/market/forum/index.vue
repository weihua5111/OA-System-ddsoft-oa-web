<script setup lang="ts">
import { computed, h, markRaw, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import {
  NAvatar,
  NBadge,
  NButton,
  NCard,
  NEmpty,
  NGi,
  NGrid,
  NIcon,
  NInput,
  NInputGroup,
  NPagination,
  NSelect,
  NTabPane,
  NTabs,
  NTag,
  useMessage
} from 'naive-ui';
import {
  AddOutline,
  BulbOutline,
  ChatbubblesOutline,
  DownloadOutline,
  EyeOutline,
  GridOutline,
  HeartOutline,
  HelpCircleOutline,
  SearchOutline,
  ShareSocialOutline,
  StarOutline,
  TimeOutline
} from '@vicons/ionicons5';
import { type ForumPost, fetchForumAnnouncementList, fetchForumPostList } from '@/service/api/modules/forum';

interface ForumPost {
  id: string | number;
  title: string;
  summary: string;
  content?: string;
  category: string;
  categoryName: string;
  authorId: string | number;
  authorName: string;
  authorAvatar?: string;
  viewCount: number;
  replyCount: number;
  likeCount: number;
  tags?: string[];
  isTop: boolean;
  isEssence: boolean;
  createTime: string;
  updateTime: string;
}

const router = useRouter();
const message = useMessage();

// 搜索筛选
const searchKeyword = ref('');
const searchCategory = ref(null);
const selectedCategory = ref('all');
const sortType = ref('latest');
const pageNo = ref(1);
const pageSize = ref(12);
const totalCount = ref(0);
const loading = ref(false);

// 公告
const announcement = ref({
  id: 1,
  title: '欢迎来到技术论坛！发帖请遵守社区规范，禁止发布广告和违法内容。'
});

// 分类选项
const forumCategories = ref([
  { label: '全部', value: 'all', icon: 'GridOutline', count: 256 },
  { label: '技术交流', value: 'tech', icon: markRaw(BulbOutline), count: 128 },
  { label: '经验分享', value: 'share', icon: markRaw(ShareSocialOutline), count: 89 },
  { label: '问题求助', value: 'help', icon: markRaw(HelpCircleOutline), count: 67 },
  { label: '资源下载', value: 'resource', icon: markRaw(DownloadOutline), count: 45 }
]);

const categoryOptions = forumCategories.value.map(c => ({
  label: c.label,
  value: c.value
}));

// 热门标签
const hotTags = ref([
  'Vue',
  'React',
  'TypeScript',
  'JavaScript',
  'Node.js',
  'Python',
  'Docker',
  'Kubernetes',
  '微服务',
  '数据库'
]);

// 帖子列表
const postList = ref<ForumPost[]>([]);
const featuredPosts = ref<ForumPost[]>([]);

const totalPages = computed(() => Math.ceil(totalCount.value / pageSize.value));

onMounted(() => {
  loadFeaturedPosts();
  loadPostList();
});

const loadFeaturedPosts = () => {
  featuredPosts.value = [
    {
      id: 1,
      title: 'Vue 3 Composition API 最佳实践总结',
      summary: '本文总结了Vue 3 Composition API的核心概念和最佳实践，包括响应式系统、依赖注入、异步组件等关键内容...',
      category: 'tech',
      categoryName: '技术交流',
      authorId: 1,
      authorName: '张前端',
      authorAvatar: 'https://i.pravatar.cc/100?img=1',
      viewCount: 2568,
      replyCount: 89,
      likeCount: 456,
      isTop: false,
      isEssence: true,
      createTime: new Date(Date.now() - 86400000).toISOString(),
      updateTime: new Date().toISOString()
    },
    {
      id: 2,
      title: '企业级微服务架构设计与实现',
      summary: '分享一套完整的企业级微服务架构设计方案，涵盖服务治理、熔断降级、分布式事务等核心内容...',
      category: 'tech',
      categoryName: '技术交流',
      authorId: 2,
      authorName: '李架构',
      authorAvatar: 'https://i.pravatar.cc/100?img=2',
      viewCount: 3456,
      replyCount: 123,
      likeCount: 678,
      isTop: true,
      isEssence: true,
      createTime: new Date(Date.now() - 86400000 * 2).toISOString(),
      updateTime: new Date().toISOString()
    }
  ];
};

const loadPostList = async () => {
  loading.value = true;
  try {
    const res = await fetchForumPostList({
      keyword: searchKeyword.value || undefined,
      categoryId: selectedCategory.value !== 'all' ? selectedCategory.value : undefined,
      pageNum: pageNo.value,
      pageSize: pageSize.value
    });
    const list = (res.data as any)?.data || res.data || [];
    const total = (res.data as any)?.totalCount || res.totalCount || list.length;
    postList.value =
      list.length > 0
        ? list.map((p: any) => ({
            id: p.id,
            title: p.title,
            summary: p.content?.substring(0, 100) || '暂无描述',
            category: p.categoryId || 'tech',
            categoryName: p.categoryName || '技术交流',
            authorId: p.authorId || 0,
            authorName: p.authorName || '未知用户',
            authorAvatar: p.authorAvatar,
            viewCount: p.viewCount || 0,
            replyCount: p.replyCount || 0,
            likeCount: p.likeCount || 0,
            isTop: p.isTop || false,
            isEssence: p.isEssence || false,
            createTime: p.createTime || new Date().toISOString(),
            updateTime: p.updateTime || new Date().toISOString()
          }))
        : generateMockPosts(pageSize.value);
    totalCount.value = total;
  } catch {
    // API未实现时降级为Mock数据
    postList.value = generateMockPosts(pageSize.value);
    totalCount.value = 45;
  } finally {
    loading.value = false;
  }
};

const generateMockPosts = (count: number): ForumPost[] => {
  const titles = [
    'TypeScript 类型体操心得分享',
    'React Hooks 深入理解与实践',
    'Node.js 性能优化实战',
    'Docker 容器化部署全流程',
    'PostgreSQL 高级特性使用',
    'Redis 缓存策略设计',
    'Git 工作流最佳实践',
    'Nginx 配置与调优',
    'MongoDB 集群搭建',
    'Elasticsearch 搜索优化',
    'Kafka 消息队列应用',
    'GraphQL 与 REST 对比',
    '前端工程化实践经验',
    '后端接口设计原则',
    '代码审查 checklist'
  ];
  const categories = [
    { category: 'tech', categoryName: '技术交流' },
    { category: 'share', categoryName: '经验分享' },
    { category: 'help', categoryName: '问题求助' },
    { category: 'resource', categoryName: '资源下载' }
  ];

  return Array.from({ length: count }, (_, i) => {
    const cat = categories[i % categories.length];
    return {
      id: i + 1,
      title: titles[i % titles.length],
      summary: '这是帖子的简要描述内容，包含了帖子的核心要点。点击可以查看完整内容和回复...',
      category: cat.category,
      categoryName: cat.categoryName,
      authorId: i + 1,
      authorName: ['张前端', '李后端', '王全栈', '赵架构', '孙测试'][i % 5],
      authorAvatar: `https://i.pravatar.cc/100?img=${(i % 10) + 1}`,
      viewCount: 100 + i * 50,
      replyCount: 10 + i * 5,
      likeCount: 5 + i * 2,
      tags: [['Vue', '前端'], ['JavaScript'], ['Node.js', '后端'], ['Docker', 'DevOps']][i % 4],
      isTop: i === 0,
      isEssence: i < 3,
      createTime: new Date(Date.now() - 86400000 * i).toISOString(),
      updateTime: new Date(Date.now() - (86400000 * i) / 2).toISOString()
    };
  });
};

const handleSearch = () => {
  pageNo.value = 1;
  loadPostList();
  message.info(`搜索帖子: ${searchKeyword.value}`);
};

const handleCategorySelect = (category: string) => {
  selectedCategory.value = category;
  searchCategory.value = category === 'all' ? null : category;
  pageNo.value = 1;
  loadPostList();
};

const handleTagClick = (tag: string) => {
  searchKeyword.value = tag;
  handleSearch();
};

const handleSortChange = () => {
  pageNo.value = 1;
  loadPostList();
};

const handlePageChange = (page: number) => {
  pageNo.value = page;
  loadPostList();
  window.scrollTo({ top: 0, behavior: 'smooth' });
};

const getCategoryType = (category: string) => {
  const typeMap: Record<string, any> = {
    tech: 'info',
    share: 'success',
    help: 'warning',
    resource: 'error'
  };
  return typeMap[category] || 'default';
};

const formatDate = (date: string) => {
  if (!date) return '';
  const d = new Date(date);
  const now = new Date();
  const diff = now.getTime() - d.getTime();
  const hours = Math.floor(diff / (1000 * 60 * 60));
  const days = Math.floor(diff / (1000 * 60 * 60 * 24));

  if (hours < 1) return '刚刚';
  if (hours < 24) return `${hours}小时前`;
  if (days < 7) return `${days}天前`;
  return date.split(' ')[0];
};

const getAvatarText = (name: string) => {
  if (!name) return '?';
  return name.substring(0, 1);
};

const goToDetail = (id: string | number) => {
  router.push(`/market/forum/post/${id}`);
};

const goToPublish = () => {
  router.push('/market/forum/publish');
};

const showAnnouncementDetail = () => {
  message.info('查看公告详情');
};
</script>

<template>
  <div class="forum-home-container">
    <!-- 页面标题 -->
    <div class="page-header">
      <h1>
        <NIcon size="32" color="#667eea" aria-hidden="true">
          <NIcon aria-hidden="true"><ChatbubblesOutline /></NIcon>
        </NIcon>
        技术论坛
      </h1>
      <p class="subtitle">分享经验、交流技术、共同成长</p>
    </div>

    <!-- 论坛公告 -->
    <NCard class="announcement-card" :bordered="false">
      <div class="announcement-content">
        <NIcon size="24" color="#d03050" aria-hidden="true">
          <Icon icon="ion:-megaphone-outline" aria-hidden="true" />
        </NIcon>
        <div class="announcement-text">
          <span class="announcement-label">公告</span>
          <span class="announcement-title">{{ announcement.title }}</span>
        </div>
        <NButton size="small" quaternary type="primary" @click="showAnnouncementDetail">查看详情</NButton>
      </div>
    </NCard>

    <!-- 搜索区域 -->
    <NCard class="search-card" :bordered="false">
      <NInputGroup>
        <NInput
          v-model:value="searchKeyword"
          placeholder="搜索帖子标题、内容..."
          clearable
          @keyup.enter="handleSearch"
        />
        <NSelect
          v-model:value="searchCategory"
          :options="categoryOptions"
          placeholder="选择分类"
          clearable
          style="width: 160px"
        />
        <NButton type="primary" @click="handleSearch">
          <template #icon>
            <NIcon aria-hidden="true">
              <NIcon aria-hidden="true"><SearchOutline /></NIcon>
            </NIcon>
          </template>
          搜索
        </NButton>
      </NInputGroup>
    </NCard>

    <!-- 主内容区 -->
    <NGrid :cols="3" :x-gap="24" class="content-grid">
      <!-- 左侧边栏 -->
      <NGi :span="1">
        <!-- 分类导航 -->
        <NCard class="sidebar-card" :bordered="false">
          <template #header>
            <div class="card-header">
              <NIcon size="20" color="#667eea" aria-hidden="true">
                <NIcon aria-hidden="true"><GridOutline /></NIcon>
              </NIcon>
              <span>帖子分类</span>
            </div>
          </template>
          <div class="category-list">
            <div
              v-for="cat in forumCategories"
              :key="cat.value"
              class="category-item"
              :class="{ active: selectedCategory === cat.value }"
              role="button"
              tabindex="0"
              @click="handleCategorySelect(cat.value)"
              @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
              @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
            >
              <NIcon size="18" :color="selectedCategory === cat.value ? '#667eea' : '#666'" aria-hidden="true">
                <component :is="cat.icon" />
              </NIcon>
              <span class="category-name">{{ cat.label }}</span>
              <NBadge :value="cat.count" :max="99" />
            </div>
          </div>
        </NCard>

        <!-- 发帖按钮 -->
        <NCard class="sidebar-card" :bordered="false" style="margin-top: 16px">
          <NButton type="primary" block size="large" @click="goToPublish">
            <template #icon>
              <NIcon size="20" aria-hidden="true">
                <NIcon aria-hidden="true"><AddOutline /></NIcon>
              </NIcon>
            </template>
            发布新帖
          </NButton>
        </NCard>

        <!-- 热门标签 -->
        <NCard class="sidebar-card" :bordered="false" style="margin-top: 16px">
          <template #header>
            <div class="card-header">
              <NIcon size="20" color="#667eea" aria-hidden="true">
                <Icon icon="ion:-pricetags-outline" aria-hidden="true" />
              </NIcon>
              <span>热门标签</span>
            </div>
          </template>
          <div class="tag-cloud">
            <NTag v-for="tag in hotTags" :key="tag" size="medium" :bordered="false" @click="handleTagClick(tag)">
              {{ tag }}
            </NTag>
          </div>
        </NCard>
      </NGi>

      <!-- 右侧内容 -->
      <NGi :span="2">
        <!-- 精华帖推荐 -->
        <NCard class="content-card" :bordered="false">
          <template #header>
            <div class="card-header">
              <NIcon size="20" color="#667eea" aria-hidden="true">
                <NIcon aria-hidden="true"><StarOutline /></NIcon>
              </NIcon>
              <span>精华帖推荐</span>
            </div>
          </template>
          <div class="featured-list">
            <div
              v-for="post in featuredPosts"
              :key="post.id"
              class="featured-item"
              role="button"
              tabindex="0"
              @click="goToDetail(post.id)"
              @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
              @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
            >
              <div class="featured-badge">
                <NIcon color="#f0a020" aria-hidden="true"><Icon icon="ion:-star" aria-hidden="true" /></NIcon>
                精华
              </div>
              <div class="featured-content">
                <h4 class="featured-title">{{ post.title }}</h4>
                <p class="featured-summary">{{ post.summary }}</p>
                <div class="featured-meta">
                  <NAvatar size="small" :src="post.authorAvatar" round>
                    {{ getAvatarText(post.authorName) }}
                  </NAvatar>
                  <span class="author-name">{{ post.authorName }}</span>
                  <span class="meta-dot">·</span>
                  <span class="meta-time">{{ formatDate(post.createTime) }}</span>
                  <span class="meta-dot">·</span>
                  <span class="meta-count">
                    <NIcon size="12" aria-hidden="true">
                      <NIcon aria-hidden="true"><EyeOutline /></NIcon>
                    </NIcon>
                    {{ post.viewCount }}
                  </span>
                  <span class="meta-count">
                    <NIcon size="12" aria-hidden="true">
                      <Icon icon="ion:-chatbubble-outline" aria-hidden="true" />
                    </NIcon>
                    {{ post.replyCount }}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </NCard>

        <!-- 最新帖子 -->
        <NCard class="content-card" :bordered="false" style="margin-top: 20px">
          <template #header>
            <div class="list-header">
              <div class="card-header">
                <NIcon size="20" color="#667eea" aria-hidden="true">
                  <NIcon aria-hidden="true"><TimeOutline /></NIcon>
                </NIcon>
                <span>最新帖子</span>
              </div>
              <NTabs v-model:value="sortType" type="line" size="small" @update:value="handleSortChange">
                <NTabPane name="latest" tab="最新" />
                <NTabPane name="hot" tab="最热" />
                <NTabPane name="recommend" tab="推荐" />
              </NTabs>
            </div>
          </template>

          <div v-loading="loading" class="post-list">
            <NEmpty v-if="!loading && postList.length === 0" description="暂无帖子" />

            <div v-else class="post-grid">
              <div
                v-for="post in postList"
                :key="post.id"
                class="post-card"
                role="button"
                tabindex="0"
                @click="goToDetail(post.id)"
                @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
                @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
              >
                <div class="post-header">
                  <NTag :type="getCategoryType(post.category)" size="small">
                    {{ post.categoryName }}
                  </NTag>
                  <div class="post-badges">
                    <NTag v-if="post.isTop" :bordered="false" type="warning" size="small">置顶</NTag>
                    <NTag v-if="post.isEssence" :bordered="false" type="success" size="small">精华</NTag>
                  </div>
                </div>

                <h3 class="post-title">{{ post.title }}</h3>

                <p class="post-summary">{{ post.summary }}</p>

                <div v-if="post.tags?.length" class="post-tags">
                  <NTag v-for="tag in post.tags.slice(0, 3)" :key="tag" size="small" :bordered="false" type="info">
                    {{ tag }}
                  </NTag>
                </div>

                <div class="post-footer">
                  <div class="author-info">
                    <NAvatar size="small" :src="post.authorAvatar" round>
                      {{ getAvatarText(post.authorName) }}
                    </NAvatar>
                    <span>{{ post.authorName }}</span>
                  </div>
                  <div class="post-stats">
                    <span class="stat-item">
                      <NIcon size="12" aria-hidden="true">
                        <NIcon aria-hidden="true"><EyeOutline /></NIcon>
                      </NIcon>
                      {{ post.viewCount }}
                    </span>
                    <span class="stat-item">
                      <NIcon size="12" aria-hidden="true">
                        <Icon icon="ion:-chatbubble-outline" aria-hidden="true" />
                      </NIcon>
                      {{ post.replyCount }}
                    </span>
                    <span class="stat-item">
                      <NIcon size="12" aria-hidden="true">
                        <NIcon aria-hidden="true"><HeartOutline /></NIcon>
                      </NIcon>
                      {{ post.likeCount }}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <!-- 分页 -->
          <div v-if="totalCount > 0" class="pagination">
            <NPagination
              v-model:page="pageNo"
              :page-count="totalPages"
              :page-slot="7"
              show-quick-jumper
              @update:page="handlePageChange"
            />
          </div>
        </NCard>
      </NGi>
    </NGrid>
  </div>
</template>

<style scoped>
.forum-home-container {
  min-height: calc(100vh - 120px);
  padding: 24px;
  padding-bottom: 80px;
}

.page-header {
  text-align: center;
  margin-bottom: 24px;
}

.page-header h1 {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 12px;
  font-size: 32px;
  font-weight: 700;
  color: var(--text-1);
  margin: 0 0 8px;
}

.subtitle {
  color: var(--text-2);
  font-size: 16px;
  margin: 0;
}

.announcement-card {
  border-radius: 12px;
  margin-bottom: 20px;
  background: linear-gradient(90deg, #fff5f5 0%, #fff 100%);
  border: 1px solid #fee;
}

.announcement-content {
  display: flex;
  align-items: center;
  gap: 16px;
}

.announcement-text {
  flex: 1;
  display: flex;
  align-items: center;
  gap: 12px;
}

.announcement-label {
  background: #d03050;
  color: #fff;
  padding: 2px 8px;
  border-radius: 4px;
  font-size: 12px;
  font-weight: 600;
}

.announcement-title {
  font-size: 14px;
  color: var(--text-1);
}

.search-card {
  border-radius: 12px;
  margin-bottom: 24px;
}

.content-grid {
  margin-bottom: 0;
}

.sidebar-card {
  border-radius: 12px;
  background: rgb(var(--container-bg-color));
  position: sticky;
  top: 24px;
}

.card-header {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 16px;
  font-weight: 600;
  color: var(--text-1);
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
  padding: 12px 16px;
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

.category-item:hover {
  background: var(--surface-bg-color);
}

.category-item.active {
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  color: #fff;
}

.category-item.active .category-name {
  color: #fff;
}

.category-name {
  flex: 1;
  font-size: 14px;
  color: var(--text-1);
}

.tag-cloud {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.content-card {
  border-radius: 12px;
  background: rgb(var(--container-bg-color));
}

.list-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.featured-list {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.featured-item {
  display: flex;
  gap: 16px;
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
  border: 1px solid transparent;
}

.featured-item:hover {
  transform: translateX(4px);
  border-color: #667eea;
  background: #f8f9ff;
}

.featured-badge {
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 4px 8px;
  background: linear-gradient(135deg, #ffd700 0%, #ffb347 100%);
  color: #fff;
  font-size: 12px;
  font-weight: 600;
  border-radius: 4px;
  height: fit-content;
}

.featured-content {
  flex: 1;
}

.featured-title {
  font-size: 16px;
  font-weight: 600;
  color: var(--text-1);
  margin: 0 0 8px;
  line-height: 1.4;
}

.featured-summary {
  font-size: 13px;
  color: var(--text-2);
  margin: 0 0 12px;
  line-height: 1.6;
  overflow: hidden;
  text-overflow: ellipsis;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
}

.featured-meta {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 12px;
  color: var(--text-3);
}

.author-name {
  color: #667eea;
  font-weight: 500;
}

.meta-dot {
  color: #ddd;
}

.meta-count {
  display: flex;
  align-items: center;
  gap: 4px;
}

.post-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 16px;
}

.post-card {
  background: var(--hover-bg-color);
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

.post-card:hover {
  transform: translateY(-4px);
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.08);
  border-color: #667eea;
}

.post-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 12px;
}

.post-badges {
  display: flex;
  gap: 6px;
}

.post-title {
  font-size: 15px;
  font-weight: 600;
  color: var(--text-1);
  margin: 0 0 8px;
  line-height: 1.4;
  overflow: hidden;
  text-overflow: ellipsis;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
}

.post-summary {
  font-size: 13px;
  color: var(--text-2);
  margin: 0 0 12px;
  line-height: 1.6;
  overflow: hidden;
  text-overflow: ellipsis;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  min-height: 40px;
}

.post-tags {
  display: flex;
  gap: 6px;
  margin-bottom: 12px;
}

.post-footer {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding-top: 12px;
  border-top: 1px solid var(--line-color);
}

.author-info {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 12px;
  color: var(--text-2);
}

.post-stats {
  display: flex;
  gap: 12px;
}

.stat-item {
  display: flex;
  align-items: center;
  gap: 4px;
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
</style>
