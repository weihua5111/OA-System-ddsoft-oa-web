<script setup lang="ts">
import { ref } from 'vue';
import { NAvatar, NButton, NIcon, NTag, useMessage } from 'naive-ui';
import { CheckmarkCircleOutline, FlagOutline } from '@vicons/ionicons5';
import { getLocale } from '@/utils/format';
import { sanitizeRichTextHtml } from '@/utils/sanitizeHtml';
interface Answer {
  id: string | number;
  questionId: string | number;
  answerContent: string;
  userId: string;
  userName?: string;
  userPhoto?: string;
  likeCount?: number;
  dislikeCount?: number;
  accepted?: boolean;
  createTime?: string;
}

const props = withDefaults(
  defineProps<{
    answer: Answer;
    showAcceptButton?: boolean;
  }>(),
  {
    showAcceptButton: false
  }
);

const emit = defineEmits(['like', 'dislike', 'favorite', 'share', 'accept']);

const message = useMessage();
const isLiked = ref(false);
const isDisliked = ref(false);
const isFavorited = ref(false);

// 获取头像文字
const getAvatarText = (name?: string) => {
  if (!name) return '?';
  return name.substring(0, 1).toUpperCase();
};

// 格式化时间
const formatTime = (time: string) => {
  if (!time) return '';
  const date = new Date(time);
  const now = new Date();
  const diff = now.getTime() - date.getTime();
  const days = Math.floor(diff / (1000 * 60 * 60 * 24));
  if (days === 0) {
    const hours = Math.floor(diff / (1000 * 60 * 60));
    if (hours === 0) {
      const minutes = Math.floor(diff / (1000 * 60));
      return minutes <= 0 ? '刚刚' : `${minutes}分钟前`;
    }
    return `${hours}小时前`;
  }
  if (days === 1) return '昨天';
  if (days < 7) return `${days}天前`;
  if (days < 30) return `${Math.floor(days / 7)}周前`;
  return date.toLocaleDateString(getLocale());
};

// 点赞
const handleLike = () => {
  if (isLiked.value) {
    isLiked.value = false;
  } else {
    isLiked.value = true;
    if (isDisliked.value) isDisliked.value = false;
  }
  emit('like', { id: props.answer.id, liked: isLiked.value });
};

// 踩
const handleDislike = () => {
  if (isDisliked.value) {
    isDisliked.value = false;
  } else {
    isDisliked.value = true;
    if (isLiked.value) isLiked.value = false;
  }
  emit('dislike', { id: props.answer.id, disliked: isDisliked.value });
};

// 收藏
const handleFavorite = () => {
  isFavorited.value = !isFavorited.value;
  message.success(isFavorited.value ? '已收藏' : '已取消收藏');
  emit('favorite', { id: props.answer.id, favorited: isFavorited.value });
};

// 分享
const handleShare = () => {
  const url = window.location.href;
  navigator.clipboard
    .writeText(url)
    .then(() => {
      message.success('链接已复制到剪贴板');
    })
    .catch(() => {
      message.error('复制失败');
    });
  emit('share', { id: props.answer.id });
};

// 举报
const handleReport = () => {
  message.info('举报功能开发中');
  emit('report', { id: props.answer.id });
};

// 采纳
const handleAccept = () => {
  message.success('已采纳该回答');
  emit('accept', { id: props.answer.id });
};
</script>

<template>
  <div class="answer-card">
    <!-- 采纳标记 -->
    <div v-if="answer.accepted" class="accepted-banner">
      <NIcon size="14" aria-hidden="true">
        <NIcon aria-hidden="true"><CheckmarkCircleOutline /></NIcon>
      </NIcon>
      <span>提问者采纳</span>
    </div>

    <!-- 回答者信息 -->
    <div class="author-section">
      <div class="author-info">
        <NAvatar size="medium" round :src="answer.userPhoto">
          {{ getAvatarText(answer.userName) }}
        </NAvatar>
        <div class="author-detail">
          <span class="author-name">{{ answer.userName || '匿名用户' }}</span>
          <span class="author-time">{{ formatTime(answer.createTime) }}</span>
        </div>
      </div>
      <NTag v-if="answer.accepted" type="success" size="small">
        <template #icon>
          <NIcon aria-hidden="true">
            <NIcon aria-hidden="true"><CheckmarkCircleOutline /></NIcon>
          </NIcon>
        </template>
        已采纳
      </NTag>
    </div>

    <!-- 回答内容 -->
    <div class="answer-content" v-html="sanitizeRichTextHtml(answer.answerContent)"></div>

    <!-- 操作栏 -->
    <div class="action-bar">
      <div class="action-left">
        <div
          class="action-item like"
          :class="{ active: isLiked }"
          role="button"
          tabindex="0"
          @click="handleLike"
          @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
          @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
        >
          <NIcon size="18" aria-hidden="true">
            <ThumbsUpOutline v-if="!isLiked" />
            <ThumbsUp v-else />
          </NIcon>
          <span>{{ answer.likeCount || 0 }}</span>
        </div>
        <div
          class="action-item dislike"
          :class="{ active: isDisliked }"
          role="button"
          tabindex="0"
          @click="handleDislike"
          @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
          @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
        >
          <NIcon size="18" aria-hidden="true">
            <ThumbsDownOutline v-if="!isDisliked" />
            <ThumbsDown v-else />
          </NIcon>
          <span>{{ answer.dislikeCount || 0 }}</span>
        </div>
      </div>
      <div class="action-right">
        <div
          class="action-item"
          role="button"
          tabindex="0"
          @click="handleFavorite"
          @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
          @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
        >
          <NIcon size="18" :color="isFavorited ? '#667eea' : ''" aria-hidden="true">
            <Bookmark v-if="isFavorited" />
            <BookmarkOutline v-else />
          </NIcon>
          <span>收藏</span>
        </div>
        <div
          class="action-item"
          role="button"
          tabindex="0"
          @click="handleShare"
          @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
          @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
        >
          <NIcon size="18" aria-hidden="true"><Icon icon="ion:-share-outline" aria-hidden="true" /></NIcon>
          <span>分享</span>
        </div>
        <div
          class="action-item"
          role="button"
          tabindex="0"
          @click="handleReport"
          @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
          @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
        >
          <NIcon size="18" aria-hidden="true">
            <NIcon aria-hidden="true"><FlagOutline /></NIcon>
          </NIcon>
          <span>举报</span>
        </div>
      </div>
    </div>

    <!-- 采纳按钮（仅对提问者显示） -->
    <div v-if="showAcceptButton && !answer.accepted" class="accept-section">
      <NButton type="primary" size="small" @click="handleAccept">
        <template #icon>
          <NIcon aria-hidden="true">
            <NIcon aria-hidden="true"><CheckmarkCircleOutline /></NIcon>
          </NIcon>
        </template>
        采纳此回答
      </NButton>
    </div>
  </div>
</template>

<style scoped>
.answer-card {
  background: rgb(var(--container-bg-color));
  border-radius: 12px;
  padding: 20px;
  margin-bottom: 16px;
  border: 1px solid var(--line-color);
  transition:
    transform 0.3s,
    opacity 0.3s,
    background-color 0.3s,
    border-color 0.3s,
    color 0.3s,
    box-shadow 0.3s;
}

.answer-card:hover {
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.05);
}

.accepted-banner {
  display: flex;
  align-items: center;
  gap: 6px;
  background: linear-gradient(135deg, #18a058 0%, #36b37e 100%);
  color: #fff;
  padding: 8px 16px;
  border-radius: 8px 8px 0 0;
  margin: -20px -20px 16px;
  font-size: 13px;
}

.author-section {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 16px;
}

.author-info {
  display: flex;
  align-items: center;
  gap: 12px;
}

.author-detail {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.author-name {
  font-size: 14px;
  font-weight: 600;
  color: var(--text-1);
}

.author-time {
  font-size: 12px;
  color: var(--text-3);
}

.answer-content {
  font-size: 14px;
  color: var(--text-1);
  line-height: 1.8;
  margin-bottom: 16px;
}

.answer-content :deep(p) {
  margin: 0 0 12px;
}

.answer-content :deep(pre) {
  background: var(--hover-bg-color);
  padding: 12px;
  border-radius: 6px;
  overflow-x: auto;
}

.answer-content :deep(code) {
  font-family: 'Monaco', 'Courier New', monospace;
  font-size: 13px;
}

.action-bar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding-top: 12px;
  border-top: 1px solid var(--line-color);
}

.action-left,
.action-right {
  display: flex;
  align-items: center;
  gap: 16px;
}

.action-item {
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 13px;
  color: var(--text-2);
  cursor: pointer;
  transition:
    transform 0.3s,
    opacity 0.3s,
    background-color 0.3s,
    border-color 0.3s,
    color 0.3s,
    box-shadow 0.3s;
  padding: 4px 8px;
  border-radius: 4px;
}

.action-item:hover {
  background: var(--surface-bg-color);
  color: #667eea;
}

.action-item.like.active {
  color: #18a058;
}

.action-item.dislike.active {
  color: #d03050;
}

.accept-section {
  margin-top: 16px;
  padding-top: 16px;
  border-top: 1px dashed #e6e7eb;
  text-align: center;
}
</style>
