<script setup lang="ts">
// 20261126-chenweihua：问答广场问题卡片——标题/分类标签/作者/计数/点赞/悬赏/已解决/置顶
import { computed } from 'vue';
import { ChatboxOutline, EyeOutline, Heart, HeartOutline } from '@vicons/ionicons5';
import type { QuestionVO } from '@/types/api/answer';

const props = defineProps<{ question: QuestionVO }>();

const emit = defineEmits<{
  (e: 'like', id: string): void;
  (e: 'open', id: string): void;
}>();

defineOptions({ name: 'QuestionCard' });

/** 无头像 URL：NAvatar 展示姓名首字（Array.from 防代理对截断） */
const avatarChar = computed(() => {
  const name = (props.question.authorName || '').trim();
  return Array.from(name)[0] || '问';
});

const likeIcon = computed(() => (props.question.isLiked ? Heart : HeartOutline));
</script>

<template>
  <article class="q-card">
    <div class="q-head">
      <NTag v-if="question.isTop === '1'" size="small" type="info" :bordered="false">置顶</NTag>
      <NTag v-if="question.bountyStatus === 'active'" size="small" type="warning" :bordered="false">
        悬赏 {{ question.bountyPoints }}
      </NTag>
      <NTag v-if="question.status === 'resolved'" size="small" type="success" :bordered="false">已解决</NTag>
      <button type="button" class="q-title" @click="emit('open', question.id)">{{ question.title }}</button>
    </div>

    <div v-if="question.categoryName || question.tags.length" class="q-tags">
      <NTag v-if="question.categoryName" size="small" type="primary" :bordered="false">
        {{ question.categoryName }}
      </NTag>
      <NTag v-for="tag in question.tags" :key="tag" size="small" :bordered="false">{{ tag }}</NTag>
    </div>

    <div class="q-foot">
      <div class="q-author">
        <NAvatar :size="24" round>{{ avatarChar }}</NAvatar>
        <span class="q-author-name">{{ question.authorName || '匿名用户' }}</span>
        <span class="q-time">{{ question.createTime }}</span>
      </div>
      <div class="q-stats">
        <span class="q-stat">
          <NIcon :component="ChatboxOutline" :size="15" />
          {{ question.answerCount }} 回答
        </span>
        <span class="q-stat">
          <NIcon :component="EyeOutline" :size="15" />
          {{ question.viewCount }} 浏览
        </span>
        <NButton
          size="small"
          :type="question.isLiked ? 'primary' : 'default'"
          :secondary="question.isLiked"
          @click="emit('like', question.id)"
        >
          <template #icon>
            <NIcon :component="likeIcon" />
          </template>
          {{ question.likeCount }}
        </NButton>
      </div>
    </div>
  </article>
</template>

<style scoped>
.q-card {
  padding: 14px 16px;
  border: 1px solid rgba(128, 128, 128, 0.2);
  border-radius: 8px;
  transition:
    border-color 0.15s,
    background 0.15s;
}
.q-card:hover {
  border-color: rgba(128, 128, 128, 0.4);
  background: rgba(128, 128, 128, 0.04);
}
.q-head {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
  min-width: 0;
}
.q-title {
  padding: 0;
  border: 0;
  background: transparent;
  font-size: 15px;
  font-weight: 600;
  line-height: 1.5;
  text-align: left;
  color: inherit;
  cursor: pointer;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  flex: 1 1 auto;
  min-width: 0;
}
.q-title:hover {
  color: var(--primary-color, #18a058);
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
  margin-top: 10px;
}
.q-author {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
  font-size: 13px;
}
.q-author-name {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  max-width: 140px;
}
.q-time {
  font-size: 12px;
  opacity: 0.55;
}
.q-stats {
  display: flex;
  align-items: center;
  gap: 14px;
  font-size: 13px;
}
.q-stat {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  opacity: 0.7;
  font-variant-numeric: tabular-nums;
}
</style>
