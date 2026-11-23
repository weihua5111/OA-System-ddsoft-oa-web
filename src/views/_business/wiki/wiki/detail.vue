<script setup lang="ts">
import { onMounted, onUnmounted, reactive, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import {
  NAvatar,
  NBreadcrumb,
  NBreadcrumbItem,
  NButton,
  NCard,
  NEmpty,
  NGi,
  NGrid,
  NIcon,
  NInput,
  NTag,
  NTimeline,
  NTimelineItem,
  useMessage
} from 'naive-ui';
import {
  AppsOutline,
  CreateOutline,
  EyeOutline,
  FlagOutline,
  FlashOutline,
  HeartOutline,
  InformationCircleOutline,
  LinkOutline,
  ListOutline,
  StarOutline,
  TimeOutline
} from '@vicons/ionicons5';
import {
  fetchWikiEntryDetail,
  fetchWikiEntryFavorite,
  fetchWikiEntryLike,
  fetchWikiEntryList,
  fetchWikiVersionList
} from '@/service/api/market';
import { sanitizeRichTextHtml } from '@/utils/sanitizeHtml';
// 20261109-chenweihua：统一走标题工具，应用宫格打开时窗口标题已锁定为应用名，这里不再覆盖
import { setDocumentTitle } from '@/utils/document-title';

const router = useRouter();
const route = useRoute();
const message = useMessage();

// 状态
const loading = ref(false);
const detail = ref<any>({});
const relatedList = ref<any[]>([]);
const versionList = ref<any[]>([]);
const tocList = ref<any[]>([]);
const activeToc = ref('');
const liked = ref(false);
const favorited = ref(false);

// 初始化
onMounted(() => {
  loadDetail();
  loadRelatedList();
  loadVersionList();
  window.addEventListener('scroll', handleScroll);
});

onUnmounted(() => {
  window.removeEventListener('scroll', handleScroll);
});

// 加载详情
const loadDetail = async () => {
  const id = route.params.id as string;
  if (!id) return;

  loading.value = true;
  try {
    const res = await fetchWikiEntryDetail(id);
    if (res) {
      detail.value = res;
      setDocumentTitle(`${res.entryTitle} - 知识百科`);
      parseToc(res.entryContent);
    }
  } catch (error) {
    message.error('加载词条详情失败');
  } finally {
    loading.value = false;
  }
};

// 加载相关词条
const loadRelatedList = async () => {
  const id = route.params.id as string;
  try {
    const res = await fetchWikiEntryList({
      categoryId: detail.value.categoryId,
      pageNo: 1,
      pageSize: 10
    });
    if (res) {
      relatedList.value = (res.list || res.records || []).filter((item: any) => item.id != id).slice(0, 6);
    }
  } catch (error) {
    console.error('加载相关词条失败', error);
  }
};

// 加载版本历史
const loadVersionList = async () => {
  const id = route.params.id as string;
  try {
    const res = await fetchWikiVersionList(id);
    if (res) {
      versionList.value = res;
    }
  } catch (error) {
    console.error('加载版本历史失败', error);
  }
};

// 解析目录
const parseToc = (content: string) => {
  if (!content) return;
  const headingRegex = /<h([12])[^>]*id="([^"]*)"[^>]*>([^<]*)<\/h[12]>/gi;
  const simpleRegex = /<h([12])[^>]*>([^<]*)<\/h[12]>/gi;
  const toc: any[] = [];
  let match;
  let index = 0;

  while ((match = simpleRegex.exec(content)) !== null) {
    const level = Number.parseInt(match[1]);
    const text = match[2].trim();
    if (text) {
      toc.push({
        id: `heading-${index}`,
        level,
        text
      });
      index++;
    }
  }

  tocList.value = toc;
};

// 滚动监听
const handleScroll = () => {
  if (tocList.value.length === 0) return;

  const scrollTop = window.scrollY;
  for (let i = tocList.value.length - 1; i >= 0; i--) {
    const element = document.getElementById(tocList.value[i].id);
    if (element && element.offsetTop <= scrollTop + 100) {
      activeToc.value = tocList.value[i].id;
      break;
    }
  }
};

// 点赞
const handleLike = async () => {
  if (liked.value) {
    message.info('您已点过赞');
    return;
  }
  try {
    await fetchWikiEntryLike(detail.value.id);
    liked.value = true;
    detail.value.likeCount = (detail.value.likeCount || 0) + 1;
    message.success('点赞成功');
  } catch (error) {
    message.error('点赞失败');
  }
};

// 收藏
const handleFavorite = async () => {
  if (favorited.value) {
    message.info('您已收藏过');
    return;
  }
  try {
    await fetchWikiEntryFavorite(detail.value.id);
    favorited.value = true;
    detail.value.favoriteCount = (detail.value.favoriteCount || 0) + 1;
    message.success('收藏成功');
  } catch (error) {
    message.error('收藏失败');
  }
};

// 分享
const handleShare = () => {
  const url = window.location.href;
  navigator.clipboard.writeText(url).then(() => {
    message.success('链接已复制到剪贴板');
  });
};

// 编辑
const handleEdit = () => {
  router.push(`/wiki/edit?id=${detail.value.id}`);
};

// 版本历史
const handleHistory = () => {
  message.info('版本历史功能开发中');
};

// 添加相关词条
const handleAddRelated = () => {
  message.info('添加相关词条功能开发中');
};

// 举报
const handleReport = () => {
  message.info('举报功能开发中');
};

// 跳转详情
const goToDetail = (id: string | number) => {
  router.push(`/wiki/detail/${id}`);
};

// 工具函数
const getAvatarText = (name: string) => {
  if (!name) return '?';
  return name.substring(0, 1).toUpperCase();
};

const formatDate = (date: string) => {
  if (!date) return '-';
  return date.split(' ')[0];
};
</script>

<template>
  <div class="wiki-detail-container">
    <!-- 面包屑导航 -->
    <div class="breadcrumb-section">
      <NBreadcrumb>
        <NBreadcrumbItem>
          <RouterLink to="/wiki">百科</RouterLink>
        </NBreadcrumbItem>
        <NBreadcrumbItem>
          <RouterLink :to="`/wiki?category=${detail.categoryId}`">{{ detail.categoryName || '分类' }}</RouterLink>
        </NBreadcrumbItem>
        <NBreadcrumbItem>{{ detail.entryTitle }}</NBreadcrumbItem>
      </NBreadcrumb>
    </div>

    <!-- 主内容区 -->
    <NGrid v-loading="loading" :cols="4" :x-gap="24" class="main-content">
      <!-- 左侧目录导航 -->
      <NGi :span="1">
        <div v-if="tocList.length > 0" class="toc-container">
          <NCard class="toc-card" :bordered="false">
            <template #header>
              <div class="toc-header">
                <NIcon size="18" color="#667eea" aria-hidden="true">
                  <NIcon aria-hidden="true"><ListOutline /></NIcon>
                </NIcon>
                <span>目录</span>
              </div>
            </template>
            <div class="toc-list">
              <a
                v-for="item in tocList"
                :key="item.id"
                :href="`#${item.id}`"
                class="toc-item"
                :class="[{ active: activeToc === item.id, 'toc-h2': item.level === 2 }]"
              >
                {{ item.text }}
              </a>
            </div>
          </NCard>
        </div>
      </NGi>

      <!-- 中间正文 -->
      <NGi :span="2">
        <NCard class="content-card" :bordered="false">
          <!-- 词条头部 -->
          <div class="entry-header">
            <div class="header-top">
              <NTag type="info" size="small">{{ detail.categoryName || '未分类' }}</NTag>
              <div class="header-actions">
                <NButton text @click="handleLike">
                  <template #icon>
                    <NIcon :color="liked ? '#d03050' : '#666'" aria-hidden="true">
                      <NIcon aria-hidden="true"><HeartOutline /></NIcon>
                    </NIcon>
                  </template>
                  {{ detail.likeCount || 0 }}
                </NButton>
                <NButton text @click="handleFavorite">
                  <template #icon>
                    <NIcon :color="favorited ? '#667eea' : '#666'" aria-hidden="true">
                      <NIcon aria-hidden="true"><StarOutline /></NIcon>
                    </NIcon>
                  </template>
                  收藏
                </NButton>
                <NButton text @click="handleShare">
                  <template #icon>
                    <NIcon aria-hidden="true"><Icon icon="ion:-share-social-outline" aria-hidden="true" /></NIcon>
                  </template>
                  分享
                </NButton>
              </div>
            </div>
            <h1 class="entry-title">{{ detail.entryTitle }}</h1>
            <div class="entry-meta">
              <div class="meta-left">
                <NAvatar size="small" :src="detail.userPhoto" round>
                  {{ getAvatarText(detail.userName) }}
                </NAvatar>
                <span class="editor">{{ detail.userName || '匿名' }}</span>
                <span class="separator">|</span>
                <span class="time">更新于 {{ formatDate(detail.updateTime) }}</span>
                <span class="separator">|</span>
                <span class="version">版本 v{{ detail.version || 1 }}</span>
              </div>
              <div class="meta-right">
                <NIcon size="14" aria-hidden="true">
                  <NIcon aria-hidden="true"><EyeOutline /></NIcon>
                </NIcon>
                <span>{{ detail.readCount || 0 }} 次阅读</span>
              </div>
            </div>
          </div>

          <!-- 正文内容 -->
          <!-- 正文由用户编辑，渲染前必须消毒，否则等同存储型 XSS -->
          <div class="entry-content" v-html="sanitizeRichTextHtml(detail.entryContent)"></div>

          <!-- 标签 -->
          <div v-if="detail.tags && detail.tags.length > 0" class="entry-tags">
            <NTag v-for="tag in detail.tags" :key="tag" size="small" :bordered="false">
              {{ tag }}
            </NTag>
          </div>

          <!-- 操作栏 -->
          <div class="entry-actions">
            <NButton type="primary" @click="handleEdit">
              <template #icon>
                <NIcon aria-hidden="true">
                  <NIcon aria-hidden="true"><CreateOutline /></NIcon>
                </NIcon>
              </template>
              编辑词条
            </NButton>
            <NButton @click="handleHistory">
              <template #icon>
                <NIcon aria-hidden="true">
                  <NIcon aria-hidden="true"><TimeOutline /></NIcon>
                </NIcon>
              </template>
              版本历史
            </NButton>
          </div>
        </NCard>

        <!-- 相关词条 -->
        <NCard class="related-card" :bordered="false">
          <template #header>
            <div class="card-header">
              <NIcon size="20" color="#667eea" aria-hidden="true">
                <NIcon aria-hidden="true"><AppsOutline /></NIcon>
              </NIcon>
              <span>相关词条</span>
            </div>
          </template>
          <div class="related-list">
            <div
              v-for="item in relatedList"
              :key="item.id"
              class="related-item"
              role="button"
              tabindex="0"
              @click="goToDetail(item.id)"
              @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
              @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
            >
              <NTag size="small" :bordered="false" type="info">{{ item.categoryName || '未分类' }}</NTag>
              <span class="related-title">{{ item.entryTitle }}</span>
            </div>
            <NEmpty v-if="relatedList.length === 0" description="暂无相关词条" size="small" />
          </div>
        </NCard>
      </NGi>

      <!-- 右侧信息 -->
      <NGi :span="1">
        <!-- 词条信息卡 -->
        <NCard class="info-card" :bordered="false">
          <template #header>
            <div class="card-header">
              <NIcon size="20" color="#667eea" aria-hidden="true">
                <NIcon aria-hidden="true"><InformationCircleOutline /></NIcon>
              </NIcon>
              <span>词条信息</span>
            </div>
          </template>
          <div class="info-list">
            <div class="info-item">
              <span class="info-label">分类</span>
              <span class="info-value">{{ detail.categoryName || '-' }}</span>
            </div>
            <div class="info-item">
              <span class="info-label">版本</span>
              <span class="info-value">v{{ detail.version || 1 }}</span>
            </div>
            <div class="info-item">
              <span class="info-label">创建时间</span>
              <span class="info-value">{{ formatDate(detail.createTime) }}</span>
            </div>
            <div class="info-item">
              <span class="info-label">更新时间</span>
              <span class="info-value">{{ formatDate(detail.updateTime) }}</span>
            </div>
            <div class="info-item">
              <span class="info-label">阅读次数</span>
              <span class="info-value">{{ detail.readCount || 0 }}</span>
            </div>
            <div class="info-item">
              <span class="info-label">收藏次数</span>
              <span class="info-value">{{ detail.favoriteCount || 0 }}</span>
            </div>
          </div>
        </NCard>

        <!-- 版本历史 -->
        <NCard class="history-card" :bordered="false">
          <template #header>
            <div class="card-header">
              <NIcon size="20" color="#667eea" aria-hidden="true">
                <NIcon aria-hidden="true"><TimeOutline /></NIcon>
              </NIcon>
              <span>版本历史</span>
            </div>
          </template>
          <NTimeline v-if="versionList.length > 0" line-type="dashed">
            <NTimelineItem
              v-for="item in versionList"
              :key="item.id"
              type="success"
              :title="`版本 v${item.version}`"
              :content="item.changeContent || '更新词条'"
              :time="formatDate(item.createTime)"
            />
          </NTimeline>
          <NEmpty v-else description="暂无版本记录" size="small" />
        </NCard>

        <!-- 快捷操作 -->
        <NCard class="quick-card" :bordered="false">
          <template #header>
            <div class="card-header">
              <NIcon size="20" color="#667eea" aria-hidden="true">
                <NIcon aria-hidden="true"><FlashOutline /></NIcon>
              </NIcon>
              <span>快捷操作</span>
            </div>
          </template>
          <div class="quick-actions">
            <NButton block @click="handleEdit">
              <template #icon>
                <NIcon aria-hidden="true">
                  <NIcon aria-hidden="true"><CreateOutline /></NIcon>
                </NIcon>
              </template>
              编辑词条
            </NButton>
            <NButton block @click="handleAddRelated">
              <template #icon>
                <NIcon aria-hidden="true">
                  <NIcon aria-hidden="true"><LinkOutline /></NIcon>
                </NIcon>
              </template>
              添加相关词条
            </NButton>
            <NButton block @click="handleReport">
              <template #icon>
                <NIcon aria-hidden="true">
                  <NIcon aria-hidden="true"><FlagOutline /></NIcon>
                </NIcon>
              </template>
              举报错误
            </NButton>
          </div>
        </NCard>
      </NGi>
    </NGrid>
  </div>
</template>

<style scoped>
.wiki-detail-container {
  min-height: calc(100vh - 120px);
  padding: 24px;
}

.breadcrumb-section {
  margin-bottom: 24px;
}

.main-content {
  align-items: start;
}

.toc-card,
.info-card,
.history-card,
.quick-card {
  border-radius: 12px;
  background: rgb(var(--container-bg-color));
  position: sticky;
  top: 24px;
}

.toc-card {
  margin-bottom: 16px;
}

.toc-header,
.card-header {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 16px;
  font-weight: 600;
  color: var(--text-1);
}

.toc-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.toc-item {
  display: block;
  padding: 6px 12px;
  font-size: 13px;
  color: var(--text-2);
  text-decoration: none;
  border-radius: 6px;
  transition:
    transform 0.3s,
    opacity 0.3s,
    background-color 0.3s,
    border-color 0.3s,
    color 0.3s,
    box-shadow 0.3s;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.toc-item:hover {
  background: var(--surface-bg-color);
  color: #667eea;
}

.toc-item.active {
  background: linear-gradient(135deg, rgba(102, 126, 234, 0.1) 0%, rgba(118, 75, 162, 0.1) 100%);
  color: #667eea;
  font-weight: 500;
}

.toc-h2 {
  padding-left: 24px;
}

.content-card {
  border-radius: 12px;
  background: rgb(var(--container-bg-color));
  margin-bottom: 16px;
}

.entry-header {
  padding-bottom: 24px;
  border-bottom: 1px solid var(--line-color);
  margin-bottom: 24px;
}

.header-top {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 16px;
}

.header-actions {
  display: flex;
  gap: 16px;
}

.entry-title {
  font-size: 32px;
  font-weight: 700;
  color: var(--text-1);
  margin: 0 0 16px;
  line-height: 1.4;
}

.entry-meta {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 12px;
}

.meta-left {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 13px;
  color: var(--text-2);
}

.separator {
  color: #ddd;
}

.meta-right {
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 13px;
  color: var(--text-3);
}

.entry-content {
  font-size: 15px;
  line-height: 1.8;
  color: var(--text-1);
  min-height: 300px;
}

.entry-content :deep(h1),
.entry-content :deep(h2) {
  margin-top: 32px;
  margin-bottom: 16px;
  font-weight: 600;
  color: var(--text-1);
  border-bottom: 1px solid var(--line-color);
  padding-bottom: 8px;
}

.entry-content :deep(h1) {
  font-size: 24px;
}

.entry-content :deep(h2) {
  font-size: 20px;
}

.entry-content :deep(p) {
  margin-bottom: 16px;
}

.entry-content :deep(ul),
.entry-content :deep(ol) {
  margin-bottom: 16px;
  padding-left: 24px;
}

.entry-content :deep(img) {
  max-width: 100%;
  border-radius: 8px;
}

.entry-content :deep(code) {
  background: var(--hover-bg-color);
  padding: 2px 6px;
  border-radius: 4px;
  font-family: 'Monaco', 'Menlo', monospace;
  font-size: 14px;
}

.entry-content :deep(pre) {
  background: var(--hover-bg-color);
  padding: 16px;
  border-radius: 8px;
  overflow-x: auto;
  margin-bottom: 16px;
}

.entry-content :deep(blockquote) {
  border-left: 4px solid #667eea;
  margin: 16px 0;
  padding: 12px 16px;
  background: var(--fill-2);
  color: var(--text-2);
}

.entry-tags {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
  margin-top: 24px;
  padding-top: 24px;
  border-top: 1px solid var(--line-color);
}

.entry-actions {
  display: flex;
  gap: 12px;
  margin-top: 24px;
}

.related-card {
  border-radius: 12px;
  background: rgb(var(--container-bg-color));
}

.related-list {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 12px;
}

.related-item {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 12px;
  background: var(--fill-2);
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

.related-item:hover {
  background: var(--surface-bg-color);
}

.related-title {
  font-size: 13px;
  color: var(--text-1);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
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
  padding: 8px 0;
  border-bottom: 1px solid #f5f5f5;
}

.info-item:last-child {
  border-bottom: none;
}

.info-label {
  font-size: 13px;
  color: var(--text-3);
}

.info-value {
  font-size: 13px;
  color: var(--text-1);
}

.history-card {
  margin-top: 16px;
}

.quick-card {
  margin-top: 16px;
}

.quick-actions {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
</style>
