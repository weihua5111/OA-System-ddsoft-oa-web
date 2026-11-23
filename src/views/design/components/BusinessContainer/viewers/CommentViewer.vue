<script setup lang="ts">
import { ref } from 'vue';
import { ChatDotRound, Edit, Star } from '@element-plus/icons-vue';

// 20260429-支持动态标题配置
withDefaults(
  defineProps<{
    showBuiltinTitle?: boolean;
    builtinTitle?: string;
    builtinMore?: {
      enabled?: boolean;
      text?: string;
      url?: string;
      openMode?: 'modal' | 'newWindow';
      modalSize?: {
        sizeMode?: 'default' | 'custom';
        width?: number;
        height?: number;
      };
    };
  }>(),
  {
    showBuiltinTitle: true,
    builtinMore: () => ({ enabled: true })
  }
);

// 20260429-更多按钮点击处理
const handleBuiltinMore = () => {
  if (builtinMore?.url) {
    if (builtinMore?.openMode === 'newWindow') {
      window.open(builtinMore.url, '_blank');
    }
  }
};

interface Reply {
  id: number;
  author: string;
  avatar: string;
  content: string;
  replyTo: string;
}

interface Comment {
  id: number;
  author: string;
  avatar: string;
  content: string;
  time: string;
  likes: number;
  isLiked: boolean;
  replies: Reply[];
}

const showCommentInput = ref(false);
const commentText = ref('');

const comments = ref<Comment[]>([
  {
    id: 1,
    author: '王建国',
    avatar:
      'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><circle cx="50" cy="50" r="50" fill="%23f56c6c"/><text x="50" y="60" text-anchor="middle" font-size="40" fill="white">王</text></svg>',
    content: '这个方案很有创意，期待最终效果！',
    time: '10分钟前',
    likes: 24,
    isLiked: false,
    replies: [
      {
        id: 11,
        author: '李明',
        avatar:
          'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><circle cx="50" cy="50" r="50" fill="%23e6a23c"/><text x="50" y="60" text-anchor="middle" font-size="40" fill="white">李</text></svg>',
        content: '同意，确实很不错',
        replyTo: '王建国'
      }
    ]
  },
  {
    id: 2,
    author: '张晓华',
    avatar:
      'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><circle cx="50" cy="50" r="50" fill="%2367c23c"/><text x="50" y="60" text-anchor="middle" font-size="40" fill="white">张</text></svg>',
    content: '建议增加用户调研环节，数据支撑更充分。',
    time: '30分钟前',
    likes: 18,
    isLiked: true,
    replies: []
  },
  {
    id: 3,
    author: '陈思远',
    avatar:
      'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><circle cx="50" cy="50" r="50" fill="%2309c3fc"/><text x="50" y="60" text-anchor="middle" font-size="40" fill="white">陈</text></svg>',
    content: '时间节点需要再确认一下，当前排期有些紧张。',
    time: '1小时前',
    likes: 12,
    isLiked: false,
    replies: []
  }
]);

const handleLike = (comment: Comment) => {
  comment.isLiked = !comment.isLiked;
  comment.likes += comment.isLiked ? 1 : -1;
};

const handleReply = (comment: Comment) => {
  // 20261019-chenweihua-原 console.log 已随控制台降噪移除，保留空实现
};

const submitComment = () => {
  if (!commentText.value.trim()) return;
  commentText.value = '';
  showCommentInput.value = false;
};
</script>

<template>
  <div class="comment-viewer">
    <!-- 20260429-显示内置标题：根据配置控制标题栏显示 -->
    <div v-if="showBuiltinTitle !== false" class="panel-header">
      <span class="title">{{ builtinTitle || '评论互动' }}</span>
      <ElButton v-if="builtinMore?.enabled !== false" type="primary" text size="small" @click="handleBuiltinMore">
        {{ builtinMore?.text || '评论' }}
      </ElButton>
    </div>
    <div class="panel-content">
      <div v-if="showCommentInput" class="comment-input-wrapper">
        <ElInput v-model="commentText" type="textarea" :rows="2" placeholder="写下你的评论..." />
        <div class="comment-actions">
          <ElButton size="small" @click="showCommentInput = false">取消</ElButton>
          <ElButton type="primary" size="small" @click="submitComment">发布</ElButton>
        </div>
      </div>
      <div class="comment-list">
        <div v-for="comment in comments" :key="comment.id" class="comment-item">
          <ElAvatar :size="36" :src="comment.avatar" />
          <div class="comment-body">
            <div class="comment-header">
              <span class="comment-author">{{ comment.author }}</span>
              <span class="comment-time">{{ comment.time }}</span>
            </div>
            <div class="comment-content">{{ comment.content }}</div>
            <div class="comment-actions">
              <div
                class="action-item"
                role="button"
                tabindex="0"
                @click="handleLike(comment)"
                @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
                @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
              >
                <ElIcon :color="comment.isLiked ? '#f5222d' : '#999'"><Star /></ElIcon>
                <span>{{ comment.likes }}</span>
              </div>
              <div
                class="action-item"
                role="button"
                tabindex="0"
                @click="handleReply(comment)"
                @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
                @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
              >
                <ElIcon><ChatDotRound /></ElIcon>
                <span>回复</span>
              </div>
            </div>
            <div v-if="comment.replies && comment.replies.length > 0" class="reply-list">
              <div v-for="reply in comment.replies" :key="reply.id" class="reply-item">
                <ElAvatar :size="28" :src="reply.avatar" />
                <div class="reply-body">
                  <span class="reply-author">{{ reply.author }}</span>
                  <span class="reply-separator">回复</span>
                  <span class="reply-to">{{ reply.replyTo }}:</span>
                  <span class="reply-content">{{ reply.content }}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
* {
  margin: 0;
  padding: 0;
  box-sizing: border-box;
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
}
.comment-viewer {
  width: 100%;
  min-height: 100%;
  background: rgb(var(--container-bg-color, 255 255 255));
  overflow: hidden;
}
.panel-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 12px 16px;
  border-bottom: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));
}
.title {
  font-weight: 600;
  color: var(--text-1, rgb(26, 26, 26));
  font-size: 16px;
}
.panel-content {
  padding: 12px 16px;
}
.comment-input-wrapper {
  margin-bottom: 16px;
  padding: 12px;
  background: #f9fafb;
  border-radius: 8px;
}
.comment-actions {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  margin-top: 8px;
}
.comment-list {
  display: flex;
  flex-direction: column;
  gap: 16px;
}
.comment-item {
  display: flex;
  gap: 12px;
}
.comment-body {
  flex: 1;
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
  color: var(--text-1, rgb(26, 26, 26));
}
.comment-time {
  font-size: 12px;
  color: #999;
}
.comment-content {
  font-size: 14px;
  color: #666;
  line-height: 1.6;
  margin-bottom: 8px;
}
.comment-actions {
  display: flex;
  gap: 16px;
}
.action-item {
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 12px;
  color: #999;
  cursor: pointer;
}
.action-item:hover {
  color: #1890ff;
}
.reply-list {
  margin-top: 12px;
  padding-left: 12px;
  border-left: 2px solid var(--line-color, rgba(0, 0, 0, 0.08));
}
.reply-item {
  display: flex;
  gap: 8px;
  margin-bottom: 8px;
}
.reply-body {
  flex: 1;
  font-size: 13px;
  line-height: 1.5;
}
.reply-author {
  color: #1890ff;
}
.reply-separator {
  color: #999;
  margin: 0 4px;
}
.reply-to {
  color: #722ed1;
}
.reply-content {
  color: #666;
}
</style>
