<script setup lang="ts">
/**
 * 评论面板组件
 * j前端参考: DiscussIndex.vue + DiszBody.vue
 * 
 * 功能说明：
 * 1. 评论列表展示（头像、用户名、发布时间、评论内容）
 * 2. 评论点赞功能
 * 3. 回复评论功能
 * 4. 评论输入
 * 5. 栏目分类切换
 * 6. 文章详情查看
 */
import { ref, computed, onMounted, h } from 'vue';
import { 
  NCard, NAvatar, NButton, NIcon, NEmpty, NSpin, 
  useMessage, NInput, NDivider, NTag, NDropdown,
  NScrollbar, NImage
} from 'naive-ui';
import type { DropdownOption } from 'naive-ui';
;
import { 
  fetchCommentList,
  addComment as apiAddComment,
  likeComment as apiLikeComment,
  fetchNewsList 
} from '@/service/api/project';

const message = useMessage();

const loading = ref(false);
const submitting = ref(false);

// 切换Tab: comment-评论 article-文章
const activeTab = ref('comment');

// 评论列表
const comments = ref<Array<{
  id: string;
  content: string;
  createUser: { 
    id: number; 
    name: string; 
    photo?: string 
  };
  createTime: string;
  likeCount: number;
  isLiked: boolean;
  replyCount?: number;
  replies?: Array<{
    id: string;
    content: string;
    createUser: { id: number; name: string; photo?: string };
    createTime: string;
  }>;
}>>([]);

// 文章列表
const articles = ref<any[]>([]);

// 当前回复的评论ID
const replyingTo = ref<string | null>(null);

// 回复内容
const replyContent = ref('');

// 新评论内容
const newCommentContent = ref('');

// 显示输入框
const showCommentInput = ref(false);

/**
 * 获取头像URL
 */
function getAvatarUrl(photo: string | undefined): string {
  if (!photo) return '/image/touxiang.svg';
  return photo.startsWith('http') ? photo : `/api${photo}`;
}

/**
 * 格式化时间
 */
function formatTime(dateStr: string): string {
  if (!dateStr) return '';
  const date = new Date(dateStr);
  const now = new Date();
  const diff = now.getTime() - date.getTime();
  
  const minutes = Math.floor(diff / 60000);
  const hours = Math.floor(diff / 3600000);
  const days = Math.floor(diff / 86400000);
  
  if (minutes < 1) return '刚刚';
  if (minutes < 60) return `${minutes}分钟前`;
  if (hours < 24) return `${hours}小时前`;
  if (days < 7) return `${days}天前`;
  
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * 加载评论列表
 */
async function loadComments() {
  loading.value = true;
  
  try {
    const res = await fetchCommentList('');
    if (res?.data) {
      comments.value = res.data;
    } else if (Array.isArray(res)) {
      comments.value = res;
    }
  } catch (error) {
    console.error('加载评论失败:', error);
    // 使用Mock数据
    comments.value = getMockComments();
  } finally {
    loading.value = false;
  }
}

/**
 * 加载文章列表
 */
async function loadArticles() {
  loading.value = true;
  
  try {
    const res = await fetchNewsList({ pageSize: 10 });
    if (res?.data) {
      articles.value = res.data;
    } else if (Array.isArray(res)) {
      articles.value = res;
    }
  } catch (error) {
    console.error('加载文章失败:', error);
    articles.value = getMockArticles();
  } finally {
    loading.value = false;
  }
}

/**
 * 点赞评论
 */
async function handleLike(comment: typeof comments.value[0]) {
  try {
    await apiLikeComment(comment.id);
    comment.isLiked = !comment.isLiked;
    comment.likeCount += comment.isLiked ? 1 : -1;
    message.success(comment.isLiked ? '点赞成功' : '取消点赞');
  } catch (error) {
    // 模拟点赞
    comment.isLiked = !comment.isLiked;
    comment.likeCount += comment.isLiked ? 1 : -1;
    message.success(comment.isLiked ? '点赞成功' : '取消点赞');
  }
}

/**
 * 显示回复输入框
 */
function showReplyInput(commentId: string) {
  replyingTo.value = commentId;
  replyContent.value = '';
}

/**
 * 取消回复
 */
function cancelReply() {
  replyingTo.value = null;
  replyContent.value = '';
}

/**
 * 提交回复
 */
async function submitReply(comment: typeof comments.value[0]) {
  if (!replyContent.value.trim()) {
    message.warning('请输入回复内容');
    return;
  }
  
  submitting.value = true;
  
  try {
    const newReply = {
      id: `reply_${Date.now()}`,
      content: replyContent.value,
      createUser: { id: 1, name: '当前用户', photo: '' },
      createTime: new Date().toISOString()
    };
    
    if (!comment.replies) {
      comment.replies = [];
    }
    comment.replies.push(newReply);
    comment.replyCount = (comment.replyCount || 0) + 1;
    
    replyContent.value = '';
    replyingTo.value = null;
    message.success('回复成功');
  } catch (error) {
    console.error('回复失败:', error);
    message.error('回复失败');
  } finally {
    submitting.value = false;
  }
}

/**
 * 提交新评论
 */
async function submitComment() {
  if (!newCommentContent.value.trim()) {
    message.warning('请输入评论内容');
    return;
  }
  
  submitting.value = true;
  
  try {
    await apiAddComment('', newCommentContent.value);
    
    const newComment = {
      id: `comment_${Date.now()}`,
      content: newCommentContent.value,
      createUser: { id: 1, name: '当前用户', photo: '' },
      createTime: new Date().toISOString(),
      likeCount: 0,
      isLiked: false,
      replyCount: 0,
      replies: []
    };
    
    comments.value.unshift(newComment);
    newCommentContent.value = '';
    showCommentInput.value = false;
    message.success('评论成功');
  } catch (error) {
    // 模拟添加评论
    const newComment = {
      id: `comment_${Date.now()}`,
      content: newCommentContent.value,
      createUser: { id: 1, name: '当前用户', photo: '' },
      createTime: new Date().toISOString(),
      likeCount: 0,
      isLiked: false,
      replyCount: 0,
      replies: []
    };
    
    comments.value.unshift(newComment);
    newCommentContent.value = '';
    showCommentInput.value = false;
    message.success('评论成功');
  } finally {
    submitting.value = false;
  }
}

/**
 * 打开文章详情
 */
function openArticle(article: any) {
  if (article.id) {
    window.open(`/news/detail?id=${article.id}`, '_blank');
  }
}

/**
 * 更多操作
 */
const moreOptions: DropdownOption[] = [
  { label: '举报', key: 'report' },
  { label: '复制', key: 'copy' }
];

function handleMoreAction(key: string) {
  message.info(`执行操作: ${key}`);
}

/**
 * Tab切换
 */
function handleTabChange(tab: string) {
  activeTab.value = tab;
  if (tab === 'comment') {
    loadComments();
  } else {
    loadArticles();
  }
}

/**
 * 刷新
 */
function handleRefresh() {
  if (activeTab.value === 'comment') {
    loadComments();
  } else {
    loadArticles();
  }
  message.success('刷新成功');
}

/**
 * 获取Mock评论数据
 */
function getMockComments() {
  return [
    {
      id: 'comment_001',
      content: '项目进展非常顺利，团队配合默契，感谢各位同事的辛勤付出！继续保持，争取提前完成目标。',
      createUser: { id: 1001, name: '张三', photo: '/avatar/user1.jpg' },
      createTime: '2026-04-28 10:00:00',
      likeCount: 25,
      isLiked: false,
      replyCount: 3,
      replies: [
        {
          id: 'reply_001',
          content: '张三辛苦了！',
          createUser: { id: 1002, name: '李四', photo: '/avatar/user2.jpg' },
          createTime: '2026-04-28 10:15:00'
        },
        {
          id: 'reply_002',
          content: '期待项目早日上线！',
          createUser: { id: 1003, name: '王五', photo: '/avatar/user3.jpg' },
          createTime: '2026-04-28 10:30:00'
        }
      ]
    },
    {
      id: 'comment_002',
      content: '关于新功能的设计方案，我有一些优化建议，明天会议室讨论一下？',
      createUser: { id: 1002, name: '李四', photo: '/avatar/user2.jpg' },
      createTime: '2026-04-28 09:30:00',
      likeCount: 18,
      isLiked: true,
      replyCount: 2,
      replies: [
        {
          id: 'reply_003',
          content: '好的，明天下午两点可以吗？',
          createUser: { id: 1001, name: '张三', photo: '/avatar/user1.jpg' },
          createTime: '2026-04-28 09:45:00'
        }
      ]
    },
    {
      id: 'comment_003',
      content: '周五的技术分享会内容很充实，学到了很多实用的技巧。特别是关于性能优化的部分，非常有帮助！',
      createUser: { id: 1003, name: '王五', photo: '/avatar/user3.jpg' },
      createTime: '2026-04-27 18:00:00',
      likeCount: 32,
      isLiked: false,
      replyCount: 5,
      replies: []
    },
    {
      id: 'comment_004',
      content: '提醒大家明天上午九点有项目评审会议，请提前准备好相关材料。',
      createUser: { id: 1004, name: '赵六', photo: '/avatar/user4.jpg' },
      createTime: '2026-04-27 16:00:00',
      likeCount: 8,
      isLiked: false,
      replyCount: 1,
      replies: [
        {
          id: 'reply_004',
          content: '收到，已经准备好了！',
          createUser: { id: 1005, name: '钱七', photo: '/avatar/user5.jpg' },
          createTime: '2026-04-27 16:30:00'
        }
      ]
    },
    {
      id: 'comment_005',
      content: '恭喜团队获得本月最佳团队奖！这是对我们工作的肯定，也是激励。继续保持，再创佳绩！',
      createUser: { id: 1005, name: '钱七', photo: '/avatar/user5.jpg' },
      createTime: '2026-04-27 14:00:00',
      likeCount: 45,
      isLiked: true,
      replyCount: 8,
      replies: []
    }
  ];
}

/**
 * 获取Mock文章数据
 */
function getMockArticles() {
  return [
    {
      id: 'news_001',
      title: '公司荣获2026年度行业创新奖',
      category: { id: 'cat_001', name: '公司新闻' },
      author: { id: 1001, name: '张三', photo: '/avatar/user1.jpg' },
      coverImage: '/image/news-cover-1.jpg',
      summary: '近日，在XXX行业峰会上，我司凭借技术创新实力荣获年度创新奖...',
      viewCount: 2345,
      likeCount: 128,
      commentCount: 23,
      createTime: '2026-04-28 10:00:00'
    },
    {
      id: 'news_002',
      title: '2026年度春季团建活动圆满结束',
      category: { id: 'cat_002', name: '企业文化' },
      author: { id: 1002, name: '李四', photo: '/avatar/user2.jpg' },
      coverImage: '/image/news-cover-2.jpg',
      summary: '4月15日，公司组织全体员工前往XXX开展春季团建活动...',
      viewCount: 1890,
      likeCount: 95,
      commentCount: 15,
      createTime: '2026-04-25 15:30:00'
    },
    {
      id: 'news_003',
      title: '新版本产品发布会成功举办',
      category: { id: 'cat_003', name: '产品动态' },
      author: { id: 1003, name: '王五', photo: '/avatar/user3.jpg' },
      viewCount: 1567,
      likeCount: 78,
      commentCount: 8,
      createTime: '2026-04-20 14:00:00'
    },
    {
      id: 'news_004',
      title: '技术团队荣获最佳技术实践奖',
      category: { id: 'cat_004', name: '技术分享' },
      author: { id: 1004, name: '赵六', photo: '/avatar/user4.jpg' },
      coverImage: '/image/news-cover-4.jpg',
      summary: '在刚刚结束的XXX技术大会上，我司技术团队分享的微服务架构实践...',
      viewCount: 1234,
      likeCount: 56,
      commentCount: 12,
      createTime: '2026-04-18 09:00:00'
    },
    {
      id: 'news_005',
      title: '员工生日会精彩瞬间',
      category: { id: 'cat_002', name: '企业文化' },
      author: { id: 1002, name: '李四' },
      viewCount: 890,
      likeCount: 45,
      commentCount: 5,
      createTime: '2026-04-15 16:00:00'
    }
  ];
}

onMounted(() => {
  loadComments();
});
</script>

<template>
  <div class="comment-panel">
    <NCard
      :bordered="false"
      :body-style="{ padding: '0' }"
      style="border-radius: 12px; position: relative;"
    >
      <template #header>
        <div class="panel-header">
          <NTabs 
            :value="activeTab" 
            type="line" 
            size="medium"
            @update:value="handleTabChange"
          >
            <NTabPane name="comment" tab="最新评论" />
            <NTabPane name="article" tab="热门文章" />
          </NTabs>
          
          <NButton 
            v-if="activeTab === 'comment'" 
            text 
            type="primary"
            @click="showCommentInput = !showCommentInput"
          >
            <template #icon>
              <NIcon :component="CreateOutline" aria-hidden="true" />
            </template>
            发表
          </NButton>
        </div>
      </template>

      <!-- 新评论输入框 -->
      <div v-if="showCommentInput && activeTab === 'comment'" class="comment-input-wrapper">
        <NInput
          v-model:value="newCommentContent"
          type="textarea"
          placeholder="说点什么吧..."
          :rows="3"
          :maxlength="500"
          show-count
        />
        <div class="comment-input-actions">
          <NButton size="small" @click="showCommentInput = false">取消</NButton>
          <NButton 
            type="primary" 
            size="small" 
            :loading="submitting"
            @click="submitComment"
          >
            发布
          </NButton>
        </div>
      </div>

      <NSpin :show="loading">
        <!-- 评论列表 -->
        <div v-if="activeTab === 'comment'" class="content-list">
          <NEmpty v-if="!loading && comments.length === 0" description="暂无评论" />
          
          <div 
            v-for="comment in comments" 
            :key="comment.id"
            class="comment-item"
          >
            <div class="comment-main">
              <NAvatar 
                :size="40" 
                :src="getAvatarUrl(comment.createUser.photo)" 
                round
                fallback-src="/image/touxiang.svg"
              />
              
              <div class="comment-content">
                <div class="comment-header">
                  <span class="comment-author">{{ comment.createUser.name }}</span>
                  <span class="comment-time">{{ formatTime(comment.createTime) }}</span>
                  <NDropdown 
                    :options="moreOptions" 
                    @select="handleMoreAction"
                    trigger="click"
                  >
                    <NButton text size="small">
                      <template #icon>
                        <NIcon :component="MoreHorizontalOutline" aria-hidden="true" />
                      </template>
                    </NButton>
                  </NDropdown>
                </div>
                
                <div class="comment-text">{{ comment.content }}</div>
                
                <div class="comment-actions">
                  <NButton 
                    text 
                    size="small"
                    :type="comment.isLiked ? 'error' : 'default'"
                    @click="handleLike(comment)"
                  >
                    <template #icon>
                      <NIcon :component="comment.isLiked ? HeartSharp : HeartOutline" aria-hidden="true" />
                    </template>
                    {{ comment.likeCount }}
                  </NButton>
                  
                  <NButton 
                    text 
                    size="small"
                    @click="showReplyInput(comment.id)"
                  >
                    <template #icon>
                      <NIcon :component="ChatbubbleOutline" aria-hidden="true" />
                    </template>
                    回复
                    <span v-if="comment.replyCount" class="reply-count">({{ comment.replyCount }})</span>
                  </NButton>
                  
                  <NButton text size="small">
                    <template #icon>
                      <NIcon :component="ShareOutline" aria-hidden="true" />
                    </template>
                    分享
                  </NButton>
                </div>
                
                <!-- 回复列表 -->
                <div v-if="comment.replies && comment.replies.length > 0" class="reply-list">
                  <div 
                    v-for="reply in comment.replies" 
                    :key="reply.id"
                    class="reply-item"
                  >
                    <NAvatar 
                      :size="28" 
                      :src="getAvatarUrl(reply.createUser.photo)" 
                      round
                      fallback-src="/image/touxiang.svg"
                    />
                    <div class="reply-content">
                      <div class="reply-header">
                        <span class="reply-author">{{ reply.createUser.name }}</span>
                        <span class="reply-time">{{ formatTime(reply.createTime) }}</span>
                      </div>
                      <div class="reply-text">{{ reply.content }}</div>
                    </div>
                  </div>
                </div>
                
                <!-- 回复输入框 -->
                <div v-if="replyingTo === comment.id" class="reply-input-wrapper">
                  <NInput
                    v-model:value="replyContent"
                    type="textarea"
                    placeholder="写下你的回复..."
                    :rows="2"
                    :maxlength="200"
                    show-count
                  />
                  <div class="reply-input-actions">
                    <NButton size="tiny" @click="cancelReply">取消</NButton>
                    <NButton 
                      type="primary" 
                      size="tiny"
                      :loading="submitting"
                      @click="submitReply(comment)"
                    >
                      回复
                    </NButton>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        <!-- 文章列表 -->
        <div v-else class="content-list">
          <NEmpty v-if="!loading && articles.length === 0" description="暂无文章" />
          
          <div 
            v-for="article in articles" 
            :key="article.id"
            class="article-item"
            @click="openArticle(article)"
           role="button" tabindex="0" @keydown.enter.prevent="$event.currentTarget?.click()" @keydown.space.prevent="$event.currentTarget?.click()">
            <div class="article-cover" v-if="article.coverImage">
              <NImage
                :src="article.coverImage"
                object-fit="cover"
                width="100%"
                height="100%"
                :preview-disabled="true"
              />
            </div>
            
            <div class="article-content">
              <div class="article-header">
                <NTag v-if="article.category" size="small" type="info">
                  {{ article.category.name }}
                </NTag>
                <span class="article-title">{{ article.title }}</span>
              </div>
              
              <div v-if="article.summary" class="article-summary">
                {{ article.summary }}
              </div>
              
              <div class="article-meta">
                <span class="meta-item">
                  <NIcon :component="PersonOutline" :size="12" aria-hidden="true" />
                  {{ article.author?.name || '未知' }}
                </span>
                <span class="meta-item">
                  <NIcon :component="TimeOutline" :size="12" aria-hidden="true" />
                  {{ formatTime(article.createTime || '') }}
                </span>
                <span class="meta-item">
                  <NIcon :component="HeartOutline" :size="12" aria-hidden="true" />
                  {{ article.likeCount || 0 }}
                </span>
                <span class="meta-item">
                  <NIcon :component="ChatbubbleOutline" :size="12" aria-hidden="true" />
                  {{ article.commentCount || 0 }}
                </span>
              </div>
            </div>
          </div>
        </div>
      </NSpin>
      
      <!-- 刷新按钮 -->
      <div class="refresh-btn">
        <NButton quaternary circle size="small" @click="handleRefresh">
          <template #icon>
            <NIcon :component="RefreshOutline" aria-hidden="true" />
          </template>
        </NButton>
      </div>
    </NCard>
  </div>
</template>

<style scoped>
.comment-panel {
  width: 100%;
}

.panel-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 16px;
}

.comment-input-wrapper {
  padding: 12px 16px;
  background: var(--hover-bg-color);
  border-bottom: 1px solid #f0f0f0;
}

.comment-input-actions {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  margin-top: 8px;
}

.content-list {
  padding: 12px 16px;
  max-height: 500px;
  overflow-y: auto;
}

.comment-item {
  padding: 12px 0;
  border-bottom: 1px solid #f0f0f0;
}

.comment-item:last-child {
  border-bottom: none;
}

.comment-main {
  display: flex;
  gap: 12px;
}

.comment-content {
  flex: 1;
  min-width: 0;
}

.comment-header {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 4px;
}

.comment-author {
  font-size: 14px;
  font-weight: 500;
  color: #333;
}

.comment-time {
  font-size: 12px;
  color: #999;
  flex: 1;
}

.comment-text {
  font-size: 14px;
  color: #333;
  line-height: 1.6;
  margin-bottom: 8px;
  word-break: break-word;
}

.comment-actions {
  display: flex;
  gap: 16px;
}

.comment-actions :deep(.n-button) {
  font-size: 12px;
  color: #666;
}

.reply-count {
  margin-left: 4px;
  color: #999;
}

.reply-list {
  margin-top: 12px;
  padding: 12px;
  background: var(--hover-bg-color);
  border-radius: 8px;
}

.reply-item {
  display: flex;
  gap: 8px;
  padding: 8px 0;
}

.reply-item:not(:last-child) {
  border-bottom: 1px dashed #e8e8e8;
}

.reply-content {
  flex: 1;
  min-width: 0;
}

.reply-header {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 2px;
}

.reply-author {
  font-size: 13px;
  font-weight: 500;
  color: #333;
}

.reply-time {
  font-size: 11px;
  color: #999;
}

.reply-text {
  font-size: 13px;
  color: #666;
  line-height: 1.5;
  word-break: break-word;
}

.reply-input-wrapper {
  margin-top: 12px;
  padding: 12px;
  background: var(--hover-bg-color);
  border-radius: 8px;
}

.reply-input-actions {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  margin-top: 8px;
}

/* 文章列表样式 */
.article-item {
  display: flex;
  gap: 12px;
  padding: 12px 0;
  border-bottom: 1px solid #f0f0f0;
  cursor: pointer;
  transition: background 0.2s;
}

.article-item:hover {
  background: var(--hover-bg-color);
  margin: 0 -16px;
  padding: 12px 16px;
}

.article-item:last-child {
  border-bottom: none;
}

.article-cover {
  width: 100px;
  height: 75px;
  border-radius: 6px;
  overflow: hidden;
  flex-shrink: 0;
}

.article-content {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
}

.article-header {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  margin-bottom: 6px;
}

.article-title {
  font-size: 14px;
  font-weight: 500;
  color: #333;
  line-height: 1.4;
  flex: 1;
  overflow: hidden;
  text-overflow: ellipsis;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
}

.article-summary {
  font-size: 12px;
  color: #666;
  line-height: 1.5;
  margin-bottom: 8px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.article-meta {
  display: flex;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
}

.meta-item {
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 12px;
  color: #999;
}

.refresh-btn {
  position: absolute;
  right: 16px;
  bottom: 16px;
}

:deep(.n-card) {
  border-radius: 12px;
}

:deep(.n-tabs) {
  padding-left: 0;
}

:deep(.n-image) {
  border-radius: 6px;
}
</style>
