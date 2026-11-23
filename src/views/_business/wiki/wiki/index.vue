<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import { NAvatar, NBadge, NButton, NCard, NEmpty, NGi, NGrid, NIcon, NInput, NPagination, useMessage } from 'naive-ui';
import { EditOutlined, EyeOutlined, FolderOutlined, HeartOutlined, PlusOutlined, SearchOutlined } from '@vicons/antd';
import {
  type WikiCategory,
  type WikiContributor,
  type WikiItem,
  fetchWikiCategories,
  fetchWikiContributors,
  fetchWikiList
} from './api';

const router = useRouter();
const message = useMessage();

const searchKeyword = ref('');
const activeCategory = ref('all');
const pageNo = ref(1);
const pageSize = ref(12);
const totalCount = ref(0);
const loading = ref(false);
const wikiList = ref<WikiItem[]>([]);
const categoryList = ref<WikiCategory[]>([]);
const contributorList = ref<WikiContributor[]>([]);

const totalPages = computed(() => Math.ceil(totalCount.value / pageSize.value));

onMounted(() => {
  loadWikiList();
  loadCategories();
  loadContributors();
});

const loadWikiList = async () => {
  loading.value = true;
  try {
    const res = await fetchWikiList({
      keyword: searchKeyword.value,
      categoryId: activeCategory.value === 'all' ? undefined : activeCategory.value,
      pageNo: pageNo.value,
      pageSize: pageSize.value
    });
    if (res) {
      wikiList.value = res.list || [];
      totalCount.value = res.total || 0;
    }
  } catch (error) {
    message.error('加载词条列表失败');
  } finally {
    loading.value = false;
  }
};

const loadCategories = async () => {
  try {
    const res = await fetchWikiCategories();
    categoryList.value = res;
  } catch (error) {
    categoryList.value = [
      { id: 'all', name: '全部', count: 200 },
      { id: 'technology', name: '技术百科', count: 80 },
      { id: 'product', name: '产品百科', count: 40 },
      { id: 'operation', name: '运营百科', count: 30 },
      { id: 'management', name: '管理百科', count: 25 },
      { id: 'other', name: '其他', count: 25 }
    ];
  }
};

const loadContributors = async () => {
  try {
    const res = await fetchWikiContributors(5);
    contributorList.value = res;
  } catch (error) {
    contributorList.value = [
      { id: '1', name: '张三', entryCount: 25 },
      { id: '2', name: '李四', entryCount: 18 },
      { id: '3', name: '王五', entryCount: 15 },
      { id: '4', name: '赵六', entryCount: 12 },
      { id: '5', name: '钱七', entryCount: 10 }
    ];
  }
};

const getBadgeColor = (index: number) => {
  const colors = ['#ffd700', '#c0c0c0', '#cd7f32'];
  return colors[index] || '#999';
};

const handleSearch = () => {
  pageNo.value = 1;
  loadWikiList();
};

const handleCategoryChange = (categoryId: string) => {
  activeCategory.value = categoryId;
  pageNo.value = 1;
  loadWikiList();
};

const handlePageChange = (page: number) => {
  pageNo.value = page;
  loadWikiList();
  window.scrollTo({ top: 0, behavior: 'smooth' });
};

const goToDetail = (id: string | number) => {
  router.push(`/wiki/entry/detail/${id}`);
};

const goToCreate = () => {
  router.push('/wiki/entry/create');
};
</script>

<template>
  <div class="wiki-container">
    <!-- 搜索区域 -->
    <div class="wiki-header">
      <h2 class="header-title">知识百科</h2>
      <div class="header-actions">
        <div class="search-bar">
          <NInput
            v-model:value="searchKeyword"
            placeholder="搜索词条..."
            size="large"
            clearable
            @keyup.enter="handleSearch"
          >
            <template #prefix>
              <NIcon aria-hidden="true"><SearchOutlined /></NIcon>
            </template>
          </NInput>
          <NButton type="primary" size="large" @click="handleSearch">搜索</NButton>
        </div>
        <NButton type="primary" size="large" @click="goToCreate">
          <template #icon>
            <PlusOutlined />
          </template>
          创建词条
        </NButton>
      </div>
    </div>

    <NGrid :cols="4" :x-gap="24" :y-gap="24">
      <!-- 左侧分类 -->
      <NGi :span="1">
        <div class="sidebar-wrapper">
          <NCard class="sidebar-card" title="百科分类">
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
                <span>{{ item.name }}</span>
                <span class="count">({{ item.count }})</span>
              </div>
            </div>
          </NCard>

          <!-- 贡献榜 -->
          <NCard class="sidebar-card" title="贡献榜" style="margin-top: 16px">
            <div class="contributor-list">
              <div v-for="(item, index) in contributorList" :key="item.id" class="contributor-item">
                <NBadge :value="index + 1" :show="index < 3" :color="getBadgeColor(index)" />
                <NAvatar :src="item.avatar" size="small" />
                <span class="contributor-name">{{ item.name }}</span>
                <span class="contributor-count">{{ item.entryCount }} 词条</span>
              </div>
            </div>
          </NCard>
        </div>
      </NGi>

      <!-- 右侧内容 -->
      <NGi :span="3">
        <!-- 词条列表 -->
        <div v-loading="loading" class="wiki-list">
          <NEmpty v-if="!loading && wikiList.length === 0" description="暂无词条" />
          <div v-else class="list-grid">
            <NCard v-for="item in wikiList" :key="item.id" class="wiki-card" hoverable @click="goToDetail(item.id)">
              <div class="wiki-content">
                <h3 class="wiki-title">{{ item.entryTitle }}</h3>
                <div class="wiki-summary">{{ item.entryContent }}</div>
                <div class="wiki-meta">
                  <span v-if="item.categoryName" class="category">
                    <NIcon aria-hidden="true"><FolderOutlined /></NIcon>
                    {{ item.categoryName }}
                  </span>
                  <span class="editor">
                    <NAvatar :src="item.editorAvatar" size="tiny" />
                    {{ item.editorName }}
                  </span>
                </div>
                <div class="wiki-stats">
                  <span>
                    <NIcon aria-hidden="true"><EyeOutlined /></NIcon>
                    {{ item.readCount || 0 }}
                  </span>
                  <span>
                    <NIcon aria-hidden="true"><HeartOutlined /></NIcon>
                    {{ item.favoriteCount || 0 }}
                  </span>
                  <span>
                    <NIcon aria-hidden="true"><EditOutlined /></NIcon>
                    v{{ item.version || 1 }}
                  </span>
                </div>
              </div>
            </NCard>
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
      </NGi>
    </NGrid>
  </div>
</template>

<style scoped>
.wiki-container {
  padding: 20px;
  max-width: 1400px;
}

.wiki-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  margin-bottom: 24px;
}

.header-title {
  font-size: 28px;
  margin: 0;
  white-space: nowrap;
  color: var(--text-1);
}

.header-actions {
  display: flex;
  gap: 12px;
  align-items: center;
}

.search-bar {
  display: flex;
  gap: 12px;
  flex: 1;
  max-width: 500px;
}

.sidebar-wrapper {
  position: sticky;
  top: 20px;
}

.sidebar-card {
  border-radius: 8px;
}

.category-list {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.category-item {
  display: flex;
  justify-content: space-between;
  padding: 10px 12px;
  border-radius: 6px;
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
  background: var(--hover-bg-color);
}

.category-item.active {
  background: rgb(var(--primary-color) / 0.06);
  color: rgb(var(--primary-color));
}

.category-item .count {
  font-size: 12px;
  color: var(--text-3);
}

.contributor-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.contributor-item {
  display: flex;
  align-items: center;
  gap: 8px;
}

.contributor-name {
  flex: 1;
  font-size: 14px;
  color: var(--text-1);
}

.contributor-count {
  font-size: 12px;
  color: var(--text-3);
}

.wiki-list {
  min-height: 400px;
}

.list-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
  gap: 20px;
}

.wiki-card {
  cursor: pointer;
  transition:
    transform 0.3s,
    opacity 0.3s,
    background-color 0.3s,
    border-color 0.3s,
    color 0.3s,
    box-shadow 0.3s;
  border-radius: 8px;
}

.wiki-card:hover {
  transform: translateY(-4px);
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.12);
}

.wiki-title {
  font-size: 17px;
  font-weight: 600;
  color: var(--text-1);
  margin: 0 0 10px 0;
  line-height: 1.4;
}

.wiki-summary {
  font-size: 14px;
  color: var(--text-2);
  line-height: 1.6;
  overflow: hidden;
  text-overflow: ellipsis;
  display: -webkit-box;
  -webkit-line-clamp: 3;
  -webkit-box-orient: vertical;
  margin-bottom: 12px;
  min-height: 67px;
}

.wiki-meta {
  display: flex;
  align-items: center;
  gap: 16px;
  margin-bottom: 10px;
}

.wiki-meta .category {
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 12px;
  color: var(--text-3);
}

.wiki-meta .editor {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  color: var(--text-3);
}

.wiki-stats {
  display: flex;
  gap: 16px;
  font-size: 12px;
  color: var(--text-3);
  padding-top: 10px;
  border-top: 1px solid var(--line-color);
}

.wiki-stats span {
  display: flex;
  align-items: center;
  gap: 4px;
}

.pagination {
  display: flex;
  justify-content: center;
  margin-top: 24px;
}
</style>
