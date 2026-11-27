<script setup lang="ts">
// 20261127-chenweihua：问答广场卡片——状态/悬赏/标签/作者/计数，主题化表面 + 悬停反馈。
// 依赖：types/api/answer、utils/time、styles/answer.css（由页面引入）。被依赖：index/my/admin 列表。
import { computed } from 'vue';
import { ChatboxOutline, EyeOutline, Heart, HeartOutline } from '@vicons/ionicons5';
import type { QuestionVO } from '@/types/api/answer';
import { bountyCountdown, formatCount, relativeTime } from '../utils/time';

const props = defineProps<{ question: QuestionVO }>();

const emit = defineEmits<{
  (e: 'like', id: string): void;
  (e: 'open', id: string): void;
}>();

defineOptions({ name: 'QuestionCard' });

const avatarChar = computed(() => {
  const name = (props.question.authorName || '').trim();
  return Array.from(name)[0] || '问';
});

const likeIcon = computed(() => (props.question.isLiked ? Heart : HeartOutline));

const bountyHint = computed(() =>
  props.question.bountyStatus === 'active' ? bountyCountdown(props.question.bountyDeadline) : ''
);

const unanswered = computed(() => props.question.answerCount === 0 && props.question.status === 'open');
</script>

<template>
  <article class="answer-card q-card" :class="{ 'answer-card--top': question.isTop === '1' }">
    <!-- 20261127-chenweihua：标题独占一行放在状态/悬赏条之前，长标题不再被前面的状态标签挤成半行 -->
    <button type="button" class="q-title" @click="emit('open', question.id)">{{ question.title }}</button>

    <div class="q-head">
      <span v-if="question.status === 'resolved'" class="answer-status answer-status--resolved">
        <span class="answer-dot" />
        已解决
      </span>
      <span v-else-if="question.status === 'closed'" class="answer-status answer-status--closed">
        <span class="answer-dot" />
        已关闭
      </span>
      <span v-else class="answer-status answer-status--open">
        <span class="answer-dot" />
        待解决
      </span>

      <span v-if="question.isTop === '1'" class="answer-chip answer-chip--primary">置顶</span>
      <span v-if="question.bountyStatus === 'active'" class="answer-chip answer-chip--warning">
        悬赏 {{ question.bountyPoints }} 积分{{ bountyHint ? ` · ${bountyHint}` : '' }}
      </span>
    </div>

    <div v-if="question.categoryName || question.tags.length" class="q-tags">
      <span v-if="question.categoryName" class="answer-chip answer-chip--primary">{{ question.categoryName }}</span>
      <span v-for="tag in question.tags" :key="tag" class="answer-chip">{{ tag }}</span>
    </div>

    <div class="q-foot">
      <div class="q-author">
        <span class="answer-avatar">{{ avatarChar }}</span>
        <span class="q-author-name">{{ question.authorName || '匿名用户' }}</span>
        <span class="answer-meta">· {{ relativeTime(question.createTime) }}</span>
      </div>
      <div class="q-stats">
        <span class="answer-count" :class="{ 'answer-count--hot': unanswered }">
          <NIcon :component="ChatboxOutline" :size="15" />
          {{ unanswered ? '待首答' : `${formatCount(question.answerCount)} 回答` }}
        </span>
        <span class="answer-count">
          <NIcon :component="EyeOutline" :size="15" />
          {{ formatCount(question.viewCount) }}
        </span>
        <button
          type="button"
          class="q-like"
          :class="{ 'q-like--on': question.isLiked }"
          :aria-pressed="question.isLiked"
          @click="emit('like', question.id)"
        >
          <NIcon :component="likeIcon" :size="15" />
          {{ formatCount(question.likeCount) }}
        </button>
      </div>
    </div>
  </article>
</template>

<style scoped>
.q-card {
  cursor: default;
}
.q-head {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
  min-width: 0;
  margin-top: 8px;
}
.q-title {
  /* 独占一行：块级盒 + 双行截断，不再是 flex 子项 */
  display: -webkit-box;
  width: 100%;
  padding: 0;
  border: 0;
  background: transparent;
  font-size: 15px;
  font-weight: 600;
  line-height: 1.5;
  text-align: left;
  color: var(--text-1);
  cursor: pointer;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}
.q-title:hover {
  color: rgb(var(--primary-color));
}
.q-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 8px;
}
.q-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 12px;
}
.q-author {
  display: flex;
  align-items: center;
  gap: 7px;
  min-width: 0;
  font-size: 12px;
  color: var(--text-2);
}
.q-author-name {
  max-width: 150px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.q-stats {
  display: flex;
  align-items: center;
  gap: 14px;
  font-size: 12px;
  color: var(--text-3);
}
.q-like {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 3px 8px;
  border: 1px solid var(--line-color);
  border-radius: 999px;
  background: transparent;
  font-size: 12px;
  color: var(--text-3);
  cursor: pointer;
  font-variant-numeric: tabular-nums;
  transition:
    color 0.15s,
    border-color 0.15s,
    background 0.15s;
}
.q-like:hover {
  color: rgb(var(--primary-color));
  border-color: rgb(var(--primary-color) / 0.4);
}
.q-like--on {
  color: rgb(var(--primary-color));
  border-color: rgb(var(--primary-color) / 0.45);
  background: rgb(var(--primary-color) / 0.08);
}
</style>
