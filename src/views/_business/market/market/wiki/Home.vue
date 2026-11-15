<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import { NButton, NCard, NGi, NGrid, NIcon, NInput, NInputGroup, NPagination, useMessage } from 'naive-ui';
import {
  AddOutline,
  BookOutline,
  CreateOutline,
  DocumentTextOutline,
  EyeOutline,
  FlameOutline,
  GridOutline,
  PeopleOutline,
  SearchOutline,
  TimeOutline
} from '@vicons/ionicons5';
import { fetchWikiEntryList } from '@/service/api/market';
import CategoryTree from './CategoryTree.vue';
import WikiCard from './WikiCard.vue';
import ContributorList from './ContributorList.vue';

interface WikiEntry {
  id: string | number;
  entryTitle: string;
  entryContent: string;
  categoryName?: string;
  categoryId?: string;
  viewCount: number;
  editCount: number;
  contributorCount: number;
  tags?: string[];
  createTime: string;
  updateTime: string;
  creatorName?: string;
  creatorAvatar?: string;
}

interface Category {
  id: string;
  name: string;
  entryCount: number;
  children?: Category[];
}

interface Contributor {
  id: string | number;
  name: string;
  avatar?: string;
  entryCount: number;
  editCount: number;
  rank: number;
}

const router = useRouter();
const message = useMessage();

// 搜索和分页
const searchKeyword = ref('');
const selectedCategory = ref<string | null>(null);
const pageNo = ref(1);
const pageSize = ref(8);
const totalCount = ref(0);

// 数据
const hotEntries = ref<WikiEntry[]>([]);
const latestEntries = ref<WikiEntry[]>([]);
const topContributors = ref<Contributor[]>([]);

// 统计数据
const stats = ref({
  entryCount: 1256,
  viewCount: 89542,
  editCount: 3421,
  contributorCount: 189
});

// 分类列表
const categoryList = ref<Category[]>([
  {
    id: '1',
    name: '技术文档',
    entryCount: 256,
    children: [
      { id: '1-1', name: '前端开发', entryCount: 89 },
      { id: '1-2', name: '后端开发', entryCount: 112 },
      { id: '1-3', name: '数据库', entryCount: 55 }
    ]
  },
  {
    id: '2',
    name: '产品介绍',
    entryCount: 189,
    children: [
      { id: '2-1', name: '硬件产品', entryCount: 78 },
      { id: '2-2', name: '软件产品', entryCount: 111 }
    ]
  },
  {
    id: '3',
    name: '行业知识',
    entryCount: 345,
    children: [
      { id: '3-1', name: '金融行业', entryCount: 123 },
      { id: '3-2', name: '医疗行业', entryCount: 98 },
      { id: '3-3', name: '教育行业', entryCount: 124 }
    ]
  },
  { id: '4', name: '企业文化', entryCount: 156 },
  { id: '5', name: '规章制度', entryCount: 98 },
  { id: '6', name: '常见问题', entryCount: 212 }
]);

const totalPages = computed(() => Math.ceil(totalCount.value / pageSize.value));

onMounted(() => {
  loadHotEntries();
  loadLatestEntries();
  loadTopContributors();
});

const loadHotEntries = async () => {
  try {
    const res = await fetchWikiEntryList({ pageNo: 1, pageSize: 4 });
    if (res) {
      hotEntries.value = res.list?.slice(0, 4) || generateMockEntries(4, 'hot');
    }
  } catch {
    hotEntries.value = generateMockEntries(4, 'hot');
  }
};

const loadLatestEntries = async () => {
  try {
    const res = await fetchWikiEntryList({ pageNo: pageNo.value, pageSize: pageSize.value });
    if (res) {
      latestEntries.value = res.list || generateMockEntries(pageSize.value, 'latest');
      totalCount.value = res.total || 32;
      stats.value.entryCount = res.total || 32;
    }
  } catch {
    latestEntries.value = generateMockEntries(pageSize.value, 'latest');
  }
};

const loadTopContributors = () => {
  topContributors.value = [
    { id: 1, name: '张工程师', avatar: 'https://i.pravatar.cc/100?img=1', entryCount: 45, editCount: 189, rank: 1 },
    { id: 2, name: '李产品', avatar: 'https://i.pravatar.cc/100?img=2', entryCount: 38, editCount: 156, rank: 2 },
    { id: 3, name: '王技术', avatar: 'https://i.pravatar.cc/100?img=3', entryCount: 32, editCount: 134, rank: 3 },
    { id: 4, name: '赵经理', avatar: 'https://i.pravatar.cc/100?img=4', entryCount: 28, editCount: 112, rank: 4 },
    { id: 5, name: '孙专家', avatar: 'https://i.pravatar.cc/100?img=5', entryCount: 25, editCount: 98, rank: 5 },
    { id: 6, name: '周运营', avatar: 'https://i.pravatar.cc/100?img=6', entryCount: 22, editCount: 87, rank: 6 }
  ];
};

const generateMockEntries = (count: number, type: 'hot' | 'latest'): WikiEntry[] => {
  const titles = [
    'Flowable工作流引擎详解',
    'Vue 3 Composition API最佳实践',
    'PostgreSQL数据库优化指南',
    '企业级系统架构设计',
    '微服务架构实战',
    'OAuth2.0认证原理',
    'Docker容器化部署',
    'Kubernetes集群管理',
    'Redis缓存策略',
    'Elasticsearch全文搜索',
    'RabbitMQ消息队列',
    'Nginx反向代理配置',
    'Git版本控制指南',
    'Linux服务器运维',
    '前端性能优化技巧',
    'TypeScript类型系统'
  ];
  return Array.from({ length: count }, (_, i) => ({
    id: type === 'hot' ? i + 100 : i + 200,
    entryTitle: titles[(i + (type === 'hot' ? 0 : 5)) % titles.length],
    entryContent: '这是词条的简要描述内容，包含了词条的核心知识点摘要。词条内容支持Markdown格式编写，便于阅读和理解。',
    categoryName: ['技术文档', '产品介绍', '行业知识'][i % 3],
    categoryId: String((i % 3) + 1),
    viewCount: type === 'hot' ? 5000 - i * 500 : 500 + i * 50,
    editCount: type === 'hot' ? 120 - i * 10 : 20 + i * 5,
    contributorCount: type === 'hot' ? 15 - i : 5 + i,
    tags: [
      ['Vue', '前端'],
      ['Flowable', '工作流'],
      ['数据库', '优化']
    ][i % 3],
    createTime: '2026-03-15 10:30:00',
    updateTime: '2026-03-28 14:20:00',
    creatorName: '张工程师',
    creatorAvatar: 'https://i.pravatar.cc/100?img=1'
  }));
};

const handleSearch = () => {
  message.info(`搜索词条: ${searchKeyword.value}`);
  pageNo.value = 1;
  loadLatestEntries();
};

const handleCategorySelect = (categoryId: string) => {
  selectedCategory.value = categoryId;
  pageNo.value = 1;
  loadLatestEntries();
};

const handlePageChange = (page: number) => {
  pageNo.value = page;
  loadLatestEntries();
  window.scrollTo({ top: 0, behavior: 'smooth' });
};

const goToDetail = (id: string | number) => {
  router.push(`/market/wiki/detail/${id}`);
};

const goToCreate = () => {
  router.push('/market/wiki/create');
};
</script>

<template>
  <div class="wiki-home-container">
    <!-- 页面标题 -->
    <div class="page-header">
      <h1>
        <NIcon size="32" color="#667eea" aria-hidden="true">
          <NIcon aria-hidden="true"><BookOutline /></NIcon>
        </NIcon>
        百科知识库
      </h1>
      <p class="subtitle">开放、共享的知识百科全书</p>
    </div>

    <!-- 搜索区域 -->
    <NCard class="search-card" :bordered="false">
      <NInputGroup>
        <NInput
          v-model:value="searchKeyword"
          placeholder="搜索词条标题、内容..."
          clearable
          @keyup.enter="handleSearch"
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

    <!-- 百科统计 -->
    <NGrid :cols="4" :x-gap="16" class="stats-grid">
      <NGi>
        <NCard class="stat-card" :bordered="false">
          <div class="stat-content">
            <NIcon size="40" color="#667eea" aria-hidden="true">
              <NIcon aria-hidden="true"><DocumentTextOutline /></NIcon>
            </NIcon>
            <div class="stat-info">
              <div class="stat-value">{{ stats.entryCount }}</div>
              <div class="stat-label">词条总数</div>
            </div>
          </div>
        </NCard>
      </NGi>
      <NGi>
        <NCard class="stat-card" :bordered="false">
          <div class="stat-content">
            <NIcon size="40" color="#18a058" aria-hidden="true">
              <NIcon aria-hidden="true"><EyeOutline /></NIcon>
            </NIcon>
            <div class="stat-info">
              <div class="stat-value">{{ stats.viewCount }}</div>
              <div class="stat-label">总浏览量</div>
            </div>
          </div>
        </NCard>
      </NGi>
      <NGi>
        <NCard class="stat-card" :bordered="false">
          <div class="stat-content">
            <NIcon size="40" color="#d03050" aria-hidden="true">
              <NIcon aria-hidden="true"><CreateOutline /></NIcon>
            </NIcon>
            <div class="stat-info">
              <div class="stat-value">{{ stats.editCount }}</div>
              <div class="stat-label">编辑次数</div>
            </div>
          </div>
        </NCard>
      </NGi>
      <NGi>
        <NCard class="stat-card" :bordered="false">
          <div class="stat-content">
            <NIcon size="40" color="#f0a020" aria-hidden="true">
              <NIcon aria-hidden="true"><PeopleOutline /></NIcon>
            </NIcon>
            <div class="stat-info">
              <div class="stat-value">{{ stats.contributorCount }}</div>
              <div class="stat-label">贡献者</div>
            </div>
          </div>
        </NCard>
      </NGi>
    </NGrid>

    <!-- 分类导航 + 词条内容 -->
    <NGrid :cols="4" :x-gap="24" class="content-grid">
      <!-- 左侧分类树 -->
      <NGi :span="1">
        <NCard class="category-card" :bordered="false">
          <template #header>
            <div class="card-header">
              <NIcon size="20" color="#667eea" aria-hidden="true">
                <NIcon aria-hidden="true"><GridOutline /></NIcon>
              </NIcon>
              <span>词条分类</span>
            </div>
          </template>
          <CategoryTree
            :categories="categoryList"
            :selected-category="selectedCategory"
            @select="handleCategorySelect"
          />
        </NCard>
      </NGi>

      <!-- 右侧内容 -->
      <NGi :span="3">
        <!-- 热门词条 -->
        <NCard class="content-card" :bordered="false">
          <template #header>
            <div class="card-header">
              <NIcon size="20" color="#667eea" aria-hidden="true">
                <NIcon aria-hidden="true"><FlameOutline /></NIcon>
              </NIcon>
              <span>热门词条</span>
            </div>
          </template>
          <div class="entry-grid">
            <WikiCard v-for="item in hotEntries" :key="item.id" :entry="item" @click="goToDetail(item.id)" />
          </div>
        </NCard>

        <!-- 最新词条 -->
        <NCard class="content-card" :bordered="false" style="margin-top: 20px">
          <template #header>
            <div class="card-header">
              <NIcon size="20" color="#667eea" aria-hidden="true">
                <NIcon aria-hidden="true"><TimeOutline /></NIcon>
              </NIcon>
              <span>最新词条</span>
            </div>
          </template>
          <div class="entry-grid">
            <WikiCard v-for="item in latestEntries" :key="item.id" :entry="item" @click="goToDetail(item.id)" />
          </div>
        </NCard>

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
      </NGi>
    </NGrid>

    <!-- 贡献者排行榜 -->
    <NCard class="contributor-card" :bordered="false" style="margin-top: 24px">
      <template #header>
        <div class="card-header">
          <NIcon size="20" color="#667eea" aria-hidden="true">
            <Icon icon="ion:-trophy-outline" aria-hidden="true" />
          </NIcon>
          <span>贡献者排行榜</span>
        </div>
      </template>
      <ContributorList :contributors="topContributors" />
    </NCard>

    <!-- 创建词条按钮 -->
    <NButton type="primary" class="create-fab" circle @click="goToCreate">
      <template #icon>
        <NIcon size="24" aria-hidden="true">
          <NIcon aria-hidden="true"><AddOutline /></NIcon>
        </NIcon>
      </template>
    </NButton>
  </div>
</template>

<style scoped>
.wiki-home-container {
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

.search-card {
  border-radius: 12px;
  margin-bottom: 20px;
}

.stats-grid {
  margin-bottom: 24px;
}

.stat-card {
  border-radius: 12px;
  background: rgb(var(--container-bg-color));
}

.stat-content {
  display: flex;
  align-items: center;
  gap: 16px;
  padding: 8px;
}

.stat-info {
  display: flex;
  flex-direction: column;
}

.stat-value {
  font-size: 28px;
  font-weight: 700;
  color: var(--text-1);
  line-height: 1.2;
}

.stat-label {
  font-size: 14px;
  color: var(--text-2);
  margin-top: 4px;
}

.content-grid {
  margin-bottom: 0;
}

.category-card {
  border-radius: 12px;
  background: rgb(var(--container-bg-color));
  position: sticky;
  top: 24px;
}

.content-card {
  border-radius: 12px;
  background: rgb(var(--container-bg-color));
}

.card-header {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 16px;
  font-weight: 600;
  color: var(--text-1);
}

.entry-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 16px;
}

.pagination {
  display: flex;
  justify-content: center;
  margin-top: 24px;
}

.contributor-card {
  border-radius: 12px;
  background: rgb(var(--container-bg-color));
}

.create-fab {
  position: fixed;
  right: 40px;
  bottom: 80px;
  width: 56px;
  height: 56px;
  box-shadow: 0 4px 16px rgba(102, 126, 234, 0.4);
}
</style>
