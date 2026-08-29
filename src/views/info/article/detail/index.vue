<script setup lang="ts">
/**
 * 信息平台 - 文章详情页
 * 功能：富文本正文渲染、视频播放、阅读上报、点赞/收藏/分享、两级回复(一级+二级追评)
 * 数据：fetchInfoArticleDetail / saveInfoRead / saveInfoLike / saveInfoCollect /
 *       saveInfoArticleShare / fetchInfoReplyPage / saveInfoReply / deleteInfoReply
 */
import { ref, computed, onMounted } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { NIcon, NInput, NButton, NTag, NAvatar, NSpin, NEmpty } from 'naive-ui';
import { fetchInfoArticleDetail } from '@/service/api/info/article';
import { saveInfoRead, saveInfoLike, saveInfoCollect } from '@/service/api/info/interaction';
import { saveInfoArticleShare } from '@/service/api/info/article';
import { fetchInfoReplyPage, saveInfoReply, deleteInfoReply } from '@/service/api/info/reply';
import type { InfoArticle, InfoReply } from '@/service/api/info/types';
import { formatTime, resolveMediaUrl, stripHtml } from '@/utils/info';

defineOptions({ name: 'InfoArticleDetail' });

const route = useRoute();
const router = useRouter();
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
const isVideo = computed(() => !!article.value?.videoType || !!videoSrc.value);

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

/** 回复输入框（一级回复直接提交；点击"回复"进入二级输入） */
const replyContent = ref('');
const replyPlaceholder = ref('友善评论，理性发言');
const parentReplyId = ref(''); // 空=一级回复，有值=对某条一级回复追评
const replyTargetName = ref(''); // 追评对象昵称展示
const submitting = ref(false);

/** 加载文章详情 */
async function loadDetail() {
  loading.value = true;
  try {
    article.value = await fetchInfoArticleDetail(articleId.value);
    liked.value = article.value?.likeFlag === '1';
    collected.value = article.value?.collectionFlag === '1';
    likeCount.value = article.value?.likeCount || 0;
    collectCount.value = article.value?.collectCount ?? 0;
  } catch (error) {
    console.error('文章详情加载失败', error);
    window.$message.error('文章加载失败');
  } finally {
    loading.value = false;
  }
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

/** 分享计数 +1（分享文案由浏览器原生处理） */
async function handleShare() {
  try {
    await saveInfoArticleShare(articleId.value);
  } catch {
    /* 分享计数失败不影响 */
  }
  const url = window.location.href;
  // 优先使用浏览器原生分享面板，兜底复制链接
  if (navigator.share) {
    navigator.share({ title: article.value?.articleTitle || '', url }).catch(() => {});
  } else {
    window.navigator.clipboard?.writeText(url).then(() => window.$message.success('链接已复制'));
  }
}

/** 开始输入回复：一级或追评 */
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
    // 刷新回复列表（追评后也回到第一页保证可见）
    replyPage.value = 1;
    await loadReplies();
  } catch (error) {
    console.error('回复提交失败', error);
    window.$message.error('提交失败');
  } finally {
    submitting.value = false;
  }
}

/** 删除回复（本人，级联删除子回复） */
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

/** 加载更多回复 */
function loadMoreReplies() {
  if (replyLoading.value || replyList.value.length >= replyTotal.value) return;
  replyPage.value += 1;
  loadReplies();
}

/** 展示富文本正文（编辑器输出的 HTML，安全清洗由后端/编辑器约束，此处仅原样渲染） */
const articleContent = computed(() => article.value?.articleContent || '');

onMounted(async () => {
  await loadDetail();
  reportRead();
  loadReplies();
});
</script>

<template>
  <div class="article-detail">
    <n-spin :show="loading">
      <!-- 正文区 -->
      <div v-if="article" class="detail-main">
        <div class="detail-header">
          <h1 class="detail-title">{{ article.articleTitle }}</h1>
          <div class="detail-tags">
            <n-tag v-if="article.topFlag === '1'" type="warning" size="small">置顶</n-tag>
            <n-tag v-if="article.eliteFlag === '1'" type="success" size="small">精华</n-tag>
            <n-tag v-if="isVideo" type="info" size="small">视频</n-tag>
          </div>
          <div class="detail-meta">
            <n-avatar v-if="article.userPhoto" :src="article.userPhoto" :size="28" round />
            <n-avatar v-else :size="28" round>
              <NIcon><i class="i-ant-design-user-outlined" /></NIcon>
            </n-avatar>
            <span class="meta-author">{{ article.createByName || article.userName || '匿名' }}</span>
            <span class="meta-text">{{ formatTime(article.createTime) }}</span>
            <span class="meta-text">阅读 {{ article.readCount || 0 }}</span>
            <span v-if="article.columnName" class="meta-text">栏目：{{ article.columnName }}</span>
            <span v-if="article.className" class="meta-text">分类：{{ article.className }}</span>
          </div>
        </div>

        <!-- 视频区（视频文章） -->
        <div v-if="isVideo && videoSrc" class="detail-video">
          <video :src="videoSrc" controls class="detail-video-player" />
        </div>

        <!-- 正文 -->
        <div class="detail-content" v-html="articleContent" />

        <!-- 互动栏 -->
        <div class="detail-actions">
          <n-button :type="liked ? 'primary' : 'default'" @click="toggleLike">
            <template #icon>
              <NIcon><i class="i-ant-design-like-outlined" /></NIcon>
            </template>
            {{ liked ? '已赞' : '点赞' }} {{ likeCount }}
          </n-button>
          <n-button :type="collected ? 'warning' : 'default'" @click="toggleCollect">
            <template #icon>
              <NIcon><i class="i-ant-design-star-outlined" /></NIcon>
            </template>
            {{ collected ? '已收藏' : '收藏' }} {{ collectCount }}
          </n-button>
          <n-button @click="handleShare">
            <template #icon>
              <NIcon><i class="i-ant-design-share-alt-outlined" /></NIcon>
            </template>
            分享
          </n-button>
        </div>

        <!-- 回复区 -->
        <div class="reply-section">
          <div class="reply-title">评论（{{ replyTotal }}）</div>
          <div class="reply-input">
            <n-input
              v-model:value="replyContent"
              type="textarea"
              :placeholder="replyPlaceholder"
              :rows="3"
              maxlength="500"
              show-count
            />
            <div class="reply-input-actions">
              <span v-if="parentReplyId" class="reply-target">回复 {{ replyTargetName }}</span>
              <n-button
                v-if="parentReplyId"
                size="small"
                quaternary
                @click="parentReplyId = ''; replyTargetName = ''; replyPlaceholder = '友善评论，理性发言'"
              >
                取消
              </n-button>
              <n-button type="primary" size="small" :loading="submitting" @click="submitReply">
                发表评论
              </n-button>
            </div>
          </div>

          <n-spin :show="replyLoading && replyList.length === 0">
            <n-empty v-if="replyList.length === 0 && !replyLoading" description="暂无评论" />
            <div v-else class="reply-list">
              <div v-for="item in replyList" :key="item.id" class="reply-item">
                <div class="reply-main">
                  <div class="reply-head">
                    <span class="reply-name">{{ item.userName || '匿名' }}</span>
                    <span class="reply-time">{{ formatTime(item.createTime) }}</span>
                    <n-button size="tiny" quaternary @click="startReply(item)">回复</n-button>
                    <n-button size="tiny" quaternary type="error" @click="handleDeleteReply(item.id)">
                      删除
                    </n-button>
                  </div>
                  <div class="reply-content">{{ item.content }}</div>

                  <!-- 二级回复（追评） -->
                  <div v-if="item.replyChildren && item.replyChildren.length" class="sub-reply-list">
                    <div v-for="sub in item.replyChildren" :key="sub.id" class="sub-reply-item">
                      <span class="sub-reply-name">{{ sub.userName || '匿名' }}</span>：
                      <span class="sub-reply-content">{{ sub.content }}</span>
                      <span class="sub-reply-time">{{ formatTime(sub.createTime) }}</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
            <div v-if="replyList.length < replyTotal" class="load-more">
              <n-button :loading="replyLoading" @click="loadMoreReplies">加载更多评论</n-button>
            </div>
          </n-spin>
        </div>
      </div>

      <n-empty v-else-if="!loading" description="文章不存在或已被删除">
        <template #extra>
          <n-button @click="router.push('/info/system')">返回首页</n-button>
        </template>
      </n-empty>
    </n-spin>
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

.detail-video {
  margin: 20px 0;
}

.detail-video-player {
  width: 100%;
  max-height: 480px;
  border-radius: 8px;
  background: #000;
}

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

.detail-actions {
  display: flex;
  gap: 12px;
  padding: 16px 0;
  border-top: 1px solid #f0f0f0;
  justify-content: center;
}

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

.reply-content {
  margin-top: 6px;
  color: #444;
  line-height: 1.6;
  font-size: 14px;
}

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
}

.sub-reply-name {
  color: #2b5de9;
  font-weight: 500;
}

.sub-reply-time {
  color: #bbb;
  font-size: 12px;
  margin-left: 8px;
}

.load-more {
  display: flex;
  justify-content: center;
  padding: 12px 0;
}
</style>