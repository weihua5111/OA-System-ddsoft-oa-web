<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import {
  NAvatar,
  NButton,
  NButtonGroup,
  NCard,
  NEmpty,
  NGi,
  NGrid,
  NIcon,
  NInput,
  NSelect,
  NTag,
  useMessage
} from 'naive-ui';
import { ArrowBackOutline, EyeOutline, HappyOutline, TrashOutline } from '@vicons/ionicons5';
import { sanitizeRichTextHtml } from '@/utils/sanitizeHtml';
interface ForumPost {
  id: string | number;
  title: string;
  content: string;
  category: string;
  categoryName: string;
  authorId: string | number;
  authorName: string;
  authorAvatar?: string;
  authorBio?: string;
  authorPostCount?: number;
  authorReplyCount?: number;
  authorLikeCount?: number;
  viewCount: number;
  replyCount: number;
  likeCount: number;
  tags?: string[];
  isTop: boolean;
  isEssence: boolean;
  createTime: string;
}

interface Reply {
  id: string | number;
  postId: string | number;
  parentId?: string | number;
  authorId: string | number;
  authorName: string;
  authorAvatar?: string;
  level: number;
  content: string;
  likeCount: number;
  liked: boolean;
  isBest: boolean;
  isAuthor: boolean;
  canDelete: boolean;
  createTime: string;
}

const router = useRouter();
const route = useRoute();
const message = useMessage();

const postId = ref(route.params.id as string);
const post = ref<ForumPost>({
  id: 1,
  title: 'Vue 3 Composition API 最佳实践总结',
  content: `
    <h2>前言</h2>
    <p>Vue 3 已经正式发布一段时间了，Composition API 作为其核心特性之一，给我们带来了全新的组件编写方式。本文将总结我在实际项目中使用 Composition API 的一些最佳实践。</p>
    
    <h2>1. 响应式系统</h2>
    <p>Vue 3 的响应式系统基于 ES6 Proxy 实现，相比 Vue 2 的 Object.defineProperty 有了质的飞跃。</p>
    <pre><code>import { ref, reactive, computed, watch } from 'vue'

// 基础响应式
const count = ref(0)
const state = reactive({
  name: 'Vue 3',
  version: '3.2+'
})

// 计算属性
const doubleCount = computed(() => count.value * 2)

// 监听器
watch(count, (newVal, oldVal) => {
  console.log(\`count changed from \${oldVal} to \${newVal}\`)
})</code></pre>

    <h2>2. 依赖注入</h2>
    <p>provide/inject API 让我们可以在组件树中传递数据，而不需要逐层 prop drilling。</p>

    <h2>3. 生命周期钩子</h2>
    <p>Composition API 提供了与 Vue 2 生命周期钩子对应的 API，只需在函数名称前加 "on" 即可使用。</p>

    <h2>总结</h2>
    <p>Composition API 让我们能够更灵活地组织组件逻辑，提高代码复用性，是 Vue 3 最强大的特性之一。</p>
  `,
  category: 'tech',
  categoryName: '技术交流',
  authorId: 1,
  authorName: '张前端',
  authorAvatar: 'https://i.pravatar.cc/100?img=1',
  authorBio: '热爱前端技术，专注于 Vue/React 技术栈',
  authorPostCount: 25,
  authorReplyCount: 156,
  authorLikeCount: 892,
  viewCount: 2568,
  replyCount: 12,
  likeCount: 456,
  tags: ['Vue', 'JavaScript', '前端'],
  isTop: false,
  isEssence: true,
  createTime: new Date(Date.now() - 86400000).toISOString()
});

const replies = ref<Reply[]>([]);
const replyContent = ref('');
const replySortType = ref('time');
const submitting = ref(false);
const liked = ref(false);
const favorited = ref(false);

const sortOptions = [
  { label: '按时间', value: 'time' },
  { label: '按点赞', value: 'like' }
];

const relatedPosts = ref([
  { id: 2, title: 'TypeScript 类型体操心得分享', category: 'tech', categoryName: '技术交流' },
  { id: 3, title: 'React Hooks 深入理解与实践', category: 'tech', categoryName: '技术交流' },
  { id: 4, title: 'Node.js 性能优化实战', category: 'tech', categoryName: '技术交流' },
  { id: 5, title: '前端工程化实践经验', category: 'share', categoryName: '经验分享' }
]);

const hotTopics = ref([
  'Vue 3.0 新特性',
  'TypeScript 实战',
  '微服务架构',
  '前端性能优化',
  'React 18 新特性',
  'Node.js 进阶'
]);

onMounted(() => {
  loadPost();
  loadReplies();
});

const loadPost = () => {
  // 模拟加载帖子详情
};

const loadReplies = () => {
  replies.value = [
    {
      id: 1,
      postId: 1,
      authorId: 2,
      authorName: '李后端',
      authorAvatar: 'https://i.pravatar.cc/100?img=2',
      level: 5,
      content: '非常详细的总结！对 Composition API 的理解又加深了一层。特别是依赖注入部分，之前一直没理解透。',
      likeCount: 45,
      liked: false,
      isBest: false,
      isAuthor: false,
      canDelete: false,
      createTime: new Date(Date.now() - 3600000 * 12).toISOString()
    },
    {
      id: 2,
      postId: 1,
      authorId: 3,
      authorName: '王全栈',
      authorAvatar: 'https://i.pravatar.cc/100?img=3',
      level: 8,
      content: '写得很好！建议补充一下 watchEffect 的使用场景，和 watch 的区别。',
      likeCount: 32,
      liked: false,
      isBest: true,
      isAuthor: false,
      canDelete: false,
      createTime: new Date(Date.now() - 3600000 * 8).toISOString()
    },
    {
      id: 3,
      postId: 1,
      authorId: 1,
      authorName: '张前端',
      authorAvatar: 'https://i.pravatar.cc/100?img=1',
      level: 10,
      content: '谢谢楼上的建议！watchEffect 确实很适合用在不需要关心旧值，只需要响应式依赖变化的场景。',
      likeCount: 28,
      liked: false,
      isBest: false,
      isAuthor: true,
      canDelete: true,
      createTime: new Date(Date.now() - 3600000 * 6).toISOString()
    },
    {
      id: 4,
      postId: 1,
      authorId: 4,
      authorName: '赵架构',
      authorAvatar: 'https://i.pravatar.cc/100?img=4',
      level: 3,
      content: '请问作者，setup 中获取路由信息应该怎么写？useRoute 和 useRouter 都可以吗？',
      likeCount: 12,
      liked: false,
      isBest: false,
      isAuthor: false,
      canDelete: false,
      createTime: new Date(Date.now() - 3600000 * 2).toISOString()
    }
  ];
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
  const minutes = Math.floor(diff / (1000 * 60));
  const hours = Math.floor(diff / (1000 * 60 * 60));
  const days = Math.floor(diff / (1000 * 60 * 60 * 24));

  if (minutes < 1) return '刚刚';
  if (minutes < 60) return `${minutes}分钟前`;
  if (hours < 24) return `${hours}小时前`;
  if (days < 7) return `${days}天前`;
  return date.split(' ')[0];
};

const getAvatarText = (name: string) => {
  if (!name) return '?';
  return name.substring(0, 1);
};

const goBack = () => {
  router.back();
};

const goToPost = (id: string | number) => {
  router.push(`/market/forum/post/${id}`);
};

const handleLike = () => {
  liked.value = !liked.value;
  message.success(liked.value ? '点赞成功' : '取消点赞');
};

const handleFavorite = () => {
  favorited.value = !favorited.value;
  message.success(favorited.value ? '收藏成功' : '取消收藏');
};

const handleShare = () => {
  message.success('分享链接已复制到剪贴板');
};

const handleReplyLike = (reply: Reply) => {
  reply.liked = !reply.liked;
  message.success(reply.liked ? '点赞成功' : '取消点赞');
};

const handleReplyReply = (reply: Reply) => {
  replyContent.value = `@${reply.authorName} `;
  document.querySelector('.reply-input-card .n-input')?.scrollIntoView({ behavior: 'smooth' });
};

const handleDeleteReply = (reply: Reply) => {
  message.success('删除成功');
  replies.value = replies.value.filter(r => r.id !== reply.id);
};

const handleInsertEmoji = () => {
  message.info('表情选择器开发中');
};

const submitReply = async () => {
  if (!replyContent.value.trim()) {
    message.warning('请输入回复内容');
    return;
  }

  submitting.value = true;
  try {
    await new Promise(resolve => setTimeout(resolve, 1000));
    message.success('回复发表成功');
    replyContent.value = '';
    loadReplies();
  } finally {
    submitting.value = false;
  }
};

const searchTopic = (topic: string) => {
  message.info(`搜索话题: ${topic}`);
};
</script>

<template>
  <div class="forum-post-container">
    <!-- 返回按钮 -->
    <div class="back-bar">
      <NButton text @click="goBack">
        <template #icon>
          <NIcon aria-hidden="true">
            <NIcon aria-hidden="true"><ArrowBackOutline /></NIcon>
          </NIcon>
        </template>
        返回论坛
      </NButton>
    </div>

    <!-- 帖子主体 -->
    <NGrid :cols="3" :x-gap="24" class="main-grid">
      <!-- 帖子内容 -->
      <NGi :span="2">
        <NCard class="post-card" :bordered="false">
          <!-- 帖子头部 -->
          <div class="post-header">
            <div class="post-badges">
              <NTag :type="getCategoryType(post.category)" size="medium">
                {{ post.categoryName }}
              </NTag>
              <NTag v-if="post.isTop" :bordered="false" type="warning" size="medium">置顶</NTag>
              <NTag v-if="post.isEssence" :bordered="false" type="success" size="medium">精华</NTag>
            </div>
            <h1 class="post-title">{{ post.title }}</h1>
            <div class="post-meta">
              <div class="author-info">
                <NAvatar size="medium" :src="post.authorAvatar" round>
                  {{ getAvatarText(post.authorName) }}
                </NAvatar>
                <div class="author-detail">
                  <span class="author-name">{{ post.authorName }}</span>
                  <span class="author-time">{{ formatDate(post.createTime) }}</span>
                </div>
              </div>
              <div class="post-stats">
                <span class="stat-item">
                  <NIcon size="16" aria-hidden="true">
                    <NIcon aria-hidden="true"><EyeOutline /></NIcon>
                  </NIcon>
                  {{ post.viewCount }} 浏览
                </span>
                <span class="stat-item">
                  <NIcon size="16" aria-hidden="true"><Icon icon="ion:-chatbubble-outline" aria-hidden="true" /></NIcon>
                  {{ post.replyCount }} 回复
                </span>
              </div>
            </div>
          </div>

          <!-- 帖子标签 -->
          <div v-if="post.tags?.length" class="post-tags">
            <NTag v-for="tag in post.tags" :key="tag" :bordered="false" type="info">
              {{ tag }}
            </NTag>
          </div>

          <!-- 帖子正文 -->
          <div class="post-content" v-html="sanitizeRichTextHtml(post.content)"></div>

          <!-- 帖子操作 -->
          <div class="post-actions">
            <NButtonGroup>
              <NButton :type="liked ? 'primary' : 'default'" @click="handleLike">
                <template #icon>
                  <NIcon aria-hidden="true">
                    <Heart v-if="liked" />
                    <HeartOutline v-else />
                  </NIcon>
                </template>
                {{ liked ? '已赞' : '点赞' }} ({{ post.likeCount + (liked ? 1 : 0) }})
              </NButton>
              <NButton :type="favorited ? 'primary' : 'default'" @click="handleFavorite">
                <template #icon>
                  <NIcon aria-hidden="true">
                    <Bookmark v-if="favorited" />
                    <BookmarkOutline v-else />
                  </NIcon>
                </template>
                {{ favorited ? '已收藏' : '收藏' }}
              </NButton>
              <NButton @click="handleShare">
                <template #icon>
                  <NIcon aria-hidden="true"><Icon icon="ion:-share-social-outline" aria-hidden="true" /></NIcon>
                </template>
                分享
              </NButton>
            </NButtonGroup>
          </div>
        </NCard>

        <!-- 回复列表 -->
        <NCard class="reply-card" :bordered="false" style="margin-top: 20px">
          <template #header>
            <div class="reply-header">
              <span class="reply-count">{{ replies.length }} 条回复</span>
              <NSelect v-model:value="replySortType" :options="sortOptions" size="small" style="width: 120px" />
            </div>
          </template>

          <div class="reply-list">
            <div v-for="reply in replies" :key="reply.id" class="reply-item" :class="{ 'best-reply': reply.isBest }">
              <div class="reply-avatar">
                <NAvatar size="large" :src="reply.authorAvatar" round>
                  {{ getAvatarText(reply.authorName) }}
                </NAvatar>
                <NTag
                  v-if="reply.isBest"
                  :bordered="false"
                  type="success"
                  size="small"
                  style="position: absolute; bottom: -8px; left: 50%; transform: translateX(-50%)"
                >
                  最佳
                </NTag>
              </div>

              <div class="reply-content">
                <div class="reply-header">
                  <div class="reply-author">
                    <span class="author-name">{{ reply.authorName }}</span>
                    <NTag v-if="reply.isAuthor" :bordered="false" type="info" size="small">楼主</NTag>
                    <NTag v-if="reply.level > 0" :bordered="false" type="warning" size="small">
                      Lv.{{ reply.level }}
                    </NTag>
                  </div>
                  <span class="reply-time">{{ formatDate(reply.createTime) }}</span>
                </div>

                <div class="reply-text">{{ reply.content }}</div>

                <div class="reply-actions">
                  <NButton text size="small" @click="handleReplyLike(reply)">
                    <NIcon size="14" aria-hidden="true">
                      <HeartOutline v-if="!reply.liked" />
                      <Heart v-else />
                    </NIcon>
                    {{ reply.likeCount + (reply.liked ? 1 : 0) }}
                  </NButton>
                  <NButton text size="small" @click="handleReplyReply(reply)">
                    <NIcon size="14" aria-hidden="true">
                      <Icon icon="ion:-chatbubble-outline" aria-hidden="true" />
                    </NIcon>
                    回复
                  </NButton>
                  <NButton v-if="reply.canDelete" text size="small" type="error" @click="handleDeleteReply(reply)">
                    <NIcon size="14" aria-hidden="true">
                      <NIcon aria-hidden="true"><TrashOutline /></NIcon>
                    </NIcon>
                    删除
                  </NButton>
                </div>
              </div>
            </div>
          </div>
        </NCard>

        <!-- 回复输入 -->
        <NCard class="reply-input-card" :bordered="false" style="margin-top: 20px">
          <template #header>
            <div class="input-header">
              <span>发表回复</span>
              <span class="input-tip">文明发言，共建和谐社区</span>
            </div>
          </template>
          <NInput
            v-model:value="replyContent"
            type="textarea"
            placeholder="请输入回复内容..."
            :autosize="{ minRows: 4, maxRows: 8 }"
            maxlength="2000"
            show-count
          />
          <div class="input-footer">
            <div class="input-tools">
              <NButton text @click="handleInsertEmoji">
                <NIcon size="20" aria-hidden="true">
                  <NIcon aria-hidden="true"><HappyOutline /></NIcon>
                </NIcon>
              </NButton>
            </div>
            <NButton type="primary" :loading="submitting" @click="submitReply">提交回复</NButton>
          </div>
        </NCard>
      </NGi>

      <!-- 右侧边栏 -->
      <NGi :span="1">
        <!-- 作者信息 -->
        <NCard class="author-card" :bordered="false">
          <template #header>
            <div class="card-header">发帖人信息</div>
          </template>
          <div class="author-profile">
            <NAvatar size="80" :src="post.authorAvatar" round />
            <div class="author-name">{{ post.authorName }}</div>
            <div class="author-bio">{{ post.authorBio || '这家伙很懒，什么都没写~' }}</div>
            <div class="author-stats">
              <div class="stat-item">
                <span class="stat-value">{{ post.authorPostCount || 25 }}</span>
                <span class="stat-label">帖子</span>
              </div>
              <div class="stat-item">
                <span class="stat-value">{{ post.authorReplyCount || 156 }}</span>
                <span class="stat-label">回复</span>
              </div>
              <div class="stat-item">
                <span class="stat-value">{{ post.authorLikeCount || 892 }}</span>
                <span class="stat-label">获赞</span>
              </div>
            </div>
          </div>
        </NCard>

        <!-- 相关帖子 -->
        <NCard class="related-card" :bordered="false" style="margin-top: 16px">
          <template #header>
            <div class="card-header">相关帖子</div>
          </template>
          <div class="related-list">
            <div
              v-for="item in relatedPosts"
              :key="item.id"
              class="related-item"
              role="button"
              tabindex="0"
              @click="goToPost(item.id)"
              @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
              @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
            >
              <NTag :type="getCategoryType(item.category)" size="small">
                {{ item.categoryName }}
              </NTag>
              <span class="related-title">{{ item.title }}</span>
            </div>
          </div>
        </NCard>

        <!-- 热门话题 -->
        <NCard class="hot-card" :bordered="false" style="margin-top: 16px">
          <template #header>
            <div class="card-header">热门话题</div>
          </template>
          <div class="hot-list">
            <div
              v-for="(topic, index) in hotTopics"
              :key="topic"
              class="hot-item"
              role="button"
              tabindex="0"
              @click="searchTopic(topic)"
              @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
              @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
            >
              <span class="hot-rank" :class="{ top: index < 3 }">{{ index + 1 }}</span>
              <span class="hot-title">{{ topic }}</span>
            </div>
          </div>
        </NCard>
      </NGi>
    </NGrid>
  </div>
</template>

<style scoped>
.forum-post-container {
  min-height: calc(100vh - 120px);
  padding: 24px;
}

.back-bar {
  margin-bottom: 20px;
}

.main-grid {
  margin-bottom: 0;
}

.post-card {
  border-radius: 12px;
  background: rgb(var(--container-bg-color));
}

.post-header {
  margin-bottom: 20px;
}

.post-badges {
  display: flex;
  gap: 8px;
  margin-bottom: 16px;
}

.post-title {
  font-size: 28px;
  font-weight: 700;
  color: var(--text-1);
  margin: 0 0 16px;
  line-height: 1.4;
}

.post-meta {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.author-info {
  display: flex;
  align-items: center;
  gap: 12px;
}

.author-detail {
  display: flex;
  flex-direction: column;
}

.author-name {
  font-size: 15px;
  font-weight: 600;
  color: #667eea;
}

.author-time {
  font-size: 13px;
  color: var(--text-3);
}

.post-stats {
  display: flex;
  gap: 20px;
}

.stat-item {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 14px;
  color: var(--text-2);
}

.post-tags {
  display: flex;
  gap: 8px;
  margin-bottom: 24px;
  padding-bottom: 24px;
  border-bottom: 1px solid var(--line-color);
}

.post-content {
  font-size: 15px;
  line-height: 1.8;
  color: var(--text-1);
  min-height: 300px;
}

.post-content :deep(h2) {
  font-size: 20px;
  font-weight: 600;
  margin: 24px 0 12px;
  color: var(--text-1);
}

.post-content :deep(p) {
  margin: 12px 0;
}

.post-content :deep(pre) {
  background: #f6f8fa;
  border-radius: 8px;
  padding: 16px;
  overflow-x: auto;
}

.post-content :deep(code) {
  font-family: 'Fira Code', Consolas, monospace;
  font-size: 14px;
}

.post-actions {
  margin-top: 24px;
  padding-top: 24px;
  border-top: 1px solid var(--line-color);
  display: flex;
  justify-content: center;
}

.reply-card {
  border-radius: 12px;
  background: rgb(var(--container-bg-color));
}

.reply-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.reply-count {
  font-size: 16px;
  font-weight: 600;
  color: var(--text-1);
}

.reply-list {
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.reply-item {
  display: flex;
  gap: 16px;
  padding: 16px;
  background: var(--hover-bg-color);
  border-radius: 12px;
  position: relative;
}

.reply-item.best-reply {
  background: linear-gradient(135deg, #f0fff4 0%, #e6fff0 100%);
  border: 1px solid #b7eb8f;
}

.reply-content {
  flex: 1;
}

.reply-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 12px;
}

.reply-author {
  display: flex;
  align-items: center;
  gap: 8px;
}

.reply-time {
  font-size: 12px;
  color: var(--text-3);
}

.reply-text {
  font-size: 14px;
  line-height: 1.7;
  color: var(--text-1);
  margin-bottom: 12px;
}

.reply-actions {
  display: flex;
  gap: 16px;
}

.reply-input-card {
  border-radius: 12px;
  background: rgb(var(--container-bg-color));
}

.input-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-size: 16px;
  font-weight: 600;
}

.input-tip {
  font-size: 12px;
  color: var(--text-3);
  font-weight: normal;
}

.input-footer {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-top: 12px;
}

.input-tools {
  display: flex;
  gap: 8px;
}

.author-card,
.related-card,
.hot-card {
  border-radius: 12px;
  background: rgb(var(--container-bg-color));
  position: sticky;
  top: 24px;
}

.card-header {
  font-size: 16px;
  font-weight: 600;
  color: var(--text-1);
}

.author-profile {
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
}

.author-profile .author-name {
  margin-top: 12px;
  font-size: 18px;
  font-weight: 600;
  color: var(--text-1);
}

.author-bio {
  font-size: 13px;
  color: var(--text-2);
  margin: 8px 0 16px;
}

.author-stats {
  display: flex;
  justify-content: space-around;
  width: 100%;
  padding-top: 16px;
  border-top: 1px solid var(--line-color);
}

.stat-item {
  display: flex;
  flex-direction: column;
  align-items: center;
}

.stat-value {
  font-size: 18px;
  font-weight: 700;
  color: #667eea;
}

.stat-label {
  font-size: 12px;
  color: var(--text-3);
}

.related-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.related-item {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px;
  border-radius: 6px;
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

.hot-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.hot-item {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 8px;
  border-radius: 6px;
  cursor: pointer;
  transition:
    transform 0.3s,
    opacity 0.3s,
    background-color 0.3s,
    border-color 0.3s,
    color 0.3s,
    box-shadow 0.3s;
}

.hot-item:hover {
  background: var(--surface-bg-color);
}

.hot-rank {
  width: 20px;
  height: 20px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 12px;
  font-weight: 600;
  color: var(--text-3);
  background: var(--fill-3);
  border-radius: 4px;
}

.hot-rank.top {
  background: linear-gradient(135deg, #ffd700 0%, #ffb347 100%);
  color: #fff;
}

.hot-title {
  font-size: 13px;
  color: var(--text-1);
}
</style>
