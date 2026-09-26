<script setup lang="ts">
/**
 * 信息平台 - 文章详情页
 * 功能：富文本正文渲染、视频播放、阅读上报、点赞/收藏/分享、
 *       大纲导航(outlineList H2/H3)、两级回复(一级+二级追评)、回复点赞/审核/置顶/加精
 */
import { computed, nextTick, onMounted, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { NAvatar, NButton, NEmpty, NIcon, NInput, NPopover, NSpin, NTag } from 'naive-ui';
import { fetchInfoArticleDetail, saveInfoArticleShare } from '@/service/api/info/article';
import { saveInfoCollect, saveInfoLike, saveInfoRead } from '@/service/api/info/interaction';
import {
  deleteInfoReply,
  fetchInfoReplyPage,
  saveInfoReply,
  saveInfoReplyAudit,
  saveInfoReplyElite,
  saveInfoReplyLike,
  saveInfoReplyTop
} from '@/service/api/info/reply';
import type { InfoArticle, InfoReply } from '@/service/api/info/types';
import { useAuth } from '@/hooks/business/auth';
import { formatTime, resolveMediaUrl, stripHtml } from '@/utils/info';
import { sanitizeRichTextHtml } from '@/utils/sanitizeHtml';

defineOptions({ name: 'InfoArticleDetail' });

const route = useRoute();
const router = useRouter();
const auth = useAuth();
const articleId = computed(() => String(route.params.id || ''));

/** 文章详情 */
const article = ref<InfoArticle | null>(null);
const loading = ref(true);

/** 视频地址（有视频类型时取 onlineVideo / videoUrl） */
const videoSrc = computed(() => {
  const src = article.value?.onlineVideo || article.value?.videoUrl || '';
  return resolveMediaUrl(src);
});

/** 是否视频文章 */
const isVideo = computed(() => Boolean(article.value?.videoType) || Boolean(videoSrc.value));

/** 点赞/收藏状态（详情接口返回当前用户状态） */
const liked = ref(false);
const collected = ref(false);
const likeCount = ref(0);
const collectCount = ref(0);

/** 回复列表（一级回复，replyChildren 为二级） */
const replyList = ref<InfoReply[]>([]);
const replyTotal = ref(0);
const replyPage = ref(1);
const replyPageSize = 20;
const replyLoading = ref(false);

/** 回复输入框 */
const replyContent = ref('');
const replyPlaceholder = ref('友善评论，理性发言');
const parentReplyId = ref('');
const replyTargetName = ref('');
const submitting = ref(false);

/** 是否管理员（可审核/置顶/加精回复） */
const canManage = computed(() => auth.hasRole(['admin', 'superadmin']));

/** 大纲导航数据 */
interface OutlineItem {
  id: string;
  text: string;
  level: number;
}
const outlineList = ref<OutlineItem[]>([]);

/** 正文容器引用（用于锚点滚动） */
const contentRef = ref<HTMLElement>();

/** 加载文章详情 */
async function loadDetail() {
  loading.value = true;
  try {
    article.value = await fetchInfoArticleDetail(articleId.value);
    liked.value = article.value?.likeFlag === '1';
    collected.value = article.value?.collectionFlag === '1';
    likeCount.value = article.value?.likeCount || 0;
    collectCount.value = article.value?.collectCount ?? 0;
    // 正文加载后提取大纲
    await nextTick();
    extractOutline();
  } catch (error) {
    console.error('文章详情加载失败', error);
    window.$message.error('文章加载失败');
  } finally {
    loading.value = false;
  }
}

/** 从正文中提取 H1-H4 标题生成大纲导航（对齐旧系统 parsingHtml） */
function extractOutline() {
  if (!contentRef.value) return;
  const headings = contentRef.value.querySelectorAll('h1, h2, h3, h4');
  outlineList.value = Array.from(headings).map((h, i) => {
    const id = `outline-${i}`;
    h.setAttribute('id', id);
    return {
      id,
      text: h.textContent || '',
      level: Number(h.tagName.replace('H', ''))
    };
  });
}

/** 点击大纲项滚动到对应位置 */
function scrollToOutline(item: OutlineItem) {
  const el = document.getElementById(item.id);
  if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

/** 阅读上报（幂等，进详情页调用一次） */
async function reportRead() {
  try {
    await saveInfoRead(articleId.value);
  } catch {
    /* 阅读上报失败不影响浏览 */
  }
}

/** 加载回复列表（分页追加） */
async function loadReplies() {
  replyLoading.value = true;
  try {
    const res = await fetchInfoReplyPage(articleId.value, replyPage.value, replyPageSize);
    replyList.value = replyPage.value === 1 ? res.list : [...replyList.value, ...res.list];
    replyTotal.value = res.total;
  } catch (error) {
    console.error('回复加载失败', error);
  } finally {
    replyLoading.value = false;
  }
}

/** 点赞/取消点赞 */
async function toggleLike() {
  try {
    likeCount.value = await saveInfoLike(articleId.value);
    liked.value = !liked.value;
  } catch (error) {
    console.error('点赞失败', error);
    window.$message.error('操作失败');
  }
}

/** 收藏/取消收藏 */
async function toggleCollect() {
  try {
    collectCount.value = await saveInfoCollect(articleId.value);
    collected.value = !collected.value;
  } catch (error) {
    console.error('收藏失败', error);
    window.$message.error('操作失败');
  }
}

/** 分享计数 +1 */
async function handleShare() {
  try {
    await saveInfoArticleShare(articleId.value);
  } catch {
    /* 分享计数失败不影响 */
  }
  const url = window.location.href;
  if (navigator.share) {
    navigator.share({ title: article.value?.articleTitle || '', url }).catch(() => {});
  } else {
    window.navigator.clipboard?.writeText(url).then(() => window.$message.success('链接已复制'));
  }
}

/** 开始输入回复 */
function startReply(item?: InfoReply) {
  if (item) {
    parentReplyId.value = item.id;
    replyTargetName.value = item.userName || '';
    replyPlaceholder.value = `回复 @${replyTargetName.value}`;
  } else {
    parentReplyId.value = '';
    replyTargetName.value = '';
    replyPlaceholder.value = '友善评论，理性发言';
  }
}

/** 提交回复 */
async function submitReply() {
  const content = replyContent.value.trim();
  if (!content) {
    window.$message.warning('请输入回复内容');
    return;
  }
  submitting.value = true;
  try {
    await saveInfoReply({
      articleId: articleId.value,
      replyId: parentReplyId.value || undefined,
      content
    });
    window.$message.success(parentReplyId.value ? '回复成功' : '评论成功');
    replyContent.value = '';
    parentReplyId.value = '';
    replyTargetName.value = '';
    replyPlaceholder.value = '友善评论，理性发言';
    replyPage.value = 1;
    await loadReplies();
  } catch (error) {
    console.error('回复提交失败', error);
    window.$message.error('提交失败');
  } finally {
    submitting.value = false;
  }
}

/** 删除回复 */
async function handleDeleteReply(id: string) {
  try {
    await deleteInfoReply(id);
    window.$message.success('删除成功');
    replyPage.value = 1;
    await loadReplies();
  } catch {
    window.$message.error('删除失败');
  }
}

/** 回复点赞/取消点赞 */
async function handleReplyLike(item: InfoReply) {
  try {
    const result = await saveInfoReplyLike(item.id);
    // result: 1=已点赞 0=已取消
    const isLiked = result === 1;
    // 更新本地点赞状态和数量
    item.isZan = isLiked ? '1' : '0';
    item.likeNum = (item.likeNum || 0) + (isLiked ? 1 : -1);
    if (item.likeNum < 0) item.likeNum = 0;
  } catch {
    window.$message.error('操作失败');
  }
}

/** 审核回复 */
async function handleReplyAudit(item: InfoReply, status: string) {
  try {
    await saveInfoReplyAudit({ id: item.id, auditStatus: status });
    window.$message.success(status === 'approved' ? '已通过审核' : '已拒绝');
    replyPage.value = 1;
    await loadReplies();
  } catch {
    window.$message.error('审核失败');
  }
}

/** 置顶/取消置顶回复 */
async function handleReplyTop(item: InfoReply) {
  const flag = item.topFlag === '1' ? '0' : '1';
  try {
    await saveInfoReplyTop(item.id, flag);
    item.topFlag = flag;
    window.$message.success(flag === '1' ? '已置顶' : '已取消置顶');
  } catch {
    window.$message.error('操作失败');
  }
}

/** 加精/取消加精回复 */
async function handleReplyElite(item: InfoReply) {
  const flag = item.eliteFlag === '1' ? '0' : '1';
  try {
    await saveInfoReplyElite(item.id, flag);
    item.eliteFlag = flag;
    window.$message.success(flag === '1' ? '已加精' : '已取消加精');
  } catch {
    window.$message.error('操作失败');
  }
}

/** 评论区是否关闭（coverType=comment_close 时关闭评论，对齐旧系统 commentSwitch） */
const commentClosed = computed(() => article.value?.coverType === 'comment_close');

/** 加载更多回复 */
function loadMoreReplies() {
  if (replyLoading.value || replyList.value.length >= replyTotal.value) return;
  replyPage.value += 1;
  loadReplies();
}

/** 展示富文本正文 */
const articleContent = computed(() => article.value?.articleContent || '');

/** 标题颜色 */
const titleStyle = computed(() => {
  const c = article.value?.color;
  if (!c) return {};
  const colorMap: Record<string, string> = {
    red: '#e64340',
    green: '#52c41a',
    blue: '#2b5de9',
    yellow: '#faad14',
    orange: '#fa8c16'
  };
  return { color: colorMap[c] || c };
});

/** 附件列表（从 article.files JSON 解析） */
interface AttachItem {
  name?: string;
  fileName?: string;
  url?: string;
  fileUrl?: string;
  size?: number;
  type?: string;
}
const attachList = computed<AttachItem[]>(() => {
  const raw = article.value?.files;
  if (!raw) return [];
  try {
    return JSON.parse(raw);
  } catch {
    return [];
  }
});

/** 打开附件（新窗口下载） */
function openAttach(item: AttachItem) {
  const url = resolveMediaUrl(item.url || item.fileUrl || '');
  if (url) window.open(url, '_blank');
}

onMounted(async () => {
  await loadDetail();
  reportRead();
  loadReplies();
});
</script>

<template>
  <div class="article-detail">
    <NSpin :show="loading">
      <!-- 正文区 -->
      <div v-if="article" class="detail-main">
        <!-- 大纲导航（有 H2/H3 时才显示） -->
        <div v-if="outlineList.length" class="outline-nav">
          <div class="outline-title">目录</div>
          <div
            v-for="item in outlineList"
            :key="item.id"
            class="outline-item"
            :class="`outline-l${item.level}`"
            role="button"
            tabindex="0"
            @click="scrollToOutline(item)"
            @keydown.enter.prevent="$event.currentTarget?.click()"
            @keydown.space.prevent="$event.currentTarget?.click()"
          >
            {{ item.text }}
          </div>
        </div>

        <div class="detail-header">
          <h1 class="detail-title" :style="titleStyle">{{ article.articleTitle }}</h1>
          <div class="detail-tags">
            <NTag v-if="article.topFlag === '1'" type="warning" size="small">置顶</NTag>
            <NTag v-if="article.eliteFlag === '1'" type="success" size="small">精华</NTag>
            <NTag v-if="isVideo" type="info" size="small">视频</NTag>
          </div>
          <div class="detail-meta">
            <NAvatar v-if="article.userPhoto" :src="resolveMediaUrl(article.userPhoto)" :size="28" round />
            <NAvatar v-else :size="28" round>
              <NIcon aria-hidden="true"><i class="i-ant-design-user-outlined" /></NIcon>
            </NAvatar>
            <span class="meta-author">{{ article.createByName || article.userName || '匿名' }}</span>
            <span class="meta-text">{{ formatTime(article.createTime) }}</span>
            <span class="meta-text">阅读 {{ article.readCount || 0 }}</span>
            <span v-if="article.columnName" class="meta-text">栏目：{{ article.columnName }}</span>
            <span v-if="article.className" class="meta-text">分类：{{ article.className }}</span>
          </div>
        </div>

        <!-- 视频区 -->
        <div v-if="isVideo && videoSrc" class="detail-video">
          <video :src="videoSrc" controls class="detail-video-player" />
        </div>

        <!-- 正文 -->
        <!-- 正文是后端富文本，渲染前消毒 -->
        <div ref="contentRef" class="detail-content" v-html="sanitizeRichTextHtml(articleContent)" />

        <!-- 附件下载区（对齐旧系统 article.files） -->
        <div v-if="attachList.length" class="attach-section">
          <div class="attach-title">附件（{{ attachList.length }}）</div>
          <div class="attach-list">
            <div
              v-for="(item, i) in attachList"
              :key="i"
              class="attach-item"
              role="button"
              tabindex="0"
              @click="openAttach(item)"
              @keydown.enter.prevent="$event.currentTarget?.click()"
              @keydown.space.prevent="$event.currentTarget?.click()"
            >
              <NIcon class="attach-icon" aria-hidden="true"><i class="i-ant-design-paper-clip-outlined" /></NIcon>
              <span class="attach-name">{{ item.name || item.fileName || '未命名文件' }}</span>
            </div>
          </div>
        </div>

        <!-- 互动栏 -->
        <div class="detail-actions">
          <NButton :type="liked ? 'primary' : 'default'" @click="toggleLike">
            <template #icon>
              <NIcon aria-hidden="true">
                <i :class="liked ? 'i-ant-design-like-filled' : 'i-ant-design-like-outlined'" />
              </NIcon>
            </template>
            {{ liked ? '已赞' : '点赞' }} {{ likeCount }}
          </NButton>
          <NButton :type="collected ? 'warning' : 'default'" @click="toggleCollect">
            <template #icon>
              <NIcon aria-hidden="true">
                <i :class="collected ? 'i-ant-design-star-filled' : 'i-ant-design-star-outlined'" />
              </NIcon>
            </template>
            {{ collected ? '已收藏' : '收藏' }} {{ collectCount }}
          </NButton>
          <NButton @click="handleShare">
            <template #icon>
              <NIcon aria-hidden="true"><i class="i-ant-design-share-alt-outlined" /></NIcon>
            </template>
            分享
          </NButton>
        </div>

        <!-- 回复区（coverType=comment_close 时隐藏评论区） -->
        <div v-if="!commentClosed" class="reply-section">
          <div class="reply-title">评论（{{ replyTotal }}）</div>
          <div class="reply-input">
            <NInput
              v-model:value="replyContent"
              type="textarea"
              :placeholder="replyPlaceholder"
              :rows="3"
              maxlength="500"
              show-count
            />
            <div class="reply-input-actions">
              <span v-if="parentReplyId" class="reply-target">回复 {{ replyTargetName }}</span>
              <NButton
                v-if="parentReplyId"
                size="small"
                quaternary
                @click="
                  parentReplyId = '';
                  replyTargetName = '';
                  replyPlaceholder = '友善评论，理性发言';
                "
              >
                取消
              </NButton>
              <NButton type="primary" size="small" :loading="submitting" @click="submitReply">发表评论</NButton>
            </div>
          </div>

          <NSpin :show="replyLoading && replyList.length === 0">
            <NEmpty v-if="replyList.length === 0 && !replyLoading" description="暂无评论" />
            <div v-else class="reply-list">
              <div v-for="item in replyList" :key="item.id" class="reply-item">
                <div class="reply-main">
                  <div class="reply-head">
                    <NTag v-if="item.topFlag === '1'" type="warning" size="tiny">置顶</NTag>
                    <NTag v-if="item.eliteFlag === '1'" type="success" size="tiny">精华</NTag>
                    <span class="reply-name">{{ item.userName || '匿名' }}</span>
                    <span class="reply-time">{{ formatTime(item.createTime) }}</span>

                    <!-- 回复操作按钮组 -->
                    <div class="reply-actions">
                      <!-- 点赞 -->
                      <span
                        class="reply-action"
                        :class="{ 'reply-action-liked': item.isZan === '1' }"
                        role="button"
                        tabindex="0"
                        @click="handleReplyLike(item)"
                        @keydown.enter.prevent="$event.currentTarget?.click()"
                        @keydown.space.prevent="$event.currentTarget?.click()"
                      >
                        <NIcon aria-hidden="true">
                          <i :class="item.isZan === '1' ? 'i-ant-design-like-filled' : 'i-ant-design-like-outlined'" />
                        </NIcon>
                        {{ item.likeNum ?? 0 }}
                      </span>
                      <!-- 回复 -->
                      <span
                        class="reply-action"
                        role="button"
                        tabindex="0"
                        @click="startReply(item)"
                        @keydown.enter.prevent="$event.currentTarget?.click()"
                        @keydown.space.prevent="$event.currentTarget?.click()"
                      >
                        回复
                      </span>
                      <!-- 删除（本人或管理员） -->
                      <span
                        class="reply-action reply-action-danger"
                        role="button"
                        tabindex="0"
                        @click="handleDeleteReply(item.id)"
                        @keydown.enter.prevent="$event.currentTarget?.click()"
                        @keydown.space.prevent="$event.currentTarget?.click()"
                      >
                        删除
                      </span>

                      <!-- 管理操作（仅管理员可见） -->
                      <NPopover v-if="canManage" trigger="click" placement="bottom-end">
                        <template #trigger>
                          <span class="reply-action">管理</span>
                        </template>
                        <div class="reply-manage-pop">
                          <NButton size="tiny" quaternary block @click="handleReplyTop(item)">
                            {{ item.topFlag === '1' ? '取消置顶' : '置顶' }}
                          </NButton>
                          <NButton size="tiny" quaternary block @click="handleReplyElite(item)">
                            {{ item.eliteFlag === '1' ? '取消加精' : '加精' }}
                          </NButton>
                          <NButton size="tiny" quaternary block @click="handleReplyAudit(item, 'approved')">
                            通过审核
                          </NButton>
                          <NButton
                            size="tiny"
                            quaternary
                            block
                            type="error"
                            @click="handleReplyAudit(item, 'rejected')"
                          >
                            拒绝审核
                          </NButton>
                        </div>
                      </NPopover>
                    </div>
                  </div>
                  <div class="reply-content">{{ item.content }}</div>

                  <!-- 二级回复 -->
                  <div v-if="item.replyChildren && item.replyChildren.length" class="sub-reply-list">
                    <div v-for="sub in item.replyChildren" :key="sub.id" class="sub-reply-item">
                      <span class="sub-reply-name">{{ sub.userName || '匿名' }}</span>
                      ：
                      <span class="sub-reply-content">{{ sub.content }}</span>
                      <span class="sub-reply-time">{{ formatTime(sub.createTime) }}</span>
                      <span
                        class="sub-reply-action"
                        :class="{ 'reply-action-liked': sub.isZan === '1' }"
                        role="button"
                        tabindex="0"
                        @click="handleReplyLike(sub)"
                        @keydown.enter.prevent="$event.currentTarget?.click()"
                        @keydown.space.prevent="$event.currentTarget?.click()"
                      >
                        <NIcon aria-hidden="true">
                          <i :class="sub.isZan === '1' ? 'i-ant-design-like-filled' : 'i-ant-design-like-outlined'" />
                        </NIcon>
                        {{ sub.likeNum ?? 0 }}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
            <div v-if="replyList.length < replyTotal" class="load-more">
              <NButton :loading="replyLoading" @click="loadMoreReplies">加载更多评论</NButton>
            </div>
          </NSpin>
        </div>
      </div>

      <NEmpty v-else-if="!loading" description="文章不存在或已被删除">
        <template #extra>
          <NButton @click="router.push('/info/system')">返回首页</NButton>
        </template>
      </NEmpty>
    </NSpin>
  </div>
</template>

<style scoped>
.article-detail {
  max-width: 960px;
  margin: 0 auto;
  padding: 24px 16px;
}

.detail-main {
  background: rgb(var(--container-bg-color));
  border-radius: 10px;
  padding: 24px 32px;
}

/* ===== 大纲导航 ===== */
.outline-nav {
  position: sticky;
  top: 16px;
  float: right;
  width: 200px;
  max-height: 400px;
  overflow-y: auto;
  background: #f9fafb;
  border-radius: 6px;
  padding: 12px;
  margin-left: 16px;
  font-size: 13px;
}

.outline-title {
  font-weight: 600;
  color: #333;
  margin-bottom: 8px;
  padding-bottom: 6px;
  border-bottom: 1px solid #eee;
}

.outline-item {
  cursor: pointer;
  padding: 4px 0;
  color: #666;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  transition: color 0.2s;
}

.outline-item:hover {
  color: #2b5de9;
}

.outline-l3 {
  padding-left: 16px;
  font-size: 12px;
}

/* ===== 文章头部 ===== */
.detail-title {
  font-size: 26px;
  font-weight: 700;
  margin: 0 0 10px;
  line-height: 1.4;
}

.detail-tags {
  display: flex;
  gap: 6px;
  margin-bottom: 12px;
}

.detail-meta {
  display: flex;
  align-items: center;
  gap: 10px;
  color: #888;
  font-size: 13px;
  padding-bottom: 16px;
  border-bottom: 1px solid #f0f0f0;
}

.meta-author {
  color: #2b5de9;
  font-weight: 500;
}

.meta-text {
  color: #999;
}

/* ===== 视频区 ===== */
.detail-video {
  margin: 20px 0;
}

.detail-video-player {
  width: 100%;
  max-height: 480px;
  border-radius: 8px;
  background: #000;
}

/* ===== 正文 ===== */
.detail-content {
  padding: 20px 0;
  font-size: 15px;
  line-height: 1.8;
  color: #333;
  word-break: break-word;
}

.detail-content :deep(img) {
  max-width: 100%;
}

.detail-content :deep(p) {
  margin: 10px 0;
}

/* ===== 互动栏 ===== */
.detail-actions {
  display: flex;
  gap: 12px;
  padding: 16px 0;
  border-top: 1px solid #f0f0f0;
  justify-content: center;
}

/* ===== 附件区 ===== */
.attach-section {
  padding: 16px 0;
  border-top: 1px solid #f0f0f0;
}

.attach-title {
  font-size: 14px;
  font-weight: 600;
  margin-bottom: 10px;
}

.attach-list {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.attach-item {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
  color: #2b5de9;
  cursor: pointer;
  padding: 6px 12px;
  border-radius: 4px;
  background: #f0f5ff;
  transition: background 0.2s;
  width: fit-content;
}

.attach-item:hover {
  background: #d6e4ff;
}

.attach-icon {
  font-size: 14px;
}

.attach-name {
  max-width: 300px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

/* ===== 回复区 ===== */
.reply-section {
  margin-top: 8px;
  padding-top: 20px;
  border-top: 1px solid #f0f0f0;
}

.reply-title {
  font-size: 16px;
  font-weight: 600;
  margin-bottom: 14px;
}

.reply-input {
  margin-bottom: 16px;
}

.reply-input-actions {
  display: flex;
  justify-content: flex-end;
  align-items: center;
  gap: 8px;
  margin-top: 8px;
}

.reply-target {
  color: #2b5de9;
  font-size: 12px;
}

.reply-item {
  padding: 14px 0;
  border-bottom: 1px solid #f5f5f5;
}

.reply-head {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.reply-name {
  font-weight: 600;
  color: #2b5de9;
}

.reply-time {
  color: #bbb;
  font-size: 12px;
  flex: 1;
}

/* 回复操作按钮组 */
.reply-actions {
  display: inline-flex;
  align-items: center;
  gap: 12px;
}

.reply-action {
  font-size: 12px;
  color: #999;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  gap: 4px;
  transition: color 0.2s;
}

.reply-action:hover {
  color: #2b5de9;
}

.reply-action-liked {
  color: #e64340;
}

.reply-action-liked:hover {
  color: #e64340;
}

.reply-action-danger {
  color: #999;
}

.reply-action-danger:hover {
  color: #e64340;
}

.reply-content {
  margin-top: 6px;
  color: #444;
  line-height: 1.6;
  font-size: 14px;
}

/* 管理操作弹层 */
.reply-manage-pop {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 120px;
}

/* 二级回复 */
.sub-reply-list {
  background: #f9fafb;
  border-radius: 6px;
  padding: 8px 12px;
  margin-top: 8px;
}

.sub-reply-item {
  padding: 4px 0;
  font-size: 13px;
  color: #555;
  display: flex;
  align-items: center;
  gap: 4px;
  flex-wrap: wrap;
}

.sub-reply-name {
  color: #2b5de9;
  font-weight: 500;
}

.sub-reply-content {
  flex: 1;
}

.sub-reply-time {
  color: #bbb;
  font-size: 12px;
}

.sub-reply-action {
  font-size: 12px;
  color: #999;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  gap: 2px;
}

.sub-reply-action:hover {
  color: #2b5de9;
}

.reply-action-liked {
  color: #e64340;
}

.load-more {
  display: flex;
  justify-content: center;
  padding: 12px 0;
}
</style>
