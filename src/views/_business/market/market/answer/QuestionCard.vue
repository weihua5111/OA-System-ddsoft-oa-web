<script setup lang="ts">
import { computed } from 'vue';
import { NAvatar, NIcon, NTag } from 'naive-ui';
import { CheckmarkCircleOutline, EyeOutline, FolderOutline, StarOutline, TimeOutline } from '@vicons/ionicons5';

interface Question {
  id: string | number;
  questionTitle: string;
  questionContent?: string;
  categoryName?: string;
  tags?: string[];
  rewardPoints?: number;
  userName?: string;
  userPhoto?: string;
  readCount?: number;
  answerCount?: number;
  accepted?: boolean;
  createTime?: string;
}

const props = defineProps<{
  question: Question;
}>();

defineEmits(['click']);

// 计算摘要文本
const summaryText = computed(() => {
  if (!props.question.questionContent) return '';
  const content = props.question.questionContent.replace(/<[^>]*>/g, '');
  return content.length > 120 ? `${content.substring(0, 120)}...` : content;
});

// 状态类型
const statusType = computed(() => {
  if (props.question.accepted) return 'success';
  if (props.question.answerCount && props.question.answerCount > 0) return 'info';
  return 'warning';
});

// 状态文本
const statusText = computed(() => {
  if (props.question.accepted) return '已采纳';
  if (props.question.answerCount && props.question.answerCount > 0) {
    return `${props.question.answerCount} 回答`;
  }
  return '待回答';
});

// 格式化数字
const formatCount = (count: number) => {
  if (count >= 10000) return `${(count / 10000).toFixed(1)}w`;
  if (count >= 1000) return `${(count / 1000).toFixed(1)}k`;
  return count.toString();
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
  if (days < 365) return `${Math.floor(days / 30)}月前`;
  return `${Math.floor(days / 365)}年前`;
};

// 获取头像文字
const getAvatarText = (name?: string) => {
  if (!name) return '?';
  return name.substring(0, 1).toUpperCase();
};
</script>

<template>
  <div
    class="question-card"
    role="button"
    tabindex="0"
    @click="$emit('click')"
    @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
    @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
  >
    <!-- 卡片头部 -->
    <div class="card-header">
      <div v-if="question.categoryName" class="category-badge">
        <NIcon size="14" aria-hidden="true">
          <NIcon aria-hidden="true"><FolderOutline /></NIcon>
        </NIcon>
        {{ question.categoryName }}
      </div>
      <div class="status-badge" :type="statusType">
        {{ statusText }}
      </div>
    </div>

    <!-- 问题标题 -->
    <h3 class="card-title">{{ question.questionTitle }}</h3>

    <!-- 问题摘要 -->
    <p v-if="question.questionContent" class="card-summary">
      {{ summaryText }}
    </p>

    <!-- 标签 -->
    <div v-if="question.tags && question.tags.length" class="card-tags">
      <NTag v-for="(tag, index) in question.tags.slice(0, 3)" :key="index" size="small" :bordered="false" type="info">
        {{ tag }}
      </NTag>
      <span v-if="question.tags.length > 3" class="more-tags">+{{ question.tags.length - 3 }}</span>
    </div>

    <!-- 悬赏信息 -->
    <div v-if="question.rewardPoints && question.rewardPoints > 0" class="reward-info">
      <NIcon size="14" color="#f0a020" aria-hidden="true">
        <NIcon aria-hidden="true"><StarOutline /></NIcon>
      </NIcon>
      <span>悬赏 {{ question.rewardPoints }} 积分</span>
    </div>

    <!-- 卡片底部 -->
    <div class="card-footer">
      <div class="author-info">
        <NAvatar size="small" round :src="question.userPhoto">
          {{ getAvatarText(question.userName) }}
        </NAvatar>
        <span class="author-name">{{ question.userName || '匿名用户' }}</span>
      </div>
      <div class="meta-info">
        <span class="meta-item">
          <NIcon size="14" aria-hidden="true">
            <NIcon aria-hidden="true"><EyeOutline /></NIcon>
          </NIcon>
          {{ formatCount(question.readCount || 0) }}
        </span>
        <span class="meta-item">
          <NIcon size="14" aria-hidden="true"><Icon icon="ion:-chatbox-ellipses-outline" aria-hidden="true" /></NIcon>
          {{ formatCount(question.answerCount || 0) }}
        </span>
        <span class="meta-item time">
          <NIcon size="14" aria-hidden="true">
            <NIcon aria-hidden="true"><TimeOutline /></NIcon>
          </NIcon>
          {{ formatTime(question.createTime) }}
        </span>
      </div>
    </div>

    <!-- 采纳标记 -->
    <div v-if="question.accepted" class="accepted-mark">
      <NIcon size="16" aria-hidden="true">
        <NIcon aria-hidden="true"><CheckmarkCircleOutline /></NIcon>
      </NIcon>
      已采纳
    </div>
  </div>
</template>

<style scoped>
.question-card {
  background: rgb(var(--container-bg-color));
  border-radius: 12px;
  padding: 20px;
  cursor: pointer;
  transition:
    transform 0.3s,
    opacity 0.3s,
    background-color 0.3s,
    border-color 0.3s,
    color 0.3s,
    box-shadow 0.3s;
  border: 1px solid transparent;
  position: relative;
}

.question-card:hover {
  transform: translateY(-2px);
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.08);
  border-color: #667eea;
}

.card-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 12px;
}

.category-badge {
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 12px;
  color: #667eea;
  background: rgba(102, 126, 234, 0.1);
  padding: 4px 8px;
  border-radius: 4px;
}

.status-badge {
  font-size: 12px;
  padding: 4px 8px;
  border-radius: 4px;
}

.card-title {
  font-size: 16px;
  font-weight: 600;
  color: var(--text-1);
  margin: 0 0 12px;
  line-height: 1.5;
  overflow: hidden;
  text-overflow: ellipsis;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
}

.card-summary {
  font-size: 14px;
  color: var(--text-2);
  line-height: 1.6;
  margin: 0 0 12px;
}

.card-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-bottom: 12px;
}

.more-tags {
  font-size: 12px;
  color: var(--text-3);
  line-height: 22px;
}

.reward-info {
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 12px;
  color: #f0a020;
  margin-bottom: 12px;
}

.card-footer {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding-top: 12px;
  border-top: 1px solid var(--line-color);
}

.author-info {
  display: flex;
  align-items: center;
  gap: 8px;
}

.author-name {
  font-size: 13px;
  color: var(--text-2);
}

.meta-info {
  display: flex;
  align-items: center;
  gap: 16px;
}

.meta-item {
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 12px;
  color: var(--text-3);
}

.meta-item.time {
  color: #667eea;
}

.accepted-mark {
  position: absolute;
  top: 20px;
  right: 20px;
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 12px;
  color: #18a058;
  background: rgba(24, 160, 88, 0.1);
  padding: 4px 8px;
  border-radius: 4px;
}
</style>
