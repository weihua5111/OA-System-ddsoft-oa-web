<script setup lang="ts">
import { computed, h, onMounted, ref } from 'vue';
import {
  NCard, NButton, NIcon, NTag, NGrid, NGi, NEmpty, NSpin,
  NAnchor, NAnchorLink, NDivider, useMessage
} from 'naive-ui';
import { useRoute, useRouter } from 'vue-router';
import {
  fetchWikiEntryDetail,
  fetchWikiEntryLike,
  fetchWikiEntryFavorite,
  fetchWikiVersionList,
  fetchWikiCategoryList,
} from '@/service/api/market';
import type { WikiEntry, WikiVersion, WikiCategory } from '@/service/api/market/types';

defineOptions({ name: 'WikiEntryDetail' });

const route = useRoute();
const router = useRouter();
const message = useMessage();

const loading = ref(false);
const entry = ref<WikiEntry | null>(null);
const versions = ref<WikiVersion[]>([]);
const categories = ref<WikiCategory[]>([]);
const liked = ref(false);
const favorited = ref(false);
const likeCount = ref(0);
const favoriteCount = ref(0);

const categoryName = computed(() => {
  if (!entry.value?.categoryId) return '-';
  const cat = categories.value.find(c => c.id === entry.value?.categoryId);
  return cat?.name || '-';
});

async function loadData() {
  const id = route.params.id as string;
  loading.value = true;
  try {
    const [detailRes, catRes] = await Promise.all([
      fetchWikiEntryDetail(id).catch(() => ({ data: null })),
      fetchWikiCategoryList().catch(() => ({ data: [] })),
    ]);
    entry.value = detailRes.data || getMockEntry(id);
    categories.value = catRes.data || [];

    likeCount.value = (entry.value as any)?.likeCount || 0;
    favoriteCount.value = (entry.value as any)?.favoriteCount || 0;
  } catch {
    entry.value = getMockEntry(id);
  } finally {
    loading.value = false;
  }
}

async function handleLike() {
  liked.value = !liked.value;
  likeCount.value += liked.value ? 1 : -1;
  try {
    await fetchWikiEntryLike(route.params.id as string);
  } catch {
    // 本地状态已更新
  }
}

async function handleFavorite() {
  favorited.value = !favorited.value;
  favoriteCount.value += favorited.value ? 1 : -1;
  try {
    await fetchWikiEntryFavorite(route.params.id as string);
  } catch {
    // 本地状态已更新
  }
}

function getMockEntry(id: string): WikiEntry {
  return {
    id,
    entryTitle: '百科词条示例',
    entryContent: `<h2>词条简介</h2>
<p>这是一个百科词条的示例内容，展示了词条的完整结构和排版格式。</p>
<h2>详细信息</h2>
<p>百科词条包含丰富的文本内容，支持多种格式，包括标题、段落、列表、引用等。</p>
<h3>主要特点</h3>
<ul>
<li>内容权威：由专业人士编撰</li>
<li>开放共享：支持社区协作编辑</li>
<li>持续更新：不断优化完善</li>
</ul>
<h3>使用说明</h3>
<ol>
<li>浏览词条内容</li>
<li>参与词条讨论</li>
<li>提出修订建议</li>
</ol>
<blockquote>知识在于积累，共享创造价值。</blockquote>`,
    categoryId: '1',
    categoryName: '技术文档',
    tags: ['百科', '知识库', '文档'],
    coverImage: '',
    author: '管理员',
    createTime: '2026-03-15',
    updateTime: '2026-03-28',
    readCount: 1234,
    likeCount: 56,
    favoriteCount: 23,
    versionCount: 3,
    status: 'published'
  };
}

onMounted(() => {
  loadData();
});
</script>

<template>
  <div class="wiki-detail-container">
    <n-spin :show="loading">
      <div v-if="entry" class="detail-layout">
        <!-- 主内容 -->
        <div class="main-content">
          <!-- 返回 -->
          <div class="back-bar">
            <n-button text @click="router.back()">
              <template #icon><n-icon aria-hidden="true"><i class="i-ant-design-arrow-left-outlined" /></n-icon></template>
              返回百科首页
            </n-button>
          </div>

          <!-- 词条头部 -->
          <n-card class="entry-header">
            <div class="entry-title-row">
              <h1 class="entry-title">{{ entry.entryTitle }}</h1>
              <div class="entry-actions">
                <n-button
                  :type="liked ? 'warning' : 'default'"
                  text
                  @click="handleLike"
                >
                  <template #icon><n-icon aria-hidden="true"><i class="i-ant-design-like-outlined" /></n-icon></template>
                  {{ likeCount }}
                </n-button>
                <n-button
                  :type="favorited ? 'success' : 'default'"
                  text
                  @click="handleFavorite"
                >
                  <template #icon><n-icon aria-hidden="true"><i class="i-ant-design-star-outlined" /></n-icon></template>
                  {{ favoriteCount }}
                </n-button>
                <n-button type="primary" size="small">
                  <template #icon><n-icon aria-hidden="true"><i class="i-ant-design-edit-outlined" /></n-icon></template>
                  编辑词条
                </n-button>
              </div>
            </div>

            <!-- 元信息 -->
            <div class="entry-meta">
              <n-tag v-if="entry.categoryName || categoryName" type="info">{{ entry.categoryName || categoryName }}</n-tag>
              <n-tag v-for="tag in (entry.tags || [])" :key="tag" size="small">{{ tag }}</n-tag>
              <span class="meta-text">阅读 {{ (entry as any).readCount || 0 }}</span>
              <span class="meta-text">版本 {{ entry.versionCount || 1 }}</span>
              <span class="meta-text">更新于 {{ entry.updateTime }}</span>
            </div>
          </n-card>

          <!-- 词条正文 -->
          <n-card class="entry-body">
            <div
              class="entry-content markdown-body"
              v-html="entry.entryContent"
            />
          </n-card>
        </div>

        <!-- 侧边栏 -->
        <div class="sidebar">
          <n-card title="词条信息" size="small" class="sidebar-card">
            <div class="info-list">
              <div class="info-item">
                <span class="info-label">创建者</span>
                <span class="info-value">{{ entry.author || '管理员' }}</span>
              </div>
              <div class="info-item">
                <span class="info-label">创建时间</span>
                <span class="info-value">{{ entry.createTime }}</span>
              </div>
              <div class="info-item">
                <span class="info-label">更新时间</span>
                <span class="info-value">{{ entry.updateTime }}</span>
              </div>
              <div class="info-item">
                <span class="info-label">版本数</span>
                <span class="info-value">{{ entry.versionCount || 1 }}</span>
              </div>
            </div>
          </n-card>

          <n-card title="相关词条" size="small" class="sidebar-card">
            <n-empty description="暂无相关词条" />
          </n-card>
        </div>
      </div>

      <n-empty v-else description="词条不存在或已被删除" />
    </n-spin>
  </div>
</template>

<style scoped>
.wiki-detail-container {
  padding: 24px;
  max-width: 1200px;
  margin: 0 auto;
}

.detail-layout {
  display: flex;
  gap: 20px;
  align-items: flex-start;
}

.main-content {
  flex: 1;
  min-width: 0;
}

.sidebar {
  width: 280px;
  flex-shrink: 0;
}

.back-bar {
  margin-bottom: 12px;
}

.entry-header {
  margin-bottom: 16px;
}

.entry-title-row {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
  margin-bottom: 12px;
}

.entry-title {
  font-size: 26px;
  font-weight: 700;
  color: #1a1a2e;
  margin: 0;
  line-height: 1.3;
}

.entry-actions {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-shrink: 0;
}

.entry-meta {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}

.meta-text {
  font-size: 13px;
  color: #86909c;
}

.entry-body {
  margin-bottom: 16px;
}

.entry-content {
  font-size: 15px;
  line-height: 1.8;
  color: #1a1a2e;
}

.entry-content :deep(h2) {
  font-size: 20px;
  font-weight: 600;
  margin: 24px 0 12px 0;
  color: #1a1a2e;
  border-bottom: 1px solid #eee;
  padding-bottom: 8px;
}

.entry-content :deep(h3) {
  font-size: 17px;
  font-weight: 600;
  margin: 20px 0 10px 0;
}

.entry-content :deep(p) {
  margin: 10px 0;
}

.entry-content :deep(ul), .entry-content :deep(ol) {
  padding-left: 24px;
}

.entry-content :deep(li) {
  margin: 6px 0;
}

.entry-content :deep(blockquote) {
  border-left: 3px solid #667eea;
  background: var(--surface-bg-color);
  padding: 12px 16px;
  margin: 16px 0;
  border-radius: 4px;
  color: #666;
}

.sidebar-card {
  margin-bottom: 16px;
}

.info-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.info-item {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding-bottom: 8px;
  border-bottom: 1px solid #f0f0f0;
}

.info-item:last-child {
  border-bottom: none;
  padding-bottom: 0;
}

.info-label {
  font-size: 13px;
  color: #86909c;
}

.info-value {
  font-size: 13px;
  color: #1a1a2e;
  font-weight: 500;
}
</style>
