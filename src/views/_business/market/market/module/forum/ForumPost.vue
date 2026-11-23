<script setup lang="ts">
import { computed, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { NAvatar, NIcon } from 'naive-ui';
import { getLocale } from '@/utils/format';
const router = useRouter();
const route = useRoute();

const postId = computed(() => route.params.id as string);

const post = ref({
  id: postId.value || '1',
  title: 'Flowable 流程实例挂起/激活的最佳实践',
  category: '技术交流',
  author: '张工',
  replyCount: 8,
  viewCount: 156,
  isEssence: true,
  createTime: '2026-03-28'
});

const mockReplies = ref([
  {
    id: 'r1',
    userName: '刘工',
    content: '非常感谢分享！正好用到这个场景。',
    likeCount: 3,
    createTime: '2026-03-29 14:30'
  },
  {
    id: 'r2',
    userName: '周老师',
    content: '补充一下：还可以使用子流程来实现复杂场景。',
    likeCount: 7,
    createTime: '2026-03-29 16:20'
  },
  { id: 'r3', userName: '前端小王', content: '文章写得很详细，收藏了！', likeCount: 1, createTime: '2026-03-29 18:45' }
]);

const relatedPosts = ref([
  { id: '5', title: 'Flowable 任务分配规则详解', replyCount: 12 },
  { id: '6', title: 'BPMN2.0 规范核心概念', replyCount: 8 },
  { id: '7', title: '工作流引擎性能调优', replyCount: 15 },
  { id: '8', title: 'Camunda vs Flowable 对比', replyCount: 22 }
]);

const replyContent = ref('');
const liked = ref(false);
const likeCount = ref(8);
const favorite = ref(false);

const getCategoryType = (category: string): 'info' | 'success' | 'warning' | 'error' => {
  const map: Record<string, 'info' | 'success' | 'warning' | 'error'> = {
    技术交流: 'info',
    经验分享: 'success',
    问题求助: 'warning',
    资源下载: 'error'
  };
  return map[category] || 'default';
};

const getAvatarColor = (name: string): string => {
  const colors = ['#667eea', '#f56565', '#48bb78', '#ed8936', '#4299e1', '#9f7aea'];
  const index = name.charCodeAt(0) % colors.length;
  return colors[index];
};

const goBack = () => {
  router.back();
};

const handleLike = () => {
  liked.value = !liked.value;
  likeCount.value += liked.value ? 1 : -1;
};

const handleFavorite = () => {
  favorite.value = !favorite.value;
  window.$message?.success(favorite.value ? '已收藏' : '已取消收藏');
};

const handleShare = () => {
  window.$message?.info('分享链接已复制到剪贴板');
};

const submitReply = () => {
  if (!replyContent.value.trim()) return;

  const newReply = {
    id: `r${Date.now()}`,
    userName: '当前用户',
    content: replyContent.value,
    likeCount: 0,
    createTime: new Date().toLocaleString(getLocale(), { hour: '2-digit', minute: '2-digit' })
  };

  mockReplies.value.push(newReply);
  replyContent.value = '';
  window.$message?.success('评论发表成功');
};

const likeReply = (replyId: string) => {
  const reply = mockReplies.value.find(r => r.id === replyId);
  if (reply) {
    reply.likeCount++;
  }
};

const goToRelated = (id: string) => {
  router.push(`/market/module/forum/post/${id}`);
};
</script>

<template>
  <div class="forum-post-container">
    <!-- 返回按钮 -->
    <NButton quaternary class="back-btn" @click="goBack">
      <template #icon>
        <NIcon aria-hidden="true"><component :is="ArrowBackIcon" /></NIcon>
      </template>
      返回列表
    </NButton>

    <!-- 帖子主体 -->
    <NGrid :cols="3" :x-gap="20" responsive="screen" :item-responsive="true">
      <!-- 主内容区 -->
      <NGi span="0:20">
        <NCard class="post-main-card">
          <!-- 帖子头部 -->
          <div class="post-header">
            <div class="post-tags">
              <NTag :type="getCategoryType(post.category)" size="medium">{{ post.category }}</NTag>
              <NTag v-if="post.isEssence" type="warning" size="medium">精华</NTag>
            </div>
            <h1 class="post-title">{{ post.title }}</h1>
            <div class="post-meta">
              <span class="meta-item">
                <NIcon aria-hidden="true"><component :is="CalendarIcon" /></NIcon>
                {{ post.createTime }}
              </span>
              <span class="meta-item">
                <NIcon aria-hidden="true"><component :is="EyeIcon" /></NIcon>
                {{ post.viewCount }} 次浏览
              </span>
            </div>
          </div>

          <!-- 帖子正文 -->
          <div class="post-content">
            <p>
              这是一篇关于
              {{ post.category }}
              的详细技术文章。文章内容涵盖了实际项目中的经验总结和最佳实践，适合有一定基础的开发者阅读学习。
            </p>
            <p>通过本文，你将了解到：</p>
            <ul>
              <li>核心概念和原理讲解</li>
              <li>实际项目中的应用场景</li>
              <li>常见问题及解决方案</li>
              <li>性能优化技巧</li>
            </ul>
            <p>希望这篇文章能够帮助到有需要的开发者。如有问题，欢迎在评论区留言讨论。</p>
          </div>

          <!-- 操作栏 -->
          <div class="post-actions">
            <NSpace>
              <NButton quaternary @click="handleLike">
                <template #icon>
                  <NIcon aria-hidden="true">
                    <component :is="liked ? HeartIcon : HeartOutlineIcon" :class="{ liked: liked }" />
                  </NIcon>
                </template>
                {{ likeCount }} 点赞
              </NButton>
              <NButton quaternary @click="handleFavorite">
                <template #icon>
                  <NIcon aria-hidden="true">
                    <component :is="favorite ? StarIcon : StarOutlineIcon" :class="{ favorited: favorite }" />
                  </NIcon>
                </template>
                {{ favorite ? '已收藏' : '收藏' }}
              </NButton>
              <NButton quaternary @click="handleShare">
                <template #icon>
                  <NIcon aria-hidden="true"><component :is="ShareIcon" /></NIcon>
                </template>
                分享
              </NButton>
            </NSpace>
          </div>
        </NCard>

        <!-- 回复区域 -->
        <NCard class="reply-section" title="评论">
          <template #header-extra>
            <span class="reply-count">{{ mockReplies.length }} 条评论</span>
          </template>

          <!-- 回复输入框 -->
          <div class="reply-input-area">
            <NInput
              v-model:value="replyContent"
              type="textarea"
              placeholder="发表你的看法..."
              :autosize="{ minRows: 3, maxRows: 6 }"
              maxlength="500"
              show-count
            />
            <NButton type="primary" class="submit-reply-btn" :disabled="!replyContent.trim()" @click="submitReply">
              发表评论
            </NButton>
          </div>

          <!-- 回复列表 -->
          <div class="reply-list">
            <div v-for="reply in mockReplies" :key="reply.id" class="reply-item">
              <div class="reply-avatar">
                <NAvatar round size="medium" :style="{ backgroundColor: getAvatarColor(reply.userName) }">
                  {{ reply.userName.charAt(0) }}
                </NAvatar>
              </div>
              <div class="reply-body">
                <div class="reply-header">
                  <span class="reply-user">{{ reply.userName }}</span>
                  <span class="reply-time">{{ reply.createTime }}</span>
                </div>
                <div class="reply-content">{{ reply.content }}</div>
                <div class="reply-footer">
                  <NButton quaternary size="tiny" @click="likeReply(reply.id)">
                    <template #icon>
                      <NIcon size="14" aria-hidden="true"><component :is="HeartOutlineIcon" /></NIcon>
                    </template>
                    {{ reply.likeCount }}
                  </NButton>
                </div>
              </div>
            </div>
          </div>
        </NCard>
      </NGi>

      <!-- 侧边栏 - 作者信息 -->
      <NGi span="0:4">
        <NCard class="author-card">
          <div class="author-header">
            <NAvatar round size="large" :style="{ backgroundColor: '#667eea' }">
              {{ post.author.charAt(0) }}
            </NAvatar>
            <div class="author-info">
              <span class="author-name">{{ post.author }}</span>
              <NTag size="small" type="info">Lv.8 高级工程师</NTag>
            </div>
          </div>
          <NDivider />
          <div class="author-stats">
            <div class="stat-item">
              <span class="stat-value">128</span>
              <span class="stat-label">帖子</span>
            </div>
            <div class="stat-item">
              <span class="stat-value">2.5k</span>
              <span class="stat-label">粉丝</span>
            </div>
            <div class="stat-item">
              <span class="stat-value">1.8k</span>
              <span class="stat-label">获赞</span>
            </div>
          </div>
          <NButton block type="primary" ghost>关注</NButton>
        </NCard>

        <!-- 相关推荐 -->
        <NCard class="related-card" title="相关推荐">
          <div
            v-for="item in relatedPosts"
            :key="item.id"
            class="related-item"
            role="button"
            tabindex="0"
            @click="goToRelated(item.id)"
            @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
            @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
          >
            <span class="related-title">{{ item.title }}</span>
            <span class="related-meta">{{ item.replyCount }} 回复</span>
          </div>
        </NCard>
      </NGi>
    </NGrid>
  </div>
</template>

<style scoped>
.forum-post-container {
  padding: 20px;
  min-height: calc(100vh - 60px);
}

.back-btn {
  margin-bottom: 16px;
  border-radius: 8px;
}

.post-main-card {
  border-radius: 12px;
  margin-bottom: 16px;
}

.post-header {
  margin-bottom: 24px;
}

.post-tags {
  display: flex;
  gap: 8px;
  margin-bottom: 12px;
}

.post-title {
  font-size: 24px;
  font-weight: 700;
  color: var(--text-1);
  margin-bottom: 16px;
  line-height: 1.4;
}

.post-meta {
  display: flex;
  gap: 24px;
  color: var(--text-3);
  font-size: 14px;
}

.meta-item {
  display: flex;
  align-items: center;
  gap: 6px;
}

.post-content {
  font-size: 15px;
  line-height: 1.8;
  color: var(--text-1);
}

.post-content p {
  margin-bottom: 16px;
}

.post-content ul {
  margin: 16px 0;
  padding-left: 24px;
}

.post-content li {
  margin-bottom: 8px;
}

.post-actions {
  margin-top: 24px;
  padding-top: 24px;
  border-top: 1px solid var(--line-color);
}

.liked {
  color: #f56565;
}

.favorited {
  color: #f5a623;
}

.reply-section {
  border-radius: 12px;
}

.reply-count {
  color: var(--text-3);
  font-size: 14px;
}

.reply-input-area {
  margin-bottom: 24px;
}

.submit-reply-btn {
  margin-top: 12px;
  border-radius: 8px;
}

.reply-list {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.reply-item {
  display: flex;
  gap: 12px;
  padding: 16px;
  background: var(--hover-bg-color);
  border-radius: 8px;
}

.reply-body {
  flex: 1;
}

.reply-header {
  display: flex;
  justify-content: space-between;
  margin-bottom: 8px;
}

.reply-user {
  font-weight: 600;
  color: var(--text-1);
}

.reply-time {
  font-size: 13px;
  color: var(--text-3);
}

.reply-content {
  font-size: 14px;
  line-height: 1.6;
  color: #555;
}

.reply-footer {
  margin-top: 8px;
}

.author-card {
  border-radius: 12px;
  margin-bottom: 16px;
}

.author-header {
  display: flex;
  align-items: center;
  gap: 12px;
}

.author-info {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.author-name {
  font-size: 16px;
  font-weight: 600;
}

.author-stats {
  display: flex;
  justify-content: space-around;
  margin-bottom: 16px;
}

.stat-item {
  text-align: center;
}

.stat-value {
  display: block;
  font-size: 18px;
  font-weight: 700;
  color: #667eea;
}

.stat-label {
  font-size: 12px;
  color: var(--text-3);
}

.related-card {
  border-radius: 12px;
}

.related-item {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 12px 0;
  border-bottom: 1px solid var(--line-color);
  cursor: pointer;
  transition:
    transform 0.2s,
    opacity 0.2s,
    background-color 0.2s,
    border-color 0.2s,
    color 0.2s,
    box-shadow 0.2s;
}

.related-item:last-child {
  border-bottom: none;
}

.related-item:hover {
  padding-left: 8px;
}

.related-item:hover .related-title {
  color: #667eea;
}

.related-title {
  font-size: 14px;
  color: var(--text-1);
  line-height: 1.4;
  transition: color 0.2s;
}

.related-meta {
  font-size: 12px;
  color: var(--text-3);
}
</style>
