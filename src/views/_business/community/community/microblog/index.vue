<script setup lang="ts">
/**
 * 微博/微播列表页面
 * @author chenweihua
 */
import { computed, onMounted, reactive, ref } from 'vue';
import { useRouter } from 'vue-router';
import { NIcon } from 'naive-ui';
import { request } from '@/service/request';
import type { CommunityWeibo, CommunityWeiboComment } from '@/service/api/community/types';
import { getLocale } from '@/utils/format';
import { sanitizeRichTextHtml } from '@/utils/sanitizeHtml';
import PullRefresh from '@/components/common/PullRefresh.vue';
import CommentList from './components/CommentList.vue';
import CommentInput from './components/CommentInput.vue';

// 20261226 p04：service 层未导出微博列表/点赞/删除接口（见分区汇报），按 /community/weibo
// 约定在视图内补精确类型化适配，保持页面既有数据流程不变。
interface WeiboPageResp {
  list: CommunityWeibo[];
  total: number;
}

async function fetchWeiboList(params: { keyword?: string; pageNo: number; pageSize: number }) {
  const { data, error } = await request<WeiboPageResp>({ url: '/community/weibo/list', method: 'get', params });
  if (error || !data) throw error ?? new Error('微博列表加载失败');
  return data;
}

async function fetchWeiboMyList(params: { keyword?: string; pageNo: number; pageSize: number }) {
  const { data, error } = await request<WeiboPageResp>({ url: '/community/weibo/my/list', method: 'get', params });
  if (error || !data) throw error ?? new Error('我的微博加载失败');
  return data;
}

async function fetchWeiboLike(weiboId: string | number) {
  const { data, error } = await request<{ liked: boolean; likeCount: number }>({
    url: '/community/weibo/like',
    method: 'post',
    data: { weiboId }
  });
  if (error || !data) throw error ?? new Error('点赞操作失败');
  return data;
}

async function fetchWeiboDelete(weiboId: string | number) {
  const { error } = await request<void>({ url: `/community/weibo/${weiboId}`, method: 'delete' });
  if (error) throw error;
}

defineOptions({ name: 'CommunityMicroblogIndex' });

const router = useRouter();

// 列表相关
const loading = ref(false);
const refreshing = ref(false);
const weiboList = ref<CommunityWeibo[]>([]);
const total = ref(0);
const pageNo = ref(1);
const pageSize = ref(20);

// 标签页
const activeTab = ref<'public' | 'my'>('public');

// 筛选相关
const filterVisible = ref(false);
const selectedTags = ref<string[]>([]);
const selectedCategory = ref<string>('');

// 分类列表
const categoryList = ref<{ id: string; name: string }[]>([
  { id: 'work', name: '工作' },
  { id: 'life', name: '生活' },
  { id: 'study', name: '学习' },
  { id: 'share', name: '分享' }
]);

// 评论区状态
const commentVisible = ref(false);
const currentWeiboId = ref<string | number>('');
const currentComments = ref<CommunityWeiboComment[]>([]);
const currentCommentTotal = ref(0);
const replyTo = ref<{ id: string | number; userName: string } | null>(null);

// 点赞列表弹窗
const likeListVisible = ref(false);
const likeListWeiboId = ref<string | number>('');

// 转发记录弹窗
const forwardHistoryVisible = ref(false);
const forwardHistoryWeiboId = ref<string | number>('');

// 搜索
const searchKeyword = ref('');

// 图片预览
const previewVisible = ref(false);
const previewImages = ref<string[]>([]);
const previewIndex = ref(0);

async function loadData() {
  loading.value = true;
  try {
    const res =
      activeTab.value === 'public'
        ? await fetchWeiboList({ keyword: searchKeyword.value, pageNo: pageNo.value, pageSize: pageSize.value })
        : await fetchWeiboMyList({ keyword: searchKeyword.value, pageNo: pageNo.value, pageSize: pageSize.value });
    if (pageNo.value === 1) {
      weiboList.value = res.list;
    } else {
      weiboList.value.push(...res.list);
    }
    total.value = res.total;
  } finally {
    loading.value = false;
    refreshing.value = false;
  }
}

function handleTabChange(tab: 'public' | 'my') {
  activeTab.value = tab;
  pageNo.value = 1;
  weiboList.value = [];
  loadData();
}

function handleSearch() {
  pageNo.value = 1;
  weiboList.value = [];
  loadData();
}

function handleReset() {
  searchKeyword.value = '';
  handleSearch();
}

function handleRefresh() {
  refreshing.value = true;
  pageNo.value = 1;
  loadData();
}

function handleLoadMore() {
  if (loading.value) return;
  if (weiboList.value.length >= total.value) return;
  pageNo.value++;
  loadData();
}

function goToDetail(id: string | number) {
  router.push(`/community/microblog/detail/${id}`);
}

function goToPublish() {
  router.push('/community/microblog/publish');
}

function goToUserPage(userId: string) {
  router.push(`/community/microblog/user/${userId}`);
}

function goToTopic(topicId: string) {
  router.push(`/community/microblog/topic/${topicId}`);
}

async function handleLike(weibo: CommunityWeibo, e: Event) {
  e.stopPropagation();
  try {
    const res = await fetchWeiboLike(weibo.id);
    weibo.liked = res.liked;
    weibo.likeCount = res.likeCount;
  } catch {
    window.$message.error('操作失败');
  }
}

// 打开评论
function openComments(weibo: CommunityWeibo, e?: Event) {
  e?.stopPropagation();
  currentWeiboId.value = weibo.id;
  commentVisible.value = true;
}

// 关闭评论
function closeComments() {
  commentVisible.value = false;
  currentWeiboId.value = '';
  replyTo.value = null;
}

// 处理回复
function handleReply(comment: CommunityWeiboComment) {
  replyTo.value = { id: comment.id, userName: comment.userName || '匿名用户' };
}

// 取消回复
function handleCancelReply() {
  replyTo.value = null;
}

// 评论成功后刷新
async function handleCommentSuccess() {
  // 刷新评论列表
}

// 查看点赞列表
function openLikeList(weibo: CommunityWeibo, e: Event) {
  e.stopPropagation();
  likeListWeiboId.value = weibo.id;
  likeListVisible.value = true;
}

// 查看转发记录
function openForwardHistory(weibo: CommunityWeibo, e: Event) {
  e.stopPropagation();
  forwardHistoryWeiboId.value = weibo.id;
  forwardHistoryVisible.value = true;
}

// 打开筛选
function openFilter() {
  filterVisible.value = true;
}

// 应用筛选
function applyFilter() {
  pageNo.value = 1;
  weiboList.value = [];
  loadData();
  filterVisible.value = false;
}

async function handleDelete(weibo: CommunityWeibo, e: Event) {
  e.stopPropagation();
  window.$dialog?.warning({
    title: '确认删除',
    content: '确定要删除这条动态吗？删除后无法恢复。',
    positiveText: '删除',
    negativeText: '取消',
    onPositiveClick: async () => {
      try {
        await fetchWeiboDelete(weibo.id);
        window.$message.success('删除成功');
        weiboList.value = weiboList.value.filter(w => w.id !== weibo.id);
      } catch {
        window.$message.error('删除失败');
      }
    }
  });
}

function openImagePreview(images: string, index: number) {
  try {
    previewImages.value = JSON.parse(images);
    previewIndex.value = index;
    previewVisible.value = true;
  } catch {
    previewImages.value = [images];
    previewIndex.value = 0;
    previewVisible.value = true;
  }
}

function getImageList(imageUrls?: string): string[] {
  if (!imageUrls) return [];
  try {
    return JSON.parse(imageUrls);
  } catch {
    return imageUrls ? [imageUrls] : [];
  }
}

function formatTime(time?: string) {
  if (!time) return '';
  const date = new Date(time);
  const now = new Date();
  const diff = now.getTime() - date.getTime();

  if (diff < 60000) return '刚刚';
  if (diff < 3600000) return `${Math.floor(diff / 60000)}分钟前`;
  if (diff < 86400000) return `${Math.floor(diff / 3600000)}小时前`;
  if (diff < 604800000) return `${Math.floor(diff / 86400000)}天前`;
  return date.toLocaleDateString(getLocale());
}

function getLocationIcon(location?: string) {
  return location ? '📍' : '';
}

function renderContent(content: string) {
  // 处理 @ 提及
  let html = content.replace(/@(\w+)/g, '<span class="at-user">@$1</span>');
  // 处理 # 话题
  html = html.replace(/#([^#]+)#/g, '<span class="topic">#$1#</span>');
  // 处理换行
  html = html.replace(/\n/g, '<br>');
  return html;
}

onMounted(() => {
  loadData();
});
</script>

<template>
  <div class="microblog-index">
    <!-- 页面头部 -->
    <div class="page-header">
      <div class="header-left">
        <h1 class="title">微博/微播</h1>
        <span class="desc">记录生活，分享精彩瞬间</span>
      </div>
      <NButton type="primary" @click="goToPublish">
        <template #icon>
          <NIcon aria-hidden="true"><i class="i-icon-park-outline-edit-one" /></NIcon>
        </template>
        发布动态
      </NButton>
    </div>

    <!-- 搜索栏 -->
    <NCard class="search-card">
      <NSpace>
        <NInput
          v-model:value="searchKeyword"
          placeholder="搜索动态内容..."
          clearable
          style="width: 300px"
          @keyup.enter="handleSearch"
        >
          <template #prefix>
            <NIcon aria-hidden="true"><i class="i-icon-park-outline-search" /></NIcon>
          </template>
        </NInput>
        <NButton @click="handleSearch">搜索</NButton>
        <NButton @click="handleReset">重置</NButton>
      </NSpace>
    </NCard>

    <!-- 标签页 -->
    <NTabs v-model:value="activeTab" class="weibo-tabs" @update:value="handleTabChange">
      <NTab name="public">推荐</NTab>
      <NTab name="my">我的</NTab>
    </NTabs>

    <!-- 筛选按钮 -->
    <div class="filter-bar">
      <NButton text @click="openFilter">
        <template #icon>
          <NIcon aria-hidden="true"><i class="i-icon-park-outline-filter" /></NIcon>
        </template>
        筛选
      </NButton>
      <NTag v-if="selectedTags.length > 0" closable size="small" @close="selectedTags = []">
        {{ selectedTags.length }} 个标签
      </NTag>
      <NTag v-if="selectedCategory" closable size="small" @close="selectedCategory = ''">
        {{ categoryList.find(c => c.id === selectedCategory)?.name }}
      </NTag>
    </div>

    <!-- 动态列表 -->
    <NCard class="list-card">
      <!-- naive-ui 2.43 不再提供 n-pull-refresh，已替换为自研 PullRefresh 组件 -->
      <PullRefresh v-model:refreshing="refreshing" @refresh="handleRefresh">
        <NSpin :show="loading && weiboList.length === 0">
          <!-- 空状态 -->
          <div v-if="weiboList.length === 0 && !loading" class="empty">
            <NIcon class="empty-icon" aria-hidden="true"><i class="i-icon-park-outline-edit-one" /></NIcon>
            <p>暂无动态，快来发表第一条动态吧</p>
            <NButton type="primary" @click="goToPublish">发布动态</NButton>
          </div>

          <!-- 动态列表 -->
          <div v-else class="weibo-list">
            <div
              v-for="weibo in weiboList"
              :key="weibo.id"
              class="weibo-item"
              role="button"
              tabindex="0"
              @click="goToDetail(weibo.id)"
              @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
              @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
            >
              <!-- 用户信息 -->
              <div class="weibo-header">
                <div
                  class="user-info"
                  role="button"
                  tabindex="0"
                  @click.stop="goToUserPage(weibo.userId)"
                  @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
                  @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
                >
                  <NAvatar v-if="weibo.userPhoto" :src="weibo.userPhoto" :size="44" round class="avatar" />
                  <NAvatar v-else :size="44" round class="avatar">
                    <NIcon aria-hidden="true"><i class="i-icon-park-outline-user" /></NIcon>
                  </NAvatar>
                  <div class="user-detail">
                    <span class="user-name">{{ weibo.userName || '匿名用户' }}</span>
                    <span class="weibo-time">{{ formatTime(weibo.createTime) }}</span>
                  </div>
                </div>
                <div class="weibo-actions-top">
                  <NButton v-if="weibo.forwardId" text size="small" class="repost-badge">
                    <NIcon aria-hidden="true"><i class="i-icon-park-outline-share-one" /></NIcon>
                    转发
                  </NButton>
                  <NButton
                    v-if="weibo.userId === 'currentUserId'"
                    text
                    size="small"
                    type="error"
                    @click="handleDelete(weibo, $event)"
                  >
                    <NIcon aria-hidden="true"><i class="i-icon-park-outline-delete" /></NIcon>
                  </NButton>
                </div>
              </div>

              <!-- 动态内容 -->
              <div class="weibo-content">
                <!-- 转发的原动态 -->
                <div v-if="weibo.forwardId && weibo.forwardContent" class="forwarded-content">
                  <div class="forwarded-header">
                    <NIcon class="forward-icon" aria-hidden="true"><i class="i-icon-park-outline-share-one" /></NIcon>
                    <span>@{{ weibo.forwardUserId }}</span>
                  </div>
                  <div class="forwarded-text">{{ weibo.forwardContent }}</div>
                </div>

                <!-- 当前位置 -->
                <div v-if="weibo.location" class="weibo-location">
                  <span>{{ getLocationIcon(weibo.location) }}</span>
                  <span>{{ weibo.location }}</span>
                </div>

                <!-- 文字内容 -->
                <div class="weibo-text" v-html="sanitizeRichTextHtml(renderContent(weibo.content))"></div>

                <!-- 图片 -->
                <div
                  v-if="getImageList(weibo.imageUrls).length > 0"
                  class="weibo-images"
                  :class="`images-${Math.min(getImageList(weibo.imageUrls).length, 3)}`"
                >
                  <div
                    v-for="(img, imgIdx) in getImageList(weibo.imageUrls).slice(0, 9)"
                    :key="imgIdx"
                    class="image-wrapper"
                    role="button"
                    tabindex="0"
                    @click.stop="openImagePreview(weibo.imageUrls!, imgIdx)"
                    @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
                    @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
                  >
                    <NImage
                      :src="img"
                      object-fit="cover"
                      class="weibo-image"
                      preview
                      :previewed-file-list="getImageList(weibo.imageUrls)"
                    />
                  </div>
                </div>

                <!-- 话题 -->
                <div v-if="weibo.topicNames" class="weibo-topics">
                  <span
                    v-for="topic in weibo.topicNames.split(',')"
                    :key="topic"
                    class="topic-tag"
                    role="button"
                    tabindex="0"
                    @click.stop="goToTopic(topic)"
                    @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
                    @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
                  >
                    #{{ topic }}#
                  </span>
                </div>
              </div>

              <!-- 操作栏 -->
              <div class="weibo-footer">
                <div class="footer-left">
                  <span class="stat-item">
                    <NIcon aria-hidden="true"><i class="i-icon-park-outline-eyes" /></NIcon>
                    {{ weibo.readCount || 0 }}
                  </span>
                </div>
                <div class="footer-right">
                  <span
                    class="action-btn"
                    :class="{ 'is-liked': weibo.liked }"
                    role="button"
                    tabindex="0"
                    @click.stop="handleLike(weibo, $event)"
                    @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
                    @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
                  >
                    <NIcon :class="{ liked: weibo.liked }" aria-hidden="true">
                      <i class="i-icon-park-outline-like" />
                    </NIcon>
                    {{ weibo.likeCount || 0 }}
                  </span>
                  <span
                    class="action-btn"
                    role="button"
                    tabindex="0"
                    @click.stop="openComments(weibo, $event)"
                    @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
                    @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
                  >
                    <NIcon aria-hidden="true"><i class="i-icon-park-outline-comment" /></NIcon>
                    {{ weibo.commentCount || 0 }}
                  </span>
                  <span
                    class="action-btn"
                    role="button"
                    tabindex="0"
                    @click.stop="openForwardHistory(weibo, $event)"
                    @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
                    @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
                  >
                    <NIcon aria-hidden="true"><i class="i-icon-park-outline-share-one" /></NIcon>
                    {{ weibo.forwardCount || 0 }}
                  </span>
                </div>
              </div>
            </div>
          </div>

          <!-- 加载更多 -->
          <div v-if="weiboList.length < total" class="load-more">
            <NButton :loading="loading" @click="handleLoadMore">加载更多</NButton>
          </div>
        </NSpin>
      </PullRefresh>
    </NCard>

    <!-- 评论弹窗 -->
    <NDrawer v-model:show="commentVisible" :width="500" placement="right">
      <NDrawerContent title="评论">
        <template #header>
          <span>评论</span>
        </template>
        <CommentList v-if="currentWeiboId" :weibo-id="currentWeiboId" @reply="handleReply" />
        <template #footer>
          <CommentInput
            v-if="currentWeiboId"
            :weibo-id="currentWeiboId"
            :reply-to="replyTo"
            @success="handleCommentSuccess"
            @cancel-reply="handleCancelReply"
          />
        </template>
      </NDrawerContent>
    </NDrawer>

    <!-- 筛选弹窗 -->
    <NDrawer v-model:show="filterVisible" :width="350" placement="right">
      <NDrawerContent title="筛选">
        <template #header>
          <span>筛选动态</span>
        </template>
        <div class="filter-content">
          <div class="filter-section">
            <div class="filter-title">栏目分类</div>
            <NSpace>
              <NTag
                v-for="cat in categoryList"
                :key="cat.id"
                :type="selectedCategory === cat.id ? 'primary' : 'default'"
                checkable
                :checked="selectedCategory === cat.id"
                @update:checked="
                  checked => {
                    selectedCategory = checked ? cat.id : '';
                  }
                "
              >
                {{ cat.name }}
              </NTag>
            </NSpace>
          </div>
        </div>
        <template #footer>
          <NSpace justify="end">
            <NButton
              @click="
                selectedTags = [];
                selectedCategory = '';
              "
            >
              重置
            </NButton>
            <NButton type="primary" @click="applyFilter">应用筛选</NButton>
          </NSpace>
        </template>
      </NDrawerContent>
    </NDrawer>
  </div>
</template>

<style scoped>
.microblog-index {
  padding: 16px;
  max-width: 680px;
  margin: 0 auto;
  background: var(--n-color);
}

.page-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 16px;
}

.header-left {
  display: flex;
  flex-direction: column;
}

.title {
  font-size: 24px;
  font-weight: 600;
  margin: 0;
}

.desc {
  font-size: 14px;
  color: var(--n-text-color-3);
  margin-top: 4px;
}

.search-card {
  margin-bottom: 16px;
}

.weibo-tabs {
  margin-bottom: 16px;
}

.list-card {
  border-radius: 12px;
  overflow: hidden;
}

.empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 80px 20px;
  color: var(--n-text-color-3);
}

.empty-icon {
  font-size: 64px;
  margin-bottom: 16px;
  opacity: 0.5;
}

.weibo-list {
  display: flex;
  flex-direction: column;
}

.weibo-item {
  padding: 16px;
  border-bottom: 1px solid var(--n-border-color);
  cursor: pointer;
  transition: background-color 0.2s;
}

.weibo-item:last-child {
  border-bottom: none;
}

.weibo-item:hover {
  background-color: var(--n-color-hover);
}

.weibo-header {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  margin-bottom: 10px;
}

.user-info {
  display: flex;
  gap: 10px;
  cursor: pointer;
}

.avatar {
  flex-shrink: 0;
}

.user-detail {
  display: flex;
  flex-direction: column;
  justify-content: center;
}

.user-name {
  font-size: 15px;
  font-weight: 600;
  color: var(--n-text-color);
}

.weibo-time {
  font-size: 12px;
  color: var(--n-text-color-3);
  margin-top: 2px;
}

.weibo-actions-top {
  display: flex;
  gap: 8px;
  align-items: center;
}

.repost-badge {
  font-size: 12px;
  color: var(--n-text-color-3);
}

.weibo-content {
  padding-left: 54px;
}

.forwarded-content {
  background: var(--n-color-target);
  border-radius: 8px;
  padding: 10px 12px;
  margin-bottom: 8px;
  border-left: 3px solid var(--n-primary-color);
}

.forwarded-header {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
  color: var(--n-text-color-3);
  margin-bottom: 4px;
}

.forward-icon {
  font-size: 14px;
}

.forwarded-text {
  font-size: 14px;
  color: var(--n-text-color-2);
  line-height: 1.5;
}

.weibo-location {
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 12px;
  color: var(--n-text-color-3);
  margin-bottom: 6px;
}

.weibo-text {
  font-size: 15px;
  line-height: 1.6;
  color: var(--n-text-color);
  word-break: break-word;
}

.weibo-text :deep(.at-user) {
  color: #1da1f2;
  cursor: pointer;
  font-weight: 500;
}

.weibo-text :deep(.at-user:hover) {
  text-decoration: underline;
}

.weibo-text :deep(.topic) {
  color: #f97316;
  cursor: pointer;
}

.weibo-text :deep(.topic:hover) {
  text-decoration: underline;
}

.weibo-images {
  display: grid;
  gap: 4px;
  margin-top: 10px;
  border-radius: 8px;
  overflow: hidden;
}

.images-1 {
  grid-template-columns: 1fr;
  max-width: 400px;
}

.images-2 {
  grid-template-columns: repeat(2, 1fr);
}

.images-3 {
  grid-template-columns: repeat(3, 1fr);
}

.image-wrapper {
  aspect-ratio: 1;
  overflow: hidden;
  border-radius: 4px;
  cursor: pointer;
}

.weibo-image {
  width: 100%;
  height: 100%;
  object-fit: cover;
  transition: transform 0.2s;
}

.image-wrapper:hover .weibo-image {
  transform: scale(1.02);
}

.weibo-topics {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 10px;
}

.topic-tag {
  font-size: 13px;
  color: #f97316;
  cursor: pointer;
  padding: 2px 0;
}

.topic-tag:hover {
  text-decoration: underline;
}

.weibo-footer {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-top: 12px;
  padding-left: 54px;
}

.footer-left {
  display: flex;
  gap: 16px;
}

.footer-right {
  display: flex;
  gap: 20px;
}

.stat-item {
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 13px;
  color: var(--n-text-color-3);
}

.action-btn {
  display: flex;
  align-items: center;
  gap: 5px;
  font-size: 13px;
  color: var(--n-text-color-3);
  cursor: pointer;
  transition: color 0.2s;
  user-select: none;
}

.action-btn:hover {
  color: var(--n-primary-color);
}

.action-btn.is-liked {
  color: #f43f5e;
}

.liked {
  color: #f43f5e;
}

.load-more {
  display: flex;
  justify-content: center;
  padding: 16px;
}

.filter-bar {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 16px;
  padding: 8px 16px;
  background: var(--n-color);
  border-radius: 8px;
}

.filter-content {
  padding: 16px 0;
}

.filter-section {
  margin-bottom: 24px;
}

.filter-title {
  font-size: 14px;
  font-weight: 600;
  margin-bottom: 12px;
  color: var(--n-text-color);
}
</style>
